# NOVA AI — GitHub-only edition

NOVA ist in dieser Variante eine **statische Browser-Anwendung**. Sie kann direkt aus diesem GitHub-Repository mit GitHub Pages veröffentlicht werden. Es werden kein Node-Server, kein Hosting-Anbieter und keine API-Schlüssel benötigt.

## GitHub Pages aktivieren

1. Öffne **Settings → Pages** in diesem Repository.
2. Wähle bei **Build and deployment** die Option **GitHub Actions**.
3. Der Workflow `.github/workflows/pages.yml` veröffentlicht den Ordner `public/`.
4. Nach dem erfolgreichen Workflow ist NOVA unter `https://buhntech-dev.github.io/Nova-AI/` erreichbar.

Jeder Push auf `main` veröffentlicht die Website erneut.

## Funktionen in der GitHub-only-Version

- Responsive NOVA-Oberfläche
- Browser-Chat mit einfachen lokalen Befehlen
- Aufgaben erstellen, abhaken und löschen
- Notizen im lokalen Browser-Gedächtnis speichern
- Browser-Spracherkennung und Sprachausgabe (Browser-/Berechtigungsabhängig)
- Gesprächsverlauf lokal speichern

## Ehrliche technische Grenzen

GitHub Pages liefert nur statische Dateien aus. Es führt **keinen** Node.js-Prozess, keine SQLite-Datenbank und keine KI-Modelle serverseitig aus. Deshalb gilt:

- Die aktuelle GitHub-only-Version verwendet einen kleinen regelbasierten Browser-Core, **kein großes generatives KI-Modell**.
- Aufgaben, Notizen und Gesprächsverlauf liegen in `localStorage` des jeweiligen Browsers. Sie synchronisieren sich nicht zwischen Geräten und können beim Löschen der Browserdaten verloren gehen.
- NOVA arbeitet nicht im Hintergrund weiter, wenn die Seite geschlossen ist.
- Das Mikrofon wird nur nach einer bewussten Aktion gestartet; es gibt kein dauerhaftes Aktivierungswort.
- Für echte generative KI, zentrale Synchronisierung oder einen dauerhaft laufenden Agenten wäre ein zusätzlicher Rechen-/Backend-Dienst erforderlich.

## Projektstruktur

- `public/index.html`: Benutzeroberfläche
- `public/styles.css`: Design
- `public/app.js`: Browser-Core und lokale Speicherung
- `.github/workflows/pages.yml`: automatische Veröffentlichung über GitHub Pages

## Datenschutz

Alle persönlichen Inhalte werden lokal im Browser gespeichert. Sie werden nicht an einen NOVA-Server übertragen. Teile deinen Browser nicht mit anderen Personen, wenn deine lokalen NOVA-Notizen privat bleiben sollen.
