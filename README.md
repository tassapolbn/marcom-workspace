# HeadStart MARCOM Workspace

Internal workspace for the Marketing and Communications department of
HeadStart International School Phuket, plus the public MARCOM Request Centre
(`<site URL>?request=1`).

Team: Boss (MARCOM Manager, admin), Dew (Graphic Designer), O (Photographer
and Video Editor), Eye (Junior Events Coordinator).

## Repository layout

| Path | Purpose |
|---|---|
| `index.html` | The whole application (internal workspace + public Request Centre) |
| `assets/` | Static images (the support staff calendar was moved out of the HTML, saving ~650 KB per visit) and the small UI helpers listed in section 9 |
| `assets/workspace-ui.css` | Shared styles loaded after every inline layer, ending with the design tokens (radius, spacing, type, canvas, cards, controls) |
| `assets/sheet-sync.js` | Which card field goes in which Google Sheet column |
| `google-apps-script/marcom-sheet-sync.gs` | The Google Sheet link script; see [SHEET-SETUP.md](google-apps-script/SHEET-SETUP.md) |
| `netlify/functions/submit-request.js` | Public request submission endpoint (validation, sanitising, rate limiting, honeypot, server request number, task auto-creation, failure log, optional email notifications) |
| `netlify/functions/request-status.js` | Secure status lookup by requester email, returns a minimal summary only |
| `netlify/functions/team-board.js` | The Director's board page (`/team-board?token=...`), server rendered |
| `netlify/functions/board-action.js` | The Director's action endpoint (`/board-action`): writes a request, never edits a task |
| `netlify/functions/lib/board-actions.js` | The action list, shared by the page and the endpoint so they can never disagree |
| `netlify/functions/lib/team.js` | The names and positions of the team for these two (section 9b) |
| `netlify/functions/lib/admin.js` | Shared Firebase Admin bootstrap and helpers |
| `firestore.rules` | Least-privilege Firestore rules (deploy AFTER the site, see below) |
| `tests/rules.test.mjs` | Emulator tests for every role |
| `netlify.toml`, `firebase.json`, `package.json` | Build and tooling configuration. `netlify.toml` also hides every non-app file from the live site |
| `CLAUDE.md`, `PLAN.md` | How Claude and Codex work on this project, and the current plan with its ticked steps |

## 1. Put the project on GitHub

On your computer, from this folder:

```
git remote add origin https://github.com/<your-username>/marcom-workspace.git
git push -u origin main
```

(Create the empty repository named `marcom-workspace` on github.com first, or
run `gh repo create marcom-workspace --private --source . --push` if you use
the GitHub CLI.)

Tip: keep your working clone OUTSIDE OneDrive in the long run (for example
`C:\dev\marcom-workspace`). OneDrive file locking occasionally interferes
with `.git` internals.

## 2. Connect Netlify to GitHub

In Netlify: Site settings -> Build and deploy -> Link repository -> choose the
GitHub repo, branch `main`. Netlify then gives you deploy previews for every
change and one-click rollback. Publish directory is `.` and functions are
picked up from `netlify/functions` automatically via `netlify.toml`.

## 3. Server configuration (required once, before rules deploy)

The public Request Centre now submits through a Netlify Function, so the
function needs a Firebase service account:

1. Firebase Console -> Project settings -> Service accounts -> Generate new
   private key. Keep this file PRIVATE (never commit it).
2. Netlify -> Site configuration -> Environment variables -> add
   `FIREBASE_SERVICE_ACCOUNT` = the full JSON content of that key file.
3. Optional email notifications (skip for now if you prefer): also set
   `RESEND_API_KEY`, `NOTIFY_FROM` (e.g. `MARCOM <marcom@yourdomain>`),
   `NOTIFY_TO_DESIGN`, `NOTIFY_TO_PHOTO`, `NOTIFY_TO_ADMIN`.

## 4. Deploy order (IMPORTANT)

1. Deploy the site + functions (push to GitHub, Netlify builds).
2. Set the environment variable above; trigger a redeploy.
3. Test the Request Centre: submit a test request at `<site>?request=1`,
   confirm it appears in the workspace and the task is created, and test the
   tracker with the requester's email address and the request number.
4. ONLY THEN deploy the new rules:
   `npx firebase deploy --only firestore:rules` (or paste `firestore.rules`
   into Firebase Console -> Firestore -> Rules).
   Old clients still open in a browser tab should be refreshed afterwards.

Rolling back rules: Firebase Console keeps a history of previous rule sets.

**Publishing them by hand, step by step:** open the Firebase Console and the
project, then Build -> Firestore Database -> the tab "Rules". Mark everything in
the box (Ctrl A, on a Mac Cmd A), delete it, paste the whole of `firestore.rules`,
and press "Publish". It works after about a minute, and after ten minutes at the
latest in a page that was open already; nobody has to sign in again.
To go back, choose the earlier version in the list on the left of the same page
and publish it again.

## 5. First admin account (bootstrap)

1. Sign in to the app once with your Google account so it exists in Firebase
   Authentication.
2. In Firebase Console -> Firestore, create collection `acl`, document ID =
   your email in lowercase (e.g. `boss@headstartphuket.com`) with fields:
   `role` = `"admin"`, `workspace` = null, `disabled` = false.
3. Reload the app: the Settings -> User access panel now lets you add
   Dew (`designer`), O (`media`) and Eye (`junior`).

Note: a member signs in with Google or with e-mail and password. Who may enter
is decided by the list under Settings -> User access (`acl`): without an entry
there, or with a disabled one, an account can read and write nothing of the team.

## 6. Security model (summary)

- The public page has NO direct database access. Rules deny unauthenticated
  reads and writes everywhere; the Netlify Function validates and writes with
  the Admin SDK.
- Request tracking needs the request number and the requester's email
  address together, and returns only a minimal status summary for those
  requests. Requests sent from the same device list automatically.
- Request dates and times are checked on the server (real calendar dates,
  real 24-hour times, and an end after the start for photography).
- Every collection is explicitly matched or whitelisted; unknown collections
  are denied, including for the admin.
- ACL: users read only their own record; only the admin lists or edits users.
- Chat and team-request authorship is enforced (`authorEmail` must match the
  signed-in user and cannot be changed afterwards).
- Nobody can rewrite an entry of the activity log, the admin included; only the
  admin can delete one.
- Members write only their own workspace collections, and what is shared by the
  whole team: the events (`school_events`) and the shared cards (`event_tasks`).
  Eye also writes `sop_templates`.
- Which workspace somebody has is worked out once when a list is compared with
  the nine lists of the own tab. Firestore stops after 1,000 steps for one
  request and then refuses it; before this was put right, the last lists in the
  row (notes, assets, settings, templates) could be refused to their own owner.
- Data listeners in the browser now start only AFTER an authorised sign-in,
  so the login screen and the public page no longer attempt (or receive) any
  team data.
- The Director's board has no login, so the private share token is its only
  credential and it is re-checked on every action. An action can do exactly one
  thing: add a record to `director_notes`. It can never change a status, a
  deadline, an assignee or any other stored field, and `director_notes` is
  server-write-only in the rules. Turning sharing off, or resetting the link,
  stops actions immediately, not just viewing.

## 7. Testing the rules

```
npm install
npm run test:rules
```

Requires Java (the Firestore emulator). The suite covers: public visitor,
admin, designer, media, junior, disabled user, and a signed-in user without
an ACL record.

Note: `director_notes` is a new collection. Until the rules in this repository
are published, the workspace cannot read it and Director requests will not
appear in the app, even though the board still accepts them (the server writes
with the Admin SDK, which bypasses rules).

### UI checks and local preview

Run `npm run test:ui` for the dependency-free navigation, contrast-generation,
dialog keyboard, and live-render regression checks. This also checks that every
inline application script parses.

Run `npm run preview:ui`, then open `http://127.0.0.1:4173/preview` for a local
preview using synthetic tasks and an in-memory Firebase adapter. Its controls
switch viewport width and theme and simulate a live refresh. The preview blocks
connections to app services and never uses production account or task data.
Reload the preview after editing source. Shared UI refinements live in
`assets/workspace-ui.css`, loaded after the older inline theme layers.
The small `assets/ui-render.js` module preserves unchanged Overview content
between live updates. See `UI-CODE-REVIEW.md` for reviewed issues, fixes, and
remaining priorities.

The Team Board uses `assets/team-board.css` and `assets/team-board.js`.
Open `/team-board-preview` on the local preview server to check its real server
renderer with synthetic data, without a share token or Firebase credentials. The
preview also answers `/board-action` from the same in-memory data, so the whole
request flow can be tried locally, and `?team={"names":{"junior":"Mint"}}` shows it
with other names and positions. Its filters run locally; Refresh fetches a new
snapshot. Shared tasks appear once and remain visible when filtering for any of
their assignees. Deadline badges use the Bangkok calendar day. UI tests cover
share access, data escaping, filtering, shared-task counts, the Bangkok midnight
boundary, and every rule the action endpoint applies.

### How the board is organised

The board opens grouped by **status**, in the order In progress, Waiting,
Pending, On hold. **Group by** switches between status columns and team-member
columns; the choice is remembered in that browser. Both groupings share one set
of rendered cards, which the browser moves rather than redraws, so a task is
never counted or shown twice and a request badge survives the switch.

The status row above the filters is also the status filter: each category shows
its own colour, its own icon and how many ongoing tasks sit in it, and selecting
one narrows the board to that category. An empty category still appears, so the
full set of states stays visible. A status the board does not recognise is read
as Pending rather than dropped.

Each member keeps the colour their workspace tab already uses (the light-theme
`.tab-btn.a-*` set in `index.html`): Boss school navy, Dew burnt orange, O
orange-red, Eye deep green. That colour carries the member's group card and
every name tag on a task, so the same person reads as the same colour in both
places. A task shared by several people shows one tag per person. The colours
live in `COLOR` in `netlify/functions/team-board.js` and in the `.m-<key>`
custom properties in `assets/team-board.css`; a UI test fails if the two drift
apart. The shared card stays navy and gold, because it stands for the whole
team rather than one person.

Each status has its own accent, tint and glyph, so status is never signalled by
colour alone. On a task card the status owns the left rail and the chip at the
top, the deadline owns the surface tint and its own pill (red overdue, amber for
the next three days), and an open Director request owns the gold flag, so the
three signals never overwrite each other. To add or reword a status, edit
`STATUS` and `STATUS_ORDER` in `netlify/functions/team-board.js` and add the
matching `--s-<key>` custom properties in `assets/team-board.css`.

## 7a. Director requests from the Team Board

The Director opens the shared link, selects any task, and sends one of these,
with an optional message:

| Option | Extra field |
|---|---|
| Please prioritise this task | none |
| Needs to be done by | a date |
| Please hold this task | none |
| Please cancel this task | none |
| Please assign this task to | a name or department |
| Needs discussion on this task | none |
| Please give an update to | a name |
| Other comment or instruction | the message itself |

The board asks for the sender's name the first time and remembers it in that
browser. Each request then lands in three places at once: an amber panel on the
task card in the owner's tab, a **Director requests** group at the top of the
notification bell for the owner and for the admin, and an automatic Team Chat
message. The task itself is untouched, so the owner (or Boss) reads the request,
applies it by hand, and presses **Mark as handled** to clear it. Requests still
open are listed back on the board, so the same thing is not asked twice.

To add or reword an option, edit `netlify/functions/lib/board-actions.js`. The
menu and the server validation both read that one list.

### The Director's approval (round 2 of the tools)

A card that asks the Director for approval (section 9a) stands at the very top of
the board, under **Waiting for your approval**: the longest wait first, with the
words of the asker, the link to the draft, **Approve** and **Ask for changes**. A
press asks for the name, and for the changes in a few words; the second press
sends. The same question stands in the window of the task. The filters leave this
part alone, and without a question it is not there.

The page still never edits a card. The answer is kept in `director_notes`, like a
request, with `question`: the round of the approval, how much was said by then, and
the key which every question gets when it is asked. So a question that was taken back
and asked again is another one. The server takes an answer only while the card asks
this very question, and only once (the note has a fixed id for each question). As
soon as the card's owner, or Boss, has the workspace open, the app puts on the card
what the answer says at that moment and closes the note in the same go (`hear` in
`assets/approval.js`); with several apps open it counts once. Google Sheet, request
form and Team Chat follow as always. The day on the card is the day on which the
Director answered.

- An answer that comes too late, because the question was taken back meanwhile,
  changes nothing. It stays on the card as a Director request with the note "the
  card did not ask any more", so that somebody reads it.
- An answer that could not be saved is shown the same way ("not on the card yet",
  with "Try again") and tried again every minute.
- A shared card that nobody has been given yet stands on the board as long as it asks
  the Director, under "Shared across the team".

A request and an answer follow their card when it goes to another person or to the
Event Board: a note keeps `firstId`, the id the card was made with, and the card keeps
it too. When the card has gone to the board of somebody else, Boss's app puts the
answer there, and only Boss or the earlier owner can close a request (the database
rules go by the `owners` of the note). When the card was deleted, or was finished more
than a week ago, the bell shows the whole request with **Mark as handled**.

## 8. Recommended follow-ups (not yet implemented)

- Firebase App Check (reCAPTCHA v3) for the internal app's Firestore access.
- Scheduled Firestore backups (Console -> Firestore -> Disaster recovery) and
  a CSV export button for TOIL / sick leave / petty cash.
- Archive completed requests to a `requests_archive` collection instead of
  deleting them after the retention window.
- Phased refactor of `index.html` into modules (shell, auth, data, features).
- Boss dashboard upgrades (workload, overdue, capacity) per the improvement
  plan.

## 9. Workspace layout (December 2026, plan 16)

**Overview**, top to bottom:

- Payday and today's date, then **Team Announcements** as one slim line: the
  first thing people see. Pressing it shows them all; New opens the composer.
- **The week ahead:** a strip with what is late, today and the next six days,
  with marks in the colours of the people. A day lists its tasks, and the button
  with the number of open tasks lists all of them. Beside it stands **Team this
  week**: a ring for each person, with what is open, waiting and late.
- The next events as tiles: date, name, days left and a ring of finished tasks.
- The **Event Board** with the Request Centre under it, and the **Master
  Calendar** beside them. The Event Board shows open shared tasks only, folded by
  event and sorted by what is due next, with a Show completed switch.
- A folded **Resources & more** section holds Resources (tabs for department
  links, brand guidelines and the asset library), Today's Menu, Recent Team
  Activity and the Support Staff Calendar preview. It remembers whether it was
  left open.
- `ovLayout()` in the Overview script keeps every card in its slot, including
  cards other scripts add later, and moves only the cards that are out of
  place.

**Member tabs:**

- The heading has the person's colour and a ring with the share of the board that
  is done. Its numbers (active, due soon, done) filter the board.
- Today, the Event Hub (tiles or a time line) and the board follow. Finished and
  canceled cards start folded. A finished one leaves the board after a week; the
  search and the page of its event still find it.
- Side widgets start folded on a first visit. Each header shows its key
  number, so the list fits on one screen.
- On desktop the sidebar slides away to an icon rail. On tablets and phones it
  opens as a drawer from the Widgets button. A widget is moved by its six dots:
  pull them, or press them for two arrows.
- Google Calendar and Upcoming Events are one Calendar widget, with Month and
  Upcoming views.
- The light/dark switch and Settings are in the "..." menu. Each device
  remembers the choice; dark is the default until someone picks light.

**Motion** (all of it stands still when the device asks for less motion):

- A card glides to its new place after every change, and a finished one gets a
  short moment with Undo. It is carried with the mouse; on a phone it is pushed to
  the right for Done or to the left for its status list.
- A dialog opens out of what was pressed. On a phone it is a sheet that can be
  pulled down.
- All timings are tokens (`--m-...`) at the top of `index.html`;
  `tests/ui-step119.test.mjs` fails if a rule uses its own.
- While data is on its way, every place shows the shapes of what is coming. A
  list that cannot be loaded says so and offers another try.

**Forms and events:**

- A dialog the user has typed into does not close on an outside click.
  Closing the task or event form asks "Discard your changes?".
- A new task keeps a draft in the browser, and the next Add Task offers to
  restore it.
- Add Task starts short: description and More details open on demand.
- Design requests ask for the status, the requester and the campaign once.
- Event countdowns delete in one click, with Undo, or after one question if
  the event holds work. Past events fold away, with Clear past events.

**Readability and phones:**

- Every text reaches the 4.5:1 contrast standard in light and dark mode.
  `tests/ui-contrast.test.mjs` checks each colour pair that was fixed.
- On screens up to 640 px, filter pills and small buttons are at least 36 px
  tall (task card dropdowns 32 px) and no text is smaller than 11 px. The
  Overview and Add Task fit a 360 px phone without sideways scrolling.
- iPhones and iPads do not zoom into a field when it is tapped: a small script
  next to the viewport tag adds `maximum-scale=1` on iOS only, and pinch-zoom
  still works. `tests/ui-mobile.test.mjs` covers it.

**Small helpers in `assets/`:**

| File | Purpose |
|---|---|
| `ui-motion.js` | Everything that moves: folding, cards that glide to their new place, the moment of a finished job, dragging, the swipe on a phone, dialogs that grow out of a card, the circle of the other theme. Also the dropdown helper. All of it stands still with reduced motion |
| `ui-dialogs.js` | Background-click protection and the discard question; the keyboard's place in a dialog; the sheet that is pulled down on a phone |
| `ui-render.js` | Draws a list again without losing the keyboard's place, the fields and what is on its way. Holds the boards still between a press and its click, so that a button does not move away from under the finger |
| `ui-tabs.js` | The marker that glides along the tabs |
| `task-draft.js` | New-task drafts |
| `event-board.js` | Grouping and sorting for the Event Board |
| `widget-summary.js` | Key numbers in widget headers |
| `sheet-sync.js` | Google Sheet columns for each member's tab; tested in `tests/ui-sheet-sync.test.mjs` |
| `once.js` | What is saved in one go counts once, also when the answer of the database gets lost and the same is asked for again |
| `work-days.js` | The school's working days and the closed days in Settings |
| `team.js` | The names and positions of the team in Settings (section 9b) |
| `waiting.js` | Who a card waits for, the reminder, "Waiting for you" (section 9a) |
| `checklist.js` | The steps of a card, on the card and in the form (section 9a) |
| `ready-lists.js` | The ready-made checklists on the Templates page (section 9a) |
| `approval.js` | Asking Boss or the Director for approval, and the answer (section 9a) |
| `projects.js` | What a project is: its parts, their order and how far it is |
| `event-plan.js` | What a task of a template brings along (its day, people, priority and checklist), and "Make the plan" (section 9a) |
| `event-cards.js` | The cards of an event move along with it, or are kept as a template (section 9a) |
| `weekly-report.js` | The weekly report: what is finished, next and stuck, to be copied (section 9a) |

Each helper has a matching `tests/ui-*.test.mjs` file.

**Live site:** `netlify.toml` returns "not found" for the plans, README,
review notes, rules, package files, tests, Apps Script and function sources.
A test fails if a new top-level file is added without a rule.

## 9a. Tools for the work (December 2026, plans 18 to 26)

They are built in rounds. An older card needs no change for any of them, and the
columns of the Google Sheet stay as they are.

**Waiting for whom** (round 1)

- A card that goes to Waiting asks "Waiting for whom?" and offers the names used
  most and the suppliers of its event. The question can be left alone.
- The card then says who holds it up and for how many working days. The first day
  is not counted, nor are weekends and closed days. From the third working day
  the line is amber, never red. Another name is another wait and begins today, on the
  card and in the form; there the first day can also be put right by hand.
- The closed days are one list for the team, in Settings (Boss). Until one is
  saved, those of the school year 2026 to 2027 in `assets/work-days.js` count.
  **Once a year the closed days of the new school year must be added in Settings.**
  Each change is made in the list as it stands in the database, so two windows that
  change it at the same moment do not lose each other's days.
- "Remind" writes a polite text in English or Thai to copy, to share from a phone
  or to open as an e-mail. The app sends nothing by itself.
- A teammate who is waited for sees "Waiting for you" in Today and on the bell. A press
  leads to the card; a search, a filter or a folded shelf that hides it there gives way.

**Checklist in a card** (round 1)

- Steps are written in the form (Enter for the next one, the grip or the arrow
  keys to move one) or on the card itself. A list pasted from a letter becomes
  one step for each line. At most 60 steps of 160 letters: what does not fit is said
  and nothing of it is added. A step that could not be saved can be added once more.
- The form saves only the steps that were changed in it, on the card as it is at that
  moment: a step to which a teammate has given other words is not taken off by a form
  that was opened before. For that the form needs a connection. Without one it says so
  and can be opened again with all that was typed.
- When two people give the same step other words, those on the card stay. The others are
  said, and "Save mine" puts them there after all. It writes only over the words that were
  said: when the step has got others once more by then, those are said first.
- The card shows "2 of 5" with a bar; a press opens the steps to tick them there.
  When all are ticked the app offers "Mark as done" and never does it by itself. That
  button only finishes: when a teammate was quicker, it says so and changes nothing.
- Ready-made lists (Design, Photo and video, Event, and any other) are kept on the
  Templates page. A task template may have one, and brings its steps along. A list
  that is changed later leaves the cards alone. When two people change the steps of one
  list at the same time, the second one is asked whose are to stay. No two lists have the
  same name, also when both are made at the same moment or a deleted one is brought back.

**Approval button** (round 2)

- A card in In Progress on the own board has "Ask for approval". The question
  brings the link to the draft along and has room for a few words. Boss or the
  Director can be asked, one of them at a time.
- The card then waits for that answer, with the reminder in English or Thai of any
  other wait. "Take it back" makes it what it was before.
- Boss finds "To approve" on top of the Overview, first in Today and first on the
  bell, the longest wait first, with the link to the draft and two buttons:
  **Approve**, and **Ask for changes**, which needs a few words.
- The Director answers on the Team Board, without signing in (section 7a). The
  answer comes to the card by itself.
- An answer goes to the question that was on the screen. When the draft was sent anew
  in the meantime, nothing is approved: the app says so and shows the new one.
- Who has asked reads the answer on the card and on the bell: "Approved by Boss,
  26 Dec", or "Changes wanted:" with the words and "Ask again".
- A press on that line opens everything that was said so far, round by round, with the
  link to the draft of each round.
- For a design the stage and the number of revisions move along: Review, Approved,
  Revision Required. Boss can also answer with the stage.
- A status or a stage set by hand, on the card or in the form, never writes over an
  answer that has just been given somewhere else. An answer and a move by hand have an
  Undo, as long as nobody has gone on with the card.
- A question ends with its answer, or by the hand of somebody who has seen it. When a
  card is changed on one computer in the very moment in which an approval is asked for on
  another, the question comes back within seconds, and whoever changed the card is told
  what was not kept. It stands as well when it comes while the form of the card, one of its
  menus or the phone's status sheet is open, or while the card is in the hand, and another
  status is chosen there, unless that is Done or Canceled.
- A request of the Director about a card that nobody has been given yet is read and closed
  on the bell. "Show the card" leads to it on the Event Board.

**Event plan** (round 3)

- A task of a template says on which day before or after the event it is due, who
  does it (one person or several), how urgent it is and which checklist it brings.
  Nothing of it has to be filled in.
- Boss and Eye can change the templates at the same moment: each change is put
  into what is saved, never over it. A change that is refused is said, and "Try
  again" makes it once more, with all that came after it.
- **Make the plan** (Boss and Eye), on the page of an event or on the Templates
  page, shows every task of the template with its real date and its people. Each
  can be changed or left out; one press makes all the cards at once, or none.
- A day counts from the event. On a weekend or a closed day the card is due on the
  working day before; when it comes after the event, on the working day after. A
  day that has passed already becomes the next working day. The line says so.
- A card that is there already is not made again, also when Boss and Eye press at
  the same moment. When the event was moved or deleted in the meantime, no card is
  made and the new dates are shown.
- One Undo takes the whole plan back, in the Google Sheet too. A card on which
  somebody has worked in the meantime stays, and that is said.
- **When an event gets another day** the app asks "Move its 8 open cards too?" and
  shows the new date of each. A card where the plan has put it goes where the plan
  puts it now; one that was moved by hand keeps its distance to the event. The day
  of a shoot and of an upload move along. A day that has passed already becomes the
  next working day, but nothing is put off because its event comes nearer. Finished
  and canceled cards stay, and so does a card that somebody moves while the
  question is open. One Undo takes the dates back; the event keeps its new day.
- Boss moves the cards on every board, anybody else the shared ones and the own
  ones; those on the boards of others are named. The rows in the Google Sheet and
  the entries in the Google Calendar move with their cards. A date that somebody
  has changed by hand in the Sheet is asked about first, and a row that is not
  found there any more is said. In the calendar the entry gets the day and the times
  of its card, and the question says so: times that were only typed there by hand are
  lost, because the script sets day and times together. A title or a place written
  there stays, and so does its description, with the old dates in it.
- **When Google gives no answer about a calendar entry**, the app says so, and from
  what time on the calendar button may be pressed again (Google may still be at it
  for some minutes). It then looks for the entry first, so there are not two. The card
  itself remembers that it is waiting, so this holds on every computer, and also when
  the app was closed in the meantime.
- An entry stays with its card: in the calendar where it was made, whoever presses, and
  also when the card goes to another list. When a card is deleted, its entry stays
  as long as Undo is offered, with all that was written on it, and goes then. It goes
  at once when the app is closed or another one is opened before that; Undo makes it
  anew then. An entry that two cards share stays as it is when one of them is deleted,
  and goes with the second one. When the other card has another day, time, title or
  place, the app says so.
- A card, a link or an event is deleted as it stands in the database at that moment,
  with what somebody else has written on it just before, and Undo brings all of that
  back. Until the database has answered, a card or a link is pale. When somebody else
  has deleted it a moment before, or moved it to another list, the app says that it was
  gone already, and offers no Undo.
- When a card says that it is in the calendar and no entry of it is found there
  (somebody has put it in by hand), the app asks before it makes one. So it is after
  "Add manually", too: once a calendar is connected, the app asks first.
- **Add manually** (for whoever has no calendar connected) looks at the card first, and
  opens Google's page with what the card says at that moment. When the card has been
  deleted, or somebody has put it into a calendar just before, the app says so and opens
  nothing. A browser may open a page only right after a press: when it does not, the
  app asks for one more. That one opens the page at once, and the app looks at the card
  again right after it: when somebody has just changed or deleted it, a question says so,
  stays until it is answered, and opens the page again with what is true now.
- **What the calendar cannot do.** The app closed in the middle of its work, or before
  the connection was back: the next press of the calendar button puts it right; only
  when the card was deleted, its entry stays and has to be taken out by hand. The same
  when a card is deleted without a connection, or while the connection breaks, just as it
  is being put into the calendar. An entry that nobody has linked, more than 400 days away from the day of its
  card: it is not found. And when an answer of Google gets lost, Google may finish that
  piece of work minutes later, after a newer change: then the entry stands on the older
  day, or is gone. One more press of the button some minutes later puts that right, too.
- **Save as a template** (Boss and Eye), on the page of an event that is over, keeps
  its cards for the next time: each with its day counted from the event, its
  people, its priority and its checklist. Name and term can be changed, and cards
  can be left out. Undo takes back only what nobody has changed since.
- The form of an event saves only what was changed in it, so what a colleague has
  changed in the meantime stays. When it is refused that is said, and "Open again"
  brings back what was typed.
- The form of a card says so when that card was deleted, or taken back and made
  again, while the form was open. Nothing that was typed is lost: one more press
  makes a new card of it, or puts it onto the one that is there now. A new card
  that is refused is said too, and "Try again" saves the same one once more.

**Weekly report** (round 4, Boss only)

- "Weekly report" stands in the head of "Team this week" on the Overview. It takes
  this week or last week (on a Monday it opens with last week), by person or by event,
  in English or in Thai.
- **Finished** is what was finished from Monday to Sunday of that week. **Next** is
  what is in progress, and what is due by the end of the week after. **Stuck** is what
  waits (for whom, and for how many working days), what is on hold and what is late.
  Next and Stuck are as they stand today, also in the report on last week. A shared card
  counts once, under its first person, with the names of the others. Canceled cards and
  leave are not in it.
- A press on a line changes its words, and the cross leaves it out. The card itself
  stays as it is. Both hold until the page is loaded again, for that week and, for the
  words, that language, also when the card goes to another list. An empty field brings
  the words of the app back.
- "Copy for e-mail" keeps the headings and points. "Copy for Google Sheets" gives one
  row for each line: Week (its Monday), Person, Event, Task, Status, Due, Finished, Note.
  Copied below each other, week by week and without headings from the second time on,
  they become a list to count in. How many jobs Dew has finished since 1 December:
  `=COUNTIFS(B:B,"Dew",E:E,"Finished",G:G,">="&DATE(2026,12,1))`
- The app sends nothing by itself.

**Where it is kept** (no rule of the database had to change)

| What | Where |
|---|---|
| Who a card waits for | On the card: `waitFor` (the name), `waitWho` (a teammate's key or `director`), `waitSince` (the day). They are read only while the card waits |
| The steps of a card | On the card: `checks.<id>` with `text`, `place`, `done`, `by`, `on`. A change writes only the part that was changed, so two people can tick at the same moment |
| When a card was finished | On the card: `doneOn` (the day) and `doneAt` (the moment of the press, also when it was made without a connection), with `statusBefore` and, for a design, `stageBefore`: what it goes back to when it is opened again. All of it is written together with the new status, on own and on shared cards alike. A card that was finished before that (December 2026) and has neither counts from its last change |
| An approval | On the card: `approval` with `state` (`asked`, `approved`, `changes`), `of`, `by`, `on`, `round`, `link`, `say`, the answer (`at`, `name`, `note`, and `came`, the day it reached the card, when that was a later one), what the card was before (`was`, `last`) and `log`, a line for every move (the last 40); that of a question with its words, its link and its `key` |
| The Director's answer, until it is on the card | `director_notes/answer_<firstId>_<question>`, with `question` (`<round>.<lines said>.<key>`) next to the fields of a request. Every note has `firstId`, the id its card was made with |
| Closed days | `dept_settings/closed_days`, field `days` |
| Ready-made lists | `sop_templates/lists`, field `lists.<id>` with `name`, `place`, `steps`; a task template keeps the id of its list |
| Templates of events | `sop_templates/main`, field `terms`: terms with `events` with `tasks`. A task has `id` and `title`, and only when it is said: `day` (counted from the event, -21 is three weeks before, 0 the day itself), `who` (the keys of the people), `priority` (`high` or `low`), `list`. Next to `terms` stands `rev`, a number that grows with every change |
| A card of a plan | In `event_tasks` like any shared card, under the id `p_<event>_<task>` (`p_0_<task>` without an event), with `eventId`, `planTask` (the id of its task in the template) and `planRun` (the same on all cards that were made together). That is how a second press knows what is there already, and Undo which cards are its own. `planDay` (how many days from the event) and `planDue` (the date that came out of it) stay on it too: as long as the card is due on `planDue`, a new day of the event is worked out from its plan and not from the date it has. When that card was given to another event since, the next one has `_2` at the end. One that went to another list got a new id; it keeps the first one (see the next line), so that no other card gets that |
| A card in the Google Calendar | On the card: `gcalEventId` (its entry), `gcalOwner` (whose calendar has it) and `calendarAddedAt`. Before Google is asked for a new entry the card gets `calendarAskedAt` (since when) and `calendarAskedDay` (for which day), and they go when the answer is there. As long as they stand on the card nobody knows whether the entry was made: for seven minutes no second one is asked for, and after that it is still looked for first, around that day, by the mark of the card in its description. That is the id the card was made with, and for the card of a plan also its `planRun`. A card with `calendarAddedAt` alone was put in by hand, or somebody has pressed "Add manually" |
| A card that went to another list | From the Event Board to the board of one person, back, to somebody else's board, or with the tool that moves old event cards onto the Event Board: it gets a new id there, and keeps the one it was made with as `firstId`. Its rows in the Google Sheet answer to that one for good, so they stay its own. Only when another card has that id as well (an original that this tool has kept beside its copy, for example), "Refresh all" gives it rows of its own, and its `firstId` is empty from then on |

## 9b. Names and positions (January 2027, plan 28)

Boss changes them in **Settings**, with their own save button. An empty field gives the
standard one back (`MEMBERS` in `index.html`).

- When a name is another one now, the app asks who it is. "The same person": old messages,
  ticks and approvals show the new name, too. "Somebody new": they keep the old name, and
  everything from now on has the new one.
- Only what was changed is saved, and there is one Undo. What was changed on another
  computer in the meantime is not written over; the form says so.
- Everybody who has the app open sees the new ones at once, without loading the page again,
  and nothing that somebody is typing is lost. Each device also keeps the names it heard
  last (`bb_team` in the browser), so the page opens with the right ones.
- When somebody new takes over a place, their account is a step of its own: add it in
  Settings under "User access", and take the old one out there.
- The tabs of the Google Sheet keep their names (Boss, Dew, O and Eye), because its script
  knows them by name.
- They are kept in `dept_settings/team`, which every member may read and only Boss may
  write: `names`, `positions` and `before`, each with one part for `boss`, `dew`, `o` and
  `junior`. `before` has the earlier names of that place, the oldest first (the last 20):
  `name`, `until` (the moment of the change) and `same` (the person stayed the same).
- The Director's Team Board takes them from the same place when it is opened or refreshed
  (`netlify/functions/lib/team.js`).
- What was written earlier has the right name for its day: the later one as long as the
  person is the same, its own once somebody new has come. The work itself goes with the
  place and shows whoever is there now. A name typed under "Assigned by" follows, too, when
  it is one of the team's, also with "Khun" or "K." in front of it, and also where several names
  stand there ("Dew and Eye"). The card keeps beside it who is meant (`meant`, with
  `assignedBy` and `dzRequestor`, each with `who`, the place in the team, and `at`, a moment in
  which that person was called so), because the name may go to somebody else one day. `who` is
  empty for everybody outside the team, and `guest` for somebody who has sent a request: that
  name stays as it was typed there, also when one of us is called the same. Where several names
  stand there, `who` is a list with `who` and `at` for each of them. A card from before that
  goes by the moment it was made.
- While names are being saved the fields and the two answers are locked. An Undo keeps both
  names in `before`, as one person, so what was written in between has the right name as well.
- For new parts of the app: ask `memberName(key)` and `memberRole(key)` at the moment of
  drawing, and never write a name into a text. What is drawn only once puts the name in with
  `nameHTML(key)`, or listens to `nameschanged`. For something from an earlier day ask
  `nameAt(key, day)`, and for a name that was saved as text `nameWritten(text, day)`.

## 10. Google Sheet link (November 2026)

Once the link is set up, a new card is also added as one row in its owner's
tab of the team's **Marketing & Communications Tracker** sheet: **Boss**,
**Dew**, **O** or **Eye**. A shared card gets a row in **every** assigned
person's tab, each in that tab's own columns and words (plan 10); the card
remembers them as `sheetRows`, one entry per person (older cards keep the
single `sheetRow`, which is still understood). A row that was added while the
database could not be asked stands there as `<card>:<person>` until the card is
looked at the next time. A shared card with nobody assigned gets no row. Cards
that existed before the link was set up are not copied automatically: the card
button and Refresh all (below) send them.

Editing a linked card updates each of its rows, and only the cells that changed.
This includes the form, the status menu, Dew's design stage, the done tick and
Undo. Someone added to a shared card gets a row; someone taken off gets their
row's Status set to their tab's cancel word. Deleting the card sets every row's
Status to that tab's cancel word: **Canceled**, **CANCELLED** or **Cancel**.
Undo puts the status back. **When a card is completed, reopened, deleted or
restored, the Status follows the app without asking**, in every row, even if
someone changed it in the sheet. Task rows are never deleted.

Every other tab is never touched. The script only accepts the four tab names.
It never writes headings or overwrites formula cells. New rows go under the
last task. Dew's tab runs newest first, so its new rows go right under the
newest tasks at the top. Empty spacers and rows with only formulas do not count
as tasks. The script inserts a fresh row so the sheet's table grows with it.
It copies row formulas shared by neighbouring rows, such as Dew's Duration and
O's watermark date.

**Nothing in the sheet is overwritten without asking (Boss's rule, plan 9).**
Before changing a cell, the script looks at what is there. It writes only into
an empty cell, a cell that already holds the new value, or a cell that still
holds what the app wrote before (the app sends that as `expect`). If someone
typed something else, nothing is written: the app shows the difference
("sheet ..., card ...") with **Update the sheet** and **Keep the sheet**, and
only "Update" overwrites those cells (`force`). A field emptied in the app never
blanks a cell on its own. Rows are never deleted.

**The Google Sheet button on each card** (after Calendar, shown while the link
is on) adds an old card or refreshes one already in the sheet. When the same
task is typed once in the owner's tab (same name, and the same due date when
both have one), the card is linked to that row instead of being added twice;
several rows with that name are left for a person to sort out.

**Refresh all** (Settings > Google Sheet link, Boss only) compares open cards and
cards already in the sheet with the sheet, in batches of 25. What this page is still
sending to the sheet arrives first. It then shows what would
change (to add, to link, to update, already matching, need a look, rows of
deleted cards) and writes nothing until **Apply**. It works per card and
person, so shared cards that were only in their first person's tab get their
missing rows. Differences are listed unticked, except the Status of a card that
is done in the app, which is ticked; only ticked cells are overwritten. Rows the
app added for cards that were later deleted, and rows of people taken off a
card, are listed ticked and get Status Canceled; rows typed by hand are never
touched. The script actions behind these are `sync` and `sweep`, both with a
check mode that writes nothing; both work on one person's tab at a time.

**What goes in each column:**

| Tab | Sheet columns and card values |
|---|---|
| Boss | Event = event name; Task = title; Status = status; Due Date = due date; Assigned by = assigned by; Note = Description and Notes |
| Eye | Event, Task, Status and Due date = as Boss; Event owner = assigned by; Notes = Description and Notes |
| Dew | Assigned by = assigned by (or the design requestor); Task = title; Priority = High, Medium or Low; Due date = due date; Status = design stage or general status; Details Provided = Description; Additional Details = Notes |
| O | Task = title; Time = shoot start - end; Assigned by = assigned by; Status = status; Date = shoot date; Due Date = due date; Photo - FIle Location = shoot location; FIle Location = file location |
| O (continued) | Notes = "ส่งเมลแล้ว" when Mail sent is ticked, otherwise empty; Media = Photo, Video or Photo&VDO for Photos, Videos or Both; Upload date = upload date; Watermark deleting date = watermark date, unless the cell has a formula |

Event name comes from the shared card label, event picker, O's event or Dew's
brand. Dates are written as real dates. Dew's Estimate Time, Start and Finish
are left for Dew; Duration keeps its formula. O's Watermark is left for O.

**Status words per tab:**

| App | Boss and Eye | O | Dew (general card) |
|---|---|---|---|
| Pending | Not started | Not started | Ready to do! |
| In Progress | In progress | In progress | In progress |
| Waiting | Waiting for approval | Blocked | Waiting for response |
| On Hold | On hold | Blocked | " Hold" (leading space) |
| Done | Completed | Completed | Completed |
| Canceled | Canceled | CANCELLED | Cancel |

Dew's design stage supplies the status while the card is Pending, In Progress
or Waiting: Waiting for Brief → Information needed; Brief Received → Ready to
do!; In Progress → In progress; Review → Waiting for response; Revision
Required → Edit; Approved → "File Prepared " (trailing space); Delivered →
Completed. On Hold, Done and Canceled use the table above.

**Setting it up:** follow [google-apps-script/SHEET-SETUP.md](google-apps-script/SHEET-SETUP.md).
Boss pastes the Web app URL and secret in **Settings > Google Sheet link**,
tests the connection, then clicks **Save**. They are stored in
`dept_settings/sheetsync`: everyone in the team reads, only the admin writes,
so no rule change is needed. **Test connection** lists the four tabs, their
headings and whether the script can write there. The script must run from a
Google account that can edit all four tabs. O's tab is protected.

**Keeping it safe:** text that starts with `=`, `+`, `-` or `@`, or looks like a
number, is stored as plain text. Nothing typed in the app or the public Request
Centre can become a formula through the link. Treat the URL and secret together
like a key and keep them private. The script refuses to work with its sample
secret. This repository is public, so the sheet's ID and the secret are never
committed. A test copy of the sheet should not be shared as "anyone with the
link can edit".

**Which sheet:** the sheet's ID lives only in the Apps Script project
(`SPREADSHEET_ID`), never in this public repository. To change sheets, change
it there. Choose **Deploy > Manage deployments > pencil icon > Version:
New version > Deploy**. The URL stays the same. Press **Test connection** in
Settings and check all four tabs' headings and write access. Heading matching
ignores emoji, capitals and punctuation. If a column is renamed to something
else, that column is skipped until `assets/sheet-sync.js` is updated. Each tab
still needs a Task heading so the script can find its heading row.

**Tests:** `tests/ui-sheet-script.test.mjs` runs the script against a fake
Google Sheet shaped like the real tabs. `tests/ui-sheet-sync.test.mjs` checks
columns and status words. `tests/ui-sheet-link.test.mjs` and
`tests/ui-sheet-edit.test.mjs` check the app side.
`tests/ui-sheet-request.test.mjs` checks server-created Request Centre cards.
`tests/ui-sheet-refresh.test.mjs` and `tests/ui-sheet-refresh-all.test.mjs`
check the card button and Refresh all.
Run them with the rest of the UI checks using `npm run test:ui`.

Request Centre cards created by the server are sent too:
`netlify/functions/submit-request.js` reads the same settings and sends the new
Dew or O card after creating it. A sheet problem never fails the request and
is recorded in `rc_failures` (stage `sheet-link`) for Boss to follow up.
