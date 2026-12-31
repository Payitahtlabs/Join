# Join — Kanban Board with an AI Issue Collector

Join is a kanban board for small teams. This version adds an issue
collector: stakeholders send a request by form or email, an n8n
workflow lets an AI model read it, and a ticket appears in the
"Triage" column of the board.

**[Live Demo](https://join.mustafa-impis.de)**

![Join board view](assets/img/board_preview.webp)

## About

The board started as a team project of five at Developer Akademie.
This repository continues it as a solo project that adds the issue
collector, a stakeholder landing page and the automation behind it.

## How It Works

1. A stakeholder fills in the request form or writes an email to
   `requests@mustafa-impis.de`. Both ways end in the same mailbox.
2. The n8n workflow "Join – Mail to Ticket" picks up the mail and
   checks the daily limit of 10 tickets.
3. Google Gemini reads subject and text and returns a title,
   a category (User Story, Technical Task or Bug), a priority, a
   deadline if the mail names one, and subtasks if the mail names
   separate steps.
4. The workflow creates the ticket in "Triage" with the sender as
   external creator and the note "This ticket was AI-generated.",
   sends a confirmation and moves the mail to the folder "erledigt".
5. When someone moves the ticket to another column, the board calls
   the workflow "Join – Status Mail", which informs the sender.

If something fails, the mail goes to the folder "zu bearbeiten" and
the sender is told that the team will get back to them. Above the
daily limit the sender receives a notice and no ticket is created.
Direct mails from automated senders (no-reply addresses, auto
replies) go to "zu bearbeiten" without an answer, which prevents
mail loops.

## Try the Demo

1. Open the [live demo](https://join.mustafa-impis.de) and choose
   **Create a request**. The next page explains the process and shows
   how many of today's 10 requests are used.
2. Send a request through the form, or email
   `requests@mustafa-impis.de`. Use an address you own and mention a
   deadline, a few steps or words like "urgent" to see what the AI
   makes of it.
3. Within a minute you receive a confirmation mail with the
   detected title, category, priority, deadline and subtasks.
4. Back on the start page, choose **Member log in** and then
   **Guest Log in**.
5. Open **Board**. Your ticket is in "Triage". Click it to see the
   "Ai-generated ticket" badge and yourself as external creator.
6. Drag the ticket to another column (on touch devices: the "Move to"
   menu on the card). About 10 seconds later you receive a status
   mail.

Good to know:

- All visitors share one demo database, so others see what you
  create. Please do not enter real personal data.
- Limits per day (Europe/Berlin): 10 tickets, 20 limit or error
  notices, 15 status mails in total and 5 per ticket.
- The start animation is skipped when your system asks for reduced
  motion.

## Features

- **Issue collector** — request form and mailbox, AI classification,
  confirmation, limit and error mails, status mails
- **Kanban board** — five columns (Triage, To do, In progress, Await
  feedback, Done), drag & drop, search; new tasks start in "Triage"
- **Tasks** — category, priority, due date, subtasks, assigned
  contacts, and a creator marked as internal or external
- **Summary** — task counts, next deadline and the number of tickets
  that came in by email
- **Contacts** — create, edit and delete, with avatar initials
- **Accounts** — sign up with email and password or guest login
- **Responsive** — desktop, tablet and mobile down to 320 px

## Tech Stack

- **Frontend:** HTML, CSS, Vanilla JavaScript — no framework, no
  build step
- **Backend:** Firebase Authentication and Realtime Database, secured
  by the rules in `database.rules.json`
- **Automation:** n8n Cloud, Google Gemini (`gemini-3.5-flash-lite`)
- **Server:** two small PHP scripts in `api/` for sending the form
  mail and moving processed mails
- **Docs and tests:** JSDoc, rules tests on the Firebase emulator

## Automation

The workflows are exported to `n8n/` without credentials or pinned
data. They were built with the n8n MCP connector, which is why the
exports carry an AI builder note and the instance id.

| Workflow | File | Purpose |
|---|---|---|
| Join – Mail to Ticket | `join-mail-to-ticket.json` | mail → limit → AI → ticket → reply → folder |
| Join – Status Mail | `join-status-mail.json` | webhook from the board → mail to the sender |
| Join – Error Alert | `join-error-alert.json` | one alert mail per workflow and hour if a run crashes |

n8n signs in to Firebase as its own bot user. The database rules
allow only this user to write the counters, the AI flag and the
sender address of a mail ticket.

## Design Decisions

- **Status mails only for mail tickets.** Members see changes on the
  board. This also means nobody can use the board to send mails to an
  address of their choice.
- **The counter counts created tickets**, as the requirement says.
  AI calls for mails that do not become a ticket are not capped; the
  Gemini project has no billing account, so no costs can arise.
- **The status webhook has no authentication.** A key in public
  frontend code would protect nothing. The board sends only the
  ticket id; n8n reads everything else from the database.
- **Notices are capped at 20 per day.** Beyond that a sender gets no
  limit or error notice until the next day.
- **No catching up.** Status mails skipped at a daily limit are not
  sent later; the next move reports the current column.
- **`api/move-mail.php` exists** because the IMAP node of n8n Cloud
  cannot move mails. It accepts a secret token, a message id and one
  of two folder names; its credentials live outside the web folder.
- **Guests can edit mail tickets**, like every other ticket. A changed
  title then appears in the status mail to the sender.
- **Free AI tier, test data only.** Do not send confidential content.

## Run It Yourself

1. **Firebase:** create a project with email and anonymous sign-in
   and a Realtime Database. Add a user for n8n, put its UID into
   `database.rules.json` and `tests/rules.test.mjs` and publish the
   rules. Replace `scripts/firebaseConfig.js` with your own
   configuration.
2. **Mailbox and server:** create a mailbox with the folders
   "erledigt" and "zu bearbeiten". Upload the site to a host with
   PHP and place `move-mail-config.php` (server, user, password,
   token) in a folder `join-private` next to the web folder.
3. **n8n:** import the three files from `n8n/` and create the five
   credentials they name: IMAP, SMTP, the move-mail token (header
   `X-Move-Token`), the Firebase bot login (custom auth that adds
   the web API key, email and password to the sign-in request) and
   the Gemini key. Enter "Join – Error Alert" as error workflow in
   the other two, then publish all three.
4. **Addresses:** replace mailbox address, domain and webhook URL in
   `scripts/request.js`, `scripts/status-notify.js`,
   `sites/stakeholder.html`, `api/request-mail.php` and `.htaccess`.
   In the workflow nodes, replace these and the database URL.

## Development

No build step — the app runs as static files.

```bash
git clone https://github.com/Payitahtlabs/Join.git
```

Open `index.html` with a local web server, for example the VS Code
Live Server extension on port 5501. A local copy talks to the live
demo database, mail script and webhook.

```bash
npm install
npm run doc          # JSDoc to out/
npm run test:rules   # database rules on the Firebase emulator
```

The rules test needs Node 24 (`nvm use`) and Java.

## License and Legal

This project is unlicensed. The design and the assets come from
Developer Akademie, and `api/request-mail.php` is based on their mail
script template. The code is public for review, not for reuse.

[Legal Notice](https://join.mustafa-impis.de/sites/logout-legal.html) ·
[Privacy Policy](https://join.mustafa-impis.de/sites/logout-privacy.html)
