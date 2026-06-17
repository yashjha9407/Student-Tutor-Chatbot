const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

loadEnv();

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "data", "knowledge.json");
const PUBLIC_DIR = path.join(__dirname, "public");
const UPLOAD_DIR = path.join(__dirname, "data", "uploads");
const PDF_EXTRACTOR = path.join(__dirname, "scripts", "extract_pdf_text.py");
const BUNDLED_PYTHON = "/Users/yashjha/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3";
const PYTHON_EXE = process.env.PYTHON_PATH || (fs.existsSync(BUNDLED_PYTHON) ? BUNDLED_PYTHON : "python3");

let knowledgeBase = loadKnowledgeBase();

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/status") {
      return sendJson(res, 200, {
        hasNotes: knowledgeBase.chunks.length > 0,
        title: knowledgeBase.title || "",
        totalChunks: knowledgeBase.chunks.length
      });
    }

    if (req.method === "GET") {
      return serveFile(req, res);
    }

    if (req.method === "POST" && req.url === "/api/notes") {
      const body = await readJson(req);
      const title = cleanText(body.title || "Study Notes");
      const notes = cleanText(body.notes || "");

      if (!notes || notes.length < 20) {
        return sendJson(res, 400, { error: "Please add longer notes first." });
      }

      const chunks = makeChunks(notes, title);
      knowledgeBase = {
        title,
        originalNotes: notes,
        chunks,
        updatedAt: new Date().toISOString()
      };
      saveKnowledgeBase(knowledgeBase);

      return sendJson(res, 200, {
        message: "Notes saved successfully.",
        totalChunks: chunks.length
      });
    }

    if (req.method === "POST" && req.url === "/api/upload") {
      const body = await readJson(req);
      const fileName = cleanFileName(body.fileName || "uploaded-notes.pdf");
      const fileData = body.fileData || "";

      if (!fileName.toLowerCase().endsWith(".pdf")) {
        return sendJson(res, 400, { error: "Only PDF upload is supported on this route." });
      }

      if (!fileData) {
        return sendJson(res, 400, { error: "PDF file data is missing." });
      }

      const pdfText = extractPdfText(fileName, fileData);
      const notes = cleanText(pdfText);

      if (!notes || notes.length < 20) {
        return sendJson(res, 400, { error: "Could not extract readable text from this PDF." });
      }

      const chunks = makeChunks(notes, fileName);
      knowledgeBase = {
        title: fileName,
        originalNotes: notes,
        chunks,
        updatedAt: new Date().toISOString()
      };
      saveKnowledgeBase(knowledgeBase);

      return sendJson(res, 200, {
        message: "PDF notes saved successfully.",
        totalChunks: chunks.length
      });
    }

    if (req.method === "POST" && req.url === "/api/image") {
      const body = await readJson(req);
      const fileName = cleanFileName(body.fileName || "uploaded-notes.jpg");
      const fileType = body.fileType || getImageMimeType(fileName);
      const fileData = body.fileData || "";

      if (!isSupportedImage(fileName, fileType)) {
        return sendJson(res, 400, { error: "Please upload a JPG or PNG image." });
      }

      if (!fileData) {
        return sendJson(res, 400, { error: "Image file data is missing." });
      }

      const imageText = await extractImageText(fileName, fileType, fileData);
      const notes = cleanText(imageText);

      if (!notes || notes.length < 10) {
        return sendJson(res, 400, { error: "Could not extract readable text from this image." });
      }

      const savedNotes = saveNotesAsKnowledge(fileName, notes);

      return sendJson(res, 200, {
        message: "Image notes saved successfully.",
        totalChunks: savedNotes.chunks.length
      });
    }

    if (req.method === "POST" && req.url === "/api/chat") {
      const body = await readJson(req);
      const question = cleanText(body.question || "");

      if (!question) {
        return sendJson(res, 400, { error: "Please ask a question." });
      }

      const matches = findRelevantChunks(question, knowledgeBase.chunks, 4);
      const answer = await askGemini(question, matches);

      return sendJson(res, 200, {
        answer,
        sources: matches.map((chunk) => ({
          title: chunk.title,
          chunkNumber: chunk.chunkNumber,
          preview: chunk.text.slice(0, 180)
        }))
      });
    }

    if (req.method === "POST" && req.url === "/api/quiz") {
      if (knowledgeBase.chunks.length === 0) {
        return sendJson(res, 400, { error: "Please add notes before generating a quiz." });
      }

      const selectedChunks = knowledgeBase.chunks.slice(0, 6);
      const answer = await askGemini(
        "Create a short quiz of 5 questions from these notes. Include answers after the questions.",
        selectedChunks
      );

      return sendJson(res, 200, { answer });
    }

    return sendJson(res, 404, { error: "Route not found." });
  } catch (error) {
    return sendJson(res, 500, {
      error: "Something went wrong.",
      details: error.message
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`All Subject RAG Study Tutor running at http://localhost:${PORT}`);
});

function loadEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, "utf8").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const equalIndex = trimmed.indexOf("=");
    if (equalIndex === -1) continue;

    const key = trimmed.slice(0, equalIndex).trim();
    const value = trimmed.slice(equalIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function loadKnowledgeBase() {
  if (!fs.existsSync(DATA_FILE)) {
    return { title: "", originalNotes: "", chunks: [], updatedAt: "" };
  }

  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function saveKnowledgeBase(data) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function saveNotesAsKnowledge(title, notes) {
  const chunks = makeChunks(notes, title);
  knowledgeBase = {
    title,
    originalNotes: notes,
    chunks,
    updatedAt: new Date().toISOString()
  };
  saveKnowledgeBase(knowledgeBase);
  return knowledgeBase;
}

function serveFile(req, res) {
  const requestedPath = req.url === "/" ? "/index.html" : req.url;
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath)) {
    return sendJson(res, 404, { error: "File not found." });
  }

  const ext = path.extname(filePath);
  const types = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript"
  };

  res.writeHead(200, { "Content-Type": types[ext] || "text/plain" });
  fs.createReadStream(filePath).pipe(res);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = "";

    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 15_000_000) {
        reject(new Error("Request is too large."));
      }
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function cleanText(text) {
  return String(text).replace(/\s+/g, " ").trim();
}

function cleanFileName(fileName) {
  return path.basename(String(fileName)).replace(/[^a-zA-Z0-9._-]/g, "_");
}

function isSupportedImage(fileName, fileType) {
  const name = fileName.toLowerCase();
  return fileType === "image/jpeg" ||
    fileType === "image/png" ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png");
}

function getImageMimeType(fileName) {
  const name = fileName.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  return "image/jpeg";
}

async function extractImageText(fileName, fileType, fileData) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";

  if (!apiKey || apiKey === "put_your_gemini_api_key_here") {
    throw new Error("Please add Gemini API key before uploading image notes.");
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const imagePath = path.join(UPLOAD_DIR, `${Date.now()}-${fileName}`);
  fs.writeFileSync(imagePath, Buffer.from(fileData, "base64"));

  const prompt = [
    "Extract all readable study notes text from this image.",
    "Keep headings, formulas, bullet points, and important details.",
    "If the image has a diagram, briefly explain the labels and meaning.",
    "Return only clean notes text."
  ].join(" ");

  const data = await callGeminiGenerateContent(model, apiKey, [
    {
      inline_data: {
        mime_type: fileType,
        data: fileData
      }
    },
    { text: prompt }
  ], 1200);

  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

function extractPdfText(fileName, fileData) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const pdfPath = path.join(UPLOAD_DIR, `${Date.now()}-${fileName}`);
  fs.writeFileSync(pdfPath, Buffer.from(fileData, "base64"));

  const result = spawnSync(PYTHON_EXE, [PDF_EXTRACTOR, pdfPath], {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024
  });

  if (result.error) {
    throw new Error(`PDF extractor failed: ${result.error.message}`);
  }

  if (result.status !== 0) {
    throw new Error(result.stderr || "PDF text extraction failed.");
  }

  return result.stdout;
}

function makeChunks(text, title) {
  const words = text.split(" ");
  const chunkSize = 130;
  const overlap = 30;
  const chunks = [];

  for (let start = 0; start < words.length; start += chunkSize - overlap) {
    const chunkWords = words.slice(start, start + chunkSize);
    if (chunkWords.length < 15) continue;

    chunks.push({
      id: `${Date.now()}-${chunks.length + 1}`,
      title,
      chunkNumber: chunks.length + 1,
      text: chunkWords.join(" ")
    });
  }

  return chunks;
}

function findRelevantChunks(question, chunks, limit) {
  const questionWords = getImportantWords(question);

  return chunks
    .map((chunk) => {
      const chunkWords = getImportantWords(chunk.text);
      let score = 0;

      for (const word of questionWords) {
        if (chunkWords.includes(word)) {
          score += 1;
        }
      }

      return { ...chunk, score };
    })
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

function getImportantWords(text) {
  const stopWords = new Set([
    "the", "is", "are", "a", "an", "and", "or", "to", "of", "in", "on",
    "for", "with", "what", "why", "how", "ka", "ke", "ki", "hai", "kya"
  ]);

  return cleanText(text)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(" ")
    .filter((word) => word.length > 2 && !stopWords.has(word));
}

async function askGemini(question, chunks) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";

  if (!apiKey || apiKey === "put_your_gemini_api_key_here") {
    return makeOfflineAnswer(question, chunks);
  }

  const context = chunks
    .map((chunk) => `Source ${chunk.chunkNumber}:\n${chunk.text}`)
    .join("\n\n");

  const prompt = `
You are a friendly all-subject study tutor for a school or college student.
You can help with Maths, Science, English, Social Science, Computer, DSA, and general study doubts.
Use the given notes as the first source when they are relevant.
If the notes are not relevant or are missing, answer using your general knowledge and clearly mention that the answer is not from the saved notes.
Always answer in clear, simple English only.
Do not answer in Hindi, Hinglish, or Roman Hindi unless the student specifically asks for it.
Keep the answer clear, student-like, and easy to understand.
If notes were used, mention source chunk numbers at the end.

Notes:
${context}

Question:
${question}
`;

  const data = await callGeminiGenerateContent(model, apiKey, [
    { text: prompt }
  ], 900);

  return data.candidates?.[0]?.content?.parts?.[0]?.text || "No answer received from Gemini.";
}

async function callGeminiGenerateContent(model, apiKey, parts, maxOutputTokens) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [
        {
          parts
        }
      ],
      generationConfig: {
        maxOutputTokens
      }
    })
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Gemini API request failed.");
  }

  return data;
}

function makeOfflineAnswer(question, chunks) {
  const context = chunks.map((chunk) => chunk.text).join(" ");

  return [
    "Gemini API key is not added yet, so I am showing an offline demo answer.",
    "",
    `Question: ${question}`,
    "",
    chunks.length > 0 ? "Relevant context found from saved notes:" : "No relevant context was found in the saved notes for this question.",
    chunks.length > 0 ? context.slice(0, 700) : "After adding the API key, I will also be able to answer general study questions.",
    "",
    "After adding the API key, this context will be sent to Gemini for a proper tutor-style answer."
  ].join("\n");
}
