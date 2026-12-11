# NOVA AI 2.0

**NOVA** ist ein eigenständiges, erweiterbares persönliches Assistenzsystem mit deutschem Dialog, Sprachoberfläche, lokalem Gedächtnis und Aufgabenverwaltung.

> Dieses Repository enthält die Software und den NOVA-Core. Ein eigenes trainiertes Foundation Model ist nicht enthalten. Für freie KI-Dialoge nutzt NOVA bevorzugt ein lokal auf deinem Rechner laufendes Modell über Ollama. Dadurch kannst du NOVA ohne Cloud-API-Schlüssel betreiben.

## Bereits enthalten

- NOVA-Core mit eigener Systemlogik, Persönlichkeit und Befehlsverarbeitung
- Lokale KI-Anbindung über Ollama (bevorzugt) und optional OpenAI-kompatible API als Fallback
- Deutscher Chat mit Gesprächsverlauf
- Browser-Spracheingabe und Sprachausgabe
- SQLite-Langzeitgedächtnis: „Merke dir …“
- Aufgabenverwaltung per Oberfläche oder Chat: „Erstelle eine Aufgabe: …“
- Dashboard mit Systemstatus, Statistiken und Fähigkeitsübersicht
- Responsive Oberfläche für PC, Tablet und Smartphone
- Transparente Kennzeichnung aktiver und geplanter Module

## Lokal starten

Voraussetzungen: Node.js 20 oder neuer und npm.

1. Repository klonen und Abhängigkeiten installieren:
   ```bash
   git clone https://github.com/buhntech-dev/Nova-AI.git
   cd Nova-AI
   npm install
   ```
2. Ollama installieren: https://ollama.com
3. Ein Modell herunterladen:
   ```bash
   ollama pull llama3.2:3b
   ```
4. `.env.example` nach `.env` kopieren. Standardwerte sind:
   ```env
   PORT=3000
   OLLAMA_URL=http://127.0.0.1:11434
   OLLAMA_MODEL=llama3.2:3b
   ```
5. NOVA starten:
   ```bash
   npm start
   ```
6. Im Browser öffnen: http://localhost:3000

Ollama muss auf demselben Rechner wie NOVA laufen oder über eine erreichbare, abgesicherte Netzwerkadresse verfügbar sein. Für andere Modelle den Namen in `OLLAMA_MODEL` anpassen.

## Chat-Befehle

- `Hey NOVA, erstelle eine Aufgabe: Projekt prüfen`
- `Merke dir: Mein nächster Termin ist am Freitag`
- `Zeige mir meine offenen Aufgaben`
- `Was hast du gespeichert?`
- `Was kannst du?`

## Architektur

- `server.js`: HTTP-API, SQLite-Datenbank und Server
- `src/nova-core.js`: NOVA-Persönlichkeit, Befehlslogik, Gedächtniskontext und Modell-Routing
- `public/`: Dashboard, Chat, Sprache und Verwaltungsoberflächen
- `data/nova.sqlite`: lokale Datenbank (wird beim ersten Start angelegt, nicht committen)

## Roadmap – noch nicht als fertige Funktion verfügbar

- Echtes Aktivierungswort „Hey NOVA“ im Hintergrund (derzeit Mikrofon-Button / Browser-Spracherkennung)
- Sichere PC-Steuerung mit expliziter Aktionsfreigabe
- GitHub-, Kalender-, E-Mail- und Discord-Integrationen
- Smart-Home-Anbindung
- Bildschirm- und Kameraanalyse mit separater Berechtigung
- Benutzerkonten, Rollen und geschützter Fernzugriff
- Eigene Trainingspipeline / Fine-Tuning und Modellbewertung

## Sicherheit

NOVA führt keine beliebigen Shell-Befehle aus und behauptet nicht, externe Dienste oder Programme verändert zu haben. Kritische, öffentliche oder irreversible Aktionen benötigen später eine gesonderte Freigabe. Vor einer Veröffentlichung im Internet müssen Authentifizierung, HTTPS, Zugriffsschutz für die API und sichere Datenbank-Backups eingerichtet werden. API-Schlüssel gehören ausschließlich in lokale Umgebungsvariablen und niemals in GitHub.

## Lizenz

Noch nicht festgelegt.
