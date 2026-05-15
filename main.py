"""
Academic Exam Prep Quiz Bot
FastAPI backend powered by local Llama via Ollama
"""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from fastapi.requests import Request
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
import httpx
import json
import re

# ── App setup ─────────────────────────────────────────────────────────────────
app = FastAPI(title="Academic Quiz Bot", version="2.0.0")
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# ── Ollama config ─────────────────────────────────────────────────────────────
OLLAMA_CHAT      = "http://localhost:11434/api/chat"
PREFERRED_MODELS = ["llama3", "llama3.2", "llama3.1", "llama3:8b", "llama2", "llama2:13b"]
OLLAMA_MODEL     = None


async def detect_model() -> str:
    try:
        async with httpx.AsyncClient(timeout=5) as c:
            r = await c.get("http://localhost:11434/api/tags")
            if r.status_code == 200:
                available = [m["name"] for m in r.json().get("models", [])]
                for pref in PREFERRED_MODELS:
                    for avail in available:
                        if avail.startswith(pref):
                            return avail
                if available:
                    return available[0]
    except Exception:
        pass
    return "llama3"


async def ollama_generate(prompt: str, system: str = "", timeout: int = 180) -> str:
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    payload = {
        "model": OLLAMA_MODEL,
        "messages": messages,
        "stream": False,
        "options": {
            "temperature": 0.2,
            "num_predict": 8192,   # ← high token limit so JSON never gets cut off
        },
    }

    async with httpx.AsyncClient(timeout=timeout) as c:
        try:
            r = await c.post(OLLAMA_CHAT, json=payload)
            r.raise_for_status()
            return r.json()["message"]["content"].strip()
        except httpx.ConnectError:
            raise HTTPException(503, "Cannot connect to Ollama. Run: ollama serve")
        except httpx.TimeoutException:
            raise HTTPException(504, "Ollama timed out. Try fewer questions.")
        except Exception as e:
            raise HTTPException(500, f"Ollama error: {e}")



def split_options_string(s: str) -> list:
    """Split 'A) Foo B) Bar C) Baz D) Qux' into 4 separate option strings."""
    parts = re.split(r'(?<![A-Z])(?=[A-D]\))', s.strip())
    result = [p.strip() for p in parts if p.strip()]
    return result if len(result) >= 2 else [s]


def normalize_question(q: dict) -> dict:
    """Ensure MC options is always a proper list of 4 strings."""
    options = q.get("options", [])
    if isinstance(options, str):
        options = split_options_string(options)
    elif isinstance(options, list) and len(options) == 1:
        options = split_options_string(str(options[0]))
    elif isinstance(options, list):
        labels = ["A)", "B)", "C)", "D)"]
        fixed = []
        for i, opt in enumerate(options[:4]):
            opt = str(opt).strip()
            if not re.match(r'^[A-D]\)', opt) and i < len(labels):
                opt = f"{labels[i]} {opt}"
            fixed.append(opt)
        options = fixed
    q["options"] = options
    return q


def repair_json_array(raw: str) -> list:
    """
    Robustly extract a JSON array from model output even if it is truncated.
    Strategy:
      1. Strip markdown fences
      2. Try direct parse
      3. Find the [...] block
      4. If still broken, repair by removing the last incomplete object and closing the array
    """
    # 1. Strip fences
    raw = re.sub(r"```(?:json)?", "", raw).replace("```", "").strip()

    # 2. Direct parse
    try:
        result = json.loads(raw)
        if isinstance(result, list):
            return [normalize_question(q) for q in result]
    except json.JSONDecodeError:
        pass

    # 3. Find first '[' and try from there
    start = raw.find("[")
    if start == -1:
        raise ValueError("No JSON array found in model output.")
    raw = raw[start:]

    try:
        result2 = json.loads(raw)
        if isinstance(result2, list):
            return [normalize_question(q) for q in result2]
    except json.JSONDecodeError:
        pass

    # 4. Repair: strip trailing incomplete object, close the array
    #    Find all complete {...} objects inside the array
    objects = []
    depth = 0
    obj_start = None
    in_string = False
    escape_next = False

    for i, ch in enumerate(raw):
        if escape_next:
            escape_next = False
            continue
        if ch == "\\" and in_string:
            escape_next = True
            continue
        if ch == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if ch == "{":
            if depth == 0:
                obj_start = i
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0 and obj_start is not None:
                try:
                    obj = json.loads(raw[obj_start:i+1])
                    objects.append(normalize_question(obj))
                except json.JSONDecodeError:
                    pass
                obj_start = None

    if objects:
        return objects

    raise ValueError(f"Could not parse any questions from model output:\n{raw[:300]}")


# ── Catalogue ──────────────────────────────────────────────────────────────────
SUBJECTS = [
    "Mathematics", "Physics", "Chemistry", "Biology",
    "History", "Geography", "Literature", "Computer Science",
    "Economics", "Psychology", "Philosophy", "English Grammar",
]
DIFFICULTIES   = ["Easy", "Medium", "Hard"]
QUESTION_TYPES = ["Multiple Choice", "True / False", "Short Answer"]

# ── Models ─────────────────────────────────────────────────────────────────────
class QuizRequest(BaseModel):
    subject: str
    topic: str
    difficulty: str
    question_type: str
    num_questions: int = 5

class AnswerRequest(BaseModel):
    question: str
    correct_answer: str
    user_answer: str
    question_type: str
    subject: str

class HintRequest(BaseModel):
    question: str
    subject: str
    topic: str

class ExplainRequest(BaseModel):
    question: str
    correct_answer: str
    subject: str

# ── Prompts ────────────────────────────────────────────────────────────────────
QUIZ_SYSTEM_PROMPT = """You are an academic quiz generator. Output ONLY a valid JSON array, nothing else.

For MULTIPLE CHOICE each item:
{"question":"...","options":["A) ...","B) ...","C) ...","D) ..."],"correct_answer":"A","explanation":"..."}

For TRUE/FALSE each item:
{"question":"...","correct_answer":"True","explanation":"..."}

For SHORT ANSWER each item:
{"question":"...","correct_answer":"key points expected","explanation":"..."}

Rules:
- Output ONLY the JSON array starting with [ and ending with ]
- No markdown, no prose, no explanation outside the JSON
- Make sure the JSON is complete and valid"""

GRADE_SYSTEM_PROMPT = """You are an academic grader. Output ONLY this JSON object:
{"is_correct":true,"score":85,"feedback":"Specific feedback.","encouragement":"Motivating sentence."}
- score is 0-100 (partial credit for short answers, 0 or 100 for MC/TF)
- No markdown, no extra text"""

# ── Startup ────────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def on_startup():
    global OLLAMA_MODEL
    OLLAMA_MODEL = await detect_model()
    url = "http://localhost:8000"
    print("\n" + "=" * 52)
    print("  🎓 Academic Quiz Bot is RUNNING!")
    print(f"  🦙 Ollama model : {OLLAMA_MODEL}")
    print(f"  👉 Open link    : \033]8;;{url}\033\\{url}\033]8;;\033\\")
    print(f"  📌 Or copy      : {url}")
    print("=" * 52 + "\n")

# ── Routes ─────────────────────────────────────────────────────────────────────
@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {
        "request": request,
        "subjects": SUBJECTS,
        "difficulties": DIFFICULTIES,
        "question_types": QUESTION_TYPES,
    })

@app.get("/api/subjects")
async def get_subjects():
    return {"subjects": SUBJECTS, "difficulties": DIFFICULTIES,
            "question_types": QUESTION_TYPES, "model": OLLAMA_MODEL}

@app.get("/api/health")
async def health():
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            r = await c.get("http://localhost:11434/api/tags")
            models = [m["name"] for m in r.json().get("models", [])]
            return {"status": "ok", "active_model": OLLAMA_MODEL, "available_models": models}
    except Exception as e:
        return {"status": "error", "detail": str(e)}

@app.post("/api/generate-quiz")
async def generate_quiz(req: QuizRequest):
    if not 1 <= req.num_questions <= 20:
        raise HTTPException(400, "num_questions must be 1–20")

    # Ask for fewer questions per call to avoid truncation (max 5 at a time)
    batch_size = min(req.num_questions, 5)
    batches    = []
    remaining  = req.num_questions

    type_map = {"Multiple Choice": "MULTIPLE CHOICE",
                "True / False": "TRUE/FALSE", "Short Answer": "SHORT ANSWER"}
    qtype_label = type_map.get(req.question_type, req.question_type)

    while remaining > 0:
        ask = min(remaining, batch_size)
        prompt = (
            f"Generate exactly {ask} {req.difficulty} {qtype_label} questions "
            f"about '{req.topic}' for {req.subject}. "
            f"Output ONLY a complete JSON array with exactly {ask} items."
        )
        raw = await ollama_generate(prompt, system=QUIZ_SYSTEM_PROMPT, timeout=180)
        try:
            batch = repair_json_array(raw)
            batches.extend(batch[:ask])
        except ValueError as e:
            if not batches:
                raise HTTPException(500, str(e))
            # partial success — return what we have
            break
        remaining -= ask

    return {"questions": batches, "subject": req.subject,
            "topic": req.topic, "difficulty": req.difficulty, "model": OLLAMA_MODEL}

@app.post("/api/grade-answer")
async def grade_answer(req: AnswerRequest):
    prompt = (
        f"Subject: {req.subject}\nQuestion: {req.question}\n"
        f"Correct answer: {req.correct_answer}\nStudent answer: {req.user_answer}\n"
        f"Question type: {req.question_type}\n\nGrade this. Output ONLY the JSON."
    )
    raw = await ollama_generate(prompt, system=GRADE_SYSTEM_PROMPT, timeout=60)
    try:
        result = repair_json_array(raw) if raw.strip().startswith("[") else json.loads(
            re.sub(r"```(?:json)?|```", "", raw).strip()
        )
        if isinstance(result, list):
            result = result[0]
        result.setdefault("score", 100 if result.get("is_correct") else 0)
        result.setdefault("feedback", "Answer evaluated.")
        result.setdefault("encouragement", "Keep going!")
        return result
    except Exception:
        score = 100 if req.user_answer.strip().lower() == req.correct_answer.strip().lower() else 0
        return {"is_correct": score == 100, "score": score,
                "feedback": "Answer checked.", "encouragement": "Keep going!"}

@app.post("/api/hint")
async def get_hint(req: HintRequest):
    prompt = (
        f"For a {req.subject} question about '{req.topic}':\n{req.question}\n\n"
        "Give a 2-3 sentence hint without revealing the answer."
    )
    return {"hint": await ollama_generate(prompt, timeout=60)}

@app.post("/api/explain")
async def explain_answer(req: ExplainRequest):
    prompt = (
        f"Subject: {req.subject}\nQuestion: {req.question}\n"
        f"Correct answer: {req.correct_answer}\n\n"
        "Give a clear 3-5 sentence explanation of why this is correct."
    )
    return {"explanation": await ollama_generate(prompt, timeout=60)}

# ── Entry point ────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)