# All Subject Study Tutor Chatbot

All Subject Study Tutor is a simple RAG based chatbot made for students. It can answer questions from any subject and can also use uploaded study material like text files, PDFs, and images.

The chatbot is designed like a clean chat app. A student can attach notes using the plus button, ask a question, and get an easy-to-understand answer in English.

## Project Idea

Students often have notes, PDFs, screenshots, and handwritten study material, but finding the exact answer from them takes time. This project solves that problem by letting the student ask questions directly.

The chatbot first searches the uploaded study material and then sends the useful parts to Gemini for generating a better answer.

## Features

- Ask questions from any subject
- Upload `.txt`, `.md`, `.csv`, `.pdf`, `.jpg`, `.jpeg`, and `.png` files
- Extract text from PDF notes
- Extract text from image notes using Gemini
- Answer in simple English
- Show source chunks used for the answer
- Generate a short quiz from uploaded notes
- Clean chat-style user interface

## How RAG Works in This Project

RAG means Retrieval Augmented Generation.

In this project:

1. The student uploads notes or asks a question.
2. The app converts uploaded study material into text.
3. The text is divided into small chunks.
4. When a question is asked, the app searches the most relevant chunks.
5. The selected chunks and question are sent to Gemini.
6. Gemini generates a final answer using that context.

This helps the chatbot answer from the student's own study material instead of only giving a general answer.

## Tech Stack

- HTML
- CSS
- JavaScript
- Node.js
- Gemini API
- Python helper for PDF text extraction
- File based storage

## Supported File Types

The attach button supports:

```txt
.txt
.md
.csv
.pdf
.jpg
.jpeg
.png
```

## How to Run

Install the PDF helper dependency:

```bash
python3 -m pip install pypdf
```

Start the server:

```bash
node server.js
```

Open the app:

```txt
http://localhost:3000
```

## Environment Setup

This project uses environment variables from a `.env` file.

Use `.env.example` as a reference and keep your real `.env` file private.

The `.env` file is ignored by Git so the API key is not uploaded to GitHub.

## How to Use

1. Open the app in the browser.
2. Click the plus button to attach notes.
3. Ask a question in the input box.
4. The app shows `Searching your study material...` while it works.
5. The answer appears with source chunks if notes were used.
6. Click `Quiz` to generate questions from uploaded notes.

## Example Questions

```txt
What is photosynthesis?
Explain fractions with an example.
What is an algorithm?
Make a quiz from my notes.
Summarize this uploaded PDF.
```

## Folder Structure

```txt
.
├── public
│   ├── index.html
│   ├── style.css
│   └── script.js
├── scripts
│   └── extract_pdf_text.py
├── server.js
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## What I Learned

While making this project, I learned:

- How frontend and backend work together
- How to connect a chatbot with Gemini API
- How uploaded notes can be converted into searchable chunks
- How basic RAG works
- How PDF and image notes can be used in a chatbot

## Future Improvements

- Better search using embeddings
- Vector database support
- User login
- Chat history
- Multiple subject folders
- Better PDF page-wise source citations

## Short Explanation

This is an all-subject study tutor chatbot. It uses a basic RAG approach where uploaded notes are converted into chunks, relevant chunks are retrieved based on the question, and Gemini generates an answer using that context. It is useful for students because they can ask questions from their own notes, PDFs, and images.
