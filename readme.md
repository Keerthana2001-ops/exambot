# 🎓 ExamBot — Academic Exam Prep Quiz Bot

> A fully local, AI-powered exam preparation chatbot built with **FastAPI** + **Llama (via Ollama)**. No internet required. No API costs. Runs entirely on your machine.

---

<!-- SCREENSHOT: Add a screenshot of the home/setup screen here -->
<!-- To add: save your screenshot as docs/screenshots/home.png and update the path below -->
<!-- ![Home Screen](docs/screenshots/home.png) -->

## 📋 Table of Contents

- [Features](#-features)
- [Screenshots](#-screenshots)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Installation](#-installation)
- [Running the App](#-running-the-app)
- [How to Use](#-how-to-use)
- [API Reference](#-api-reference)
- [Configuration](#-configuration)
- [Troubleshooting](#-troubleshooting)
- [Roadmap](#-roadmap)

---

## ✨ Features

- 🧠 **AI-powered quiz generation** using local Llama model via Ollama
- 📝 **Three question types** — Multiple Choice, True/False, Short Answer
- 🎯 **Three difficulty levels** — Easy, Medium, Hard
- 💯 **Intelligent grading** — partial credit for short answers (0–100 score)
- 💡 **On-demand hints** — guided hints without revealing the answer
- 📖 **Full explanations** — detailed educational explanation after each question
- 📊 **Score tracking** — live progress bar and per-question results breakdown
- 🔁 **Retry mode** — retake the same quiz or start fresh
- 🦙 **100% offline** — no API key needed, no internet required after setup
- 12 built-in subjects covering core academic disciplines

---

## 📸 Screenshots

> Add your screenshots to the `docs/screenshots/` folder and uncomment the lines below.

### Setup Screen
<!-- ![Home Screen](docs/screenshots/setup.png) -->
*Configure subject, topic, difficulty, question type and number of questions.*
![Home Screen](docs/screenshots/setup.png)
### Multiple Choice Question
<!-- ![Multiple Choice](docs/screenshots/multiple_choice.png) -->
*Clean A/B/C/D option buttons with instant colour feedback.*
!-- ![Multiple Choice](docs/screenshots/multiple_choice.png)
### True / False Question
<!-- ![True False](docs/screenshots/true_false.png) -->
*Large True/False buttons with green/red result highlighting.*
![True False](docs/screenshots/true_false.png)
### Feedback & Explanation
<!-- ![Feedback](docs/screenshots/feedback.png) -->
*Correct/Incorrect verdict, constructive feedback, and full explanation.*
![Feedback](docs/screenshots/feedback.png)
### Results Screen
<!-- ![Results](docs/screenshots/results.png) -->
*Final score, percentage, grade label, and per-question breakdown.*
![Results](docs/screenshots/results.png)
---

> **How to add screenshots:**
> 1. Create a folder: `quiz_bot/docs/screenshots/`
> 2. Take screenshots while using the app (Windows: `Win + Shift + S`)
> 3. Save them as `home.png`, `multiple_choice.png`, etc.
> 4. Remove the `<!--` and `-->` comment tags around the `![...]` lines above

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.10+, FastAPI, Uvicorn |
| AI Engine | Llama 3 via Ollama (local LLM) |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Templating | Jinja2 |
| HTTP Client | httpx (async) |
| Data Validation | Pydantic v2 |

---

## 📁 Project Structure

```
quiz_bot/
├── main.py                  # FastAPI app — all routes, Ollama integration, JSON parsing
├── requirement.txt          # Python dependencies
├── README.md                # This file
│
├── templates/
│   └── index.html           # Main UI (Jinja2 template)
│
├── static/
│   ├── css/
│   │   └── style.css        # Full UI stylesheet
│   └── js/
│       └── app.js           # Quiz logic, state management, API calls
│
└── docs/
    └── screenshots/         # Add your screenshots here
        ├── setup.png
        ├── multiple_choice.png
        ├── true_false.png
        ├── feedback.png
        └── results.png
```

---

## 📦 Prerequisites

Before running ExamBot, make sure you have:

| Requirement | Version | Check |
|-------------|---------|-------|
| Python | 3.10+ | `python --version` |
| Ollama | Latest | `ollama --version` |
| Llama model | Any | `ollama list` |

### Install Ollama
Download from: **https://ollama.com/download**

### Pull a Llama model (first time only)
```powershell
ollama pull llama3
```
> This downloads the model (~4GB). Only needed once.

---

## 🚀 Installation

### 1. Navigate to the project folder
```powershell
cd quiz_bot
```

### 2. Create a virtual environment
```powershell
python -m venv venv
```

### 3. Activate the virtual environment
```powershell
# Windows PowerShell
venv\Scripts\Activate.ps1

# Mac / Linux
source venv/bin/activate
```

> If you get a permissions error on Windows, run:
> ```powershell
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```

### 4. Install dependencies
```powershell
pip install -r requirement.txt
```

---

## ▶️ Running the App

### Step 1 — Make sure Ollama is running
Ollama usually starts automatically. If not, open a separate terminal and run:
```powershell
ollama serve
```
> If you see "address already in use" — Ollama is already running. ✅

### Step 2 — Start ExamBot
```powershell
python main.py
```

You'll see:
```
==================================================
  🎓 Academic Quiz Bot is RUNNING!
  🦙 Ollama model : llama3
  👉 Open link    : http://localhost:8000
  📌 Or copy      : http://localhost:8000
==================================================
```

### Step 3 — Open in browser
Open **Chrome, Firefox, or Edge** and go to:
```
http://localhost:8000
```
> ⚠️ Do NOT use the VS Code built-in browser — use a real browser.

### Stop the server
Press `Ctrl + C` in the terminal.

---

## 🎮 How to Use

1. **Select a subject** from the dropdown (Mathematics, Biology, History, etc.)
2. **Enter a topic** — e.g. "Quadratic Equations", "World War II", "Cell Division"
3. **Choose difficulty** — Easy, Medium, or Hard
4. **Choose question type** — Multiple Choice, True/False, or Short Answer
5. **Set number of questions** — 1 to 20 (5 recommended for best speed)
6. **Click "Generate Quiz"** — Llama generates your questions locally
7. **Answer each question** — click options or type your answer
8. **Use hints** if stuck — click "💡 Get a hint"
9. **View explanations** — click "Full Explanation" after answering
10. **See your results** — final score, grade, and per-question breakdown

### Scoring
| Score | Grade |
|-------|-------|
| 90–100% | Excellent! |
| 80–89% | Great work! |
| 70–79% | Good job! |
| 60–69% | Keep studying! |
| Below 60% | More practice needed |

---

## 🔌 API Reference

All endpoints are available at `http://localhost:8000`

### `GET /`
Serves the main quiz UI.

### `GET /api/health`
Check Ollama connectivity and active model.
```json
{
  "status": "ok",
  "active_model": "llama3",
  "available_models": ["llama3", "mistral"]
}
```

### `GET /api/subjects`
Returns all subjects, difficulties, and question types.

### `POST /api/generate-quiz`
Generate a quiz.
```json
{
  "subject": "Biology",
  "topic": "Cell Division",
  "difficulty": "Medium",
  "question_type": "Multiple Choice",
  "num_questions": 5
}
```

### `POST /api/grade-answer`
Grade a short answer with partial credit.
```json
{
  "question": "What is mitosis?",
  "correct_answer": "Cell division producing two identical daughter cells",
  "user_answer": "When a cell splits into two",
  "question_type": "Short Answer",
  "subject": "Biology"
}
```

### `POST /api/hint`
Get a hint for the current question.

### `POST /api/explain`
Get a full explanation of the correct answer.

---

## ⚙️ Configuration

Edit `main.py` to customise:

### Change the Llama model
```python
PREFERRED_MODELS = ["llama3", "llama3.2", "mistral", "gemma"]
```
ExamBot auto-detects the first available model from this list.

### Add more subjects
```python
SUBJECTS = [
    "Mathematics", "Physics", "Chemistry", ...
    "Your Custom Subject",   # ← add here
]
```

### Adjust question generation
```python
"options": {
    "temperature": 0.2,   # lower = more consistent, higher = more creative
    "num_predict": 8192,  # max tokens — increase if questions get cut off
}
```

---

## 🔧 Troubleshooting

| Problem | Solution |
|---------|----------|
| `Cannot connect to Ollama` | Run `ollama serve` in a separate terminal |
| `No module named 'fastapi'` | Activate venv: `venv\Scripts\Activate.ps1` |
| `requirement.txt not found` | Check spelling — file is `requirement.txt` (no 's') |
| Buttons not clickable | Open in Chrome/Firefox, not VS Code browser |
| Quiz only shows 1 question | Keep questions ≤ 5 for best reliability |
| JSON parse error | Llama response was cut off — reduce `num_questions` |
| `proxies` TypeError | Run `pip install --upgrade anthropic httpx` |
| Port 8000 already in use | Another instance is running — close it first |

---

## 🗺 Roadmap

- [ ] PDF upload — quiz from your own notes
- [ ] User accounts & score history (SQLite)
- [ ] Timed quiz mode with countdown
- [ ] Flashcard mode
- [ ] Export results as PDF report
- [ ] Dark mode
- [ ] Mobile app (Flutter)

---

## 📄 License

MIT License — free to use, modify, and distribute.

---

## 🙌 Acknowledgements

- [Ollama](https://ollama.com) — local LLM runtime
- [FastAPI](https://fastapi.tiangolo.com) — Python web framework
- [Meta Llama](https://llama.meta.com) — open-source language model

---

*Built with ❤️ for students everywhere.*