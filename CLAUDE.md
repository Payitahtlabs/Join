# Join

Kanban-Board, Teamprojekt der Developer Akademie, erweitert um einen
KI-gestützten Issue Collector: Stakeholder senden Anfragen per E-Mail,
ein n8n-Workflow legt daraus Tickets in der Spalte „Triage“ an.

## Befehle
- Kein Build: statische Dateien, live wie lokal dieselben
- Lokal starten über einen Webserver (z. B. Live Server)
- npm run doc   JSDoc nach out/

## Techstack
- HTML, CSS, Vanilla JavaScript; kein Framework, kein Build
- Firebase Authentication (E-Mail/Passwort, Gast) und Realtime Database
- n8n für den Issue Collector
- npm nur für JSDoc; neue Pakete nur nach Rücksprache

## Struktur
- Startseite index.html, weitere Seiten unter sites/
- Skripte unter scripts/, Styles unter styles/, Assets unter assets/
- Firebase-Web-Config in scripts/firebaseConfig.js; Schutz über die Database Rules

## Prinzipien
- Templates zeigen fertige Werte; Entscheidungen treffen die render-Funktionen
- Nach jedem Rendern per innerHTML folgt die Verdrahtung
- Abgeleiteter Zustand wird berechnet, nie als zweites Feld gespeichert
- Die Datenbank ist die einzige Quelle
- Fremder Text (Eingaben, E-Mails, KI-Ausgaben) ist Wert, nie Code:
  escapen oder textContent, feste Werte per Whitelist

## Code
- Konventionen der Developer Akademie (JavaScript und HTML)
- JSDoc über jeder Funktion
- Bestehende Dateinamen bleiben; neue Dateien kebab-case
- Commits auf Englisch, eine Idee pro Commit

## Security
- Keine Secrets im Repo: .env, n8n-Credentials und Encryption-Key bleiben lokal
- n8n-Workflows werden ohne gepinnte Daten exportiert

## Lizenz
UNLICENSED. Design und Assets stammen von der Developer Akademie.
