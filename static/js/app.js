/* ── State ─────────────────────────────────────────────────── */
let state = {
  questions: [], current: 0, scores: [],
  subject: "", topic: "", difficulty: "", qtype: "",
  hintUsed: false, lastConfig: {},
};

/* ── Helpers ────────────────────────────────────────────────── */
const $ = id => document.getElementById(id);

// Always use inline display so hiding works with OR without stylesheet
function show(id) {
  const el = $(id); if (!el) return;
  el.style.display = "";
  el.classList.remove("hidden");
}
function hide(id) {
  const el = $(id); if (!el) return;
  el.style.display = "none";
  el.classList.add("hidden");
}
function showOnly(id) {
  // Show one element, forcefully
  const el = $(id); if (!el) return;
  el.style.display = "block";
  el.style.removeProperty("display"); // let CSS take over after removing hidden
  el.classList.remove("hidden");
}

function showPanel(name) {
  ["setup-panel","loading-panel","quiz-panel","results-panel"].forEach(p => {
    const el = $(p);
    if (el) el.style.display = "none";
  });
  const target = $(name);
  if (target) target.style.display = "block";
}

function hideInputZones() {
  ["mc-options","tf-options","sa-options"].forEach(id => {
    const el = $(id);
    if (el) { el.style.display = "none"; el.classList.add("hidden"); }
  });
}

function showInputZone(id) {
  const el = $(id);
  if (!el) return;
  if (id === "mc-options") {
    el.style.display = "flex";
    el.style.flexDirection = "column";
  } else if (id === "tf-options") {
    el.style.display = "flex";
  } else if (id === "sa-options") {
    el.style.display = "flex";
    el.style.flexDirection = "column";
  } else {
    el.style.display = "block";
  }
}

function updateScoreBar() {
  const answered = state.scores.length;
  const total    = state.questions.length;
  const correct  = state.scores.filter(s => s.score >= 60).length;
  $("score-text").textContent = `Score: ${correct} / ${answered}`;
  $("progress-fill").style.width = total ? `${(answered / total) * 100}%` : "0%";
  $("score-display").style.display = answered > 0 ? "flex" : "none";
}

/* ── Start quiz ─────────────────────────────────────────────── */
async function startQuiz() {
  const subject = $("subject").value;
  const topic   = $("topic").value.trim();
  const diff    = $("difficulty").value;
  const qtype   = $("qtype").value;
  const num     = parseInt($("num").value, 10);

  if (!topic) { $("setup-error").textContent = "Please enter a topic or chapter."; return; }
  $("setup-error").textContent = "";

  state.lastConfig = { subject, topic, diff, qtype, num };
  Object.assign(state, { subject, topic, difficulty: diff, qtype, questions: [], scores: [], current: 0 });

  showPanel("loading-panel");
  $("loading-text").textContent = "Generating your quiz with Llama…";

  try {
    const res = await fetch("/api/generate-quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, topic, difficulty: diff, question_type: qtype, num_questions: num }),
    });
    if (!res.ok) { const err = await res.json(); throw new Error(err.detail || "Server error"); }
    const data = await res.json();
    state.questions = data.questions;
    updateScoreBar();
    renderQuestion();
    showPanel("quiz-panel");
  } catch (e) {
    showPanel("setup-panel");
    $("setup-error").textContent = "Error: " + e.message;
  }
}

/* ── Render question ────────────────────────────────────────── */
function renderQuestion() {
  const q     = state.questions[state.current];
  const total = state.questions.length;

  $("question-counter").textContent = `Question ${state.current + 1} of ${total}`;
  $("quiz-meta").textContent        = `${state.subject} · ${state.difficulty} · ${state.qtype}`;
  $("question-text").textContent    = q.question;

  // Reset feedback + hint
  const fc = $("feedback-card");
  if (fc) { fc.style.display = "none"; fc.classList.add("hidden"); }
  const hb = $("hint-box");
  if (hb) { hb.style.display = "none"; hb.classList.add("hidden"); }
  $("hint-btn").textContent = "💡 Get a hint";
  $("hint-btn").disabled    = false;
  const eb = $("explanation-block");
  if (eb) { eb.style.display = "none"; eb.classList.add("hidden"); }
  $("explanation-text").textContent = "";
  state.hintUsed = false;

  // ── Hide ALL input zones first ──
  hideInputZones();

  // ── Show only the correct one ──
  const type = state.qtype;

  if (type === "Multiple Choice") {
    $("mc-options").innerHTML = "";
    (q.options || []).forEach((opt, i) => {
      const labels = ["A","B","C","D"];
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-label">${labels[i]}</span><span>${opt.replace(/^[A-D]\)\s*/,"")}</span>`;
      btn.onclick = () => submitMCAnswer(labels[i], btn);
      $("mc-options").appendChild(btn);
    });
    showInputZone("mc-options");

  } else if (type === "True / False") {
    const tfDiv = $("tf-options");
    tfDiv.innerHTML = "";
    tfDiv.style.display = "grid";
    tfDiv.style.gridTemplateColumns = "1fr 1fr";
    tfDiv.style.gap = "12px";
    tfDiv.style.pointerEvents = "auto";

    ["True", "False"].forEach(val => {
      const btn = document.createElement("button");
      btn.textContent = val;
      // Full inline styling — no class dependency
      Object.assign(btn.style, {
        padding: "16px",
        fontSize: "16px",
        fontWeight: "600",
        border: "1.5px solid #E5E7EB",
        borderRadius: "8px",
        background: "#fff",
        color: "#1F2937",
        cursor: "pointer",
        fontFamily: "inherit",
        pointerEvents: "auto",
        userSelect: "none",
        width: "100%",
      });
      btn.addEventListener("click", function() {
        submitAnswer(val);
      });
      tfDiv.appendChild(btn);
    });

  } else {
    $("sa-input").value = "";
    const saBtn = document.querySelector("#sa-options .btn-primary");
    if (saBtn) saBtn.disabled = false;
    $("sa-input").disabled = false;
    showInputZone("sa-options");
  }
}

/* ── Submit MC ──────────────────────────────────────────────── */
async function submitMCAnswer(chosen, clickedBtn) {
  document.querySelectorAll(".option-btn").forEach(b => b.disabled = true);
  const q       = state.questions[state.current];
  const correct = q.correct_answer.trim().toUpperCase();
  const chosenU = chosen.toUpperCase();

  clickedBtn.classList.add(chosenU === correct ? "correct" : "wrong");
  if (chosenU !== correct) {
    document.querySelectorAll(".option-btn").forEach((b, i) => {
      if (["A","B","C","D"][i] === correct) b.classList.add("correct");
    });
  }

  const score = chosenU === correct ? 100 : 0;
  state.scores.push({ score, correct: score === 100 });
  updateScoreBar();
  await showFeedback(q.question, q.correct_answer, chosen, score, q.explanation);
}

/* ── Submit T/F ─────────────────────────────────────────────── */
async function submitAnswer(chosen) {
  const q        = state.questions[state.current];
  const correct  = String(q.correct_answer).toLowerCase();   // fix: boolean → string
  const chosenLC = String(chosen).toLowerCase();
  const isRight  = chosenLC === correct;
  const score    = isRight ? 100 : 0;

  // Colour and disable all TF buttons
  document.querySelectorAll(".tf-btn").forEach(b => {
    b.disabled = true;
    b.style.cursor = "default";
    const bVal = b.textContent.trim().toLowerCase();
    if (bVal === chosenLC) {
      b.style.background  = isRight ? "#DCFCE7" : "#FEE2E2";
      b.style.color       = isRight ? "#16A34A" : "#DC2626";
      b.style.borderColor = isRight ? "#16A34A" : "#DC2626";
      b.style.fontWeight  = "700";
    }
    if (!isRight && bVal === correct) {
      b.style.background  = "#DCFCE7";
      b.style.color       = "#16A34A";
      b.style.borderColor = "#16A34A";
      b.style.fontWeight  = "700";
    }
  });

  state.scores.push({ score, correct: isRight });
  updateScoreBar();

  // Show feedback card
  const fc = $("feedback-card");
  fc.style.display = "block";
  fc.classList.remove("hidden");

  $("feedback-header").className   = "feedback-header " + (isRight ? "correct" : "wrong");
  $("feedback-header").textContent = isRight ? "✅ Correct!" : "❌ Incorrect";
  $("feedback-text").textContent   = isRight
    ? "Great job! That's the right answer."
    : "The correct answer was: " + q.correct_answer;
  $("encouragement-text").textContent = isRight ? "Keep it up!" : "Review the explanation below.";
  $("explanation-text").textContent   = q.explanation || "";
  $("next-btn").textContent = state.current < state.questions.length - 1 ? "Next Question ›" : "See Results";
}

/* ── Submit short answer ────────────────────────────────────── */
async function submitShortAnswer() {
  const answer = $("sa-input").value.trim();
  if (!answer) return;
  $("sa-input").disabled = true;
  const saBtn = document.querySelector("#sa-options .btn-primary");
  if (saBtn) saBtn.disabled = true;

  const fc = $("feedback-card");
  fc.style.display = "block"; fc.classList.remove("hidden");
  $("feedback-header").textContent = "Grading…";
  $("feedback-header").className   = "feedback-header";
  $("feedback-text").textContent   = "";
  $("encouragement-text").textContent = "";

  const q = state.questions[state.current];
  try {
    const res = await fetch("/api/grade-answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q.question, correct_answer: q.correct_answer,
        user_answer: answer, question_type: state.qtype, subject: state.subject }),
    });
    const data = await res.json();
    const score = data.score || 0;
    state.scores.push({ score, correct: score >= 60 });
    updateScoreBar();
    renderFeedbackUI(score, data.feedback, data.encouragement, q.explanation);
  } catch {
    state.scores.push({ score: 0, correct: false });
    updateScoreBar();
    renderFeedbackUI(0, "Could not grade answer.", "", q.explanation);
  }
}

/* ── Show feedback (MC/TF) ──────────────────────────────────── */
async function showFeedback(question, correctAns, userAns, score, localExplanation) {
  const fc = $("feedback-card");
  fc.style.display = "block"; fc.classList.remove("hidden");
  $("feedback-header").textContent = score === 100 ? "✅ Correct!" : "❌ Incorrect";
  $("feedback-header").className   = `feedback-header ${score === 100 ? "correct" : "wrong"}`;
  $("feedback-text").textContent   = score === 100 ? "Great job! That's the right answer." : `The correct answer was: ${correctAns}`;
  $("encouragement-text").textContent = score === 100 ? "Keep it up!" : "Review the explanation below.";
  $("explanation-text").textContent = localExplanation || "";
  $("next-btn").textContent = state.current < state.questions.length - 1 ? "Next Question ›" : "See Results";
}

function renderFeedbackUI(score, feedback, encouragement, localExplanation) {
  let cls = "wrong", icon = "❌";
  if (score === 100) { cls = "correct"; icon = "✅"; }
  else if (score >= 60) { cls = "partial"; icon = "⚡"; }
  $("feedback-header").className   = `feedback-header ${cls}`;
  $("feedback-header").textContent = score === 100 ? `${icon} Correct!` : score >= 60 ? `${icon} Partially correct (${score}%)` : `${icon} Incorrect (${score}%)`;
  $("feedback-text").textContent   = feedback;
  $("encouragement-text").textContent = encouragement || "";
  $("explanation-text").textContent   = localExplanation || "";
  $("next-btn").textContent = state.current < state.questions.length - 1 ? "Next Question ›" : "See Results";
}

/* ── Explanation ────────────────────────────────────────────── */
async function showExplanation() {
  const eb = $("explanation-block");
  eb.style.display = "block"; eb.classList.remove("hidden");
  if ($("explanation-text").textContent.trim()) return;

  const sp = $("exp-spinner");
  if (sp) { sp.style.display = "block"; sp.classList.remove("hidden"); }
  const q = state.questions[state.current];
  try {
    const res = await fetch("/api/explain", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q.question, correct_answer: q.correct_answer, subject: state.subject }),
    });
    const data = await res.json();
    $("explanation-text").textContent = data.explanation;
  } catch { $("explanation-text").textContent = "Could not load explanation."; }
  if (sp) { sp.style.display = "none"; }
}

/* ── Hint ────────────────────────────────────────────────────── */
async function getHint() {
  if (state.hintUsed) return;
  state.hintUsed = true;
  $("hint-btn").textContent = "Loading…";
  $("hint-btn").disabled    = true;

  const q = state.questions[state.current];
  try {
    const res = await fetch("/api/hint", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q.question, subject: state.subject, topic: state.topic }),
    });
    const data = await res.json();
    const hb = $("hint-box");
    hb.textContent = "💡 " + data.hint;
    hb.style.display = "block"; hb.classList.remove("hidden");
  } catch {
    const hb = $("hint-box");
    hb.textContent = "Could not load hint.";
    hb.style.display = "block"; hb.classList.remove("hidden");
  }
  $("hint-btn").textContent = "💡 Hint used";
}

/* ── Navigation ─────────────────────────────────────────────── */
function nextQuestion() {
  state.current++;
  if (state.current >= state.questions.length) showResults();
  else renderQuestion();
}

function showResults() {
  const total   = state.scores.length;
  const correct = state.scores.filter(s => s.score >= 60).length;
  const pct     = total ? Math.round((correct / total) * 100) : 0;

  $("final-score").textContent     = correct;
  $("final-denom").textContent     = `/ ${total}`;
  $("pct-label").textContent       = `${pct}% — ${grade(pct)}`;
  $("results-subject").textContent = `${state.subject} · ${state.topic} · ${state.difficulty}`;
  $("trophy-icon").textContent     = pct >= 80 ? "🏆" : pct >= 60 ? "🎓" : "📚";

  const bd = $("result-breakdown");
  bd.innerHTML = "";
  state.questions.forEach((q, i) => {
    const s   = state.scores[i] || { score: 0 };
    const cls = s.score === 100 ? "correct" : s.score >= 60 ? "partial" : "wrong";
    const icon = s.score === 100 ? "✅" : s.score >= 60 ? "⚡" : "❌";
    const div = document.createElement("div");
    div.className = `breakdown-item ${cls}`;
    div.innerHTML = `<span class="bd-icon">${icon}</span><span class="bd-q">${q.question.slice(0,80)}${q.question.length>80?"…":""}</span><span class="bd-score">${s.score}%</span>`;
    bd.appendChild(div);
  });

  showPanel("results-panel");
}

function grade(pct) {
  if (pct >= 90) return "Excellent!";
  if (pct >= 80) return "Great work!";
  if (pct >= 70) return "Good job!";
  if (pct >= 60) return "Keep studying!";
  return "More practice needed";
}

function resetQuiz() {
  state = { questions:[], current:0, scores:[], subject:"", topic:"", difficulty:"", qtype:"", hintUsed:false, lastConfig:{} };
  $("score-display").style.display = "none";
  $("progress-fill").style.width   = "0%";
  showPanel("setup-panel");
}

function retryQuiz() {
  const c = state.lastConfig;
  if (!c.subject) { resetQuiz(); return; }
  $("subject").value    = c.subject;
  $("topic").value      = c.topic;
  $("difficulty").value = c.diff;
  $("qtype").value      = c.qtype;
  $("num").value        = c.num;
  startQuiz();
}