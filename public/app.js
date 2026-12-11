const $ = (id) => document.getElementById(id);
const state = { recognition: null, listening: false, speaking: false };
const chatLog = $("chat-log");

async function api(url, options = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Anfrage fehlgeschlagen");
  return data;
}
function addMessage(role, content, speak = false) {
  const wrap = document.createElement("div");
  wrap.className = `message ${role}`;
  const avatar = document.createElement("div");
  avatar.className = "message-avatar";
  avatar.textContent = role === "assistant" ? "N" : "D";
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  const name = document.createElement("b");
  name.textContent = role === "assistant" ? "NOVA" : "DU";
  const p = document.createElement("p");
  p.textContent = content;
  bubble.append(name, p); wrap.append(avatar, bubble); chatLog.append(wrap);
  chatLog.scrollTop = chatLog.scrollHeight;
  if (speak) say(content);
}
function say(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE"; utterance.rate = 1.02; utterance.pitch = 1;
  const voices = speechSynthesis.getVoices();
  utterance.voice = voices.find(v => v.lang?.toLowerCase().startsWith("de")) || null;
  utterance.onstart = () => { state.speaking = true; $("voice-state").textContent = "NOVA spricht …"; };
  utterance.onend = () => { state.speaking = false; $("voice-state").textContent = "Sprachsystem bereit"; };
  speechSynthesis.speak(utterance);
}
async function sendMessage(text) {
  const message = text.trim(); if (!message) return;
  $("message-input").value = "";
  addMessage("user", message);
  $("send-btn").disabled = true;
  try {
    const data = await api("/api/chat", { method: "POST", body: JSON.stringify({ message }) });
    addMessage("assistant", data.answer, true);
    if (data.task) loadTasks();
  } catch (e) { addMessage("assistant", e.message); }
  finally { $("send-btn").disabled = false; }
}
$("send-btn").addEventListener("click", () => sendMessage($("message-input").value));
$("message-input").addEventListener("keydown", e => { if (e.key === "Enter") sendMessage($("message-input").value); });
document.querySelectorAll("[data-prompt]").forEach(b => b.addEventListener("click", () => sendMessage(b.dataset.prompt)));
$("clear-chat").addEventListener("click", async () => {
  if (!confirm("Gesprächsverlauf wirklich löschen?")) return;
  await api("/api/messages", { method: "DELETE" });
  chatLog.innerHTML = "";
  addMessage("assistant", "Der Gesprächsverlauf wurde gelöscht.");
});

function setupSpeech() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { $("mic-btn").disabled = true; $("voice-state").textContent = "Spracheingabe in diesem Browser nicht verfügbar"; return; }
  state.recognition = new SR();
  state.recognition.lang = "de-DE"; state.recognition.interimResults = true; state.recognition.continuous = false;
  state.recognition.onstart = () => { state.listening = true; $("mic-btn").classList.add("listening"); $("voice-state").textContent = "Ich höre zu …"; };
  state.recognition.onresult = e => {
    let finalText = "";
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) finalText += e.results[i][0].transcript;
    if (finalText.trim()) sendMessage(finalText.trim());
  };
  state.recognition.onerror = e => { $("voice-state").textContent = e.error === "not-allowed" ? "Mikrofonzugriff verweigert" : "Spracherkennung: " + e.error; };
  state.recognition.onend = () => { state.listening = false; $("mic-btn").classList.remove("listening"); if (!state.speaking) $("voice-state").textContent = "Sprachsystem bereit"; };
}
$("mic-btn").addEventListener("click", () => {
  if (!state.recognition) return;
  if (state.listening) state.recognition.stop();
  else { try { window.speechSynthesis?.cancel(); state.recognition.start(); } catch {} }
});

async function loadTasks() {
  const tasks = await api("/api/tasks");
  $("task-count").textContent = tasks.filter(t => t.status !== "done").length;
  const list = $("task-list"); list.innerHTML = "";
  if (!tasks.length) { list.innerHTML = '<div class="empty">Noch keine Aufgaben vorhanden.</div>'; return; }
  tasks.forEach(task => {
    const el = document.createElement("div"); el.className = "item" + (task.status === "done" ? " done" : "");
    const title = document.createElement("div"); title.className = "item-text"; title.textContent = task.title;
    const meta = document.createElement("small"); meta.textContent = task.needs_approval ? "Freigabe erforderlich" : (task.status === "done" ? "Erledigt" : "Offen"); title.append(meta);
    if (task.status !== "done") {
      const done = document.createElement("button"); done.textContent = task.needs_approval ? "Freigeben & erledigen" : "Erledigt";
      done.onclick = async () => { if (task.needs_approval && !confirm("Aktion ausdrücklich freigeben?")) return; await api(`/api/tasks/${task.id}/complete`, { method: "POST", body: JSON.stringify({ approved: true }) }); loadTasks(); };
      el.append(done);
    }
    const del = document.createElement("button"); del.textContent = "Löschen"; del.onclick = async () => { if (confirm("Aufgabe löschen?")) { await api(`/api/tasks/${task.id}`, { method: "DELETE" }); loadTasks(); } };
    el.append(title, del); list.append(el);
  });
}
$("task-form").addEventListener("submit", async e => {
  e.preventDefault(); const title = $("task-title").value.trim(); if (!title) return;
  await api("/api/tasks", { method: "POST", body: JSON.stringify({ title }) }); $("task-title").value = ""; loadTasks();
});
async function loadMemories() {
  const memories = await api("/api/memories"); const list = $("memory-list"); list.innerHTML = "";
  if (!memories.length) { list.innerHTML = '<div class="empty">Noch keine Erinnerungen gespeichert.</div>'; return; }
  memories.forEach(m => {
    const el = document.createElement("div"); el.className = "item";
    const text = document.createElement("div"); text.className = "item-text"; text.textContent = m.content;
    const del = document.createElement("button"); del.textContent = "Löschen"; del.onclick = async () => { if (confirm("Notiz löschen?")) { await api(`/api/memories/${m.id}`, { method: "DELETE" }); loadMemories(); } };
    el.append(text, del); list.append(el);
  });
}
$("memory-form").addEventListener("submit", async e => {
  e.preventDefault(); const content = $("memory-content").value.trim(); if (!content) return;
  await api("/api/memories", { method: "POST", body: JSON.stringify({ content }) }); $("memory-content").value = ""; loadMemories();
});
document.querySelectorAll(".nav").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".nav").forEach(x => x.classList.toggle("active", x === btn));
  document.querySelectorAll(".view").forEach(x => x.classList.add("hidden"));
  `${btn.dataset.view}-view` && $(`${btn.dataset.view}-view`).classList.remove("hidden");
  $("page-title").textContent = btn.dataset.view === "assistant" ? "Guten Tag." : btn.dataset.view === "tasks" ? "Dein Überblick." : "Dein Gedächtnis.";
  if (btn.dataset.view === "tasks") loadTasks();
  if (btn.dataset.view === "memory") loadMemories();
}));
async function init() {
  setupSpeech();
  try {
    const s = await api("/api/status");
    $("status-dot").style.background = "#55e6ae";
    $("status-text").textContent = s.aiConfigured ? "KI verbunden" : "KI-Schlüssel fehlt";
    $("voice-state").textContent = s.aiConfigured ? "Sprachsystem bereit" : "Lokaler Modus · KI noch nicht verbunden";
    const msgs = await api("/api/messages");
    if (msgs.length) { chatLog.innerHTML = ""; msgs.forEach(m => addMessage(m.role, m.content)); }
    loadTasks();
  } catch { $("status-text").textContent = "Backend nicht erreichbar"; }
}
init();
