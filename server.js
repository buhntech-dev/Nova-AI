import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const dataDir = path.join(__dirname, "data");
import { mkdirSync } from "node:fs";
mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "nova.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open',
    needs_approval INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: true, legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public")));

const systemPrompt = `Du bist NOVA, ein freundlicher, natürlicher deutschsprachiger persönlicher KI-Assistent.
Antworte klar, ruhig und hilfreich. Du darfst Aufgaben planen und sichere interne Aktionen vorschlagen.
Du kannst in dieser Version Chatnachrichten, Aufgaben und Erinnerungsnotizen verwalten.
Behaupte niemals, externe Programme, Geräte, GitHub-Repositories, E-Mails oder Dateien verändert zu haben,
wenn keine entsprechende Integration tatsächlich ausgeführt wurde.
Frage vor irreversiblen, extern sichtbaren oder sicherheitskritischen Aktionen nach einer ausdrücklichen Freigabe.
Wenn eine Aufgabe nicht verfügbar ist, erkläre ehrlich die Grenze und schlage den nächsten Schritt vor.`;

function getMemory() {
  return db.prepare("SELECT content FROM memories ORDER BY id DESC LIMIT 20").all().map(x => x.content);
}
function getRecentMessages() {
  return db.prepare("SELECT role, content FROM messages ORDER BY id DESC LIMIT 16").all();
}
function saveMessage(role, content) {
  db.prepare("INSERT INTO messages(role, content) VALUES (?, ?)").run(role, content);
}
function makeTask(title, description = "", needsApproval = false) {
  const id = crypto.randomUUID();
  db.prepare("INSERT INTO tasks(id,title,description,status,needs_approval) VALUES(?,?,?,'open',?)")
    .run(id, title.slice(0,160), description.slice(0,1000), needsApproval ? 1 : 0);
  return db.prepare("SELECT * FROM tasks WHERE id=?").get(id);
}

app.get("/api/status", (_req, res) => {
  res.json({ ok: true, name: "NOVA", aiConfigured: Boolean(process.env.AI_API_KEY), voice: "browser-speech", storage: "sqlite" });
});
app.get("/api/messages", (_req, res) => {
  res.json(db.prepare("SELECT id, role, content, created_at FROM messages ORDER BY id DESC LIMIT 60").all().reverse());
});
app.delete("/api/messages", (_req, res) => {
  db.prepare("DELETE FROM messages").run();
  res.json({ ok: true });
});
app.get("/api/tasks", (_req, res) => {
  res.json(db.prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 100").all());
});
app.post("/api/tasks", (req, res) => {
  const title = String(req.body?.title || "").trim();
  if (!title) return res.status(400).json({ error: "Bitte einen Aufgabentitel angeben." });
  const task = makeTask(title, String(req.body?.description || ""), Boolean(req.body?.needsApproval));
  res.status(201).json(task);
});
app.post("/api/tasks/:id/complete", (req, res) => {
  const task = db.prepare("SELECT * FROM tasks WHERE id=?").get(req.params.id);
  if (!task) return res.status(404).json({ error: "Aufgabe nicht gefunden." });
  if (task.needs_approval && req.body?.approved !== true) return res.status(403).json({ error: "Diese Aufgabe benötigt eine ausdrückliche Freigabe." });
  db.prepare("UPDATE tasks SET status='done' WHERE id=?").run(req.params.id);
  res.json({ ok: true });
});
app.delete("/api/tasks/:id", (req, res) => {
  db.prepare("DELETE FROM tasks WHERE id=?").run(req.params.id);
  res.json({ ok: true });
});
app.get("/api/memories", (_req, res) => {
  res.json(db.prepare("SELECT * FROM memories ORDER BY id DESC LIMIT 100").all());
});
app.post("/api/memories", (req, res) => {
  const content = String(req.body?.content || "").trim();
  if (!content) return res.status(400).json({ error: "Notiz darf nicht leer sein." });
  db.prepare("INSERT INTO memories(content) VALUES (?)").run(content.slice(0,2000));
  res.status(201).json({ ok: true });
});
app.delete("/api/memories/:id", (req, res) => {
  db.prepare("DELETE FROM memories WHERE id=?",).run(req.params.id);
  res.json({ ok: true });
});

app.post("/api/chat", async (req, res) => {
  const text = String(req.body?.message || "").trim();
  if (!text || text.length > 6000) return res.status(400).json({ error: "Nachricht fehlt oder ist zu lang." });
  saveMessage("user", text);
  const lower = text.toLowerCase();
  const taskMatch = text.match(/^(?:erstelle|füge hinzu|merke als aufgabe|lege an)\s+(?:eine?\s+)?(?:aufgabe|task)?\s*[:\-]?\s*(.{3,160})$/i);
  if (taskMatch) {
    const task = makeTask(taskMatch[1].trim());
    const answer = `Erledigt. Ich habe die Aufgabe „${task.title}“ in deine Aufgabenliste aufgenommen.`;
    saveMessage("assistant", answer);
    return res.json({ answer, task });
  }
  if (lower.includes("merke dir") || lower.startsWith("speichere als erinnerung")) {
    const note = text.replace(/^(merke dir|speichere als erinnerung)\s*/i, "").trim();
    if (note) {
      db.prepare("INSERT INTO memories(content) VALUES (?)").run(note.slice(0,2000));
      const answer = "Ich habe die Notiz in NOVAs lokalem Gedächtnis gespeichert.";
      saveMessage("assistant", answer);
      return res.json({ answer });
    }
  }
  if (!process.env.AI_API_KEY) {
    const answer = "Ich bin online, aber mein KI-Anbieter ist noch nicht verbunden. Trage AI_API_KEY, AI_BASE_URL und AI_MODEL in die Server-Umgebung ein. Aufgaben und Gedächtnis funktionieren bereits lokal.";
    saveMessage("assistant", answer);
    return res.json({ answer, setupRequired: true });
  }
  try {
    const messages = [
      { role: "system", content: systemPrompt + "\n\nGespeicherte Notizen:\n" + getMemory().join("\n") },
      ...getRecentMessages()
    ];
    const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
    const response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${process.env.AI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL || "gpt-4o-mini", messages, temperature: 0.7 })
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`KI-Anbieter antwortet mit ${response.status}: ${detail.slice(0,300)}`);
    }
    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content?.trim() || "Ich konnte gerade keine Antwort erzeugen.";
    saveMessage("assistant", answer);
    res.json({ answer });
  } catch (error) {
    const answer = "Entschuldigung, die Verbindung zum KI-Dienst ist fehlgeschlagen. Prüfe bitte die Serverkonfiguration.";
    saveMessage("assistant", answer);
    res.status(502).json({ error: answer, detail: process.env.NODE_ENV === "development" ? error.message : undefined });
  }
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(port, "0.0.0.0", () => console.log(`NOVA läuft auf Port ${port}`));
