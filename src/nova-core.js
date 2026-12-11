import crypto from "node:crypto";
import os from "node:os";

export class NovaCore {
  constructor({ db, modelUrl, modelName, apiKey, apiBaseUrl, apiModel }) {
    this.db = db;
    this.modelUrl = (modelUrl || "http://127.0.0.1:11434").replace(/\/+$/, "");
    this.modelName = modelName || "llama3.2:3b";
    this.apiKey = apiKey;
    this.apiBaseUrl = (apiBaseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
    this.apiModel = apiModel || "gpt-4o-mini";
  }

  capabilities() {
    return [
      { id: "conversation", name: "Gespräch", state: "ready", detail: "Deutsche Dialoge mit Gesprächskontext" },
      { id: "memory", name: "Langzeitgedächtnis", state: "ready", detail: "Lokale SQLite-Erinnerungen speichern und abrufen" },
      { id: "tasks", name: "Aufgabenplanung", state: "ready", detail: "Aufgaben anlegen, anzeigen und abschließen" },
      { id: "voice", name: "Sprache", state: "ready", detail: "Browser-Spracherkennung und Sprachausgabe" },
      { id: "local-model", name: "Lokales KI-Modell", state: "configurable", detail: "Ollama auf dem eigenen Rechner oder Server" },
      { id: "automation", name: "Automationen", state: "planned", detail: "Erweiterbar über ausdrücklich freigegebene Aktionen" },
      { id: "computer", name: "PC-Steuerung", state: "planned", detail: "Noch nicht verbunden; keine heimlichen Systemzugriffe" },
      { id: "smart-home", name: "Smart Home", state: "planned", detail: "Integration über sichere, bestätigte Schnittstellen" }
    ];
  }

  memoryContext() {
    return this.db.prepare("SELECT content FROM memories ORDER BY id DESC LIMIT 25").all().map(x => x.content);
  }

  async respond(input) {
    const text = String(input || "").trim();
    const lower = text.toLocaleLowerCase("de");
    const taskMatch = text.match(/^(?:hey\s+nova[,! ]*)?(?:erstelle|füge hinzu|lege an|plane)\s+(?:mir\s+)?(?:eine?\s+)?(?:aufgabe|task)\s*[:\-]?\s*(.{2,160})$/i);
    if (taskMatch) {
      const title = taskMatch[1].trim();
      const id = crypto.randomUUID();
      this.db.prepare("INSERT INTO tasks(id,title,description,status,needs_approval) VALUES(?,?,?,'open',0)").run(id,title,"");
      return { answer: `Alles klar. Ich habe „${title}“ auf deine Aufgabenliste gesetzt.`, action: "task_created" };
    }
    const remember = text.match(/^(?:hey\s+nova[,! ]*)?(?:merke dir|erinnere dich daran|speichere als erinnerung)\s*[:\-]?\s*(.{2,2000})$/i);
    if (remember) {
      this.db.prepare("INSERT INTO memories(content) VALUES (?)").run(remember[1].trim());
      return { answer: "Gespeichert. Ich werde diese Information bei späteren Gesprächen berücksichtigen.", action: "memory_saved" };
    }
    if (/\b(zeige|liste|was sind)\b.*\b(aufgaben|tasks)\b/i.test(lower)) {
      const tasks = this.db.prepare("SELECT title,status FROM tasks ORDER BY created_at DESC LIMIT 12").all();
      return { answer: tasks.length ? "Das sind deine letzten Aufgaben:\n" + tasks.map(t => `• ${t.title} — ${t.status === "done" ? "erledigt" : "offen"}`).join("\n") : "Deine Aufgabenliste ist noch leer.", action: "tasks_listed" };
    }
    if (/\b(was weißt du über mich|meine erinnerungen|was hast du gespeichert)\b/i.test(lower)) {
      const memories = this.memoryContext();
      return { answer: memories.length ? "Das habe ich mir gemerkt:\n" + memories.map(x => "• " + x).join("\n") : "Mein Langzeitgedächtnis ist noch leer. Du kannst mir etwas mit „Merke dir …“ anvertrauen.", action: "memory_listed" };
    }
    if (/\b(wer bist du|was kannst du|deine funktionen|fähigkeiten)\b/i.test(lower)) {
      return { answer: "Ich bin NOVA – dein persönliches Assistenzsystem. Bereits aktiv sind Gespräche, lokales Gedächtnis, Aufgaben und Sprache. Mit einem lokalen Ollama-Modell kann ich ohne Cloud-KI antworten. PC-Steuerung, Smart Home und externe Dienste werden erst nach Einrichtung sicherer Schnittstellen verfügbar.", action: "capabilities" };
    }
    if (/\b(systeminfo|system information|server status)\b/i.test(lower)) {
      return { answer: `System: ${os.platform()} · ${os.arch()} · ${Math.round(os.totalmem()/1024/1024/1024)} GB RAM · Laufzeit ${Math.floor(os.uptime()/3600)} Stunden.`, action: "system_info" };
    }

    const history = this.db.prepare("SELECT role,content FROM messages ORDER BY id DESC LIMIT 18").all().reverse();
    const system = `Du bist NOVA, ein eigenständiges, persönliches Assistenzsystem. Du sprichst immer natürliches Deutsch, bist aufmerksam, ehrlich und lösungsorientiert. Du kennzeichnest klar, was du wirklich ausgeführt hast und was nur ein Vorschlag ist. Du führst keine externen Aktionen aus, wenn kein entsprechendes Werkzeug vorhanden ist. Frage bei kritischen, kostenpflichtigen, öffentlichen oder irreversiblen Aktionen vorher nach Bestätigung. Nutze das folgende Langzeitgedächtnis nur, wenn es zur Frage passt:\n${this.memoryContext().map(x => "- " + x).join("\n")}`;
    try {
      const response = await fetch(`${this.modelUrl}/api/chat`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: this.modelName, stream: false, messages: [{ role: "system", content: system }, ...history] }),
        signal: AbortSignal.timeout(90000)
      });
      if (response.ok) {
        const data = await response.json();
        const answer = data.message?.content?.trim();
        if (answer) return { answer, engine: "ollama" };
      }
    } catch (error) {
      if (error.name !== "TimeoutError" && error.cause?.code !== "ECONNREFUSED") console.error("[NOVA] Ollama:", error.message);
    }

    if (this.apiKey) {
      try {
        const response = await fetch(`${this.apiBaseUrl}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
          body: JSON.stringify({ model: this.apiModel, messages: [{ role: "system", content: system }, ...history], temperature: 0.65 }),
          signal: AbortSignal.timeout(60000)
        });
        if (!response.ok) throw new Error(`API ${response.status}`);
        const data = await response.json();
        const answer = data.choices?.[0]?.message?.content?.trim();
        if (answer) return { answer, engine: "api" };
      } catch (error) { console.error("[NOVA] API:", error.message); }
    }

    return {
      answer: "Ich bin NOVA und mein eigenes Assistenzsystem läuft. Für freie KI-Unterhaltungen fehlt mir gerade noch ein geladenes Sprachmodell.\n\nFür eine private, lokale KI installiere Ollama und lade z. B. das Modell „llama3.2:3b“ herunter. Danach kann NOVA direkt damit sprechen – ohne API-Schlüssel. Meine Aufgaben- und Gedächtnisfunktionen arbeiten bereits unabhängig davon.",
      setupRequired: true
    };
  }
}
