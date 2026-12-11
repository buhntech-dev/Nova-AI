# NOVA AI — GitHub-only edition

NOVA ist eine statische Browser-Anwendung und wird über GitHub Pages veröffentlicht. Es gibt keinen Node-Server und keinen externen Hosting-Anbieter.

## Veröffentlichung

1. Repository **Settings → Pages** öffnen.
2. Unter **Build and deployment** als Source **GitHub Actions** wählen.
3. Der Workflow `.github/workflows/pages.yml` veröffentlicht den Ordner `public/` bei jedem Push auf `main`.
4. Website: https://buhntech-dev.github.io/Nova-AI/

## NOVA 2.1

- Responsive Dashboard und Chat
- Aufgaben erstellen, bearbeiten, abhaken, wieder öffnen und löschen
- Lokales Gedächtnis mit Bearbeiten und Löschen
- Gesprächsverlauf lokal speichern
- Browser-Spracherkennung und Sprachausgabe, soweit unterstützt
- Optionale Unterstützung für die integrierte **Browser Prompt API** (`LanguageModel`) für lokale generative Antworten, wenn Browser, Version und Gerät diese API bereitstellen

## KI-Hinweis

GitHub Pages führt keinen Server und kein KI-Modell aus. NOVA versucht deshalb ausschließlich eine bereits im Browser verfügbare lokale KI-Schnittstelle zu nutzen. Wenn `LanguageModel` nicht verfügbar ist, bleibt der Chat bei lokalen Befehlen und einfachen Antworten. Es wird kein externer KI-Anbieter und kein API-Schlüssel eingebunden. Die Verfügbarkeit der Browser-KI ist abhängig von Browser, Version, Gerät und dessen Einstellungen.

## Speicherung und Datenschutz

Aufgaben, Notizen, Einstellungen und Chat-Verlauf werden mit `localStorage` auf dem jeweiligen Gerät gespeichert. Sie werden nicht automatisch synchronisiert. Wer Browserdaten löscht, kann diese Inhalte verlieren. Die lokale Browser-KI verarbeitet Inhalte auf dem Gerät; die genauen Funktionen und Datenschutzbedingungen der Browser-KI hängen vom jeweiligen Browser ab.

## Sprachfunktionen

Mikrofon und Sprachausgabe sind Browser-Funktionen. Die Spracheingabe startet erst nach einem Klick und nach erteilter Mikrofonberechtigung. Es gibt kein dauerhaftes Aktivierungswort und keine Hintergrundüberwachung.

## Dateien

- `public/index.html` — Oberfläche
- `public/styles.css` — Design
- `public/app.js` — Browser-Core, lokale KI-Anbindung, Sprache und Speicherung
- `.github/workflows/pages.yml` — GitHub Pages Deployment
