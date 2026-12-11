# NOVA AI

NOVA ist ein deutschsprachiger, sprachfähiger Web-Assistent mit Aufgabenliste, lokalem Gedächtnis und einem KI-Backend.

## Voraussetzungen
- Node.js 20 oder neuer
- API-Schlüssel eines OpenAI-kompatiblen Chat-Completions-Anbieters für echte KI-Antworten
- HTTPS für Mikrofonzugriff außerhalb von localhost

## Lokal starten
```bash
cp .env.example .env
npm install
npm start
```
Öffne danach `http://localhost:3000`.

## KI verbinden
In `.env` eintragen:
```env
AI_API_KEY=dein_api_schluessel
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
```
Server neu starten. Der Schlüssel bleibt serverseitig und wird niemals an den Browser ausgeliefert.

## Enthalten
- Responsives Dashboard für PC, Tablet und Smartphone
- Deutsche Spracheingabe über Web Speech API (browserabhängig)
- Deutsche Sprachausgabe über SpeechSynthesis
- Chatverlauf in SQLite
- Aufgabenverwaltung
- Manuell verwaltbares Langzeitgedächtnis
- Freigabeprüfung für als kritisch markierte Aufgaben
- Health-/Status-Endpunkt

## Bewusste Grenzen dieser ersten Version
- Kein dauerhaftes Wake Word: Browser können Mikrofonzugriff nicht zuverlässig im Hintergrund offen halten. NOVA startet die Aufnahme nach Klick auf das Mikrofon.
- Die Spracherkennung ist abhängig von Browser und Betriebssystem. Chrome/Edge bieten typischerweise die beste Unterstützung.
- Kein direkter Zugriff auf Windows-Programme, Dateien, Kamera, Smart Home, GitHub oder E-Mail. Solche Integrationen müssen einzeln authentifiziert und mit Berechtigungen ergänzt werden.
- Für öffentliche Nutzung zusätzlich Authentifizierung, HTTPS, sichere Cookies/CSRF-Schutz, Backups und ein Rate-Limit pro Benutzer einrichten.
- Die SQLite-Datei liegt in `data/nova.sqlite`; für Railway muss ein persistentes Volume unter dem Projektverzeichnis eingebunden werden.

## Sicherheitsmodell
NOVA behauptet nicht, externe Aktionen ausgeführt zu haben, wenn keine Integration vorhanden ist. Externe oder irreversible Aktionen benötigen eine echte Integration und ausdrückliche Bestätigung.
