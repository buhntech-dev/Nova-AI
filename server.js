import "dotenv/config";
import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import Database from "better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";
import crypto from "node:crypto";
import { NovaCore } from "./src/nova-core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = Number(process.env.PORT || 3000);
const dataDir = path.join(__dirname, "data");
mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "nova.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'open', needs_approval INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS memories (id INTEGER PRIMARY KEY AUTOINCREMENT, content TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
`);
const nova = new NovaCore({
  db,
  modelUrl: process.env.OLLAMA_URL,
  modelName: process.env.OLLAMA_MODEL,
  apiKey: process.env.AI_API_KEY,
  apiBaseUrl: process.env.AI_BASE_URL,
  apiModel: process.env.AI_MODEL
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: true, legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/status", async (_req, res) => {
  const hasLocalModel = Boolean(process.env.OLLAMA_URL || process.env.OLLAMA_MODEL);
  res.json({
    ok: true, name: "NOVA", version: "2.0.0",
    engine: hasLocalModel ? "ollama" : process.env.AI_API_KEY ? "api-fallback" : "core-only",
    aiConfigured: Boolean(process.env.AI_API_KEY || hasLocalModel),
    voice: "browser-speech", storage: "sqlite",
    capabilities: nova.capabilities(),
    stats: {
      tasks: db.prepare("SELECT COUNT(*) AS n FROM tasks WHERE status != 'done'").get().n,
      memories: db.prepare("SELECT COUNT(*) AS n FROM memories").get().n,
      messages: db.prepare("SELECT COUNT(*) AS n FROM messages").get().n
    }
  });
});
app.get("/api/messages", (_req, res) => res.json(db.prepare("SELECT id,role,content,created_at FROM messages ORDER BY id DESC LIMIT 80").all().reverse()));
app.delete("/api/messages", (_req, res) => { db.prepare("DELETE FROM messages").run(); res.json({ ok: true }); });

app.get("/api/tasks", (_req, res) => res.json(db.prepare("SELECT * FROM tasks ORDER BY created_at DESC LIMIT 100").all()));
app.post("/api/tasks", (req, res) => {
  const title = String(req.body?.title || "").trim();
  if (!title || title.length > 160) return res.status(400).json({ error: "Bitte einen Titel mit maximal 160 Zeichen angeben." });
  const task = { id: crypto.randomUUID(), title, description: String(req.body?.description || "").slice(0,1000), status: "open", needs_approval: req.body?.needsApproval ? 1 : 0 };
  db.prepare("INSERT INTO tasks(id,title,description,status,needs_approval) VALUES(?,?,?,?,?)").run(task.id,task.title,task.description,task.status,task.needs_approval);
  res.status(201).json(task);
});
app.post("/api/tasks/:id/complete", (req, res) => {
  const task = db.prepare("SELECT * FROM tasks WHERE id=?").get(req.params.id);
  if (!task) return res.status(404).json({ error: "Aufgabe nicht gefunden." });
  if (task.needs_approval && req.body?.approved !== true) return res.status(403).json({ error: "Diese Aufgabe benötigt eine ausdrückliche Freigabe." });
  db.prepare("UPDATE tasks SET status='done' WHERE id=?").run(req.params.id);
  res.json({ ok: true });
});
app.delete("/api/tasks/:id", (req, res) => { db.prepare("DELETE FROM tasks WHERE id=?").run(req.params.id); res.json({ ok: true }); });

app.get("/api/memories", (_req, res) => res.json(db.prepare("SELECT * FROM memories ORDER BY id DESC LIMIT 100").all()));
app.post("/api/memories", (req, res) => {
  const content = String(req.body?.content || "").trim();
  if (!content || content.length > 2000) return res.status(400).json({ error: "Notiz fehlt oder ist länger als 2.000 Zeichen." });
  const result = db.prepare("INSERT INTO memories(content) VALUES (?)").run(content);
  res.status(201).json({ id: Number(result.lastInsertRowid), content });
});
app.delete("/api/memories/:id", (req, res) => { db.prepare("DELETE FROM memories WHERE id=?").run(req.params.id); res.json({ ok: true }); });

app.post("/api/chat", async (req, res) => {
  const message = String(req.body?.message || "").trim();
  if (!message || message.length > 6000) return res.status(400).json({ error: "Nachricht fehlt oder ist zu lang." });
  db.prepare("INSERT INTO messages(role,content) VALUES('user',?)").run(message);
  try {
    const result = await nova.respond(message);
    db.prepare("INSERT INTO messages(role,content) VALUES('assistant',?)").run(result.answer);
    res.json(result);
  } catch (error) {
    console.error("[NOVA] Core error:", error);
    res.status(500).json({ error: "NOVA konnte die Anfrage gerade nicht verarbeiten." });
  }
});
app.get("/api/health", (_req, res) => res.json({ ok: true, uptime: Math.round(process.uptime()) }));
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(port, "0.0.0.0", () => console.log(`NOVA AI 2.0 läuft auf Port ${port}`));
