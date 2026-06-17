const statusText = document.querySelector("#statusText");
const messages = document.querySelector("#messages");
const chatForm = document.querySelector("#chatForm");
const questionInput = document.querySelector("#questionInput");
const quizBtn = document.querySelector("#quizBtn");
const attachBtn = document.querySelector("#attachBtn");
const fileInput = document.querySelector("#fileInput");

loadStatus();

attachBtn.addEventListener("click", () => {
  fileInput.click();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;

  statusText.textContent = "Preparing your study material...";

  try {
    const result = await uploadFile(file);

    if (result.error) {
      statusText.textContent = result.error;
      return;
    }

    statusText.textContent = `${file.name} attached. ${result.totalChunks} chunks ready.`;
    addMessage(`Attached notes file: ${file.name}`, "bot");
  } catch {
    statusText.textContent = "Could not read this file. Please attach text, PDF, JPG, or PNG.";
  }
});

async function uploadFile(file) {
  const name = file.name.toLowerCase();

  if (file.type === "application/pdf" || name.endsWith(".pdf")) {
    return uploadBinaryFile(file, "/api/upload");
  }

  if (file.type.startsWith("image/") || name.endsWith(".jpg") || name.endsWith(".jpeg") || name.endsWith(".png")) {
    return uploadBinaryFile(file, "/api/image");
  }

  return uploadTextFile(file);
}

async function uploadTextFile(file) {
  const notes = await file.text();
  return postJson("/api/notes", {
    title: file.name,
    notes
  });
}

async function uploadBinaryFile(file, url) {
  const buffer = await file.arrayBuffer();
  return postJson(url, {
    fileName: file.name,
    fileType: file.type,
    fileData: arrayBufferToBase64(buffer)
  });
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const question = questionInput.value.trim();
  if (!question) return;

  addMessage(question, "user");
  questionInput.value = "";

  const loading = addMessage("Searching your study material...", "bot");

  const result = await postJson("/api/chat", { question });
  loading.remove();

  if (result.error) {
    addMessage(result.error, "bot");
    return;
  }

  addMessage(result.answer, "bot", result.sources);
});

quizBtn.addEventListener("click", async () => {
  const loading = addMessage("Building a quiz from your notes...", "bot");
  const result = await postJson("/api/quiz", {});
  loading.remove();

  if (result.error) {
    addMessage(result.error, "bot");
    return;
  }

  addMessage(result.answer, "bot");
});

async function loadStatus() {
  const response = await fetch("/api/status");
  const result = await response.json();

  if (result.hasNotes) {
    statusText.textContent = `${result.title} loaded. ${result.totalChunks} chunks ready.`;
  }
}

async function postJson(url, data) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    return await response.json();
  } catch {
    return { error: "Server is not responding." };
  }
}

function addMessage(text, type, sources = []) {
  removeEmptyState();

  const message = document.createElement("div");
  message.className = `message ${type}`;
  message.textContent = text;

  if (sources.length > 0) {
    const sourceBox = document.createElement("div");
    sourceBox.className = "sources";

    for (const source of sources) {
      const sourceItem = document.createElement("div");
      sourceItem.className = "source";
      sourceItem.textContent = `Chunk ${source.chunkNumber}: ${source.preview}...`;
      sourceBox.appendChild(sourceItem);
    }

    message.appendChild(sourceBox);
  }

  messages.appendChild(message);
  messages.scrollTop = messages.scrollHeight;
  return message;
}

function removeEmptyState() {
  const emptyState = document.querySelector(".empty-state");
  if (emptyState) {
    emptyState.remove();
  }
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";

  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary);
}
