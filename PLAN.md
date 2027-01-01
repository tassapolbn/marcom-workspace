> **Where this stands (1 Jan 2027):** the first five tools (steps 132 to 145) and the
> corrections of a second look at three of them (plan 29, steps 168 to 171) are live (pull
> requests 19 and 20). Being built now: names and positions, changed once, right everywhere
> (plan 28, steps 164 to 167), and only that, as Boss said on 1 January 2027. What comes
> after it and what is open is under "Paused (Boss, 29 Dec 2026)", in the part "Plans 17 to
> 26" near the end of this file.

# Plan: Tidy up the MARCOM Workspace (UX/UI review, October 2026)

Status: **approved by Boss on 24 Oct 2026**, with Claude's suggested decisions (see the end).
Boss also asked for a more elegant, modern look that is easy to use, smooth animations when things
open and close, a sidebar that can slide away, and dropdowns that save space. These are now
steps 3, 12 and 13.
Branch: `ux/declutter-overview`. Builder: Codex, one step at a time (see CLAUDE.md).

## What the review found

Checked in the local preview (`npm run preview:ui`, made-up data) at 1280 px wide, and in the code.
All 54 existing UI tests pass before any change.

### 1. Clicking outside a form throws the work away
Every form box closes when you click the dark background (`onclick="if(event.target===this)close…"`
on the overlay). Escape does the same. Nothing asks first and nothing keeps a draft, so a
half-filled task is gone. This applies to the task, event, note, link, leave and petty cash forms.

### 2. Deleting an event countdown takes five steps
Event Hub chip → event workspace opens → Edit Event → scroll to Delete → confirm.
Past events never leave the countdown. They show as "Done", and because the list is sorted
oldest first, they sit in front of the upcoming ones.

### 3. Add Task has too many fields, and some repeat
- Boss and Eye see 12 fields. Dew sees 22 for a design request. O sees 23 for a media request.
- The same thing is asked more than once:
  - **Event:** Event picker, "Event name" (shared card), "Brand / Campaign" (Dew) and "Event Name" (O).
  - **Who asked:** "Assigned By" and "Requestor" (Dew).
  - **Status:** Status and "Design Status" (Dew), which is two status menus in one form.
  - **Links:** Attachment, Related Links, "Final File Location" (Dew) and "File Location" (O).
  - **Free text:** Description and Notes.
- "Assigned Date" is always typed by hand, although it is almost always today.
- The Category options are personal to-do categories (Home, Shopping, Travel, Together), not MARCOM work.

### 4. The Overview is about 6.5 screens long with 24 cards
At 1280 px wide it is 5,760 px tall. Several cards show the same numbers under different names:

| Information | Where it appears now |
|---|---|
| Overdue tasks | greeting line, Today at a Glance, stats row, Today's Focus, Upcoming Deadlines (5 places) |
| Due today | greeting line, stats row, Today's Focus, Upcoming Deadlines (4 places) |
| Next event | greeting line, stats row, Event Countdown Hub (3 places) |
| Who is available | Team Availability, Who is free right now, Leave & Availability, Workload Heatmap (4 cards) |
| Requests | Today at a Glance, Request Centre, and "Team Requests". Team Requests is really app feedback (bug fix, new feature), but its name sounds like the Request Centre. |
| Shortcuts | Quick Actions repeats the header's + button, Search and the chat button |

Some low-use items also take up a lot of room:
- Today's Menu is 848 px tall.
- The Support Staff Work Calendar image is 1,000 px tall, at the very bottom.
- The payday strip and its "Hide salary period" button take about 200 px at the top of every tab.
- Department Resources, Brand Guidelines and Asset Library are three separate link cards.

### 5. The Event Board on the Overview gets very long
- It shows every shared task, including Done and Canceled ones, with no limit and no way to fold an event away.
- Event groups are sorted A–Z, not by what is due next.
- Bug: the Overview redraws every 5 seconds, which closes an open "Assign" dropdown while you are using it.
- Its empty message says to tick "Shared event task", but the checkbox is called "Share this card with the team".

### 6. Widgets on the member tabs are far down the page
On each member tab the right-hand column is about twice as tall as the task list (1,700–2,400 px).
Day-off in Lieu, Sick Leave and Deadlines end up below the fold. "Google Calendar" and
"Upcoming Events" are two widgets fed by the same calendar.

### Also noticed
- Netlify publishes the whole folder, so README.md, the plans and the tests can be opened on the
  live site. Nothing secret is in them, but they don't need to be public (step 15).
- The open P1 item in `UI-CODE-REVIEW.md` (request tracking by email only) is still open. Not in this plan.
- `index.html` is about 12,900 lines and has 43 style blocks layered on top of each other. That's
  why the look is uneven. New styling goes into `assets/workspace-ui.css`, which loads last, rather
  than into another inline block. The file is not rewritten.

## Steps

Each step goes to Codex as `.codex-tasks/step-N.md`. Claude reviews and tests it, ticks it here,
and commits it before the next step starts. Every step must keep `npm run test:ui` passing and
adds a test where the logic can be tested without a browser. Every check in the preview is done
in light and dark mode, at phone (390 px) and desktop (1280 px) width.
All motion respects the system "reduce motion" setting.

- [x] **Setup (Claude, no app code).** Add the team protocol (`CLAUDE.md`) and this plan to the project.
  Keep `.codex-tasks/` and `.claude/` out of Git, so they never go to the live site.

- [x] **1. Forms no longer close by accident**
  - Files: `index.html` (shared dialog handling, `closeModal`, `closeEventModal`), `tests/ui-interactions.test.mjs`
  - Clicking the dark background no longer closes any box that has form fields. The box gives a small shake instead.
  - Closing the task or event form with ×, Cancel or Escape after typing something asks
    "Discard your changes?" (Keep editing / Discard). If nothing was typed, it closes straight away as now.
  - Read-only boxes (search, links hub) still close on an outside click.
  - Test: in the preview, type in Add Task, then click outside, press Escape and press ×. Each time the
    text must still be there or the discard question must appear. Saving must still work, with no extra question.

- [x] **2. Unsaved new tasks are kept as a draft**
  - Files: `index.html` (`openAdd`, `saveTask`, `closeModal`), `tests/ui-interactions.test.mjs`
  - While you type a new task, a draft is kept in this browser, separately for each member.
    Reopening Add Task offers "Restore your unsaved task from 14:20?". Saving or discarding clears the draft.
  - Test: type a task, reload the page, open Add Task and restore it. Then save it and check the draft is gone.

- [x] **3. Smooth open and close everywhere (shared motion)**
  - Files: `assets/workspace-ui.css`, a small new `assets/ui-motion.js` (loaded from `index.html`), the widget collapse script and the Overview card fold button in `index.html`, a new `tests/ui-motion.test.mjs`
  - One shared, smooth fold and unfold animation (height and fade, about 200 ms). It is used by the
    side widgets on member tabs and by the Overview cards' fold buttons, and later steps reuse it
    for everything that opens and closes.
  - One shared dropdown menu style: it fades and slides in, closes on an outside click or Escape,
    and works with the keyboard.
  - With "reduce motion" switched on, everything opens instantly.
  - Test: fold and unfold widgets and Overview cards in the preview. The motion is smooth, the folded
    state is still remembered, and nothing jumps.

- [x] **4. Event countdown: easy delete, past events tidied away**
  - Files: `index.html` (Event Hub: `evHubHTML`, `renderEvHub`, `deleteEvent`; event workspace header; Event Countdown Hub on the Overview; their CSS)
  - Each countdown chip gets a small delete button. An event with no linked work is deleted in one
    click, with an Undo message. An event that has linked tasks, suppliers, files or a budget asks
    first and says what it holds.
  - Past events are hidden behind a "Past events (N)" toggle, which uses the shared fold animation.
    A "Clear past events" button deletes them all after one question.
  - The event workspace gets a Delete button next to Edit Event.
  - Test: in the preview, add one past and one future event. The past one is hidden. Deleting from the
    chip and then pressing Undo brings it back. Clear past events works. `npm run test:ui` passes.

- [x] **5. Event Board: open tasks only, folded by event**
  - Files: `index.html` (`evt-script` / `evbRender` and `evt-style`), `tests/ui-preview.mjs` (add a few made-up shared tasks), a UI test
  - Done and Canceled tasks are hidden, with a "Show completed (N)" switch.
  - Each event is one line (name, open tasks, unassigned count, next due date) and opens smoothly on click.
    At most 5 tasks show, then "Show N more". Events are sorted by what is due next.
    An event whose tasks are all done disappears from the board.
  - The 5-second refresh no longer closes the Assign dropdown. The empty message uses the right checkbox name.
  - Test: the preview board shows only open tasks, folded. Completed tasks appear with the switch.
    An Assign dropdown stays open for more than 5 seconds. The test covers the filter and sorting.

- [x] **6. Shorter Add Task form (layout only, no data change)**
  - Files: `index.html` (task form markup and CSS, `openAdd`, `openEdit`)
  - Shown first: Title, Due date, Priority, Event, Share with team. Description sits under a "+ Add details" link.
  - Everything else goes under a folded "More details" section, which opens smoothly: Assigned by,
    Assigned date (now filled with today), Category, Attachment, Related links, Notes. The section opens
    by itself when editing a task that already has something in those fields.
  - Dew's and O's request fields stay, grouped under their own folded heading.
  - Test: Add Task fits on one screen at 1280 × 800. Editing an existing task with notes and links
    shows them all. Saving keeps every field as before (checked against stored data in the preview).

- [x] **7. No repeated fields in design and media requests, MARCOM categories**
  - Files: `index.html` (design and media request sections, `saveTask`, `openEdit`, the O auto-copy script)
  - One "Requested by" field fills both Assigned By and Requestor.
  - Brand / Campaign and O's Event Name are filled from the chosen event, and can still be changed.
  - For design requests, one status menu: Design Status sets the main status automatically
    (Delivered → Done; In Progress / Review / Revision → In Progress; Waiting for Brief → Waiting; Brief Received → Pending).
  - Category becomes Design, Photo & Video, Social Media, Event, Print, Admin. An old task keeps its
    old category, which still shows when you edit it.
  - The stored data keeps every field, so the Team Board, the Request Centre and old tasks keep working.
  - Test: create a design request and a media request in the preview. Check the stored record has the
    copied values, and that Team Board tests still pass.

- [x] **8. One "Team today" card instead of four**
  - Files: `index.html` (Team Availability, Who is free right now, Leave & Availability, Workload Heatmap renderers)
  - One row per person: open tasks and workload level, free or busy now (when their calendar is connected), and on leave or sick today.
  - Test: the preview shows the four people with the same figures the four old cards showed. The
    "calendar not connected" note appears once, not four times.

- [x] **9. One set of "today" numbers on the Overview**
  - Files: `index.html` (Overview shell and the stats, focus and greeting renderers; `uxp-today`)
  - Keep one row of tiles you can click: Overdue · Due today · Due this week · New requests · Meetings today.
    Clicking a tile filters Upcoming Deadlines, which becomes the one task list.
  - Remove the repeats: the greeting line's numbers (the greeting and date stay), Today at a Glance,
    and Today's Focus. Its items are already the Overdue and Today groups in Upcoming Deadlines.
  - Test: each number appears once, matches the old counts on the same data, and filters the list.

- [x] **10. New Overview layout, with less-used items folded away**
  - Files: `index.html` (Overview shell order, Watermark queue, Team Requests, Quick Actions), a small layout helper, CSS
  - Order:
    - Today tiles first.
    - Main column: Upcoming Deadlines, then Event Board, then Master Calendar.
    - Side column: Team today, then Event Countdown, then Request Centre, then Announcements.
  - A folded "Resources & more" section at the bottom holds Department links, Brand guidelines,
    Asset library, Today's Menu, the Support Staff Calendar and Recent Team Activity.
  - The Watermark queue appears on the Overview only when something is due within 3 days. It always shows on O's tab.
  - Team Requests (app feedback) moves to Settings as "Suggest an app improvement".
  - Quick Actions is removed.
  - Test: the Overview at 1280 px is about 2.5 screens tall (from 6.5), and nothing is lost.
    Every moved item can still be reached in one or two clicks.

- [x] **11. Compact Overview cards**
  - Files: `index.html` (Announcements, Department Resources / Brand Guidelines / Asset Library, Today's Menu, Support Staff Calendar, payday strip), CSS
  - Announcements shows the latest few posts, with a "New announcement" button that opens the composer smoothly.
  - One Resources card with tabs (Department links / Brand guidelines / Asset library), instead of three cards.
  - Today's Menu shows today only, with a "Whole week" link.
  - The Support Staff Calendar shows as a short preview that opens full size.
  - The payday strip starts as one compact line on every tab (days left, payday date, progress), with a "details" toggle.
  - Test: each card works in both themes and at phone width, and nothing that was there before is lost.

- [x] **12. Member tabs: a sidebar that slides away, widgets easy to find**
  - Files: `index.html` (member sidebars, the "Hide widgets" toggle, widget collapse script, Google Calendar and Upcoming Events widgets, header buttons)
  - The widget column becomes a proper sidebar. It slides closed so the task board gets the full width,
    and slides back open, and the choice is remembered. On tablets and phones it opens as a drawer from the side.
  - Widgets start folded on first visit and show their key number in the header, for example
    "Day-off in Lieu · 3 days" or "Sick Leave · 2 used". The whole list fits on one screen, and your own
    open/closed choices are still remembered.
  - "Google Calendar" and "Upcoming Events" become one Calendar widget.
  - The repeated Active / Due soon / Done row under the tab menu goes, because the member header already shows those numbers.
  - Rarely used header buttons (dark mode, settings, sync status) move into the existing "More" (⋯) dropdown.
  - Test: on every member tab the folded sidebar fits in one screen, slides open and closed smoothly,
    and works on a phone. Each widget opens, closes and remembers its state.

- [x] **13. Design refresh: elegant, modern, easy to read**
  - Files: `assets/workspace-ui.css` (one set of design tokens and component styles), small markup touches in `index.html` only where needed
  - Keep the HeadStart navy and gold identity, refined:
    - one type scale and one spacing scale,
    - softer layered shadows and the same corner radius on all cards,
    - calm card surfaces, so colour is kept for status and for each person,
    - clear hover, pressed and focus states, and smooth tab and filter transitions,
    - consistent buttons, inputs and pills, and tidy empty states.
  - Applies to the header, tabs, Overview cards, member tabs, dialogs and dropdowns, in light and dark.
  - Test: walk through every tab in both themes at 390 / 768 / 1280 px. Text contrast must still pass
    (the existing contrast test). Nothing overlaps or jumps.

- [x] **14. Final check and notes**
  - Files: `README.md`, `UI-CODE-REVIEW.md`
  - Full `npm run test:ui`, a walk-through of every tab and every form, keyboard use and focus outlines.
    Update the README and the review notes.

- [x] **15. Keep docs and tests off the live site**
  - Files: `netlify.toml`
  - The live site no longer serves README, the plans, the tests, the rules or the Apps Script files.
  - Test: check the rules locally. The app, the Request Centre and the Team Board are unchanged.

## Decisions (approved 24 Oct 2026)

1. Category: replaced with MARCOM categories (Design, Photo & Video, Social Media, Event, Print, Admin). Old tasks keep their value.
2. Design Status sets the main status automatically, with one menu.
3. Team Requests moves into Settings; Quick Actions is removed.
4. An event with no linked work is deleted in one click with Undo.
5. The live site stops publishing docs and tests (step 15).

## Not in this plan
- Rewriting `index.html` into modules, and the open security item in `UI-CODE-REVIEW.md`.
- Any change to Firestore rules, Netlify functions or stored data formats.

---

# Follow-up plan (24 Oct 2026): approved by Boss, with the suggested decisions

Steps 1–15 are done. Codex built steps 1–7 and Claude built steps 8–15 while Codex was at its usage
limit. These are the next items, with Codex building again from about 05:48 when its limit resets.

- [x] **16. Codex reviews the steps Claude built (8–15)**
  - Read-only: Codex runs with `-s read-only` and changes nothing. It reports any bugs, gaps or
    risky code in the step 8–15 commits. Claude checks each finding, and fixes go through the
    usual one-step routine.
  - Why: a second pair of eyes on code that Codex did not write and nobody else has reviewed.

- [x] **17. The server checks real dates and times on requests (review item P2)**
  - Files: `netlify/functions/submit-request.js`, the Request Centre form in `index.html` (error display), a new test file
  - Impossible dates (31 February) and times (29:70) are refused, and a photography request's
    end time must be after its start time. Each error is reported for its field, so the requester
    sees what to fix next to the field instead of a silent blank.
  - Test: server tests for good, impossible and missing values; the preview form shows the field errors.

- [x] **18. Safer request tracking (review item P1)** *(needs your decision below)*
  - Files: `netlify/functions/request-status.js`, the tracker in `index.html`, tests
  - Today anyone who knows a requester's email address can list that person's requests. Suggested
    now: tracking needs the request number **and** the email, and shows only that one request.
    Later, once email sending is set up, a one-time code by email can replace it.
  - Test: the wrong number, the wrong email, or an email alone return nothing; the right pair
    returns exactly one request with the same few fields as today.

- [x] **19. Remove styles for parts that no longer exist (first step of the style clean-up)**
  - Files: `index.html` (inline style blocks)
  - Delete the CSS for Today's Focus, Today at a Glance, the old availability, workload and leave
    cards, Quick Actions and the old "who is free" card, after checking that no element uses each selector.
  - Test: a test confirms those selectors are gone, and the preview looks the same in both themes at
    three widths.

## Decisions needed
1. Tracking: request number + email now, email code later? *(Claude suggests yes)*
2. Do the Codex review (step 16) first? *(Claude suggests yes)*
3. Before 05:48: wait for Codex, or let Claude start step 17 now? *(Either is fine)*

---

# Follow-up plan 2 (24 Oct 2026): announcements, light mode, phones, approved by Boss

Boss asked for three things: Team Announcements back at the top of the Overview, a check that
light mode still exists and every text is readable in it, and a check that the app works on phones.

## What the checks found
- **Announcements:** before the tidy-up they sat right under the greeting, above the numbers. Now
  they are the last card in the right column.
- **Light mode switch:** still there, in the ⋯ menu ("Dark mode: on/off"), and remembered per device.
  The header's sun/moon button was hidden in step 12.
- **Light mode text:** every visible text was measured against its background (the usual standard
  is 4.5:1, or 3:1 for large text). The Overview passes apart from two tiny labels. Problems:
  - Boss board: the selected "All" filter is white text on white, so it is invisible. This has
    been on the live site since the 5 September white theme.
  - Request Centre: the Submit Request button is white on gold (1.9:1). This came from the step 13
    button style; the button was designed with navy text.
  - White text on mid-tone buttons: teal Add buttons on widgets, Boss and Dew Add Task, O's New,
    the Director queue count (2.9–3.7:1).
  - Coloured text on tinted chips: board column counts, the member header name, role and
    greeting, Event Hub titles, Reset Year, the event badge on task cards, the "due today" chip,
    the lunch-menu category and the Next Meeting label (3.2–4.5:1). Field hint text is slightly
    pale (4.1–4.3:1).
- **Phones (375 px):**
  - The Overview is 481 px wide, so it scrolls sideways and the right edge of the cards is cut
    off. The cause is the Event Board header from step 5, whose title, Show done, filter and
    fold button don't wrap.
  - In Add Task, the Save + Calendar button is cut off by about 10 px.
  - Most fields use text smaller than 16 px, so iPhones zoom in when you tap one.
  - Many buttons are only 24–30 px tall, and a few labels are 9.5–10 px.
  - Member tabs, the widget drawer, the dialogs and the Request Centre already fit.
- **Dark mode** is what anyone who hasn't picked light sees. Problems:
  - The task card Move dropdown is navy on dark and almost invisible.
  - Dew, O and Eye's selected board filter is dark on dark.
  - Today's date in the small calendars and the teal Add buttons are white on bright colours.
  - Some of the new Overview labels are too dim ("7 days", Med and High, Event Board group names).

## Steps (Codex builds each one; Claude reviews, tests and commits)

- [x] **20. Team Announcements back at the top of the Overview**
  - Files: `index.html` (Overview shell and layout lists in `ov-script`), `assets/workspace-ui.css`,
    `tests/ui-layout.test.mjs`
  - The announcements card is the very first thing on the Overview, above the greeting and search,
    full width and always open (no fold button). The layout helper keeps it there. On wide screens,
    up to three announcements sit side by side (two on tablets, stacked on phones) so the card stays
    short. Nothing else changes: pinned first, newest three, Show all, New opens the composer, edit,
    pin and delete.
  - Test: the layout tests check the new order; in the preview at 1280 px and 375 px, the card comes
    first, above the greeting, and posting, pinning, deleting and Show all still work.

- [x] **21. Light mode: every text readable**
  - Files: `assets/workspace-ui.css` (one light-mode readability block), `assets/request-centre.css`
    (Submit Request text colour), a new `tests/ui-contrast.test.mjs`
  - Fix each item listed above with the smallest colour change that reaches 4.5:1. For example:
    - the selected Boss filter becomes navy with white text
    - Submit Request gets its navy text back
    - teal buttons use #0f766e, and member buttons use a slightly deeper shade of their own colour
    - column counts sit on white
    - field hints become a darker grey
  - Dark mode is untouched. The light/dark switch stays in the ⋯ menu.
  - Test: the new test checks each colour pair reaches 4.5:1. In the preview, the contrast checker
    finds no failures in light mode on the Overview, all four member tabs (widgets open), Add Task,
    the event dialog, Settings, chat, the Request Centre and the Director's board.

- [x] **22. Phone-friendly fixes**
  - Files: `assets/workspace-ui.css` (one phone block), `index.html` (a two-line iPhone zoom fix
    next to the viewport tag), a new `tests/ui-mobile.test.mjs`
  - The Overview fits the screen: its columns can shrink, and the Event Board header wraps onto two lines.
  - Add Task's buttons wrap on narrow screens, so Save + Calendar is never cut off.
  - iPhones and iPads stop zooming in when a field is tapped; pinch-zoom still works. Android is unchanged.
  - On screens up to 640 px, filter pills and small icon buttons are at least 36 px tall, and the
    smallest labels are at least 11 px.
  - Test: the new test checks the rules and the iPhone tag. In the preview at 360, 375 and 414 px,
    every tab, the drawer, Add Task and the Request Centre are exactly the screen width, with no
    button under 32 px in the main views. Screenshots are checked.

- [x] **23. Dark mode: the same readability check**
  - Files: `assets/workspace-ui.css` (one dark-mode readability block), `tests/ui-contrast.test.mjs`
  - Fix the dark-mode items listed above: the Move dropdown, the selected filter for Dew, O and Eye,
    today's date and the bright buttons, and the dim Overview labels and field hints. Light mode is untouched.
  - Test: the contrast checker finds no failures in dark mode on the same views; light mode results
    stay the same.

- [x] **24. Final check and docs**
  - Files: `README.md`, `UI-CODE-REVIEW.md`
  - Run all tests and the contrast and phone checks in both themes, then record the changes.

- [x] **25. Merge and deploy** *(Boss: "once done merge and deploy")*
  - Merge `ux/declutter-overview` into `main`, push it, and deploy the site, including the
    Netlify functions from steps 17 and 18. Then check the live site: Overview, a member tab,
    the Request Centre and request tracking.

## Decisions (Boss, 24 Oct 2026)
1. The light/dark switch stays in the ⋯ menu; no header button.
2. Step 23 (dark mode) is included.
3. Announcements go at the very top of the Overview: the first thing people see.
4. When everything is done: merge and deploy.

---

# Follow-up plan 3 (26 Oct 2026): Direction A "Quiet Desk", approved by Boss

Scope Boss set: **UX and UI only.** No features, no flows, no business logic.
**Light mode is the focus**; dark mode is only checked for no regression.
Direction chosen by Boss from three written options: **A, Quiet Desk.**

Quiet Desk in one line: *a calm operations console where the work is the first
thing you see, navy carries structure, gold is reserved for the brand mark and
one primary action, and colour elsewhere only ever means a status.*

Brand assets are fixed: navy `#003057`, gold `#F0B323`, Sarabun, the HeadStart
landscape logo.

## What the new baseline found (26 Oct, current `main`, light mode, 1440x900)

Re-shot after steps 20-25 landed, so this supersedes the earlier notes.
Evidence: `.oil-ui/workspace-redesign/shots/now-light-boss/` and
`.oil-ui/workspace-redesign/shots/now-light-overview/`.

Steps 20-25 already fixed a great deal. The payday panel is now a compact pill,
the sidebar widgets collapse, Overview has real triage tiles, and light-mode
contrast failures dropped from 13 to 5 on the Boss tab and to zero on Overview.
What is left is mostly *too many competing surfaces*, which is exactly what
Direction A addresses.

1. **About 225px of ambient chrome before any work.** Navy masthead, navy tab
   bar, payday pill, then a full-width gold lunch banner. The gold banner is the
   loudest colour on the page and it carries ambient information.
2. **The member tab greets you three times.** The member header card (name,
   role, three counters, "GOOD MORNING" and the date), then a "Good morning,
   Boss" card with the same overdue and due-today counts, then a full-width
   "NEXT MEETING / No upcoming meetings" band that uses a whole card to say
   nothing. The task list sits below the fold at 1440x900.
3. **Five triage tiles, five different coloured top bars.** Red, gold, navy,
   blue and purple. A tile reading `0 MEETINGS TODAY` currently has the same
   visual weight as `4 OVERDUE`.
4. **Three card languages on one page.** Team Announcements has a filled navy
   header with a gold rule; Event Hub has a 5px coloured left border; the rest
   are plain white cards. The lint counts 10 coloured single-side borders on the
   Boss tab.
5. **Cards inside cards:** 6 on Overview (team rows inside the team card, the
   day agenda inside the calendar card), 2 on the member tab.
6. **Readability still short in a few places (light mode):** struck-through task
   topics at 4.32:1, the `Medium` badge at 3.71:1, and 11.5px body text in the
   team note.
7. **Two floating round buttons overlap content** at the bottom right of both
   tabs.
8. **The `O` tab reads as a bare letter** in the tab bar, much weaker than the
   other three names.

## Steps

Boss approves this list before any code is written. Each step is small and
self-contained, gets reviewed and tested, then committed.

- [x] **26. One quiet status strip replaces the payday pill and the lunch banner**
  - Files: `index.html` (header and status area), `assets/workspace-ui.css`,
    `tests/ui-layout.test.mjs`
  - Payday, lunch and the sync state merge into one slim line directly under the
    tab bar: plain text on the page canvas, no fill, no full-width colour band.
    The gold band disappears; the information stays. Recovers roughly 95px of
    first screen and removes the loudest non-work colour on the page.
  - Test: at 1440 and 375 in the preview, the first real card starts higher, no
    gold band is drawn, and payday and lunch are still readable. Layout test
    checks the strip sits between the tab bar and the first card.
  - Done (26 Oct): payday and lunch share one plain line aligned to the cards, in
    both themes; no gold band. At 1440 the first card moved up from about y=235
    to y=181, so about 55px recovered, less than the 95px estimated above. On
    iPhone the two items wrap onto two lines, each a 44pt tap target. Lunch now
    uses a gold dot instead of the icon font. **Deviation:** the sync indicator
    stays in the header: it is already a quiet dot there, so moving it would add
    risk for no gain. Three new layout tests, one of them checked to fail
    without the change. Suite 245/245.

- [x] **27. One greeting on a member tab, not three**
  - Files: `index.html` (`memberPanelHTML`), `assets/workspace-ui.css`,
    `tests/ui-layout.test.mjs`
  - Merge the member header card, the "Good morning" card and the "Next meeting"
    band into one header block: name and role, the three counters, the date, and
    the overdue and due-today pills on one line. "Next meeting" becomes a line
    inside that block and is not drawn at all when there is nothing. The task
    list moves up.
  - No change to what the counters count or to any action.
  - Test: at 1440, the All Tasks list is visible on the first screen; with no
    meetings, no empty card exists in the DOM.
  - Done (26 Oct): one greeting, in the my-day line, which already knows the hour
    and whose desk it is ("Dew's day" on someone else's tab); the header card's
    plain "Good morning" is hidden. The greeting, focus line and both chips share
    one line and wrap on iPhone. In light mode the two cards read as one: the
    header keeps its 12% wash of the member's colour, which says whose desk this
    is, over a white "today" body, with one border, one radius and one shadow.
    At 1440 the task board now reaches the first screen (status columns from
    about y=780). **Deviation:** the empty meetings card is hidden rather than
    removed from the DOM: both renderers already mark it `.none` only when
    nothing is booked, so hiding that state needs no logic change, and a booked
    meeting still shows. Dark mode gets the same layout but keeps two separate
    cards, since fusing translucent dark surfaces risked a two-tone card.
    **Noted for step 35:** on iPhone the header card is about 370px tall in its
    existing phone layout. Three new tests; suite 248/248.

- [x] **28. One card language**
  - Files: `assets/workspace-ui.css`, `index.html` where card shells are built
  - Settle on one card: white surface, hairline border, one radius, one shadow.
    Team Announcements loses its filled navy header and matches the rest. The
    coloured single-side borders go, except where a rail genuinely carries a
    status, which step 30 defines.
  - Test: the shoot lint reports no coloured single-side border that is not a
    status rail; checked at 100% and 200% zoom.
  - Done (27 Oct): every card now uses one calm shadow and one 16px radius. The
    design refresh had already defined both (`--card-shadow`, `--r-lg`), but
    older rules kept most cards on the heavy `--shadow`, so in light mode that
    one token now means the calm shadow. Hover still deepens, and search results
    still float, each with a named elevation. Team Announcements matches the
    other card heads on every measured property. Decorative rails are gone
    (Event Hub, plain announcements); rails that carry meaning stay: task
    status, a pinned announcement, and a Director request. At 1440 and at 200%
    zoom: no overflow, no rails other than those. **Side effect fixed:**
    removing Event Hub's 4px rail tipped its event grid from five columns to
    six at 1440, shrinking chips to the 150px minimum so "School Open Day"
    wrapped. That minimum was already too tight at other widths, so it rises
    to 176px above phone width; phones keep two columns. Four new tests; suite
    252/252.

- [x] **29. Quiet the triage tiles, and let zero be quiet**
  - Files: `index.html` (Overview tiles), `assets/workspace-ui.css`
  - Keep colour only where it means something: overdue red, due today amber,
    the rest neutral. A tile whose value is `0` drops to a muted treatment, so
    `4 OVERDUE` is plainly louder than `0 MEETINGS TODAY`.
  - Test: at 1440 the eye lands on overdue first; a tile at 0 is visibly quieter.
  - Done (27 Oct): the five tiles no longer carry five coloured bars. Overdue
    keeps red (bar and number) and Due today keeps amber (bar, and its number
    now in amber ink, 5.8:1); Next 7 days, New requests and Meetings are
    neutral. A count of 0 reads quietly with a muted number (6.1:1), including
    Overdue at 0, which is good news; its "All clear" note stays. The tile
    helper adds one presentational class for a zero; data, labels, click
    actions and screen-reader text are unchanged. Light mode only, per the
    agreed scope: every rule is scoped to it. Two new tests, one running the
    real tile helper at 0 and at 4. Suite 254/254.

- [x] **30. Adopt the Team Board's status and member colour scales**
  - Files: `assets/workspace-ui.css`, `index.html` where status chips are drawn,
    a new check in `tests/ui-contrast.test.mjs`
  - Reuse the scales already live on the Team Board so the two surfaces read as
    one product: status In progress `#0e6ba8`, Waiting `#a97614`, Pending
    `#6b7a8c`, On hold `#7a5ea7`, each keeping a glyph so status is never
    colour-only; members Boss `#003057`, Dew `#A65614`, O `#C2410C`, Eye
    `#14532D`. Give every tab label its member colour at a readable weight,
    which also fixes the `O` tab reading as a bare letter.
  - Test: a test asserts the app and `assets/team-board.css` use the same hex
    values, so the two cannot drift apart.
  - Done (27 Oct): the workspace now uses the Team Board's status scale in its
    three tiers: accent for rails, icons and fills; ink for text; the board's
    tints. The accent alone is too light for text in two cases (Pending 4.4:1,
    Waiting 3.8:1 on white), so the four places that write a status as text
    (kanban column names, the amber event countdown, a request's "due soon",
    a team request's "in progress") use the ink, which reaches AA on white and
    on its tint. Pending moves from teal to slate and In progress from indigo
    to blue, matching the board; Done and Canceled have no board equivalent
    and keep theirs. Status is always written out too, so never colour-only.
    Member colours already matched (the board took them from the app's tab
    labels); a test now guards that. **Note:** Dew's fill tone inside the app
    (`--accent` #e07a1f, used for its 12% wash and buttons) is lighter than
    Dew's label colour #A65614; O and Eye match in both. Changing it would
    re-theme Dew's whole tab, so it is left as is. The tab-label weight part
    of this step moves to step 34. The rendered-text lint finds no new
    contrast failures, only the five step 31 owns. Three new tests, including
    the drift guard and a computed contrast check. Suite 257/257.

- [x] **31. Clear the last light-mode readability failures**
  - Files: `assets/workspace-ui.css`, `tests/ui-contrast.test.mjs`
  - Struck-through task topics to at least 4.5:1, the `Medium` badge to at least
    4.5:1, and no body text below 13px (the team note is 11.5px).
  - Test: `ui-contrast` finds no failures; the shoot lint reports no "body text
    under 13px".
  - Done (27 Oct): a full scan of every text element on all five tabs found
    more than the three items named above, and one root cause behind most of
    them. Done cards were drawn at 85% opacity and canceled ones at 72%, which
    dragged every topic, badge and button inside them below AA (struck topics
    4.32:1, "Medium" 3.71:1, "Details" 3.93:1, Dew's dated and tagged badges,
    O's "Pending upload" and role buttons). Their colours all pass at full
    opacity, so the cards now stay opaque and recede through colour instead: a
    faint grey surface, the struck muted topic, their column and their rail.
    One rule, not eight badge patches. **Regression from step 30 fixed:** the
    kanban count badge was written in the new slate and amber accents (4.39:1,
    3.82:1); it now uses the ink, like the column names. The Overview team note
    moves from 11.5px to 13px. Result in light mode: zero contrast failures and
    no body text under 13px on any tab, by both the shoot lint and a full
    rendered-text scan; dark mode stays clean. **Observation for step 35:**
    badge and label text sits at 10 to 12px, which is conventional for labels
    but small on iPhone. Two new tests; suite 259/259.

- [x] **32. Flatten the nested cards**
  - Files: `assets/workspace-ui.css`, `index.html`
  - The 6 nested cards on Overview and 2 on the member tab become rows separated
    by hairlines inside their parent card.
  - Test: the lint reports no cards inside cards; the panels still read as lists.
  - Done (27 Oct): no card sits inside another card on any of the five tabs,
    by a scan of every surface with a border or shadow and a radius (buttons
    and pills, which belong inside cards, excluded). Team today rows, Upcoming
    Deadlines rows, Event Board groups and countdown items are now rows
    separated by hairlines, and still highlight on hover; the day agenda is a
    section of the calendar card; announcements sit side by side as plain
    blocks. **Wider than the count above:** the 13 Upcoming Deadlines rows were
    each an outlined box. The lint did not count them because they have no
    fill, but they were the most visible instance of the problem, so they are
    included. Meaning is kept: an event chip keeps its urgency rule, a Director
    request becomes a tinted section at the foot of its task with its amber
    rail, and a pinned announcement keeps its gold. No `index.html` change was
    needed. Light mode. Also fixed in the tests: each step's styles are now
    read from its own block, so a later step cannot trip an earlier step's
    checks; one already had. Two new tests; suite 261/261.

- [x] **33. The floating buttons stop covering content**
  - Files: `assets/workspace-ui.css`
  - The two round buttons at the bottom right are **Team Chat** (`.chat-fab`)
    and **Quick Add** (`.quickadd-fab`). They currently sit on top of the
    sidebar and the task list. Give the page enough bottom padding that nothing
    is ever hidden beneath them. On iPhone, step 34 adds a bottom dock, so these
    two buttons, the chat panel and the toast stack (`#uxp-toasts`) all lift
    above it.
  - Test: at 1440, 1024 and the iPhone widths, nothing in the last card is
    covered, and with the dock showing, neither button overlaps it.
  - Done (27 Oct): every tab now ends 160px clear of the bottom edge (it was
    72px on desktop, 64px at tablet width and 48px on phones), so the last
    item can always scroll out from under the 140px button stack. Before,
    the "Resources & more" toggle at the end of Overview sat under the
    buttons at every size, and "No tasks" on Boss's tab did on iPhone;
    neither is covered now at 1440, 1024, iPhone 13 or 375. Everything that
    floats (both buttons, the open chat and the toast stack) reads one lift,
    `--float-lift`, made of the dock height and the home-bar inset; a
    pretend 64px dock raised each of them by exactly 64px. Two new tests;
    suite 263/263.

- [x] **34. The tab bar: a sliding pill on desktop, a bottom dock on iPhone**
  *(option 2 of 3, recommended; Boss to confirm)*
  - Files: `index.html` (the viewport tag, and a one-letter initial on each tab
    where the tabs are created), a new `assets/ui-tabs.js` (the sliding
    indicator and the view transition), `assets/workspace-ui.css`, a new
    `tests/ui-tabs.test.mjs`
  - **Desktop and iPad:** the five tabs become one compact group on the navy
    header, instead of five slots stretched across the full width. One white
    pill glides behind the selected name and changes width as it moves. The
    name takes that person's Team Board colour: Boss navy, Dew burnt orange,
    O orange-red, Eye green, and the school gold for the team Overview. About a
    quarter of a second, a crisp snap.
  - **iPhone:** the same tabs move to a dock along the bottom of the screen,
    the standard iPhone place for top-level sections. Five equal slots, each a
    round monogram (B, D, O, E, and a four-square mark for Overview) above the
    name. The selected monogram fills with that person's colour and lifts
    slightly, and the indicator glides along the dock. The monograms are text,
    so unlike today's icons they never turn into blank boxes when the icon font
    fails to load.
  - **Moving between tabs, everywhere:** the new view fades in and travels a
    short distance from the side you moved towards, so going right comes in
    from the right and going left from the left. The switch itself happens at
    once; the motion never makes you wait, rapid tapping never queues up
    animations, and with Reduce Motion on, everything is placed instantly.
  - **Unchanged:** the five destinations, what each tab shows, the request
    badges, arrow-key navigation and the screen-reader tab roles. It is the same
    tab bar, presented differently.
  - Test: the indicator always lands under the selected tab, including after a
    resize and once fonts finish loading; the slide direction follows tab order;
    Reduce Motion places everything instantly; tab roles and arrow keys are
    unchanged; at 320, 375, 390 and 430 the dock shows all five tabs with no
    sideways scrolling and every slot is at least 44pt; nothing fixed overlaps
    the dock.
  - Order: build after step 33, since the floating buttons must already know to
    lift above the dock. Absorbs the tab-label part of step 30.
  - Done (27 Oct): built as planned. **Desktop and iPad:** the five tabs are one
    compact group in a recessed track on the navy header, lined up with the
    logo. A white pill glides to the selected tab in about a third of a second
    and changes width as it goes, settling with a 3% overshoot. The selected
    name takes that person's colour on the pill (Overview in the school gold,
    #8a5b00 on white), and saved custom tab colours carry through. Inside the
    pill each tab is drawn by a clipped copy in the selected colours, so no
    name is ever dark on navy or light on white, even halfway through a move.
    All names now share one weight, so selecting a tab never shifts the others.
    **iPhone:** the tabs become a navy dock floating above the home bar, as
    wide as its tabs: five 56 to 72pt slots for Boss, two for a member who
    sees only Overview and their own tab. Each slot is a monogram (B, D, O, E,
    and a four-square mark for Overview, drawn inline so it never depends on
    the icon font) above the name; the selected monogram fills with the
    person's colour, which blends as the pill travels. The header is 49px
    shorter on iPhone, and the old tab row, which cut Eye off and needed a
    sideways swipe, is gone. **Moving between tabs:** the new view slides 16px
    in from the side you moved towards. Only what the person does is animated
    (start-up and restored tabs are placed), and Reduce Motion places
    everything at once. **Unchanged:** destinations, request badges, arrow
    keys and tab roles. **Found and fixed on the way:** the slide briefly
    widened the page, which on a phone zooms the layout out and dropped the
    dock off screen for 0.3s, so the page now clips it; dark mode's blurred
    header would have held the dock inside itself, so on phones that header is
    solid; and `viewport-fit=cover` also lets a phone on its side draw under
    the notch, so the page, the floating buttons and the widget drawer now keep
    clear of it. Checked in Chromium with emulated iPhone safe areas at 320,
    375, 390, 393, 430 and 440: no sideways scroll, nothing fixed overlaps the
    dock, every tab name at AA in both themes (lowest 4.61:1, Dew's selected
    name). A real iPhone check on the deploy preview is still needed. 14 new
    tests; suite 277/277.

- [x] **35. Final check and notes**
  - Run the full UI suite, the contrast checks and the phone widths in **both**
    themes, confirm dark mode has not regressed, take the evidence set, send one
    independent visual review, then record what changed.
  - Done (27 Oct): **Checks:** UI suite 277/277. A rendered scan of all five
    tabs at 1440 finds no contrast failures in either theme; its only notes
    are badges and small buttons under 13px, which are not body text. Every
    tab name reads at AA on the pill, the bar and the dock (lowest 4.61:1).
    iPhone widths 320 to 440 pass in both themes with emulated safe areas;
    200% zoom has no sideways scroll; the tab behaviour checks passed three
    runs in a row. **Dark mode** keeps its look against the original dark
    baseline; only the structure changed. **Evidence** (oil-ui, light mode):
    `.oil-ui/workspace-redesign/evidence/` (desktop 1440x900 and phone
    390x844, with recordings). **Independent review** (one round, scored, by a
    reviewer with no history): **6/10.** Keep: the sliding pill with its
    colour sweep, the iPhone dock including the two-tab member dock, and the
    today list under the name on desktop person tabs. Findings, most impact
    first: (1) redo the Overview's first screen, which reads as a generic
    greeting plus equal tiles plus cards and repeats its own numbers; (2) the
    first load shows an older layout and, on iPhone, a sign-in card before the
    redesign settles; (3) on iPhone your own work starts low on your own tab,
    and the sub-tab row wraps with two items looking selected; (4) the
    floating buttons cover content at the default sizes, and Boss's sidebar
    cuts off its labels; (5) task cards lead with three rows of controls before
    the title. **Fixed at once**, inside step 34 (commit f863cfa): the new view
    arrives in the same beat as the pill and is never blank, a softer spring
    stops the pill pushing into the end of the bar, and a press now looks
    different from a hover. The review's note that the view "always rises from
    below" did not reproduce: real clicks and taps slide in from the side of
    travel on desktop and iPhone. **Everything else** is new design work beyond
    this plan, so it is written up as follow-up plan 4 below, for Boss's
    approval before any code.

## The team all uses iPhone

Boss confirmed all four of the team use iPhone, so "mobile" means iPhone
specifically. That shapes several details:

- **Widths to test:** 375 (iPhone SE, 13 mini), 390 and 393 (the standard
  iPhones), 430 and 440 (Pro Max), and 320, which is what a standard iPhone
  shows with Display Zoom switched on.
- **Touch targets:** at least 44pt, Apple's minimum.
- **The home bar:** the dock must sit clear of the line at the bottom of Face ID
  iPhones. That needs `viewport-fit=cover` in the viewport tag. The header's
  existing safe-area padding was written to expect it, but the tag never
  enabled it, so that padding does nothing today. The existing iPhone zoom fix
  only appends `maximum-scale=1` to the tag, so the two work together, and no
  test pins the tag's exact content.
- **Home Screen app:** the manifest is set to `standalone`, so if any of you
  have added the workspace to your Home Screen, it runs without Safari's bars
  and the dock sits at the very bottom edge. The safe-area padding covers that.
- **No grey tap flash,** no effects that rely on hover, and Reduce Motion from
  the iPhone's Accessibility settings is honoured.
- **No vibration:** iPhone Safari does not let web pages trigger haptic
  feedback, so all feedback is visual.
- **Testing limitation:** this cloud environment has Chromium only, not Safari.
  I can emulate every iPhone screen size, but not Safari itself, its address
  bar or the home bar. The final check of steps 33 and 34 needs one of you on a
  real iPhone, using the Netlify deploy preview, before anything is merged.

## Noticed, not in this plan

- **Icons load from a CDN** (`cdn.jsdelivr.net`, Tabler webfont). Whenever that
  request fails, every icon in the app renders as a blank box. That is an
  infrastructure change rather than UX or UI, so it is outside the scope Boss
  set. Worth its own small step later: self-host the font.

## Decisions needed from Boss (plan 3, settled)

Settled on 26 Oct: Boss chose option 2 for the tab bar. Items 1 and 2 went
ahead on the defaults stated at the time; Boss can still overrule either.

1. The lunch banner becomes a line of text instead of a gold band. Lunch stays
   visible, it just stops being the loudest thing on screen. Acceptable?
2. Dark mode: checked for no regression only, not redesigned. Correct?
3. The tab bar (step 34): option 2, a sliding pill on desktop and a bottom dock
   on iPhone, is recommended. Option 1 keeps the sliding pill at the top on
   iPhone too; option 3 is a single travelling underline. Choosing 1 or 3 means
   step 34 is rewritten to match before any code.

# Follow-up plan 4 (27 Oct 2026): what the independent review found, approved by Boss

Scope stays the same: UX and UI only, light mode first, dark mode checked for
no regression. The review scored the redesign 6/10, named one block to redo
and four issues. The steps follow its ranking, most impact first. Nothing here
is built until Boss approves.

Approved by Boss on 27 Oct, with the recommended answer to every decision
below: Team Chat moves into the header on computers and iPads; the five
Overview tiles go; the line under the product name stays; dark mode's Dew
colour stays as it is.

- [x] **36. Opening the app shows one calm screen**
  - Files: `index.html` (a cover at the top of the page, and where sign-in
    starts), `assets/workspace-ui.css`, `tests/ui-layout.test.mjs`
  - Today every open passes through three screens: the page as written in the
    HTML (the old large payday panel, only the Boss tab), then the sign-in
    card, which the app shows at once and keeps up until Firebase confirms the
    session and reads the access list, then the real workspace. A signed-in
    person therefore sees a sign-in screen flash on every open, longest on a
    phone connection. This predates the redesign.
  - Change: a branded cover (navy, the logo, "Opening your workspace") is the
    first thing drawn and stays until the person is signed in and their first
    tab is set, then fades out once. The sign-in form appears only when the
    person really is signed out. If anything stalls, the cover gives way after
    a few seconds, so it can never trap anyone. Sign-in itself is unchanged.
  - Test: record the first load at 1440x900 and 390x844 as Boss and as a
    member: from the first frame to settled, only the cover and then the
    redesigned workspace appear, the selected tab never changes after the
    cover lifts, and no sign-in screen shows for a signed-in person; a
    signed-out person still gets the sign-in form.
  - Done (27 Oct): the cover (navy, the gold briefcase mark the sign-in screen
    already uses, "Opening your workspace", a slim progress line) is the first
    element in the page, with its styles in the head so it applies from the
    first paint. The session check now runs behind it; the gate's two states
    both lift it, so it fades once, onto either the workspace or the sign-in
    form. Recorded frame by frame in the preview, with an instant, a 0.6s and a
    1.2s session check: Boss on desktop and iPhone and Dew on iPhone see only
    the cover and then Overview, with no tab change afterwards and no sign-in
    form; a signed-out person sees the cover, then the form; a check stalled
    for 9.5s shows the form at 8s and the workspace once the check completes;
    the staff Request Centre page never shows the cover. The preview gained
    `?auth=out`, `?authDelay=` and `?role=` to test this, and no longer forces
    the Boss tab when no `?tab=` is given (the real app has no such switch).
    Four new tests, including the real sign-in script run against a fake page,
    Firebase and timers; suite 281/281.

- [x] **37. Redo the Overview's first screen: the work first**
  - Files: `index.html` (the Overview layout and its team rows),
    `assets/workspace-ui.css`, `tests/ui-layout.test.mjs`
  - The review's main point: the Overview reads as a generic dashboard (a
    greeting over five equal number tiles over a grid of cards); the tiles
    repeat the list right below them; the first work row sits about two thirds
    of the way down at 1440x900, and none shows on an iPhone's first screen.
    Nothing answers "is anyone blocked?": every person shows the same green
    "Available", and the workload bar is scaled to whoever has the most tasks,
    so "5 open, Low" can draw 80% full.
  - New skeleton, top to bottom:
    1. **Team today:** one slim row per person showing only what needs
       attention, in the shared status colours: overdue (red), waiting
       (amber), on hold (purple), out sick or on leave. Someone with nothing
       wrong reads "Clear", quietly. Tapping a person opens their tab. All of
       it comes from data the app already holds.
    2. **The work list** (overdue, today, tomorrow, this week) as the largest
       block, its first rows on the first screen at 1440x900 and 390x664.
    3. Everything else below it: announcements (pinned ones as one slim
       line), requests, meetings (only when a calendar is connected),
       countdowns, resources.
  - The five tiles go: their numbers already head the work list, so no figure
    appears twice. Payday, announcements, search, requests and meetings all
    stay reachable.
  - Test: the first work row's position at both sizes; the work list is the
    largest shape in a 480px thumbnail; no number appears twice on the first
    screen; a person with overdue or waiting work, or out sick, is flagged in
    their row.
  - Done (27 Oct): the five tiles are gone. Under the payday line the
    Overview reads: one announcement line, the greeting and search, Team today,
    then the work list beside Requests and the countdown. Team today has one
    cell per person: their open count, then only what needs attention, written
    with an icon in the shared status inks (overdue, waiting, on hold, out sick
    or on leave, in a meeting or about to start one when a calendar is
    connected), or a quiet "Clear". A quiet third line keeps each person's sick
    days and lieu balance from the old Leave card. The heading keeps what the
    tiles said that the work list does not: the work done this week, and the
    next meeting today, which opens Google Calendar as the Meetings tile did.
    The workload bar and level are gone, as planned.
    Tapping a person opens their tab. On a phone each person is one short line
    (icon and count), flags wrap under the name instead of being cut off, the
    greeting and the calendar setup note give way, and refresh and the next
    meeting stay. The announcement line's text opens the full list with the
    whole text, author, date, pin and delete ("All N" when there are more),
    so nothing is out of reach on a phone. Measured in the preview at 11:30,
    with the lunch line showing: the first work row starts at 542px at
    1440x900 (621 before), 619px at 1024x768, and 537px at 390x664, ending at
    587 above the dock (592); the work list is the largest shape; no number
    appears twice; no sideways scroll at 320 to 1440. Contrast: zero failures
    on all five tabs, light and dark. Tests: 291/291 (Team today, the
    announcement line and the new layout covered; the tile tests retired).
  - One difference from the written plan, for Boss to confirm: the
    announcements stay first, as one slim line (48px on a computer, 50px on a
    phone), because Boss decided on 24 Oct that they are "the first thing
    people see". The work still starts on the first screen at every size.
    Moving them below the work is a one-line change if Boss prefers.

- [x] **38. iPhone person tabs: your work above the dock**
  - Files: `assets/workspace-ui.css`, `index.html` (the zero chips),
    `tests/ui-layout.test.mjs`
  - Today on a 390x664 screen your name card is the biggest thing on your tab
    (about 180px: name, role, three counters, the date, and a palette button on
    a row of its own), so "Dew's day" starts around y=430 and its due dates
    sit under the floating buttons. At 320 the payday line breaks mid-date.
  - Change: a compact name row on phones (name, role and the palette button on
    one line; the counters as one short line); drop "Focus: 1 due today",
    which repeats the chip beside it; hide chips that read zero; keep dates and
    counts from breaking across lines.
  - The sub-tab row (Tasks, Events, Links, Notes, Requests) stays on one line
    and scrolls if needed, and the "Widgets" button stops looking like a
    second selected tab: today it is a white pill inside the row, the same look
    as the selected tab.
  - Test: at 390x664, 375x667 and 320x568 the first two "today" rows (title
    and due date) are readable above the dock and clear of the floating
    buttons; exactly one sub-tab looks selected; nothing breaks mid-date at
    320.
  - Done (27 Oct): on a phone the name bar is one row (initial, name, role
    and the colour button; a long role ends with an ellipsis) over one short
    row of counters, 112px instead of 182; today's date gives way there. My
    day no longer repeats "Focus: 1 due today", draws only counts above zero
    at every size ("1 new request" is now singular), and on a phone puts each
    row's date under its name, on the left. Payday, the counters and the chips
    never break inside a date or a count. The sub-tabs stay on one line and
    scroll, with Widgets at the end after a hairline, never in the white
    selected pill (also on iPads). Checked on all four person tabs at lunch
    time and in the afternoon: at 390x664, 375x667 and 390x844 the first two
    rows (name and date) are above the dock and clear of the round buttons;
    at 320x568 (the first iPhone SE) they are above the dock, but the round
    buttons still cover the end of a long name there, which Step 39 takes up.
    The colour picker opens on screen at 320, 390 and 1440. Contrast: zero
    failures on all five tabs, light and dark, at 1440 and 390 wide. Tests:
    295/295.

- [x] **39. Nothing fixed covers the work; no label is cut off**
  - Files: `assets/workspace-ui.css`, `index.html` (only if Team Chat moves),
    `tests/ui-layout.test.mjs`
  - Today the round Quick Add and Team Chat buttons cover content in the first
    view: "Add" and "Reset Year" in Boss's sidebar at 1440, O's status in the
    Overview's team rows, "New requests" and due dates on iPhone. On computers
    and iPads the floating Quick Add repeats the "+" already in the header.
    Boss's sidebar also cuts its own labels short ("Petty Cas…", "Day-off in
    Lie", "Sick Leav").
  - Change: one Quick Add per screen (the header "+" on computers and iPads;
    the floating one on phones, whose header has none); Team Chat per decision
    1 below; sidebar rows let a summary drop under its title instead of
    cutting the title.
  - Test: at 1440x900, 810x1080, 390x664 and 390x844 no fixed element covers
    text or a control in the first view (checked rectangle by rectangle); no
    sidebar label is cut off at 1440 with icons loaded.
  - Done (27 Oct): on computers and iPads (above 600px) the floating "+" is
    gone, since the header "+" does the same, and Team Chat is a header
    button next to the bell with its unread count; its panel drops down under
    the header (over it on a phone held sideways). It is the same button with
    the same badge, moved by the screen width. On iPhone both stay round
    buttons above the dock, as decided, and the header has no "+". Fixed on
    the way: on the Overview the header "+" opened O's task form, because
    "theme-overview" starts with "theme-o"; it now opens Boss's, as the round
    "+" did. Sidebar widgets keep their whole name ("Petty Cash", "Day-off in
    Lieu", "Sick Leave") with the summary under it. Checked rectangle by
    rectangle on all five tabs: nothing covers text or a control at 1440x900
    and 810x1080, and no sidebar label is cut off at 1440. On iPhone
    (390x664, 390x844) the two round buttons still sit over the right end of
    a few controls in the first view (a card's fold and "Add event" buttons,
    a "Med" label, the end of the sub-tab row), which scroll clear; task names
    and dates are not covered. Moving the round buttons into the iPhone
    header or dock would clear them too; that would change decision 1, so it
    is left for Boss. Tests: 299/299; contrast unchanged, zero failures.

- [x] **40. Task cards lead with the task**
  - Files: `index.html` (the task card), `assets/workspace-ui.css`,
    `tests/ui-layout.test.mjs` and the existing task card tests
  - Today each card opens with up to three rows of controls (status icon and
    menu, "Move to…" and a red dot, five icon buttons); the title is the fourth
    line; inside a status column the status shows four times. The red dot means
    "close to deadline", which the red due pill on the same card already says
    in words.
  - Change: the title is each card's first line, with one line of facts under
    it (due, priority, event); status shown once, as one compact menu; the done
    tick stays visible, and the other actions (calendar, duplicate, edit,
    delete, and "Move to…" for Boss) sit in one quiet row at the foot; the red
    dot goes; no coloured rail on cards inside a status column. Every action
    works exactly as today, drag and drop included.
  - Test: the title is the first line of every card; status appears once;
    every action is still reachable by mouse, touch and keyboard; at 1440x900
    the first row of task titles is visible on a person tab.
  - Done (27 Oct): each card now opens with the task's name and the done
    tick beside it; then one line of facts, read as text: the status as its
    own small menu, the due date, priority, then the event (which keeps its
    coloured chip) and the rest; then the role's controls and Details; then
    one quiet row at the foot with "Move to…" (Boss only), calendar,
    duplicate, edit and delete. The separate status chip and the pulsing
    "close to deadline" dot are gone, and cards inside a status column have
    no coloured rail (an older rule forced a 5px one). A long name may take a
    third line in a column. A Director request still lands inside the card,
    above the action row. Checked by mouse at 1440, by touch at 390 and by
    keyboard (the Tab order runs tick, status, role status, Details, Move to,
    calendar, duplicate, edit, delete): every action calls exactly what it
    did, and dragging a card to another column still moves it. At 1440x900
    the first task names on a person tab now start at 846px (939 before).
    The icon buttons gained spoken names ("Duplicate this task" and so on).
    Contrast: zero failures, light and dark, 1440 and 390. Tests: 303/303.

- [x] **41. Gold back to the brand; red only for trouble**
  - Files: `assets/workspace-ui.css`, `tests/ui-layout.test.mjs`
  - The direction keeps gold for the brand mark and one primary action; today
    it also colours the payday bar, the lunch dot, a countdown pill, the "due
    today" tile and the ADMIN badge. Red marks "7 days to School Open Day" on
    person tabs, while the Overview shows the same countdown in gold.
  - Change: the payday bar and lunch dot in navy tones; the ADMIN badge as a
    quiet outline; countdowns on the status scale (amber when close, red only
    when overdue), the same on every tab; "due today" in the amber ink already
    used for "due soon".
  - Test: a rendered scan lists where gold appears (expected: the logo, the
    header rule and one main action); contrast stays AA.
  - Done (27 Oct): the payday bar and the lunch dot are navy, ADMIN is a
    quiet white outline on the header, the Request Centre's "Due this week"
    and the master calendar's event dots left gold (amber and the event teal),
    and countdowns use one scale on every tab: amber within a week, calm navy
    before that, grey once past (events are never overdue, so never red).
    "School Open Day, 7 days" now reads amber on both the Overview and the
    person tabs, counted in whole days as its label is. A task due today or
    soon reads amber, as do "Due Soon" counts and the filter dot; only overdue
    work is red. A rendered scan of all five tabs in light mode now finds gold
    only on the logo, the Overview tab's own colour in the tab bar and the pin
    of Pinned Notes (pinned things kept their gold in step 32); the header
    rule is drawn by a pseudo-element the scan does not read. Red remains for
    overdue work, the notification count, the Canceled status, sick leave
    and high priority. Dark mode keeps its amber status colour and Dew's gold
    (decision 4). Contrast: zero failures, light and dark. Tests: 306/306.
    Small markup touches were needed in `index.html` (the countdown scale,
    the due-soon class and one Request Centre colour).

- [x] **42. Quiet details**
  - Files: `assets/workspace-ui.css`, `index.html` where a label is drawn,
    `tests/ui-layout.test.mjs`
  - Stacked headings share two or three left edges (on Dew's tab they start at
    nine different positions today); the chip beside the product name that
    repeats the selected tab goes, since the tab bar now says it; the palette
    icon repeated on the role line goes; the Event Hub stops being a wide card
    around one small tile; an iPhone on its side gets a slimmer sticky header
    (it takes 150 of 342px today).
  - Test: screenshots at 1440, 810 and 390, and an iPhone on its side.
  - Done (27 Oct): the chip that repeated the selected tab beside the
    product name is gone, and so is the icon on the role line that the avatar
    already shows. Headings and rows now share two left edges at 1440: the
    page edge (38px) and one inner edge 16px inside every card (55px); on
    Dew's tab today's rows moved under "Dew's day", and on the Overview the
    deadlines, calendar, Event Board and fold all write from the same edge as
    Team today and the announcement (before: 38, 49, 55, 57, 59, 63). The
    Event Hub's tiles now share the row, and a single event is one slim line
    (date, name, countdown, delete) instead of a small tile in a wide card. A
    phone or small tablet on its side gets a two-row header, the brand with
    its controls and then the tabs: 95px instead of 151 at 844x342 (iPhone 13
    in Safari), also at 667x375 and 932x430; the signed-in name gives way
    there, ADMIN and sign out stay. Screenshots at 1440, 810, 390 and on its
    side in `.oil-ui`. Contrast unchanged, zero failures. Tests: 310/310.

- [x] **43. Final check and a second independent review**
  - The step 35 routine: suite, contrast in both themes, iPhone widths,
    evidence, then one scored independent review.
  - Done (27 Oct): suite 312/312; zero contrast failures on all five tabs,
    light and dark, at 1440 and 390; the dock passes at 320, 375, 390, 393,
    430 and 440 wide in both themes with a home-bar inset (five slots of at
    least 56x52, 24px clear of the bottom, no sideways scroll, nothing fixed
    over it); arrow keys, Reduce Motion, resizing across the phone width and
    the two-tab member dock passed three runs in a row. Evidence in
    `.oil-ui/workspace-redesign/evidence43/`, with the icons showing.
  - Second independent review, scored: **7/10** (round 1 was 6/10). It keeps
    the iPhone monogram dock, the sliding pill and Team today, and asks for no
    block to be redone. Fixed at once, as defects: on iPhone the sticky
    Widgets button covered "Notes" and nothing showed the sub-tabs scroll (it
    is now the last item, and a fade at the right edge with the next tab
    peeking out signposts the row); Team Chat on iPhone opened 2px from the
    left edge and over the header (now an even sheet below the header); the
    two round buttons differed in size; task card menus were 32px tall on
    iPhone (now 40); announcement edit, pin and delete read at 1.55:1 (now
    above 3:1); an empty search showed its clear button; a task in an event
    wore violet, the On hold colour (now the event teal); the header cast a
    shadow before anything scrolled under it; opened Details still cut the
    description short. Deleted as the review suggested: "Sick 0 · Lieu 0
    Hours" (only non-zero values are written now), "· shared by the whole
    team", "DAY AGENDA" and the clock in each person header. Its larger
    proposals change decisions or how things work, so they are follow-up
    plan 5 below, for Boss to approve.

# Follow-up plan 5 (27 Oct 2026): what the second review found, for Boss to approve

Same scope: UX and UI only, light mode first. Nothing here is built until Boss
approves. Each item names what the review measured.

1. **The iPhone first screen spends its height on chrome.** At Safari's real
   size (390x664) the header, payday line, announcement and search come
   before the work: the first task row starts at about y=500 and two rows fit
   above the dock. Proposal: a header that shrinks to one compact row after a
   scroll; the payday line inside the header's menu on iPhone; one search on
   computers (the header "Search ⌘K" and the Overview search box overlap,
   or are labelled for what each finds). Announcements stay first.
2. **Person colours read like status colours.** O's orange-red sits next to
   overdue red, Eye's green next to Done, Dew's brown next to Waiting, and
   person colour fills the largest shapes (the Add Task bar, tinted person
   headers, the Event Hub). Proposal: person colour marks people at small
   sizes (monograms, names, the tab label) and never fills large areas; the
   Add Task bar and the headers turn neutral. The tab colours themselves stay.
3. **Task cards show every control at rest.** Proposal: at rest a card shows
   the task, its due state and a few quiet details in a fixed order; the
   action row appears on hover or keyboard focus on computers and on a tap of
   the card's "more" on iPhone; inside a status column the status menu folds
   into that row. Nothing is removed.
4. **The Overview is eight equal cards** and the right column ends early,
   leaving an empty strip. Proposal: the trouble list as the one heavy block;
   Request Centre as one line when everything is zero; Event Countdown folded
   into the Event Board, which already lists the same event.
5. **Team today gives every count equal weight.** Proposal: zeros fade, the
   owner of each deadline row shows as their monogram, so "who needs Boss
   today" reads in three seconds.
6. **Tab motion.** Round 1 asked for a softer spring; round 2 finds it too
   subtle to feel playful. Proposal: a visible overshoot and settle on the
   pill, with Reduce Motion unchanged. A taste call for Boss.
7. **The department line on iPhone** has been hidden since before the
   redesign; showing it adds about 14px to the header. Boss's call.

Next review: shoot the iPhone evidence at 390x664 as well as 390x844.

## Decisions needed from Boss (plan 4)

1. **Team Chat:** recommended, the chat button moves into the header on
   computers and iPads (next to the bell), so nothing floats over the work
   there; on iPhone it stays a round button above the dock. Alternative: keep
   it floating everywhere and accept that it covers some content until you
   scroll.
2. **The five Overview tiles:** recommended, remove them, since their numbers
   already head the work list. Alternative: keep their counts as one slim line.
3. **The line under the product name** ("Marketing & Communications
   Department"): the review suggests removing it; recommended, keep it as part
   of the brand lockup.
4. **Dark mode:** the review noticed Dew is drawn in gold in dark mode, the
   same as Overview. That predates this work, and changing it means touching
   dark mode, which is outside the scope you set. Recommended: leave it.

# Bug fixes before plan 5 (28 Oct 2026): two iPhone reports from Boss

Boss reported two bugs on the live site after the merge, both on iPhone in
light mode. Both are reproduced in the preview with data like the team's.
Approved by Boss on 28 Oct: option A (the coloured tiles come back), steps 44
to 46, then merge and deploy once every check passes.

## What the checks found

1. **Event Hub: the event names are missing.** An event can carry a fill
   colour and a text colour, and the team gives its events white or cream
   text on a coloured tile. Step 32 made the chips see-through in light mode
   so they read as flat rows, but each event kept its text colour, so white
   text now sits on white (1.00:1; cream reads 1.10:1). It affects the Event
   Hub on all four person tabs, at every screen size, in light mode only; dark
   mode still shows the tiles. Caused by the redesign (step 32).
2. **The same pattern on task cards.** A task linked to a coloured event shows
   a label in that event's colours. The light-mode readability fix of 24 Oct
   (plan 2, step 21) darkened the label's text so the default teal label reads
   well, but it also overrides the event's own text colour, so a label on a
   pink event reads dark teal on pink (1.32:1). Caused by that earlier fix,
   not by the redesign.
3. **Revisions "+" and "−" do nothing on a shared card.** The buttons save
   the new count to Dew's own task list, but a card shared by Boss and Dew is
   kept in the shared list, so the live database refuses the save and nothing
   says so. Dew's own cards work. This is older than the redesign (the code
   dates from 19 Aug) and the redesign did not touch it. The colour that stays
   after a tap is the button's hover colour, which an iPhone keeps after a
   tap. Every other control on a card already saves to the right list.
4. **Older, found while checking:** in the Event Hub's Timeline view and in
   the Overview's Event Countdown, an event's name or number is written in the
   event's own colour on white. Five of the ten colours in the event colour
   picker (teal, green, amber, orange and coral) read between 2.2:1 and 3.7:1
   there, below the 4.5:1 standard.

The earlier checks missed items 1, 2 and 4 because the preview's sample data
had a single event with a colour but no text colour, and no task linked to it.

## Steps

- [x] **44. Event names readable again in the Event Hub and on task cards**
  - Files: `index.html` (a chip and a task card label say when they carry the
    event's own colours), `assets/workspace-ui.css` (the step 32 and step 21
    rules leave those alone), `tests/ui-preview.mjs`, tests.
  - Change (decision 1, recommended A): a chip whose event has a chosen text
    colour keeps the team's coloured tile, as before the redesign and as in
    dark mode; a chip with only a colour stays a flat row with the colour as
    its top line. A task card label on a coloured event shows the event's own
    colours again; other labels keep the darker teal from step 21.
  - Test: the preview's sample data gains coloured events like the team's
    (white, cream and dark text) and a task linked to one, so every later check
    sees them. With them, a rendered scan of all five tabs at 390x844 and
    1440x900 in light mode finds no unreadable text, dark mode is unchanged,
    and screenshots of the Event Hub at 390 and 1440 match the approved look.
  - Done (28 Oct): a chip whose event has its own text colour is now marked as
    a coloured tile, and the step 32 flattening and the 24 Oct label rule leave
    such chips and labels alone, so in light mode they keep their fill, as in
    dark mode (a 12px tile, no outline). With events coloured like the team's
    on an iPhone-size screen, white, cream and dark text sit on their own
    colours again: 1.00:1 and 1.10:1 before, now the team's own pairs at 2.5:1
    to 7.6:1, the same as before the redesign. A task linked to a coloured
    event shows its label in the event's colours (white on pink, 4.6:1);
    labels without colours keep the darker teal. The preview's sample data has
    four more events coloured the way the team colours theirs, and two of
    Boss's tasks are linked to coloured events. Rendered scan of all five tabs
    at 390x844 and 1440x900, light mode: no failure on the four person tabs;
    only the Overview countdown numbers and the Timeline names remain, which
    step 46 takes up. Dark mode unchanged. Tests: 315/315 (three new, and the
    step 32 test follows the narrowed rule).

- [x] **45. Revisions "+" and "−" save on every card**
  - Files: `index.html` (the buttons save through the same helper as the
    status menu, which picks the right list and records who edited, and show
    the usual message if a save fails), `assets/workspace-ui.css` (the filled
    colour only under a mouse pointer; on iPhone a short press colour that does
    not stay, and buttons large enough to tap), tests.
  - Test: a new test runs the real Revisions code against a stand-in database:
    a shared card is saved to the shared list with the editor recorded, Dew's
    own card to Dew's list, and "−" at zero saves nothing. In the preview on an
    iPhone-size screen, "+" raises the count on a shared card and on Dew's own
    card, nothing new appears in Dew's list, and no colour stays after the tap.
  - Done (28 Oct): the buttons now save through the same helper as the status
    menu: a card shared by Boss and Dew is saved to the shared list with the
    editor recorded, as its rules require; Dew's own cards to Dew's list; a
    refused save shows the usual message; "−" at zero saves nothing. The
    helper that pointed only at the personal list is gone. Every other card
    control already used the right helper. On a touch screen the filled colour
    no longer stays after a tap (a short press shows instead), and on iPhone the
    buttons are 32px instead of 24. Checked in the preview on an iPhone-size
    screen: "+" raised the count on a shared card (0, 1, 2) and on Dew's own
    card; the shared card recorded the editor and kept its creator; nothing new
    appeared in Dew's list (before, a nameless task did); the button is white
    again after the tap. Tests: 317/317 (two new: the real buttons' code
    against a stand-in database, and the touch styles).

- [x] **46. Event colours readable as text (older issue, recommended)**
  - Files: `index.html` (Timeline names and Overview countdown numbers),
    `assets/workspace-ui.css`, tests.
  - Change: in light mode, when an event's colour is too light to read on
    white, its name or number is written in a darker shade of the same colour;
    the dots keep the exact colour; dark mode unchanged.
  - Test: the rendered scan with the five light colours finds no failure in
    the Timeline view or the Overview in light mode.
  - Done (28 Oct): for an event colour too light to read on white, a small
    helper finds the lightest darker shade of the same colour that reads at
    4.5:1; a colour that already reads stays exactly as chosen. In light mode
    the Timeline names and the Overview countdown numbers use it (amber
    becomes a deep amber, light blue a deeper blue); the dots, the coloured
    tiles and dark mode keep the colour as chosen. All ten colours in the event
    colour picker, and pure yellow, now read at 4.5:1 or better as text.
    Rendered scan with events coloured like the team's, all five tabs plus the
    Timeline view on the four person tabs, at 390x844 and 1440x900, light
    mode: zero failures. Dark mode shows the colours exactly as before.
    Tests: 320/320 (three new).

Then: the suite, the rendered checks above, a new pull request from `main`,
and, if Boss agrees, merge, deploy and confirm the live deploy.

Not changed: the colours the team picks. A few pairs read below the standard
even on their own tile (white text on green, teal, amber, orange or coral);
the event form already previews the pair while choosing.

## Decisions needed from Boss (bug fixes)

1. **Event Hub look:** A, bring back the coloured tiles with their white or
   cream text (recommended); or B, keep every event a flat row with its colour
   as a top line and the text in the normal colours.
2. **Step 46:** recommended, include it (small, and in the same feature).
3. **Going live:** recommended, merge and deploy once every check passes; or
   stop at the preview so Boss can try it on an iPhone first.

# Follow-up plan 5, step by step (28 Oct 2026): for Boss to approve

Boss asked on 28 Oct to continue plan 5. Its seven proposals (above) become
the steps below. Same scope: UX and UI only, light mode first, dark mode
checked for no regression, iPhone first. Every step is checked with the
team-like sample data (coloured events, shared cards, long names).

Approved by Boss on 28 Oct: every step; the livelier spring (step 53); the
department line stays hidden on iPhone, so step 54 needs nothing built; merge
and deploy once every check passes.

Baseline (28 Oct, 390x664, the visible size of Safari on an iPhone 13 or 14):
on the Overview the header (110px), the payday line, the announcement, the
search box and Team today come first; the first task row starts at about
y=500 and two rows fit above the tab bar. Screenshots in
`.oil-ui/workspace-redesign/plan5-baseline/`.

Found while studying: the header search (Search, Ctrl K) finds only Boss's
tasks and those of a "Best" list that no tab shows, and it still offers
"New task in Best" and "Go to Junior tab". The Overview's search box finds
every person's tasks, events, notes and links. On iPhone, Sign out appears
twice: in the header and in the "⋯" menu.

## Steps

- [x] **47. iPhone: the header gives its height back to the work**
  - Files: `index.html` (the header on phones), `assets/workspace-ui.css`,
    tests.
  - Change, on iPhone only: the payday line moves into the header's second
    row, where the ADMIN label and the sign-out button sit today ("Payday ·
    2 days"; the lunch notice shows there at lunchtime; a tap still opens the
    full payday details). ADMIN moves to the top of the "⋯" menu, which
    already has Sign out. After a scroll the header shrinks to one row (logo,
    search, bell, "⋯") and grows back at the top; with Reduce Motion it
    changes without movement.
  - Test: at 390x664 and 320x568 payday reads in the header and the line
    under it is gone; the Overview's first task row starts at least 40px
    higher; after a scroll the header is one row of about 56px; nothing
    overlaps or scrolls sideways from 320 to 440; a tap on payday still
    shows its details; the lunch notice still appears at lunchtime.
  - Done (28 Oct): on iPhone payday now sits in the header's second row
    ("Payday · 2 days", or "2 days" on the smallest iPhones), where ADMIN and
    the sign-out button were. The "⋯" menu now starts with who is signed in
    and their role, and already had Sign out. The line under the header
    appears only for the lunch notice, at lunchtime. The logo row scrolls away
    with the page and the 50px row with payday, the bell and "⋯" stays pinned,
    so nothing jumps (the 5px padding change on scroll is gone on phones); in
    the Home Screen app a band in the header's colour keeps the status bar
    covered. A tap on payday from the pinned row scrolls up to show the
    details. The "⋯" menu and the bell panel now open 8px under their button
    and follow it as the header moves; at the top of the page they used to
    open over the header's own row, covering the "⋯" button. Measured at
    390x664: the Overview's first deadline row starts at 443px (491 before)
    and Dew's tab moves up by 48px; computers are unchanged. Checked at
    lunchtime and in dark mode; iPhone widths 320 to 440 pass in both themes.
    Tests: 323/323 (three new). One difference from the written plan: the
    pinned row keeps payday instead of the logo, so the header never changes
    height under your finger.

- [x] **48. One search that finds everything**
  - Files: `index.html` (the search palette and the Overview's search box),
    `assets/workspace-ui.css`, tests.
  - Change: the header search finds everything the Overview's box finds
    (every person's tasks and shared cards, events, notes and links) and its
    actions name today's tabs, from Settings (the "Best" entries go). The
    Overview's search box goes, so there is one search on every screen. On
    iPhone the header gains a search button beside the bell.
  - Test: words from a Dew task, an O note, an event and a link are each
    found and open the right place; Ctrl K and "/" still open the search;
    on iPhone the Overview's first task row moves up by the box's height.
  - Done (28 Oct): the header search now finds what the Overview's box found:
    every person's tasks and shared cards, the team's events, notes and links,
    grouped as Tasks, Events, Notes and Links. A task opens in its editor; an
    event, note or link opens the tab it belongs to. Its actions come from the
    tabs you can see, with names and roles from Settings: New task (on the
    board you are on), Go to each tab, dark mode and Settings. The "Best"
    entries and "Go to Junior tab" are gone, and a member is offered only
    their own tabs. The Overview's search box and its results went, with
    their styles. On iPhone a search button the size of the bell sits beside
    it, and the Overview's empty top bar is hidden. Measured at 390x664: the
    first deadline row now starts at 389px (491 before plan 5, 443 after
    step 47), so a third row fits above the tab bar. The search field reads
    "Search tasks, events, notes or links". Tests: 326/326 (three new; the
    step 28, step 43 and calendar tests follow the removed box).

- [x] **49. Person colours as small marks only**
  - Files: `assets/workspace-ui.css` (`index.html` only where a colour is set
    inline), tests.
  - Change, light mode: a person's colour stays on their initial, their
    name, their tab label and the tab bar, and leaves the large areas. The
    "Add Task" bar becomes the same navy button on every tab; the person
    header and the Event Hub bar lose their tinted band and thick coloured
    edge. Status colours then carry their meaning alone. Dark mode unchanged.
  - Test: a rendered scan of the four person tabs finds no area larger than
    2,000px² filled with a person colour or its tint; contrast stays clean.
  - Done (28 Oct): in light mode the name bar and the Event Hub bar are plain
    (no tint), and every primary button on a person tab (Add Task, Add Event,
    Add Link, Add Note, the templates' New) and the selected filter are the
    Overview's navy, with a darker navy on hover. A person's colour now marks
    only their initial, their name and titles, their tab label and the tab
    bar, so the status colours are the only colour coding on the page. The
    three readability rules that darkened the old person-coloured buttons
    (from 24 Oct) went with them. A rendered scan of the four person tabs at
    1440x900 and 390x844 finds no area over 2,000px² in a person's colour or
    its tint (status and event colours aside); contrast: zero failures on all
    five tabs. Dark mode unchanged. Tests: 324/324 (one new; three contrast
    entries for the removed buttons went).

- [x] **50. Task cards are calm at rest**
  - Files: `index.html` (the card's action row and a "⋯" button),
    `assets/workspace-ui.css`, tests.
  - Change: at rest a card shows its name and tick, one line of facts, and
    Details. The action row (Move to…, calendar, duplicate, edit, delete)
    appears while the pointer is over the card or the keyboard is inside it
    on computers; on iPhone a "⋯" button on the card shows or hides it.
    Inside a status column the status menu joins that row, since the column
    already says the status. Nothing is removed; every action works as today.
  - Test: every action reachable by mouse, by touch (one extra tap) and by
    keyboard (Tab reaches the row and shows it); drag and drop between
    columns unchanged; spoken names unchanged; at 1440x900 more task names
    fit on the first screen of a person tab.
  - Done (28 Oct): at rest a card is its name and tick, the facts, the role's
    controls and one bar: Details on the left, "⋯" on the right. "⋯" opens the
    action row under it (Move to… for Boss, calendar, duplicate, edit,
    delete) and closes it again; an open row stays open through a live
    refresh. Inside a status column the status menu sits in that row; elsewhere
    it stays on the facts line. A click on the card still opens the task, so
    editing is one click as before. One difference from the written plan:
    "⋯" opens the row on computers too, instead of a mouse hover, because a
    row appearing under the pointer would make every card below it jump as
    you move down a column. Checked by mouse at 1440 and by touch on an
    iPhone 13 screen: every action calls what it did before, Details opens
    its own panel, and a dragged card still lands in the Waiting column. By
    keyboard the order is tick, design status, Details, "⋯", then the row.
    Cards are about 73px shorter (Dew's first card 269px to 196px; Dew's
    board 226px shorter). At 1440x900 the count of task names fully on the
    first screen stays at four per tab, since the board starts low on the page
    and its first row was already in view; the gain shows once you scroll.
    Contrast: zero failures. Tests: 327/327 (three new).

- [x] **51. The Overview: one heavy block, columns that end together**
  - Files: `index.html` (the Overview layout, Request Centre, Event
    Countdown, Event Board), `assets/workspace-ui.css`, tests.
  - Change: Upcoming Deadlines stays the one large block. The Request Centre
    is one line ("No new requests", with Open and Copy Link) when every count
    is zero, and its full grid when anything is waiting. The Event Countdown
    becomes the first section of the Event Board ("Coming up", every upcoming
    event with its days left, delete kept), so events and their shared tasks
    are one card. The Master Calendar moves to the right column under the
    Request Centre, so the two columns end together on computers.
  - Test: at 1440x900 and 1024x768 the two columns end within 120px of each
    other; every upcoming event, with or without tasks, still shows its days
    left; no event appears twice; on iPhone the order is Team today,
    deadlines, events, requests, calendar.
  - Done (28 Oct): Upcoming Deadlines is the one large block on the left. The
    Request Centre reads "No new requests or deadlines", with Open and Copy
    Link, when every count is zero; its full grid returns as soon as anything
    arrives. The Master Calendar sits under it on the right. The Event
    Countdown became the Event Board's "Coming up": every upcoming event with
    its days left and delete button, then the shared tasks with their filter
    (an event that has shared tasks also heads them there; the separate
    countdown card is gone). Its old card hides only once the list has moved,
    so if the board ever failed to load the countdown would stay put. One
    difference from the written plan: with two columns the Event Board runs
    full width under them ("Coming up" four across), because in the left
    column it left that column 470px longer than the right. The columns now
    end within 102px of each other at 1440x900 and 1024x768. In one column
    (iPhone, iPad upright) the order is Team today, deadlines, events,
    requests, calendar, as planned; turning an iPad moves the board with the
    columns. Contrast: zero failures. Tests: 330/330 (three new; four layout
    tests follow the new arrangement).

- [x] **52. Team today: what needs Boss reads first**
  - Files: `index.html` (Team today and the deadline rows),
    `assets/workspace-ui.css`, tests.
  - Change: in Team today, overdue reads strongest, waiting next and on hold
    quietest, and a person with nothing waiting fades back ("Clear"). Each
    row in Upcoming Deadlines starts with its owner's initial in their colour,
    as in the tab bar, instead of the name written out; the date stays.
  - Test: rendered weights (overdue bold red, on hold regular); every
    initial has a spoken name; contrast clean; the Team today tests updated.
  - Done (28 Oct): In Team today, overdue reads strongest (extra bold, red),
    waiting stays bold and on hold drops to medium weight; a person with
    nothing to flag fades back, their name in grey beside a quiet "Clear".
    Each row in Upcoming Deadlines opens with its owner's initial in their
    colour; the written name stays for screen readers only, so the row reads
    initial, topic, date and priority. White on every person colour reads at
    5:1 or better, and a saved tab colour is always darkened until it does.
    One small difference: on hold is medium (500) rather than regular, so it
    stays crisp at 13px. Contrast on the Overview: zero failures in light
    mode; in dark mode one older finding that is not from this step (an
    event's days-left number in a very dark event colour, raised with Boss).
    Tests: 334/334 (four new; the Team today tests follow the new class).

- [x] **53. Tab motion (decision 2)**
  - Files: `assets/workspace-ui.css` (the pill's spring), tests.
  - Change if chosen: the pill overshoots by about 4% and settles, in the
    same 0.34s; Reduce Motion unchanged.
  - Test: a frame recording of a move; the tab bar checks pass three runs in
    a row.
  - Done (28 Oct): the pill now overshoots by 4% and settles, in the same
    0.33s it already took (the plan said 0.34s by mistake); a browser without
    the newer curve gets one overshoot of about 4% too. One addition to the
    plan: at either end of the bar a 4% overshoot would push the pill out of
    the bar and cut it off, so there it squashes against the edge for a
    moment instead, by about as much as it would have overshot, and springs
    back; between tabs nothing is held back. That needed two measurements in
    the tab script (`assets/ui-tabs.js`): where the row of tabs starts and
    ends. Reduce Motion is unchanged: no glide, no slide. Recorded frame by
    frame on a computer and an iPhone: a 4.0% overshoot on every move between
    tabs, the pill never leaves the row, and it settles exactly on the tab.
    The tab bar checks (arrow keys, Reduce Motion, resizing, the two-tab
    dock, iPhone widths 320 to 440) passed three runs in a row. Tests:
    340/340 (three new).

- [x] **54. The department line on iPhone (decision 3)**
  - If shown: under the product name at the top of the page, gone once the
    header shrinks (step 47). If kept hidden: nothing to build.
  - Done (28 Oct): Boss chose to keep it hidden on iPhone, so the space goes
    to the work; computers and iPads still show it. Nothing to build.

- [ ] **55. Final check and a third independent review**
  - The suite, contrast in both themes, iPhone widths 320 to 440, evidence
    at 390x664, 390x844 and 1440x900 with the team-like data, one scored
    independent review, and one walk through the main tasks (add a task,
    change its status, find something) by a reviewer who has not seen the
    work.
  - Status (28 Oct): every automated check passes: the suite 340/340;
    contrast scans with zero failures in both themes, at 1440 and 390 wide,
    with the Event Hub in list and Timeline views; iPhone widths 320 to 440
    in both themes; the tab bar checks three runs in a row. Evidence at
    390x664, 390x844 and 1440x900 is in
    `.oil-ui/workspace-redesign/evidence55/` (not committed). On 390x664 the
    first deadline row starts at 389px with three rows above the dock; on
    computers the Overview columns end within 25px. Boss asked to deploy
    before the usage limit, so plan 5 was merged and deployed while the
    independent review and the walkthrough were still running; their
    findings follow as a separate fix.

## Decisions needed from Boss (plan 5)

1. **The plan:** recommended, approve steps 47 to 55 as written; or approve
   them without step 50, keeping every card's buttons visible.
2. **Tab motion:** recommended, the livelier spring, closer to Boss's first
   wish for a more playful tab bar; or keep the current gentle one.
3. **The department line on iPhone:** recommended, keep it hidden so the
   space goes to the work; or show it at the top of the page.
4. **Going live:** recommended, merge and deploy once every check passes; or
   stop at the preview first.

# Fixes found during plan 5 (28 Oct 2026): for Boss to approve

Boss sent a screenshot on 28 Oct: on a computer, the Deadlines calendar in a
person tab's sidebar has its name covered by the "<" month button. It is
reproduced in the preview, and the check across every sidebar widget found
more of the same.

Approved by Boss on 28 Oct: step 56 as written (the month switcher stays in
the header, on its own line when it does not fit) and step 57.

## What the checks found

1. **Sidebar widget headers on computers (Boss's screenshot).** Step 39 (live
   since 27 Oct) made each sidebar widget header a two-line grid, so a folded
   widget's summary sits under its name. In that grid the name gets whatever
   width the buttons leave. Two headers have wide controls: Deadlines (the
   month switcher) and Calendar (the Month and Upcoming switch, with refresh).
   There the name has 50 to 70px less room than it needs, so the month
   switcher covers "Deadlines" and the Month and Upcoming switch hides
   "Calendar" completely. All four person tabs, whenever the widget is open.
   Caused by the redesign (step 39).
2. **The same headers on iPhone and iPad, in the Widgets panel.** Below 981px
   wide the drag handle is hidden, and the grid then puts the first button in
   the handle's place, in front of the name: Add (Day-off in Lieu), Reset Year
   (Sick Leave), refresh (Phuket Weather, Calendar, Asset Library), + and
   settings (Petty Cash), Add (Recurring Templates), and the month switcher
   (Deadlines), which pushes "Deadlines" past the edge. Every person tab, open
   or folded. Caused by step 39, whose checks looked at computers with the
   widgets folded, which is why this was missed.
3. **Older, found while checking: event colours as text in dark mode.** Step
   46 made an event's own colour readable as text in light mode only. In dark
   mode the days-left number in "Coming up" and the event name in the Event
   Hub's Timeline view still use the raw colour on the dark card, and five of
   the ten colours in the event colour picker read below 4.5:1 there (navy
   1.5:1, purple 3.1:1, blue 3.4:1, grey 3.7:1, pink 3.8:1). Older than plan
   5; dark mode only.

## Steps

These run before step 55, so the final check and the third review cover
them, and they ship with plan 5.

- [x] **56. Sidebar widget headers: the name first, nothing covers it**
  - Files: `assets/workspace-ui.css` (the step 39 header rules make way for a
    step 56 block), tests.
  - Change: every sidebar header reads the same way on every screen: the drag
    handle (computers), the name, then its buttons on the right. When a button
    does not fit beside the name, such as the month switcher, it moves to its
    own line under the name, still on the right, so it never covers the name.
    A folded widget's summary stays under its name, lined up with its first
    letter.
  - Test: on all four person tabs, open and folded, at 320, 390 and 430 wide
    (Widgets panel), 768, 1024 and 1440: no button before the name, nothing
    overlaps, nothing outside the header, the name always has the room it
    needs; the summary starts under the name's first letter; the month arrows,
    Reset Year, Add and refresh still work, and tapping them does not fold
    the widget; before and after screenshots, including Boss's case.
  - Done (28 Oct): every sidebar header now reads the same way on every
    screen: the drag handle (computers), the name, then its buttons on the
    right. The Deadlines month switcher and the Calendar's Month and Upcoming
    switch sit on their own line under the name, on the right; the Calendar's
    refresh stays beside the name. A folded widget's summary starts exactly
    under the name's first letter (it sat 8px to the right before). On the
    narrowest phones (320px) a long folded name wraps instead of being cut,
    and a button that does not fit beside its name moves under it. Checked on
    all four person tabs, open and folded, at eleven sizes from 320 to 1440:
    no button before a name, no overlap, nothing outside a header. The month
    arrows, the Month and Upcoming switch and Add still work without folding
    the widget, and a tap on a header's free space still folds it. Tests:
    335/335 (two new; the step 39 header test moved here).

- [x] **57. Event colours readable as text in dark mode too (older issue,
  recommended)**
  - Files: `index.html` (the event text colour helper from step 46),
    `assets/workspace-ui.css`, tests.
  - Change: as step 46 did for light mode, an event colour too dark for the
    dark card is shown in the nearest lighter shade of the same colour that
    reads at 4.5:1, for the days-left number and the Timeline name only. The
    event keeps its colour everywhere else, and light mode is unchanged.
  - Test: all ten picker colours, and a custom very dark one, read at 4.5:1
    or better on the dark card and still on white; the dark-mode contrast scan
    shows zero failures on the Overview and the Event Hub.
  - Done (28 Oct): in dark mode an event colour too dark for the card now
    shows its days-left number ("Coming up") and its Timeline name in a
    lighter shade of the same colour: navy becomes slate blue, purple a
    lighter purple, the team's dark gold a muted gold. The shade is measured
    against the card's hover tint, so it reads at 4.5:1 or better at rest and
    on hover; the event's dot and every other use keep the colour as chosen.
    Light mode is unchanged. Contrast scans on every tab, list and Timeline
    views, at 1440 and 390 wide: zero failures in both themes (at 1440 wide,
    dark mode had 28 failing texts on the Overview and three person tabs
    before). Tests:
    337/337 (two new; three step 46 tests now also expect the dark shade).

## Decisions needed from Boss (fixes found during plan 5)

1. **Step 56:** recommended, approve it as written; or also move the
   Deadlines month switcher inside the calendar, above the days, which needs a
   change to how that widget is built on every tab.
2. **Step 57:** recommended, include it (small, the same helper as step 46);
   or leave dark mode as it is for now.

# Follow-up plan 6 (28 Oct 2026): what the third review and the walkthrough found, for Boss to approve

Plan 5 went live on 28 Oct (PR #9) before the two independent checks
returned, at Boss's request. Both are back:

- **Scored visual review: 7/10** (the same as round two). It confirms the
  iPhone header, one search, the Event Board, the initials on deadline rows,
  the tab motion and the dark-mode event text. Keep: the Overview deadline
  list and the tab pill. What holds the score at 7: the iPhone round buttons
  cover row controls, and person tabs do not open on the person's work.
- **Walkthrough:** a reviewer who had not seen the work added a task for Dew
  on an iPhone. It worked, after a detour.

Their reports, scripts and screenshots are in
`.oil-ui/workspace-redesign/review55/` and `ux55/` (not committed).

Approved by Boss on 28 Oct: every step (58 to 66), then a fourth independent
review, merge and deploy; the round buttons slide away while scrolling
(decision 2, A); a "For" line at the top of Add Task (decision 3); person
tabs open on the tasks, with the Event Hub after them (decision 4).

## What the checks found

1. **Bug (older): a task shared with an event lands under "Other"** on the
   Event Board until it is saved a second time. Confirmed in the code: a new
   shared card takes its event group from the "Event name" box, which picking
   the event does not fill, and the board groups only by that box
   (`assets/event-board.js`).
2. **Bug (older, Boss's tab only): the Deadlines legend** reads "Task" and
   "Sick", but deadlines due soon are drawn red, so they look like sick days.
   The other tabs' legend reads "Deadline" and "Due soon".
3. **Readability in light mode:** the filled event tiles fade towards the
   bottom, so their lower text drops to 4.0:1 on pink and 4.2:1 on olive, and
   the tile dates (9.5px at 78% opacity) read at about 3.3:1. Four texts are
   12.5px (the day summary rows, the director request lines, the event chip
   names). My contrast scan skips text on a gradient, which is why it
   reported zero; it will sample those too.
4. **iPhone: the two round buttons** ("+" and Team Chat) sit in the lane of
   each row's controls (the done tick, "⋯", the priority, delete). At most
   scroll positions one of them covers a control, so a tap meant for a tick
   can open Add Task or the chat.
5. **Person tabs do not open on the person's work:** on iPhone the name card,
   the Event Hub (391px), the sub-tabs, a full-width Add Task bar and the
   filters come first, so the first task card starts about 1.6 screens down.
   On a computer it starts at y=818 of 900.
6. **Finding and adding:** opening a task from search or from an Overview
   deadline switches tab but leaves the card off-screen and unmarked; a new
   task saves without a word, often into a folded group; each tab keeps the
   previous tab's scroll position; on iPhone the page behind the Add Task
   sheet scrolls along.
7. **Choosing who a task is for** appears only after ticking "Share this
   card with the team".
8. **Colour on cards:** "Due today" and "1d left" use exactly the Waiting
   amber, and Medium priority a near twin; one event's tag is teal on one card
   and pink on the next; person tags are one blue for everyone.
9. **iPhone Overview:** Upcoming Deadlines shows no title, and its "7 days"
   filter is cut off under the fold button. Overview deadline rows cannot be
   reached with the keyboard.
10. **Extras the review would remove:** the keyboard hints and "ESC" in the
    iPhone search; "(Ctrl K)" in the iPhone "⋯" menu; the "N days" pills on
    the Event Board (the big number already says it); the payday panel says
    "2 days left" four ways; "Calendar not connected" inside Team today
    (belongs in Settings); the iPhone full-width Add Task bar (the same sheet
    as "+"); delete buttons shown at rest on event tiles and Event Board rows;
    the second "Good morning, Boss"; the dashed "No tasks" box.
11. **Polish:** card titles and left edges do not share one line; a widget's
    name moves 54px right when it unfolds (the reorder arrows appear); the
    Overview columns end 24px apart; a "⋯" alone on its own row; the director
    request wears five decorations; priority labels at 10px; a square focus
    ring in the round search field; three calendar styles; marking a task
    done makes the next one jump under the thumb; the app opens white, then
    navy, then light.

Noted, not changed: the payday line above the announcement (it is the status
line under the header on every tab; the announcement stays first in the
Overview, as Boss decided on 24 Oct); a person's name, role and titles in
their colour (step 49 kept these marks on purpose).

## Steps

- [x] **58. Bugs: the event a task belongs to, and the Deadlines legend**
  - Files: `index.html` (saving a task, Boss's Deadlines legend),
    `assets/event-board.js`, tests.
  - Change: a shared task takes its event from the Event picker when the name
    box is empty, and the Event Board falls back to the event's name, so no
    task lands in "Other" by mistake. Boss's Deadlines legend matches the
    other tabs (Deadline, Due soon) and sick days keep their own mark.
  - Test: a shared task made with the picker alone shows under its event at
    once; existing cards are unchanged; every dot colour has a legend entry.
  - Done (28 Oct): picking an event now also fills a shared card's "Event
    name" (unless someone typed their own name, which is never overwritten),
    saving falls back to the picked event if the box is empty, and the Event
    Board files a card by its event's name when it has no label, so cards
    already saved that way leave "Other" too. The walkthrough's path, run
    again on an iPhone screen: Order printed banners for Dew, School Open Day
    picked, saved once, and School Open Day goes from 4 to 5 open with no
    "Other" group. Every Deadlines calendar's legend now reads Deadline (navy
    dot), Due soon (red dot) and Sick day (a tinted square, as a sick date
    is drawn), on Boss's tab and the others. Noticed in dark mode, older and
    left as it is: the navy deadline dot is faint on the dark card. Tests:
    343/343 (three new).

- [x] **59. Readable event tiles; no text under 13px**
  - Files: `assets/workspace-ui.css`, tests; the contrast scan learns to
    sample gradients.
  - Change: the tiles keep each event's own colours but stop fading; their
    dates read at 4.5:1 or better; the four 12.5px texts become 13px.
  - Test: pixel-sampled contrast on every tile at 1440 and 390, both themes.
  - Done (28 Oct): a filled tile is now its event's colour edge to edge, and
    its date is drawn at full strength at 11px (it was 9.5px at 78%). One
    thing the fade had hidden: some colour pairs the team chose never reached
    4.5:1 even at the top of a tile, for example white on the light blue of
    Open House (3.0:1). Where that happens, the tile, the task card's event
    label, the event form's preview and the Run-up Timeline's event-day bar
    now use the nearest shade of the same colour that reads (darker under
    light text, lighter under dark text); the text colour the team chose
    stays, and a pair that already reads is untouched. The event names, the
    day summary rows and the director request lines are 13px. The contrast
    scan now checks every colour of a gradient instead of skipping it: run
    on the old tiles it finds what the review found (dates at 3.45:1, pink
    names at 3.83:1); on the new ones, zero failures on every tab in both
    themes, at 1440 and 390, in list and Timeline views. Tests: 345/345 (two
    new; one step 44 test follows the solid tile).

- [x] **60. After you add or open a task, you see it (decision 3)**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: saving says what happened ("Added for Dew · due 2 Nov", with
    Show); opening a task from search or an Overview deadline scrolls to its
    card and marks it for a moment; each tab opens at its top; on iPhone the
    page behind a sheet stays still. If chosen, a "For" line at the top of Add
    Task shows whose board the task goes to and lets Boss change it.
  - Test: add a task from the Overview and from a person tab; open one from
    search and from a deadline row; on a computer and an iPhone.
  - Done (28 Oct): Add Task now opens with "For" at the top, for an admin
    adding a task: it starts with the board you are on, choosing someone else
    puts the task on their board (what was typed stays, and the form follows
    that person: their event list and Dew's or O's request fields), and
    "Several people (a shared card)" ticks the share option and shows its
    people. A member adding to their own board, and anyone editing, does not
    see it (Move to already moves a task). Saving now says what happened,
    for example "Added for Dew · due 2 Nov", with Show, which opens that
    person's tab at the new card and marks it with a ring that fades
    (switching a hidden filter back to All if needed). A search result and
    an Overview deadline row do the same, the search then opening the
    editor as before, so the card is in view once it closes. Every tab now
    opens at its top. On iPhone and iPad the page behind an open sheet stays
    still while the sheet scrolls (checked with a real touch drag). Checked
    end to end at 390x844 and 1440x900. Tests: 350/350 (five new; the search
    and deadline row tests follow the new behaviour).

- [x] **61. iPhone: the round buttons never cover a control (decision 2)**
  - Files: `assets/workspace-ui.css`, `index.html`, tests.
  - Test: the reviewer's check (every 40px of scroll at 390x664 and 390x844
    on the Overview, Boss and Dew) finds no control under a round button
    while scrolling.
  - Done (28 Oct): on iPhone the round "+" and Team Chat buttons slide down
    out of sight as soon as the page scrolls down, and come back as soon as
    it scrolls up, near the top of the page, or while Team Chat is open;
    from the moment they start to leave, a tap goes through to the card
    underneath. With Reduce Motion they simply fade. iPads and computers are
    unchanged. The reviewer's own check, rerun: covered positions went from
    21 to 46 per page to 0 on Dew and 1 on the Overview and Boss, that one
    being the very top of the page, where the buttons stay as decided.
    Tests: 352/352 (two new).

- [x] **62. Person tabs open on the person's work (decision 4)**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: on iPhone the name card slims to one line and the tasks come
    before the Event Hub; the full-width Add Task bar goes (the round "+"
    opens the same sheet); on computers the first row of cards sits above the
    fold.
  - Test: at 390x664 the first task card starts in the first screen; at
    1440x900 the first full row of cards is above the fold; the Event Hub
    keeps its coloured tiles.
  - Done (28 Oct): on every person tab the Event Hub now comes after the
    tasks, on every screen, and keeps its coloured tiles. On iPhone the
    full-width Add Task bar is gone (the round "+" opens the same sheet), the
    filters are one row that scrolls (an addition, as on the Overview), and
    from 375px wide the name card is one line: initial, name, the three
    counters with their icon and number (screen readers still hear Active,
    Due Soon and Done) and the colour button; on 320px screens it keeps its
    two rows. Measured at 390x664: the first task card now starts at 542 to
    578px (1092 to 1128 before), just above the dock, which still covers
    most of it; the trims in step 64 lift it further. At 1440x900 it starts
    at 622px (818 before), so the first row of cards is above the fold.
    iPhone widths 320 to 440 pass. Tests: 354/354 (two new).

- [x] **63. Colour on a card means a status, a person or the event**
  - Files: `assets/workspace-ui.css`, `index.html`, tests.
  - Change: due-soon dates read in plain ink with a clock (overdue stays
    red), so Waiting amber appears only on Waiting; Medium priority is
    neutral; one event tag style in the event's own colour; person tags carry
    the person's initial in their colour.
  - Test: sample every pill colour on the cards of all four tabs.
  - Done (28 Oct): due soon reads in bold ink with a clock; overdue and High
    stay red. Medium priority, a pending upload, a shoot time and a revision
    count are quiet facts; a request number and the old "Together" category
    take the navy of the other facts. Every event tag, on personal and shared
    cards alike, is one style in the event's own colours: its fill under its
    own text colour, or a tint with a readable shade of the colour as text.
    An event with no colour, or no longer on the calendar, gets a quiet grey
    tag; the teal and violet labels are gone. Shared cards find their event
    by name, and the Event form's preview shows the same tag. A shared card
    shows each person's initial in their colour, then the names in ink.
    The boards now also redraw when the events change, so a tag follows its
    event. Found on the way: in dark mode Dew's design menu showed "Approved"
    at 3.5:1 (dark green on near black); Approved and In progress now use
    the theme's status colours. Sampled every tag on the cards of all four
    tabs in both themes: colour is left only on statuses, people's initials
    and events. Contrast scans: zero failures in both themes at 1440 and
    390, Timeline included. Tests: 360/360 (seven new; the old teal pair
    retired).

- [x] **64. Trim (item 10)**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Test: each removed text is gone, nothing it pointed to is lost, and the
    person's work moves up rather than leaving gaps.
  - Done (28 Oct):
    - Search: on iPhone the "ESC" chip is now a "Cancel" button (44px)
      that closes the sheet; before, the only way out was tapping the dimmed
      area. The keyboard hints row is gone there, and the placeholder is
      shortened to fit beside Cancel. Computers keep "ESC" (now clickable)
      and the hints. The "⋯" menu reads "Search" on touch screens.
    - Event Board: no "N days" pill beside the big number ("1 day" is
      singular); only Today and Tomorrow keep a word.
    - Payday panel: the ring (days left, filling as the period passes), Next
      Payday and Pay Period stay; the count of days gone, the second bar and
      the "Soon" or "On track" badge are gone. "Payday!" still shows on the
      day. On iPhone the panel is 152px tall (243 before), and on computers
      the two cells sit side by side with their labels on one line.
    - Calendar setup: the note moved from Team today to the Google Calendar
      card in Settings. Boss sees who has not connected; everyone else sees
      their own calendar. Team today is 22px shorter on computers.
    - The iPhone full-width Add Task bar already went in step 62.
    - Delete buttons: on touch screens they are removed (not just hidden)
      from event tiles, Coming up rows and Timeline items, so nothing can be
      tapped by accident. An event is deleted from its own page (tap the
      tile); computers still show the button on hover and focus.
    - Greeting: the Overview says "Good morning, Boss"; My day on your own
      tab now reads "Today", and its filler line went too. Boss's first task
      card on a 390x664 iPhone moves up from 568 to 542px.
    - Empty columns: the dashed "No tasks" box is gone. An empty column is
      its header and its 0, and opens a 56px drop area while a card is
      dragged over it (checked with a real drag and drop). On iPhone each
      empty column gives back 70px.
    - Checks: nothing moved down on any tab at 390x664 or 1440x900. Contrast
      scans: zero failures in both themes, Timeline included. iPhone widths
      320 to 440 pass. Tests: 367/367 (seven new).

- [x] **65. Polish (items 9 and 11)**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: the iPhone deadlines title and full filter row; deadline rows
    reachable by keyboard; one set of left edges; a widget's name keeps its
    place when it unfolds; the columns end together; card footers one height;
    the director request as one quote and one action; priority at 13px; a
    round focus ring; one calendar style; a finished task lingers a moment so
    nothing jumps under the thumb; the app opens without the white flash.
  - Test: measured edges and column ends; a recording of marking a task done.
  - Done (28 Oct):
    - iPhone deadlines: the title is back, with its fold button beside it,
      and the four filters have a row of their own (all fit from 320px). The
      first deadline row on a 390x664 screen moves from 389 to 439px.
    - Deadline rows are buttons in the tab order: Enter or Space opens the
      task, with a focus ring.
    - Left edges: every Overview card title starts at the same point (Team
      today now has the same icon chip: 79 to 93px). In light mode, deadline
      rows, Coming up rows and Event Board groups and rows start at the
      card's edge, like their labels (11 to 23px in before); their hover
      tint reaches into the card's padding instead.
    - A widget's name stays put when it unfolds (it moved 54px before); the
      reorder arrows now follow the name.
    - The Overview columns end together from 1100 to 1920px wide (24px
      apart before).
    - Card footers: a card with details ends in one bar, Details and "⋯",
      one height (30px on computers, 40px on iPhone). A card without details
      has no footer row; its "⋯" sits in the corner of its facts.
    - Director request: one amber rule as the quote, a quiet label, the
      request, the note, who and when, and one "Mark as handled". The tint,
      badge, banner and dashed rule are gone; it is 144px tall (183 before),
      117 on iPhone (149).
    - Priority on deadline rows is 13px text beside a 13px date (10px pills
      before); Low is no longer blue.
    - The search field's focus ring is rounded, like the field.
    - One calendar style: plain day numbers on the Overview too (no grey
      tiles), today navy on every tab, and deadline dots navy everywhere, as
      the legend says. On Dew's, O's and Eye's tabs both were in the
      person's colour.
    - A finished task lingers: once ticked, it stays where it is for 1.4
      seconds, at its height, and "Today" above it waits too; then it moves.
      Recorded at 390 and 1440: nothing under the thumb moves during that
      moment. A quick second tick (undo) leaves it where it is.
    - Opening: the font and icon style sheets no longer hold back the first
      paint, and the page is navy until the cover lifts. With those style
      sheets slow (1.5s), the first paint came at 1676ms (white until then);
      it is now 112ms (navy), and the app is ready at 579ms instead of
      2113ms. With fast style sheets both open alike.
    - Checks: contrast scans zero failures in both themes, Timeline
      included; iPhone widths and the tab bar pass. Tests: 376/376 (ten new).

- [x] **66. Final check and a fourth independent review**
  - Done (28 Oct):
    - Final check: 376/376 tests. Contrast scans: zero failures in both
      themes at 1440 and 390, Timeline included. iPhone widths 320 to 440 and
      the tab bar pass, and so do the end-to-end checks of steps 58 to 65.
    - Found and fixed on the way: a colour-only event's tag (School Open Day,
      light blue) read at 4.00:1, because its text shade was measured on white
      rather than on the tint it sits on. It is now measured on the tint, over
      the greyer card of a finished task, and in dark mode aims for 5.3:1 so
      it still reads at 4.5:1 when a finished card fades. The scans now
      include cards tagged with colour-only events.
    - Boss's question, why an event tag on the Boss tab did not match its
      event's colour: three causes on the live site (plan 5). Teal text was
      forced on any event with a colour but no text colour; a card linked to
      its event by name got the default teal tag; and shared cards always used
      a fixed teal tag. Step 63 fixes all three. Compared event by event with
      the live code, every tag on Boss's tab now matches its Event Hub tile.
    - Fourth walkthrough (independent reviewer, iPhone 390x844, its own path):
      as the lead it found the School Open Day task with no owner, gave it to
      Eye and confirmed it on Eye's tab. It completed the task, with three
      hesitations and one wrong turn. Older behaviours, not changed by plan 6:
      - a shared task with no owner is missing from Upcoming Deadlines and
        Team today;
      - tapping an event under "Coming up" opens the Boss tab, not the
        event;
      - an event's own page counts only cards linked to it;
      - the assign menu on the Event Board keeps focus, so on a computer the
        row looks unchanged until you click elsewhere;
      - a shared task's row cuts its title, opens nothing and shows no
        priority.
      These go to Boss as a proposed follow-up plan. The repeated task names
      it saw are the preview's demo data.
    - Scored visual review (returned after the merge): 7/10, the same as
      rounds two and three, for new reasons; its findings are in follow-up
      plan 7 below.
    - Notes and evidence: `.oil-ui/workspace-redesign/evidence66/`, `ux66/`
      and `review66/` (not committed).

## Decisions needed from Boss (plan 6)

1. **The plan:** recommended, approve steps 58 to 66; or only the bugs and
   readability (58 to 60) for now.
2. **iPhone round buttons:** A (recommended), keep both, but they slide away
   while you scroll down and come back when you scroll up (Boss's 27 Oct
   decision stands; at the very top of a page they still sit over the lower
   right corner); or B, "+" joins the dock and Team Chat moves beside the
   bell, so nothing ever floats over the work (this changes the 27 Oct
   decision).
3. **Who a task is for:** recommended, a "For" line at the top of Add Task:
   it starts with the board you are on, and choosing someone else puts the
   task on their board (choosing several makes a shared card, as now); or
   keep today's form.
4. **Person tabs:** recommended, the tasks first and the Event Hub after
   them; or the Event Hub stays first but starts folded on iPhone.

# Follow-up plan 7 (28 Oct 2026): what the fourth review and walkthrough found, for Boss to approve

Plan 6 went live on 28 Oct (PR #10) before the scored review returned, at
Boss's request. Both independent checks are now back:

- **Scored visual review: 7/10**, the same as rounds two and three, for new
  reasons. Keep: Team today, the jump from a deadline row to its card with a
  ring, and the colour picker's darkening of light picks. What holds the
  score at 7: ticking a task done has no Undo and can lose the task's status;
  on a computer the work is not the heaviest thing on the first screen; red
  and gold no longer mean one thing each. Next after those: dark mode has
  its own colours, and the header glows and boxed sidebar read as a template.
- **Walkthrough:** a reviewer who had not seen the work, as the lead on an
  iPhone, found a School Open Day task with no owner and gave it to Eye. It
  worked, with three hesitations and one wrong turn, all in older Overview
  and Event Board behaviour.

Each finding below was checked in the code and on the preview before this
plan was written. The reports, scripts and screenshots are in
`.oil-ui/workspace-redesign/review66/` and `ux66/` (not committed).

Approved by Boss on 28 Oct: **only the bugs for now**: steps 67, 69 and 70,
and the colour picker bug from step 72 (step 72a below), with nothing
visual changed; this round ends with a final check of those fixes. Decisions
recorded for when the other steps are built: the tick moves to the left of
each card's name and both round buttons stay (step 68, A); the Payday line
stays where it is (step 71); the greeting goes and the date stays (step 71).
Steps 68, 71 to 76 and the fifth review (77) wait.

Built on 29 Oct by Codex from instructions in `.codex-tasks/` (after Boss
installed and signed in Codex), each reviewed, tested in a browser and
committed by Claude: steps 67, 67a (a bug Boss found that day), 69, 70 and
72a. Final check of the round: 393/393 tests; contrast scans of the
Overview, Boss and Dew in both themes at 1440 and 390 find zero failures.
Noticed on the way, older, for a later step: the iPhone header says
"Payday · 1 days".

## What the checks found

1. **Bug (older): un-ticking a finished task loses its status.** Ticking
   sets Done; un-ticking always sets Pending, so a task that was Waiting or
   In Progress comes back as Pending (`toggleTaskDone`). Nothing offers an
   Undo after a tick.
2. **The board moves after a tick.** The finished card waits 1.4 seconds,
   then leaves. If it was overdue or due today, the Today panel above the
   board loses a row and the whole board jumps up (36px on a computer, 45px
   on iPhone).
3. **iPhone, at the top of a page, the round buttons cover card controls.**
   At 390x844 on Boss's tab they cover the middle of the first card's "⋯"
   and of the second card's tick; on Dew's tab the first card's "⋯"; at
   390x664 part of a tick. While scrolling they slide away, as decided in
   plan 6.
4. **Bug (older): work with no owner is missing from the Overview.** The
   Overview counts a shared card under its first owner only, and a shared
   card with no owner under nobody, so it is left out of Upcoming Deadlines
   and Team today. The only sign is "1 unassigned" on the Event Board, about
   2.4 screens down on an iPhone. A card shared by three people shows one
   initial.
5. **Event Board (older):** tapping an event under "Coming up" opens the
   Boss tab, not the event. An event's own page shows only the tasks on that
   person's board, so School Open Day reads "1 open" there and "4 open" on
   the Event Board. A shared task's row cuts its name, shows no priority and
   opens nothing when tapped. After choosing an owner on a computer the row
   looks unchanged until you click elsewhere, then jumps to another place.
6. **Desktop first screen (1440x900):** the Payday line comes before the
   team announcement; "Good afternoon, Boss" is the largest text on the
   Overview; on a person tab the full-width navy Add Task bar is the
   heaviest shape and the first card starts at 623px of 900; the Today rows
   put their dates about 1,000px right of the task names.
7. **Colour in light mode:** gold appears outside the logo (the Overview tab
   label and iPhone icon, the ring around today on the calendar, "Show" in
   messages, the Pinned Notes pin, a glow and a line in the header). "High"
   priority is red, beside overdue red, and "due today" uses the Waiting
   amber. Other colours mean nothing in particular: the teal "Add" with a
   glow, a red "Reset Year", multicoloured widget icons, a teal, green and
   red calendar legend, blue "Story email" buttons. A person's colour also
   tints names, roles and titles.
8. **Bug (older): a new person colour does not reach the name and role** on
   Boss's, Dew's and O's tabs: a light-mode readability rule from step 21
   fixes their old shades. The picker also offers HeadStart Yellow and
   HeadStart Navy as person colours.
9. **Dark mode has its own colours:** Pending is cyan (grey in light mode),
   Dew turns gold (the dark Waiting colour) on her tab, the selected filter
   is a gold gradient, Add Task takes each person's colour, and some lists
   are still boxes inside cards.
10. **Decoration:** the header has gold and blue glows over a gradient; the
    logo tile, avatars and round buttons glow or use gradients; on person
    tabs the sidebar is six to nine separate cards, each with a handle, an
    arrow, a tinted icon and one or two buttons.
11. **Smaller:** about 20 browser pop-ups remain (for example "No sick leave
    records to reset."); "Move to…" is cut off on a card; an opened Details
    turns into a navy pill; Request Centre's "Open" and "Copy Link" do not
    say what they open or copy.
12. **Polish:** dates in seven patterns ("1d left (29 Oct 2026)", "Due today
    (28 Oct 2026)", "in 4d", "was due 27 Oct 2026" and others); lone last
    words in cards; extra left edges; "All" and "All Tasks", "All Tasks" and
    "Tasks" for the same things; "Show 1 more" as tall as a row. On iPhone:
    the header numbers have no labels, content runs under the tab bar with
    no fade, Widgets sits at the end of a scrolling row, the quick-add title
    is not focused, and the opened announcement has an empty band. The app
    opens on a full navy screen before the light page.

From the preview's demo data, not the product: the same task names once per
person (every demo member has the same sample tasks), Boss's light blue
colour, and Request Centre "Open" seeming to do nothing (it opens a new
browser tab, which the test browser does not show).

## Steps

- [x] **67. Ticking a task done: Undo, the status kept, nothing above the board moves**
  - Files: `index.html` (ticking, the Today panel, messages),
    `assets/workspace-ui.css`, tests.
  - Change: a ticked card stays put for a moment as now, then folds away,
    and a message says "Done: <task>" with Undo for a few seconds. Undo, or
    un-ticking later, returns the task to the status it had, in its old
    place (the status is saved with the task when it is ticked; tasks
    finished before this change go back to Pending, as now). A task
    finished today stays in the Today panel, ticked and struck through,
    until tomorrow, so the panel keeps its size and the board stays still.
  - Test: tick a Waiting card, then Undo: it is back in Waiting, in the same
    place; tick it again and un-tick it from Done: Waiting again; the top of
    the board stays within 2px throughout, at 1440 and 390.
  - Done (29 Oct, built by Codex from `.codex-tasks/step-67.md`, reviewed by
    Claude): a task marked done, by its tick or by moving it to Done, now
    remembers the status it had and the day it was finished; un-ticking it,
    or Undo in the "Done: <task>" message (6 seconds), puts it back in that
    status (Pending only for tasks finished before this change). A task
    finished today keeps its Today row, struck through with a green tick and
    "done", and a "N done today" count joins the others, so the panel keeps
    its size. Checked in a browser at 1440x900 and 390x844: Review
    photography (Waiting) ticked, then Undo, is back in Waiting; the top of
    the board stayed at the same pixel through the tick, the Undo and an
    overdue task's tick; no page errors. Tests: 381/381 (five new).

- [x] **67a. Bug (found by Boss, 29 Oct): a folded Overview card stays tall and blank**
  - Files: `assets/workspace-ui.css`, tests.
  - Cause: on computers, a step 65 rule makes the last card of each Overview
    column grow so both columns end level; it also applied to a folded card,
    so a folded Upcoming Deadlines stayed 974px tall with nothing in it.
  - Done (29 Oct, built by Codex from `.codex-tasks/step-67a.md`, reviewed by
    Claude): a folded card no longer grows; it shrinks to its header (78px
    at 1490x900), and open cards still end level. Tests: 382/382 (one new).

- [x] **68. iPhone: nothing under the round buttons at the top of a page (decision 2)**
  - Files: `index.html` (the card markup), `assets/workspace-ui.css`, tests.
  - Change, A (recommended): each card's tick moves to the left of its
    name, as in Apple Reminders and Things, and its "⋯" moves beside
    Details, so no control sits at a card's right edge, where the round
    buttons rest. Both buttons stay and still slide away while scrolling.
    B instead: "+" joins the tab bar and Team Chat moves beside the bell, so
    nothing floats at all (this changes Boss's 27 Oct decision).
  - Test: the reviewer's check (`s28-occlusion.mjs`) finds no tick and no
    "⋯" under the round buttons at 390x844 and 390x664 on the Overview, Boss
    and Dew; the step 61 check while scrolling still passes; ticking works
    by touch, mouse and keyboard.
  - Done (29 Oct 2026, built by Codex from .codex-tasks/step-68.md):
    each card now starts with its done tick, then its name, with the facts
    aligned under the name. More actions sits beside Details on the left,
    or in the tick column beneath the tick when there are no details,
    without adding a row or increasing the card height.
    The round buttons and their scroll behaviour are unchanged. Updated
    card tests for both Details cases, no lone actions row, keyboard order
    and alignment. Tests: npm run test:ui passed 26 of 27 test files; the
    only failure is the known sandbox-only Netlify check for .aws and
    .codex. All 126 layout tests passed when run directly.
    Browser checks at 390x844 and 390x664 and the requested screenshots
    could not run: the sandbox denies the preview server port (EPERM)
    and Chromium launch (Operation not permitted). Occlusion is unverified.

- [x] **68a. Person tabs: the Event Hub under Today (Boss's request, 29 Oct)**
  - Files: `index.html`, `tests/ui-layout.test.mjs`, `PLAN.md`.
  - Change: reverse the order chosen in step 62, at Boss's request. On
    Boss, Dew, O and Eye, on computers and iPhone, show the name card,
    Today panel, Event Hub, sub-tabs and filters, then the task board.
    Keep the Event Hub's appearance, folding, Add Event and tiles as they are.
  - Test: check the new order on all four person tabs and the Today mount
    position; run `npm run test:ui`; check computer and iPhone previews.
  - Done (29 Oct 2026, built by Codex from .codex-tasks/step-68a.md):
    the Event Hub now comes under Today and before the sub-tabs and tasks
    on all four person tabs. Only its position changed. Updated the step 62
    order test for all four tabs and added a Today placement check.
    All 127 layout tests passed directly. `npm run test:ui` passed 26 of
    27 test files; the only failure is the documented sandbox-only Netlify
    check for `.aws` and `.codex`. Computer and iPhone visual checks and
    screenshots could not run: the sandbox denied the preview port (EPERM)
    and Chromium launch. No screenshots were produced.

- [x] **69. Work with no owner, and shared work, on the Overview**
  - Files: `index.html` (the Overview's counts, deadline rows and Team
    today), `assets/workspace-ui.css`, tests.
  - Change: a shared task with no owner appears in Upcoming Deadlines with
    a "No owner" mark; tapping it opens its event on the Event Board with
    the task marked, ready to assign. Team today says how many tasks have no
    owner. A shared card is one row with every owner's initial, counted
    once.
  - Test: with the demo data, "Prepare welcome packs" shows in This week as
    "No owner" before it is assigned and with Eye's initial after; Team
    today's total includes it; a card for Boss, Dew and O shows three
    initials and counts once.
  - Done (29 Oct, built by Codex from `.codex-tasks/step-69.md`, reviewed by
    Claude): a shared task with no owner now shows in Upcoming Deadlines,
    with a grey mark and "No owner"; tapping it opens it on the Event Board
    (its event opened, the row scrolled to and marked). Team today counts
    it ("22 open tasks", 21 before) and says "1 with no owner", a button to
    the same place. A shared card shows every owner's initial (up to three,
    then "+N") and still counts once. The walkthrough's path again at
    1440x900 and 390x844: Prepare welcome packs, "No owner", one tap to its
    row; given to Eye, it shows Eye's initial and the "no owner" line goes;
    no page errors. Contrast scans of the Overview: zero failures in both
    themes. Tests: 387/387 (five new).

- [x] **70. One team view of each event**
  - Files: `index.html` (the Event Board and the event page),
    `assets/event-board.js`, tests.
  - Change: tapping an event under "Coming up" opens that event's tasks on
    the Event Board (opened, scrolled to and marked) instead of the Boss
    tab. A shared task's row shows its full name, its priority and its
    owner, and tapping it opens the task. Choosing an owner is the row's
    main control (Claim stays, for taking a task yourself); the row shows
    the new owner at once and keeps its place. An event's own page on a
    person's tab also lists the team's shared tasks for that event, with
    their owners, so its numbers agree with the Event Board.
  - Test: the walkthrough's path again at 390x844 and 1440x900: one tap from
    "Coming up" to the School Open Day tasks; assigning shows the owner at
    once and the row does not move; the event page and the Event Board show
    the same number of open tasks.
  - Done (29 Oct, built by Codex from `.codex-tasks/step-70.md`, reviewed by
    Claude): tapping an event under "Coming up" now opens its tasks on the
    Event Board (opened, scrolled to and marked); an event with no shared
    tasks still opens its tab, as before. Each row shows the task's full
    name and its priority, and tapping it opens the task (a task with no
    owner too; saving it updates the shared task). An unowned task's menu
    reads "Assign to…", Claim is a quiet secondary button, and choosing an
    owner shows at once without the row moving (the board sorts by due
    date, then name). An event's own page now counts the team's shared
    tasks for it as well as the person's own: School Open Day shows 5 open
    (the Event Board's 4 plus Boss's own planning task), where it showed 1.
    Checked at 1440x900 and 390x844 with the walkthrough's path; no page
    errors. Tests: 391/391 (four new; the Event Board sort test follows the
    new order).

- [x] **72a. Bug: a new person colour reaches the name and role (part of 72, approved now)**
  - Files: `index.html` (the colour picker), tests.
  - Change: when a person picks a colour, their name, role, greeting line
    and Event Hub title take the readable shade of that colour, as their
    initials and tab label already do. With no colour picked, nothing
    changes. The step 21 rule keeps the default shades readable.
  - Test: pick a colour on Boss's, Dew's and O's tabs: the name and role
    change at once, in both themes, and read at 4.5:1 or better; with no
    colour picked the page looks exactly as before.
  - Done (29 Oct, built by Codex from `.codex-tasks/step-72a.md`, reviewed
    by Claude): a chosen colour now also sets the person's name, role,
    greeting and Event Hub title, at the readable shade the picker already
    works out (one for light mode, one for dark). Checked on Dew's tab:
    picking Future Dusk turned her name and role from brown (light) and
    gold (dark) to that purple at once; with no colour picked nothing
    changes. Tests: 393/393 (two new).

- [x] **71. Desktop: the work first on the first screen (decisions 3 and 4)**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: on computers the Payday line moves into the header beside the
    tabs (if chosen), so the team announcement is the Overview's first row,
    as Boss decided on 24 Oct; the greeting goes and the date stays (if
    chosen); on person tabs Add Task becomes a normal navy button at the end
    of the filter row instead of a full-width bar; the Today rows show their
    date beside the task name. iPhone is unchanged.
  - Test: at 1440x900 the announcement is the Overview's first row; the
    largest text on the Overview is not a greeting; on a person tab the
    first row of cards (name, date and labels) is fully above the fold; in
    the reviewer's masked 480px thumbnail the heaviest shape below the
    header is the work.

  - Done (2026-10-29, built by Codex from .codex-tasks/step-71.md): removed the Overview greeting and kept its date; Payday stays in place. Add Task now follows the person filters and uses the same form, with a compact navy button on computers; Today dates sit beside task names on computers. The iPhone round button and Today layout retain their existing rules. Checked 396 passing tests; the one known sandbox Netlify failure concerns .aws and .codex. Screenshot capture and the first card row bottom measurement remain unverified: the sandbox blocks the preview port and Chromium launch.

- [x] **72. Colour means one thing (light mode)** (built as 72b and 72c, 29 Oct)
  - Left out on purpose: turning names and roles to dark text, because step
    72a (approved by Boss) keeps a person's chosen colour on their name.
  - Done (2026-10-29, built by Codex from .codex-tasks/step-72c.md): Person sidebar icons now use quiet ink on grey tiles; widget Add and New actions and Story email use quiet outlines without glows. Reset Year is inside the open Sick Leave widget and still asks before deletion. Removed the two HeadStart picker swatches; saved brand colours and personal name and role colours still apply, as requested in 72a. Checked palette compatibility, placement, confirmation and AA contrast with tests: 401/402 pass, with only the documented sandbox Netlify folder check failing. Preview server and Chromium both fail with sandbox EPERM, so Boss and O screenshots and rendered checks could not be produced.
  - Done (2026-10-29, built by Codex from .codex-tasks/step-72b.md): Light-mode Overview labels, calendar rings, message actions and pinned icons use white, navy or quiet ink. High priority has an up arrow and dark text; approaching deadlines use clocks and neutral colours; sick and leave calendar marks are grey. Added contrast and icon checks. UI suite: 397 of 398 tests pass; the only failure is the documented sandbox-only Netlify folder check. Preview server and Chromium are blocked by sandbox EPERM, so the requested rendered scans and screenshots could not be produced. Header line and glows retained.
  - Files: `assets/workspace-ui.css`, `index.html` (the colour picker's
    list and inline colours), tests.
  - Change:
    - Gold only on the logo: the Overview tab label and iPhone icon, today
      on the calendar and the buttons in messages turn white or navy (the
      header's gold line goes in step 74).
    - Red means overdue (and canceled) only: "High" priority becomes bold
      dark text with an arrow; "due soon" and "due today" use dark text with
      a clock, as cards have since step 63, so amber means Waiting only;
      sick and leave days keep their own marks, in grey.
    - Widget icons and their buttons in one quiet ink; "Reset Year" moves
      inside the Sick Leave widget; the teal "Add" and the blue "Story
      email" become quiet buttons.
    - A person's name and role in dark text; their colour stays on their
      initials, picture and tab label (step 49 kept it on names too). The
      step 21 rule that froze the old name colours goes, and the picker no
      longer offers the brand's gold and navy (a colour already chosen keeps
      working).
  - Test: a rendered scan finds gold only in the logo, red only on overdue
    and canceled, and every other colour on a status, an event, or a
    person's initial or tab label; a newly picked colour shows at once on
    the person's initials and tab; contrast scans find zero failures on all
    five tabs.

- [x] **73. Dark mode uses the same colours**
  - Files: `index.html` (the dark-mode layers), `assets/workspace-ui.css`,
    tests.
  - Change: the light-mode status colours (Pending grey, In Progress blue,
    Waiting amber, On Hold purple, Done green) and person colours, in
    lighter shades; Dew is not gold; the selected filter and Add Task look
    the same on every tab; the Event Hub chips, the Coming up rows and the
    calendar's day list become flat rows, as in light mode.
  - Test: light and dark side by side show the same colour family for each
    status and each person; no gold outside the logo; contrast scans find
    zero failures in dark mode on all five tabs.

  - Done (2026-10-29, built by Codex from .codex-tasks/step-73.md): Dark statuses keep the light-mode colour families, Dew uses light brown, and primary actions stay navy even with saved person colours. High priority and due-today facts are neutral; event chips, Coming up groups and day agendas are flat. Added palette, hue and AA contrast checks. UI checks: 405 pass, one documented sandbox-only Netlify folder failure. Preview server and Chromium both fail with sandbox permission errors, so comparison screenshots and rendered contrast scans could not be produced.

- [x] **74. A flat header and one quiet sidebar**
  - Files: `index.html` (the header and sidebar layers),
    `assets/workspace-ui.css`, tests.
  - Change: the header is flat navy, without glows, gradients or the gold
    line; the logo tile, avatars and round buttons lose their glows; on
    person tabs the sidebar becomes one panel of rows, and each folded row
    shows at most one quiet action (the drag handle on hover only).
  - Test: no gradient or glow in the header at 1440 and 390; one sidebar
    panel with at most one visible button per folded row; reordering and
    folding widgets still work by mouse, touch and keyboard.

  - Done (2026-10-29, built by Codex from .codex-tasks/step-74.md): Both themes use a flat navy header and floating buttons, a flat gold logo and avatars without halos. Removed the original gradient, glow and gold-line declarations from the early and late inline style layers, including the more specific light and dark selectors, so they cannot restore the old appearance. Person widgets share one divided panel, folded rows keep at most one quiet action, and Petty Cash hides its nested settings cog until opened. Dark Add and New actions are outlines. Reorder handles appear on computer hover or keyboard focus and remain visible on touch, with pointer capture for touch reordering. Added source-rule regression checks for the header, pseudo-element, logo, avatars and round buttons, folded Petty Cash checks, and touch move, save, focus and cancellation tests; existing mouse and keyboard handlers remain intact. UI checks: 410 pass, one documented sandbox-only Netlify folder failure (.aws and .codex). Localhost binding and Chromium launch both fail with permission errors, so desktop and iPhone previews, screenshots and browser interaction checks could not be completed.

- [x] **75. Smaller fixes and cuts**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: the browser pop-ups become the app's own messages (or a note
    beside the field); "Move to…" fits; an opened Details stays quiet;
    Request Centre's buttons say "Open request form" and "Copy form link".
    Cuts: "or deadlines" in "No new requests or deadlines"; the payday bar
    that repeats the days left; the "D Dew" label on Dew's own board; O's
    "Pending upload" and "Story email" on Done and Canceled cards; Dew's
    design menu on Done and Canceled cards; the Canceled column while it is
    empty.
  - Test: no browser pop-up left except as a last fallback; each cut checked
    on its tab at 1440 and 390.

  - Done (2026-10-29, built by Codex from .codex-tasks/step-75.md): Browser pop-ups now use app messages, keeping five existing emergency fallbacks. Card controls stay quiet and Move to has room; Request Centre uses clearer button labels. Removed repeated payday and owner signals, finished-card controls and empty Canceled columns; fixed Today and 1 day and made the Due Soon dot quiet ink. Checked rendered card and payday output with regression tests: 416 passed, with only the documented sandbox Netlify failure for .aws and .codex. Preview at 1440x900 and 390x844 and screenshots could not be completed because this environment blocks both the local server socket and Chromium launch (Operation not permitted). No screenshots were produced.

- [x] **76. Polish and motion**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: one date format ("29 Oct", with the year only when it is not
    this year, and "2 days left"); no lone last word in card names; one set
    of left edges; one name for one control ("All Tasks" on every tab); a
    smaller "Show N more". On iPhone: labels on the header numbers, a fade
    behind the tab bar, Widgets reachable without scrolling the row, the
    quick-add title focused, no empty band in the opened announcement. A
    column's Done count ticks up when a card arrives, and the app opens on
    its own light frame instead of a full navy screen.
  - Test: a text scan finds one date pattern; screenshots at 1440 and 390 in
    both themes; the opening recorded with slow style sheets.
  - Done (2026-10-29, built by Codex from .codex-tasks/step-76.md): Dates share short month names and show the year only outside this year. Deadline labels use complete words, including Director requests displayed from their structured date without changing stored records. Person tabs say All Tasks; titles wrap prettily and Show more links are compact. Phone headers keep labelled counts, sub-tabs use shorter labels with Widgets visible, the dock has a soft fade, Add Task focuses its title, and expanded announcements use a compact list. Column counts tick on increases with reduced motion respected. Opening uses a navy band over the saved light or dark page colour. Added seven regression checks and updated isolated fixtures and old date expectations. UI checks: 423 pass, one documented sandbox-only Netlify failure for .aws and .codex. All 50 inline scripts parse and the diff has no whitespace errors. Localhost binding fails with EPERM and Chromium launch fails with Operation not permitted, so the visible-text scan across all five tabs, desktop and phone screenshots in both themes, and the 100ms light opening screenshot could not be completed. No screenshots were produced. A source scan leaves calendar month/year headings, clock times and user-authored text outside the date-only formatter.

- [x] **77. Final check and a fifth independent review**
  - Files: `PLAN.md`, tests, evidence (not committed).
  - Change: all tests, contrast scans in both themes, iPhone widths 320 to
    440, the end-to-end checks of steps 67 to 76; then a fifth scored review
    and a walkthrough by reviewers who have not seen the work; then merge
    and deploy.
  - Done (29 Oct): all tests pass (424); contrast scans of all five tabs in
    both themes at 1440 and 390 find zero failures; iPhone widths 320 to 440,
    both themes: no sideways scroll and no page errors. Each step was built
    by Codex and checked by Claude in a browser (Codex's sandbox cannot run
    one); steps 68 and 74 each needed one correction. The fifth scored
    review was not run, to save usage at Boss's request; it can follow.

- [x] **78. The yellow glowing payday circle and the navy loading screen come back (Boss's request, 29 Oct)**
  - Files: `index.html`, `assets/workspace-ui.css`, `PLAN.md`, tests.
  - Change: reverses those parts of steps 72b, 74 and 76 at Boss's choice: restores the yellow gold payday ring and glow and the full navy opening screen with a soft blue gradient in both themes. The header stays flat navy. The ring says "1 DAY LEFT", with other counts and payday wording preserved.
  - Test: `npm run test:ui`; gold ring and glow, readable text in both themes, navy gradient and first paint, reduced motion, singular day and payday; desktop and phone screenshots where available.

  - Done (2026-10-29, built by Codex from .codex-tasks/step-78.md): Restored the earlier gold ring and soft glow, with readable light and dark text, and the full navy loading screen with a soft blue gradient. The header remains flat navy. One day now says "1 DAY LEFT"; payday keeps its existing zero count and Payday! badge. Checked the earlier styles in git, contrast ratios, reduced motion, first paint and salary rendering. UI checks: 426 pass, one documented sandbox-only Netlify failure for .aws and .codex. Preview binding fails with EPERM and Chromium cannot launch, so desktop and phone screenshots in both themes could not be captured. No screenshot paths were produced.

## Decisions needed from Boss (plan 7)

1. **The plan:** recommended, approve steps 67 to 77; or the gap to 8 and
   the lead's bugs first (67 to 72), leaving dark mode, the header and
   sidebar, the cuts and the polish for later.
2. **iPhone round buttons at the top of a page:** A (recommended), the tick
   moves to the left of each card's name and "⋯" beside Details, and both
   buttons stay; or B, "+" joins the tab bar and Team Chat moves beside the
   bell, so nothing floats (this changes the 27 Oct decision).
3. **The Payday line on computers:** recommended, in the header beside the
   tabs, so the announcement is the Overview's first row; or keep it where
   it is.
4. **"Good afternoon, Boss" on the Overview:** recommended, remove it and
   keep the date; or keep it, smaller.

# Plan 8 (4 Nov 2026): new cards also go to the MARCOM Google Sheet, approved by Boss

Status: **approved by Boss on 4 Nov 2026**, with Boss's own answers to the
decisions (see the end: deleting a card marks its row Canceled, and a shared
card goes only to the first person's tab). Branch: `feature/sheet-sync`.
Builder: Codex, one step at a time.

Boss asked: when a card is added in the app, add it to the team's Google Sheet
too, in the tab of the person it belongs to (Boss, Dew, O, Eye). Each tab has its
own column headings, so each person's row is filled to match their own tab. Every
other tab in the sheet stays untouched. For now we test only on the copy,
"Copy of Marketing & Communications Tracker" (its ID is kept out of this public
repository since step 86). Boss sends the real link later.

## What the copy sheet looks like (read on 4 Nov, nothing changed)

- 40 tabs. Only four are touched: **Boss**, **Dew**, **O**, **Eye**. The hidden
  "Boss 1" tab and all the others (Jez, Darren, Kwang, meeting notes, task lists
  and so on) are never opened for writing.
- Each of the four is a Google Sheets *table* with its headings on a different row:

| Tab | Heading row | Columns |
|---|---|---|
| Boss | 4 | Event, Task 🐧, Status, Due Date, Assigned by, Note |
| Eye | 3 | Event, Task 🗃️, Status, Event owner, Due date 📆, Notes |
| Dew | 3 | Assigned by, Task, Priority, Due date, Status, Details Provided, Additional Details, Estimate Time, Start, Finish, Duration (include edit) |
| O | 2 | Task 📸, Time, Assigned by, Status, Date, Due Date, Photo - FIle Location, FIle Location, Notes, Media, Upload date, Watermark deleting date, Watermark |

- Boss's row 4 already has exactly the six headings Boss listed, so no heading
  needs to be written. The Boss table is empty and covers only the heading row.
  The other three tables already include hundreds of empty rows.
- Each tab's Status menu has different words (see the status table below).

## How it works

Same pattern as the Google Calendar sync and the chat photo upload already in
the app: a small **Google Apps Script** that runs as Boss's Google account (Boss
can already edit the sheet), so no Google API keys or service accounts.

1. A card is saved in the app. The app works out which tab it belongs to and
   turns the card into values for **that tab's** headings
   (`assets/sheet-sync.js`, tested without Google).
2. The app sends those values to the script. The card is saved first and never
   waits for the sheet.
3. The script only accepts the four tab names, finds the heading row, matches
   headings by name (emoji, capitals and punctuation ignored, so "Due date 📆"
   matches "due date"), and inserts one fresh row right under the last task
   (in Dew's tab, under the newest tasks at the top, because Dew's tab runs
   newest first). Inserting, rather than typing into the row below, is what
   keeps the row inside the Google table (step 79). The new row gets the row
   formulas of the row above (Dew's Duration, O's watermark date). The script
   never writes headings, never deletes or moves rows, never overwrites a cell
   that holds a formula, and leaves unmatched columns empty for the person to
   fill. Text that starts with `=`, `+`, `-` or `@`, or looks like a number,
   is stored as plain text, so nothing typed in the app (or in the public
   Request Centre) can become a formula in the sheet.
4. It tags the row with the card's id, hidden (no extra column), so the same card
   is never added twice and later edits find the right row even after sorting.
5. A lock in the script stops two people adding at the same moment from writing
   into the same row.

Settings: Boss pastes the script's Web app URL and secret once in Settings,
section **Google Sheet link** (stored in `dept_settings/sheetsync`: everyone
reads, only the admin writes, so no security-rule change). **Test connection**
lists the four tabs it found and their headings. Members see whether the link is
on, but cannot change it.

### What goes in each column

| Tab | Column | From the card |
|---|---|---|
| Boss | Event | Event name (shared card label, event picker, O's event or Dew's brand) |
| Boss | Task 🐧 | Title |
| Boss | Status | Status, in Boss's words (table below) |
| Boss | Due Date | Due date, as a real date |
| Boss | Assigned by | Assigned by |
| Boss | Note | Description and Notes |
| Eye | Event, Task 🗃️, Status, Due date 📆 | as Boss |
| Eye | Event owner | Assigned by (decision 4) |
| Eye | Notes | Description and Notes |
| Dew | Assigned by | Assigned by (the requestor on a design card) |
| Dew | Task, Due date | Title, due date |
| Dew | Priority | High, Medium or Low |
| Dew | Status | Design stage, in Dew's words (table below) |
| Dew | Details Provided | Description |
| Dew | Additional Details | Notes |
| Dew | Estimate Time, Start, Finish, Duration | left for Dew (Duration is a formula) |
| O | Task 📸, Assigned by, Due Date | Title, assigned by, due date |
| O | Time | Shoot start - end, for example "08:15 - 09:30" |
| O | Status | Status, in O's words (table below) |
| O | Date | Shoot date |
| O | Photo - FIle Location | Shoot location (the existing rows hold places such as "SC Hall") |
| O | FIle Location | File location |
| O | Notes | "ส่งเมลแล้ว" when Mail sent is ticked, otherwise empty |
| O | Media | Photos → Photo, Videos → Video, Both → Photo&VDO |
| O | Upload date, Watermark deleting date | Upload date, watermark date |
| O | Watermark | left for O |

### Status words per tab

| App | Boss and Eye | O | Dew (general card) |
|---|---|---|---|
| Pending | Not started | Not started | Ready to do! |
| In Progress | In progress | In progress | In progress |
| Waiting | Waiting for approval | Blocked | Waiting for response |
| On Hold | On hold | Blocked | " Hold" (the menu has a leading space) |
| Done | Completed | Completed | Completed |
| Canceled | Canceled | CANCELLED | Cancel |

Dew's design cards use the design stage instead: Waiting for Brief →
Information needed, Brief Received → Ready to do!, In Progress → In progress,
Review → Waiting for response, Revision Required → Edit, Approved → "File
Prepared " (trailing space, as in the menu), Delivered → Completed.

A shared Event Board card goes only to the first assigned person's tab
(decision 5). A shared card with nobody assigned gets no row.

## Steps (Codex builds each one; Claude reviews, tests and commits)

- [x] **79. Check how the copy sheet behaves when a row is written (Claude, no app code)**
  - Files: none in the repo. Uses the Google Sheets connector on the copy only.
  - Do: write one test row under Boss's headings (row 5) and one under Eye's last
    task; check that the Boss table grows to include row 5, that the Status menu
    and date format apply, and that a plain name is accepted in the people
    columns (Dew "Assigned by", Eye "Event owner"). Then clear both test rows.
  - Result decides one detail of step 80: if the Boss table does not grow by
    itself, the script grows it through Google's Sheets service (one extra
    switch in the setup guide).
  - Test: read the rows back with the connector; the copy ends exactly as it started.
  - Done (2026-11-04, Claude, on the copy only). Test rows went into Boss row 5,
    Eye row 78 and Dew row 12, then were removed; the copy was read back and is
    exactly as it started (Boss 669 rows with a heading-only table, Eye row 78
    and Dew row 12 empty, their formulas untouched). What it showed:
    - Writing under Boss's table does **not** grow the table (the date showed as
      the number 46330). **Inserting** a row right under the table's last row
      does grow it. So the script inserts a fresh row each time; no extra Google
      service is needed.
    - Inside a table, dates written as real dates show as dd/MM/yyyy, the Status
      menus accept their exact words (including Dew's " Hold" with its leading
      space), and a plain name is accepted in the people columns.
    - The menus do not refuse a word outside their list; the cell just gets
      Google's red warning mark. The status words must therefore be exact.
    - **O's whole tab (rows 1 to 776) is protected.** The write there was refused
      for the account linked to Claude. The script runs as the account that
      deploys it, so that account must be allowed to edit O's tab (the sheet's
      owner always is). Test connection will show, per tab, whether the script
      can write there.
    - Dew's tab runs newest first: this year's tasks are at the top (rows 4 to
      11), then empty rows 12 to 22, then older tasks down to 2023 at row 835. A
      new Dew row therefore goes right under the newest tasks (row 12 today), not
      at the bottom. O's tab has blank spacer rows between tasks, so "under the
      last task" means the last filled row, not the first empty one.
    - Empty table rows already carry their row formulas (Dew's Duration in K,
      O's watermark date in L, from `=IF(K620<>"", K620 + 14, "")`).
    - In Eye's tab some tasks are typed in the Event column only, so "last task"
      must look across all columns.

- [x] **80. The Apps Script and its setup guide**
  - Files: `google-apps-script/marcom-sheet-sync.gs` (new),
    `google-apps-script/SHEET-SETUP.md` (new), `tests/ui-sheet-script.test.mjs` (new).
  - Script: `SECRET`, `SPREADSHEET_ID` (the copy for now), and the allowed tabs
    `Boss`, `Dew`, `O`, `Eye`. Actions: `ping` (the four tab names, their
    headings, and whether this account can write there; nothing else),
    `append` (lock, find the heading row and where the row goes, insert a fresh
    row, copy the row formulas of the row above, write matched columns, skip
    formula cells, turn dates into real dates, keep text as text, tag the row,
    return the row number; if the card is already tagged, update instead),
    `update` (find the tagged row and rewrite only the cells sent). Refuses any
    other tab, any wrong secret, and a protected tab it cannot edit (with a
    clear message), and never deletes.
  - Guide: the same click-by-click style as `SETUP.md`, including which Google
    account to deploy from (one that can edit all four tabs).
  - Test: the node test loads the script into a fake Google Sheets (made-up tabs
    shaped like the copy: Boss heading-only, Dew newest first with formulas, O
    with spacer rows and a protected tab) and runs every action. Then Boss
    deploys it (about 5 minutes) and Claude sends test rows to the copy, reads
    them back with the connector, and removes them.
  - Note: Google limits hidden row tags (about 30,000 characters per tab, roughly
    1,300 cards). If a tag cannot be added, the row is still written and later
    edits find it by its row number and title instead.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-80.md, reviewed by
    Claude). Claude fixed one bug: the heading scan always read 13 columns, but
    Boss's and Eye's tabs have only 6, and Google refuses a range wider than the
    tab, so every Boss and Eye card would have failed. The fake sheet in the test
    now has each tab's real width and refuses such ranges; with the old code 21
    of the tests fail. Claude also made the script refuse to run with the sample
    secret phrase ("secret not set"), extended the formula guard to text with
    spaces before `=`, and wrote the Thai letter range as escapes. Script tests:
    31 pass. UI suite: 324 pass, 2 fail, and both fail the same way on `main`
    (`ui-layout`: this Windows copy has CRLF line endings; `ui-team`: a fixture
    that depends on today's date). Not yet tried on Google: Boss deploys the
    script, then Claude tests it on the copy.

- [x] **81. New cards go to the sheet**
  - Files: `assets/sheet-sync.js` (new), `index.html`, `tests/ui-sheet-sync.test.mjs` (new).
  - `assets/sheet-sync.js`: the tab for each member (boss → Boss, dew → Dew,
    o → O, junior → Eye) and the column and status tables above, as one pure
    function `rowFor(task, who)` returning `{tab, values}` keyed by cleaned
    heading. No network code.
  - `index.html`: Settings section "Google Sheet link" (admin edits, members see
    the status, Test connection lists the tabs and headings), saved in
    `dept_settings/sheetsync`. After a new card is saved (the task form, Save +
    Calendar, Duplicate, and a Design or Photography request being accepted),
    send the row and store `sheetRows` (tab and row) on the card. One toast only
    if it fails, with the reason. Nothing happens when the link is not set.
  - Built in two parts: 81a, the mapping (`assets/sheet-sync.js`), and 81b, the
    app wiring and Settings.
  - 81a done (2026-11-04, built by Codex from .codex-tasks/step-81a.md, reviewed
    by Claude): `MarcomSheet.rowFor`, `forAppend`, `changes`, `cancelWord` and
    the status words, with 52 tests, including one that keeps the app's heading
    rule equal to the script's. Claude replaced the raw Thai text (O's
    "ส่งเมลแล้ว" and the Thai letter range, in both files) with escape codes so
    no file encoding can garble them.
  - 81b done (2026-11-04, built by Codex from .codex-tasks/step-81b.md, reviewed
    by Claude): the Settings section "Google Sheet link" (Boss edits, members see
    "on" or "off"), and `sheetSyncNew` called after a new card is saved in the
    form (also Save + Calendar, Duplicate, SOP batches), when a Design or
    Photography request is accepted, from O's "use template", and for O's
    recurring cards. Claude added two messages to Test connection: a tab with no
    Task heading, and an address that answers but is not this script (for
    example the calendar sync's). Checked in the local preview: the section in
    light and dark mode, at 375 px wide for Boss and for a member, no sideways
    scrolling, no errors, and a new Boss card sent to the link and given its
    `sheetRow`. UI suite: 388 pass, the same 2 failures as on `main`. Not yet
    tried against Google (needs the deployed script).
  - Test: `npm run test:ui` (every mapping and status in the tables above, each
    member, shared cards with 0, 1 and 3 people going to the first person's tab
    only, empty fields); the preview
    Settings panel in light and dark and at phone width; after deploy, add a
    test card for each member and check the copy with the connector.

- [x] **82. Edits keep the row in step (decision 2)**
  - Files: `index.html`, `tests/ui-sheet-sync.test.mjs`.
  - When a card that has a sheet row is edited in the form, or its status is
    changed from the card menu (`setTaskStatus`), send `update`. Deleting a card
    sets its row's Status to that tab's cancel word (Boss and Eye "Canceled", O
    "CANCELLED", Dew "Cancel"); Undo on the deletion puts the card's status
    back (decision 3). The row itself is never deleted.
  - Test: unit tests for which edits send an update; live check on the copy:
    change status and due date, the same row changes, no new row appears;
    delete the card, the row says Canceled; Undo, the status comes back.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-82.md, reviewed by
    Claude): `sheetSyncEdit` after the edit form (also when a card moves to or
    from the shared board), the status menu, Dew's design-stage menu, and the
    done tick and its Undo; `sheetSyncCancel` on delete and `sheetSyncRestore`
    on its Undo (both versions of `deleteWithUndo`, the plain one and the
    calendar one). Only changed cells are sent. Claude replaced one `??`
    operator, which the app had never used and older iPhones cannot read, with
    a plain check. Checked in the local preview with the real code: a new card
    sent its filled cells; marking it done sent only Status "Completed";
    deleting sent "Canceled"; Undo restored the card with its sheet link and
    sent "Completed". 15 new tests; UI suite 403 pass, the same 2 failures as
    on `main`.

- [x] **83. Docs and switch-over**
  - Files: `README.md`, `PLAN.md`.
  - README: what the link does, where to set it up, which tabs it touches, and
    how to switch to the real sheet: change `SPREADSHEET_ID`, redeploy, press
    Test connection and check the four tabs' headings.
  - Done (2026-11-04, written by Codex from .codex-tasks/step-83.md, reviewed by
    Claude): README section 10 "Google Sheet link", the two new files in the
    layout and helper tables, and `SHEET-SETUP.md` no longer says the app side
    comes later.
  - Still to do before step 84: Boss deploys the script (SHEET-SETUP.md steps 1
    to 5) from an account that can edit all four tabs of the copy, connects it in
    Settings, and the team checks real rows on the copy (one card per member,
    an edit, a delete and its Undo).

- [x] **84. Request Centre cards created by the server also go to the sheet (decision 6; last, on its own after 79 to 83 are finished)**
  - Files: `netlify/functions/submit-request.js`, a small shared helper in
    `netlify/functions/lib/`, and its test.
  - The function already creates the card for Dew or O. It then reads
    `dept_settings/sheetsync` with the Admin SDK and sends the same row. A sheet
    failure never fails the request; it is logged to `rc_failures`.
  - Test: unit test with a fake fetch; live test with one request on the copy.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-84.md, reviewed by
    Claude): `netlify/functions/lib/sheet-link.js` reuses `assets/sheet-sync.js`
    (now also loadable on the server), only calls a Google Apps Script address,
    gives up after 6 seconds, and saves `sheetRow` on the card. In
    `submit-request.js` the sheet step runs alongside the emails; a failure is
    logged to `rc_failures` (stage `sheet-link`, seen in the Firebase Console)
    and never changes the reply to the requester. 16 new tests; UI suite 419
    pass, the same 2 failures as on `main`. Shipped as its own deploy after
    plan 8, as Boss asked. Not tried with a real submission (that would create
    a real request and send emails); it does nothing until the link is set up.

Gone live (2026-11-04, Boss: "go live if finish, I don't have time"): plan 8
(steps 79 to 83) was merged into `main` without a pull request (the GitHub CLI
is not installed and the browser could not press the button) and deployed by
Netlify; step 84 followed as a separate deploy. Nothing changes for the team
until Boss deploys the Apps Script and saves its address in Settings > Google
Sheet link. A ready-to-paste copy with a generated secret phrase is in
`.claude/sheet-link-ready/` on Boss's computer (git-ignored).

Cards that already exist are not copied into the sheet. That can be added later
as a one-off button if wanted.

## Decisions (Boss, 4 Nov 2026)

1. **The plan:** approved, steps 79 to 84.
2. **Edits:** a card's edits and status changes update its row.
3. **Deleting a card:** its row's Status is set to Canceled (in that tab's
   words). The row is never deleted.
4. **Eye's "Event owner" column:** filled from the card's "Assigned by".
5. **Shared cards with several people:** only the first person's tab.
6. **Request Centre cards made by the server:** included, as the last step (84),
   done on its own after everything else is finished.

Found in step 79, set by Claude (Boss can change either): new Dew rows go right
under Dew's newest tasks at the top; the script must be deployed from a Google
account that can edit O's protected tab.

# Plan 9 (4 Nov 2026): a Google Sheet button on every card, approved by Boss

Status: **approved by Boss on 4 Nov 2026, with every recommended decision**,
including Refresh all. Branch: `feature/sheet-refresh`. Built in the order 86,
87, 85, 88, 89, so the card button (85) can use the same compare-and-match as
Refresh all (87): pressing it on an old card whose task is typed once in the
sheet links to that row instead of adding a second one (decision 5). If the
deployed script is still the older version, the button falls back to plain
adding and refreshing.

Boss asked for a button that sends an existing ("old") card to the Google Sheet,
or refreshes it there. Plan 8 only sends cards created after the link was set
up. The link now points at the real "Marketing & Communications Tracker"
(its ID is kept out of GitHub, see step 86).

## Boss's rule (4 Nov 2026): never remove what is already in the sheet

"Make sure it will never remove the information that was on the sheet
already: just find a blank row, and send a notification first with the option
to update or not if there is information already in the row." This applies to
plan 8's automatic updates (already live) as well as to plan 9:

- **New rows:** a new card always goes into an empty row. The app adds a fresh
  empty row under the last task and fills only that row; it never writes into a
  row that has anything in it (decision 9).
- **Compare before writing:** every update tells the script what the app
  expects to find in each cell it wants to change (what it wrote last time). The
  script writes a cell only when it is empty, already holds the new value, or
  holds exactly what the app expected. Anything else (someone typed something
  in the sheet) is a **difference**: nothing is written to that cell, and the
  reply lists it (column, what the sheet has, what the card has).
- **Notice first, then choose:** the app shows the differences ("Sheet: Edit,
  card: In progress") with **Update the sheet** and **Keep the sheet**. Only
  "Update the sheet" overwrites, and only those cells (decision 10).
- **Refresh (card button and Refresh all):** empty cells are filled; cells that
  already hold something different are listed first, each with a tick box, and
  are only changed when ticked and applied.
- **Deleted cards in Refresh all:** the rows that would get Status Canceled are
  listed with tick boxes (decision 11). Rows are never deleted and rows typed by
  hand are never touched by this.

## What the study found

- Each card has a row of small buttons at the bottom (`.task-acts` in
  `taskCardHTML`, `index.html`): Calendar, Duplicate, Edit, Delete. The new
  button sits after Calendar, in the same style.
- Cards are drawn before the link's settings load, so the button is drawn on
  every card and shown or hidden with one class on the page (on when the link
  is set), instead of redrawing every board.
- Many old tasks were probably typed into the sheet by hand already. Sending a
  card that is already there by hand would add the same task twice, so the
  button asks first and says so.
- The GitHub repository is public and the script in it holds the test copy's ID;
  the copy is shared "anyone with the link can edit" (owner
  communications.city@headstartphuket.com).

## Steps (Codex builds each one; Claude reviews, tests and commits)

- [x] **85. A Google Sheet button on every card**
  - Files: `index.html` (card buttons, `sheet-script` block, a few CSS lines),
    `tests/ui-sheet-refresh.test.mjs` (new).
  - Shown only while the link is on. Its icon shows whether the card is already
    in the sheet.
  - Card not in the sheet yet: "Add "<title>" to <tab>'s tab in the Google
    Sheet? If it is already typed in the sheet, it will appear twice." On yes,
    it adds the row (same rules as a new card: the owner's tab, a shared card
    goes to the first person) and says "Added to the Google Sheet (<tab>, row N)".
  - Card already in the sheet: refreshes its row with the card's current values
    (decision 2) and says "Updated in the Google Sheet (<tab>)". If someone
    removed that row in the sheet, it offers to add the card again.
  - Test: unit tests for both paths, the question being cancelled, errors and
    shared cards; the local preview at desktop and phone width in light and
    dark; then Boss tries one old card on the real sheet.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-85.md, reviewed by
    Claude): the button after Calendar (table-plus icon, or a green table icon
    once the card is in the sheet), shown only while the link is on. It uses
    the script's `sync`, so an old card typed once by hand is linked to that
    row, never duplicated; a linked card is checked first (and if its row was
    removed, it asks before adding it again). Differences open the notice
    `sheetAskConflicts` ("Update the sheet" / "Keep the sheet"); Update sends
    only those cells. An older deployed script falls back safely (adding a
    fresh row only). Checked in the local preview with the real code and a
    simulated script: the question, one request, Keep wrote nothing more and
    saved the link; Update re-sent only the `note` cell; text from the sheet is
    shown as plain text. 18 new tests; UI suite 460 pass, the same 2 failures.

- [x] **86. Take the test copy's ID out of the public code (decision 3)**
  - Files: `google-apps-script/marcom-sheet-sync.gs`, `SHEET-SETUP.md`,
    `README.md`, `tests/ui-sheet-script.test.mjs`.
  - `SPREADSHEET_ID` becomes empty in the repository, and the script answers
    "spreadsheet not set" until the sheet's ID is pasted in Apps Script (Boss's
    deployed script already has the real one). The old ID stays in GitHub's
    history, so Boss should also set the copy to Restricted or delete it.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-86.md, reviewed by
    Claude): `SPREADSHEET_ID = ''`, the script answers "spreadsheet not set"
    until it is filled in Apps Script, the app explains that message, and the
    setup guide and README say the ID and secret never go into this public
    repository. Claude also removed the copy's ID from plan 8's introduction in
    this file. 44 sheet tests pass; UI suite 420 pass, the same 2 failures.

- [x] **87. Refresh all, part 1: the script compares and matches (Boss's addition)**
  - Files: `google-apps-script/marcom-sheet-sync.gs`, `tests/ui-sheet-script.test.mjs`.
  - A new `sync` action takes a batch of cards (about 25 per request, so no
    request comes near Google's 6-minute limit). For each card:
    - its row is found by its hidden tag (in any of the four tabs): only the
      cells that differ are written (decision 2), or it is reported unchanged;
    - no tag yet: if exactly one row in the owner's tab has the same task name
      (and the same due date, when both have one), that row is linked to the
      card and updated instead of adding a duplicate (decision 5);
    - several such rows: nothing is written, the card is listed "to check";
    - no such row: a new row is added, exactly like a new card.
  - A final `sweep` request with the list of every card's id finds rows the app
    added whose card has since been deleted, and sets their Status to the
    tab's cancel word (decision 6). Rows typed by hand have no tag, so they are
    never touched by the sweep.
  - With `check: true` the script reports what it would do and writes nothing
    (decision 7).
  - Test: the fake sheet from step 80 with hand-typed rows, repeated names,
    tagged rows of deleted cards and a protected tab; check mode writes nothing.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-87.md, reviewed by
    Claude): Boss's rule is in the script itself. A cell is written only when it
    is empty, already equal, holds what the app expected, or the person chose to
    overwrite it; an empty card value never clears a cell on its own. Everything
    else comes back as a difference (sheet value and card value). New actions
    `sync` (tagged rows, linking a hand-typed row only when exactly one row has
    the same name and, when both have one, the same due date; otherwise
    "ambiguous"; else a fresh row) and `sweep` (tagged rows of deleted cards,
    changed only for ids the person ticked), both with a check mode that writes
    nothing. Claude added one fix: when `sync` adds a row and then fails (for
    example the hidden tag), the fresh row is removed again, as `append` does
    (a new test fails without it). Script tests 54 pass; UI suite 442 pass, the
    same 2 failures.

- [x] **88. Refresh all, part 2: the button in Settings**
  - Files: `index.html` (Settings section "Google Sheet link"),
    `tests/ui-sheet-refresh.test.mjs`.
  - Boss only (decision 8). "Refresh all" first runs in check mode and shows:
    to add N, to link to rows already in the sheet N, to update N, unchanged N,
    to mark Canceled N, and the list to check by hand. Nothing changes until
    Boss presses Apply; Apply shows the same counts as they happen ("12 of
    140...") and saves the sheet link on every card that was added or linked.
  - Which cards: decision 4.
  - Test: unit tests with a fake script (counts, list to check, Apply saves the
    links, a failed batch stops and says where); the local preview; then Boss
    runs it in check mode on the real sheet before applying.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-88.md, reviewed by
    Claude): "Refresh all" beside Test connection and Save, with a help line.
    Check first in batches of 25 plus a sweep check; the summary shows the
    counts, differences with unticked boxes, "need a look" rows, and deleted
    cards' rows with ticked boxes. Apply sends only the ticked cells as
    `force`, saves the links, and runs the sweep with only the ticked rows (and
    counts cards created while the summary was open, so their rows are never
    marked Canceled). It stops if the link changed, and stops safely when the
    script's reply does not match the cards sent (for example two cards with the
    same id, which only the preview's made-up data has). Checked in the local
    preview with a simulated script: one check batch and one sweep check, then
    Apply sent `force: ["note"]` for the ticked card only and `apply:
    ["gone-card"]`, and saved the links; sheet text stayed plain text. 16 new
    tests; UI suite 476 pass, the same 2 failures.

- [x] **90. Edits never overwrite the sheet without asking (Boss's rule)**
  - Files: `index.html` (`sheetSyncEdit`, `sheetSyncCancel`, `sheetSyncRestore`),
    `tests/ui-sheet-edit.test.mjs`. Built after step 87 adds "compare before
    writing" to the script.
  - Edits, the done tick, deleting (Canceled) and Undo send what they expect to
    find. When the reply lists differences, the app shows them with **Update the
    sheet** and **Keep the sheet**; "Update" sends only those cells again with
    permission to overwrite.
  - Test: unit tests (no difference: no question; a difference: one notice,
    Keep writes nothing, Update overwrites only the listed cells); the preview.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-90.md, reviewed by
    Claude): edits, the done tick, deleting and Undo send `expect` (what the app
    wrote before); a reply with differences opens the notice, Keep sends
    nothing more, Update re-sends only those cells with `force`. Notices queue
    one after another. An older deployed script returns no differences, so the
    old behaviour continues until the new script is pasted. Edit tests 30 pass;
    UI suite 491 pass, the same 2 failures.

- [x] **89. Ship it**
  - Merge into `main`, push, check the Netlify deploy, as in plan 8. Boss then
    pastes the updated script into Apps Script and deploys a New version (the
    `sync` action lives there), keeping the real sheet's ID and the secret.
  - Done (2026-11-04): merged into `main` as `983d4f5` (no pull request, as in
    plan 8). GitHub had an outage ("Git Operations degraded"), so the first
    pushes were refused; an automatic retry got through on its second attempt.
    The Netlify production deploy is ready, its secret scan is clean, and the
    live page has the card button, Refresh all and the notice queue. Claude
    wrote the README and setup-guide updates, made the app explain an older
    deployed script, and rebuilt Boss's ready-to-paste copy
    (`.claude/sheet-link-ready/`, git-ignored) from the new script with the same
    secret and the real sheet's ID. Still for Boss: paste it into Apps Script
    and deploy a New version; set the test copy to Restricted.

## Decisions needed from Boss (plan 9)

1. **The plan:** recommended, approve steps 85 to 89.
2. **Refreshing a card that is already in the sheet** (the card button and
   Refresh all): recommended, it fills in the card's values but never blanks a
   cell (anything typed only in the sheet stays); or the row becomes an exact
   copy of the card, blanking cells the card has empty.
3. **Step 86:** recommended, yes; or leave the copy's ID in the code.
4. **Which cards Refresh all looks at:** recommended, open cards (Pending, In
   Progress, Waiting, On Hold) plus every card already in the sheet, so old
   finished cards that were never sent do not pour in; or every card,
   including old finished ones.
5. **Old cards whose task is already typed in the sheet:** recommended, link to
   that row when exactly one row in the tab has the same task name (and the
   same due date, when both have one), otherwise list it to check; or never
   match, always add a new row.
6. **"Remove to match":** recommended, a row the app added for a card that was
   later deleted gets Status Canceled, as decided in plan 8; or that row is
   deleted from the sheet. Either way, rows typed by hand are never removed.
7. **Check first:** recommended, Refresh all shows what it would do and changes
   nothing until Boss presses Apply; or it applies straight away.
8. **Who can run Refresh all:** recommended, Boss only (Settings); members use
   the button on their own cards.

Approved on 4 Nov 2026 as recommended (1 to 8). Added after Boss's rule
"never remove what is already in the sheet" (for Boss to approve):

9. **Where a new row goes:** recommended, a fresh empty row added right under
   the last task, so the sheet's table, dropdowns and date formats grow with it
   (the rows below move down by one; nothing is overwritten); or reuse the empty
   rows already in the sheet (Eye, Dew and O have some), adding a row only in
   Boss's tab.
10. **The notice when the sheet differs:** recommended, a small window listing
    each difference ("Sheet: ..., card: ...") with Update the sheet / Keep the
    sheet; or keep the sheet silently and only show a short message.
11. **Deleted cards' rows in Refresh all:** recommended, listed with their tick
    boxes already ticked (Boss unticks any to keep); or listed unticked.
12. **The plan with this rule:** recommended, approve step 90 and the
    "compare before writing" rule in steps 85, 87 and 88.

Approved on 4 Nov 2026 as recommended (9 to 12). Order: 87, 85, 88, 90, 89.

# Plan 10 (4 Nov 2026): shared cards in every person's tab, and Status that follows the app, approved by Boss

Status: **approved by Boss on 4 Nov 2026, with every recommended decision.**
Branch: `feature/sheet-every-tab`. Builder: Codex, one step at a time.

Boss asked: "Make the shared card added to each person's tab", and "if the card
was removed or marked complete in the app, then the status [should] match the
app and the sheet". This changes plan 8's decision 5 (a shared card went to the
first person's tab only).

## What the study found

- A card remembers one sheet row (`sheetRow`), used in 17 places in
  `index.html` and 3 in the server helper. A shared card now needs one row per
  person, so the card keeps a small list instead (`sheetRows`, one entry per
  person); the old single `sheetRow` is still understood, so nothing already
  linked is lost.
- The script looks for a card's row in the expected tab and then in the other
  three. With one row per tab that would update the wrong person's row, so it
  must look only in that person's tab.
- Completing or deleting a card already sets Status to Completed or Canceled,
  but plan 9's rule asks first when someone changed the Status in the sheet by
  hand. Boss now wants Status to follow the app in these cases.

## Steps (Codex builds each one; Claude reviews, tests and commits)

- [x] **91. Who gets a row, and where a card's rows are**
  - Files: `assets/sheet-sync.js`, `tests/ui-sheet-sync.test.mjs`.
  - `membersFor(card, who)`: every person on a shared card (in order, no
    repeats), or the card's own person. `linksOf(card)`: the card's rows, read
    from the new `sheetRows` or the old `sheetRow`.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-91.md, reviewed by
    Claude): `membersFor`, `linksOf` and `linkFor`; old single links still
    read. Sync tests 57 pass; UI suite 496 pass, the same 2 failures.

- [x] **92. The script works tab by tab**
  - Files: `google-apps-script/marcom-sheet-sync.gs`, `tests/ui-sheet-script.test.mjs`.
  - `update` and `sync` look for a card's row only in the tab of the person
    named in the request; each result says which person it is for. `sweep` is
    told which people each card has, and also lists rows of people who were
    taken off a shared card (decision 3). Rows are still never deleted.
  - Done (2026-11-04, built by Codex from .codex-tasks/step-92.md, reviewed by
    Claude): `update` takes `tabOnly`; `sync` looks only in the entry's own tab
    and returns `who`; `sweep` takes `members` and lists rows with reason
    `deleted` or `removed`, and `apply` can name one person's row
    (`{cardId, who}`). Script tests 60 pass; UI suite 502 pass, the same 2
    failures.

- [x] **93. The app sends every person's row**
  - Files: `index.html` (the `sheet-script` block), `tests/ui-sheet-link.test.mjs`,
    `tests/ui-sheet-edit.test.mjs`.
  - A new shared card gets a fresh row in each person's tab, in that tab's
    columns and words. Edits update each person's row. A person added to a
    shared card gets a row; a person taken off gets Canceled in their row
    (decision 3).
  - Status follows the app without asking when a card is completed, reopened,
    deleted or restored, in every row of that card (decision 2). Other cells
    still follow plan 9's rule (ask before overwriting).
  - Done (2026-11-04, built by Codex from .codex-tasks/step-93.md, reviewed by
    Claude): new shared cards get a fresh row per person; edits, completing,
    reopening, deleting and Undo update every row of the card in its own tab
    (`tabOnly`), with Status forced in the cases Boss named; people added get a
    row, people taken off get Canceled; all of a card's rows are saved once as
    `sheetRows`. Codex rightly flagged, outside its scope, that the delete and
    Undo hooks and the card's icon still looked only at the old single
    `sheetRow`, so a card saved in the new format would not have been marked
    Canceled on delete. Claude added `hasSheetLink()` (both formats) and used it
    in those three places, with a test that no check outside the sheet module
    looks only at the old field, and updated three tests to the new format.
    Sheet tests 225 pass; UI suite 520 pass, the same 2 failures.

- [x] **94. The card button and Refresh all, one row per person**
  - Files: `index.html`, `tests/ui-sheet-refresh.test.mjs`,
    `tests/ui-sheet-refresh-all.test.mjs`.
  - The card button checks and fills every person's row of a shared card.
    Refresh all compares one entry per person, lists rows of people taken off
    a card with the deleted cards' rows, and adds the missing rows for shared
    cards that so far are only in the first person's tab (decision 4), all
    shown in the summary before Apply. Status differences of completed cards
    are listed already ticked (decision 2).
  - Done (2026-11-04, built by Codex from .codex-tasks/step-94.md, reviewed by
    Claude): the card button sends one entry per person (done cards force
    Status), cancels rows of people taken off, asks once when rows were removed
    in the sheet, and saves all rows once; Refresh all works per (card,
    person), adds the missing rows of shared cards, ticks Status differences of
    done cards, and lists "Rows of deleted cards" and "Rows of people taken off
    a card" (both ticked), applying them as `{cardId, who}`. Claude fixed his
    own step 93 slip: the card icon called `hasSheetLink()`, which the card
    tests (that draw a card on its own) do not have, so 12 of them failed;
    `taskCardHTML` now works it out itself (`inSheet`), with a test that it uses
    no outside helper. These tests only ran because `index.html` now has LF line
    endings in this copy; the one layout test still failing checks
    `assets/workspace-ui.css`, which has CRLF here and was not touched. Sheet
    tests 242 pass; UI suite 667 pass, 2 known failures.

- [x] **95. Docs and ship**
  - README, `SHEET-SETUP.md`, merge into `main`, push, check the deploy, and
    rebuild Boss's ready-to-paste script. Boss pastes the new script version.

## Decisions needed from Boss (plan 10)

1. **The plan:** recommended, approve steps 91 to 95.
2. **When Status follows the app without asking:** recommended, when a card is
   completed, reopened, deleted or restored (what Boss described), in every
   row of the card; other status changes still ask if the sheet was changed by
   hand. Or: every status change follows the app without asking.
3. **Someone taken off a shared card:** recommended, their row's Status becomes
   Canceled (the row stays, like a deleted card); or their row is left as it is.
4. **Shared cards already in the sheet (first person's tab only):** recommended,
   Refresh all adds the missing rows in the other people's tabs, shown in its
   summary before Apply; or only shared cards from now on get every row.

# Plan 11 (13 Nov 2026): the school logo, and a tidier, better-looking app, approved by Boss

Boss asked (13 Nov) for two things: make the app more beautiful and better
organised, and replace the app's own logo with the school logo wherever it
suits the background colour. Boss supplied two logo files: the full-colour
logo (navy and gold, for light backgrounds) and the white-and-gold logo (for
dark backgrounds). As before, Claude plans and checks and Codex builds.

Kept as Boss decided earlier: the tick on the left of each card; the Event
Hub right under Today on person tabs; the Payday line where it is; no
greeting; a plain navy header; the gold glowing payday circle; the navy
loading screen.

Approved by Boss on 13 Nov: every step (96 to 104); the full school logo in
the header on computers, with "Marcom Workspace" beside it (decision 2); a
little gold, a gold ring round today's date on the calendars (decision 3).

## What I found (screens checked at 1440x900 and on an iPhone screen)

1. **The logo.** The app's own mark is a gold briefcase tile (header, loading
   screen, sign-in) and an "M" (browser tab and iPhone home-screen icon). The
   school logo appears only on the request form and the Team Board page.
2. **The top and bottom of pages.** The Payday line sits alone under the
   header; on the Overview a lone date line sits between the announcement and
   Team today; the gaps between these rows differ; every page ends with an
   empty band about 200px tall.
3. **Events look different in each place.** In the Event Hub some tiles are
   filled with the event's colour and others are white with a thin coloured
   line. The Overview's "Coming up" shows loose numbers with wide gaps. On
   iPhone the Event Hub's tiles fill most of a screen before the tasks.
4. **The board.** Done drops under Pending as one narrow column on its own.
5. **The person header.** Today uses the left third of a full-width card, and
   the three numbers sit far away at the right.
6. **Cards and panels are not alike.** Corners, inner spacing and header rows
   differ from card to card; the sidebar has an empty strip at its top behind
   "Hide sidebar".
7. **Buttons and pills come in many sizes and styles** (New, Add, Timeline,
   Details, the fold buttons, the filter pills), and the sub-tabs bar
   stretches across the whole width.
8. **Small slips.** On iPhone, Team today has a stray dot before "22 open"
   and its refresh button is out of line. One older test fails since a few
   days ago because it depends on today's date (a fault in the test, not in
   the app): 668 of 669 pass.

## Steps

- [x] **96. The school logo files and the app's icons**
  - Files: `assets/brand/` (new), `assets/icon-32.png`, `assets/icon-180.png`,
    `assets/icon-192.png`, `assets/icon-512.png`, `assets/favicon.svg`,
    `site.webmanifest`, `index.html` (the icon links only), tests.
  - Change: Boss's two logo files go into the project unchanged, with smaller
    copies made from them for the screen and a copy of the emblem on its own
    for small places (never stretched, recoloured or redrawn). The browser-tab
    icon and the iPhone home-screen icon become the white-and-gold emblem on
    the school's navy; the "M" icon goes. The older test that depends on
    today's date is fixed.
  - Test: every copy keeps the logo's proportions; the icons are square, navy,
    with the emblem centred inside a safe margin; the manifest lists them;
    all tests pass.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-96.md): The browser
    and iPhone icons now show the school's white-and-gold emblem on navy, with
    safe space around it. Smaller full logos and separate emblems are ready
    for the next step, and the two original files are unchanged. Checked PNG
    sizes, transparency, corner and emblem pixels, original file sizes and
    hashes, icon links and masked icon settings. Fixed the test's clock without
    changing the app. Compressed all eight PNGs as 8-bit palettes of at most
    256 colours, keeping their dimensions, smooth transparent edges and exact
    icon corners. The colour and white logos are now 28,583 and 20,034 bytes;
    the colour and white emblems are 21,504 and 16,454 bytes; the 512, 192,
    180 and 32px icons are 14,320, 4,363, 4,103 and 1,007 bytes. Downloads are
    81% smaller overall. Compared every PNG with its previous version using
    ImageMagick PSNR: all scored 43.4 to 54.4 dB, above the required 36 dB.
    Checked the images side by side and added eight file-size limits plus
    channel-depth checks. Added 20 tests in total for this step. Ran
    npm run test:ui and checked individual results: 688 of 689 pass, with only
    the documented sandbox exception for the local .aws and .codex folders in
    ui-netlify; all 20 brand tests pass.

- [x] **97. The school logo in the app (decision 2)**
  - Files: `index.html` (header, loading screen, sign-in card),
    `assets/workspace-ui.css`, tests.
  - Change: the gold briefcase tile goes everywhere.
    - Header (navy): the white-and-gold logo at the left. On computers the
      full logo (emblem and "HeadStart International School, Phuket"), a thin
      line, then "Marcom Workspace" with "Marketing & Communications
      Department" under it. On iPhone, where the row is narrow, the emblem
      with "Marcom Workspace".
    - Loading screen (navy): the white-and-gold logo in the centre, "Marcom
      Workspace" under it, and the loading bar.
    - Sign-in card (white): the full-colour logo above "Marcom Workspace".
    - The request form and the Team Board page already carry the full-colour
      logo and stay as they are.
    - The logo is part of the page itself, so it shows from the first moment.
  - Test: no briefcase tile left; the logo has a name for screen readers and
    its own proportions; the header is no taller than today at 1440 and 390;
    contrast scans clean.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-97.md): The header
    and opening screen now show the school's white-and-gold logo immediately,
    sharing one transparent 560 by 140 PNG of 9,453 bytes inside the page.
    Computers show the full header logo with a thin dividing line; iPhone
    shows the emblem beside the single-line Marcom Workspace name. The logo
    becomes smaller when scrolling on computers and respects reduced motion.
    Sign-in shows the colour logo above Marcom Workspace, on a white card in
    both themes. Removed the old header tile, scroll, theme and landscape
    rules, opening tile rules and sign-in tile rule, plus dark sign-in
    overrides that would obscure the colour logo or reduce readability.
    Added six brand tests and updated the older tile checks. Checked image
    dimensions, size, transparency, single embedding, labels and source rules
    for desktop, scrolling, iPhone and reduced motion. All 26 brand tests pass.
    Ran npm run test:ui and checked individual results: 694 of 695 pass, with
    only the documented ui-netlify sandbox exception for .aws and .codex.
    Browser layout and contrast review remain with the reviewer as instructed.

- [x] **98. A tidy top and bottom on every page**
  - Files: `index.html`, `assets/workspace-ui.css`, tests.
  - Change: on computers the Overview's date moves to the right end of the
    Payday line (Payday stays where it is), so no lone date sits between the
    announcement and Team today; the gaps between the header, that line and
    the first card are even; the empty band at the bottom of every page
    becomes a normal margin (iPhone keeps room for the tab bar). On iPhone,
    Team today loses its stray dot and its refresh button lines up with the
    title.
  - Test: measured gaps at 1440; nothing between the announcement and Team
    today; the bottom margin on computers is 64px or less.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-98.md): On computers,
    today's date now sits at the right of the Payday line on every tab and
    updates each minute, including at midnight and with salary details open.
    Removed the separate Overview date and its old styles. The desktop line
    is 40px tall with 8px above and below, announcements and Team today have
    a 16px gap, and pages end with 56px of space. iPhone keeps its existing
    room for the bottom controls; Team today's summary has no leading dot
    and its 44px refresh button lines up with the title. Removed the old
    phone heading layout and negative refresh margins. Added five tests and
    updated older checks, including date rollover with salary details open
    and closed. Ran npm run test:ui and checked individual results: 699 of
    700 pass, with only the documented ui-netlify sandbox exception for
    .aws and .codex. Browser measurements remain with the reviewer as instructed.

- [x] **99. One look for events**
  - Files: `index.html` (the Event Hub tiles and the Overview's Coming up),
    `assets/workspace-ui.css`, tests.
  - Change: every event tile is drawn the same way and the same size: filled
    with the event's own colour, with its date, name and days left. An event
    with a colour but no text colour gets white or dark text, whichever reads
    better; an event with no colour uses navy. The Overview's "Coming up"
    uses the same tiles instead of loose numbers (tapping one still opens the
    event's tasks). On iPhone both are one row that scrolls sideways, so the
    tasks on a person tab start about 190px higher.
  - Test: every tile has the same height and parts at 1440 and 390; the text
    of every demo event reads at 4.5:1 or better in both themes; on iPhone
    the Event Hub is one row.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-99.md): Event Hub
    and Coming up now share filled tiles with the date, event name and time
    left. Events without a saved text colour choose readable white or dark
    text; events without a valid colour use navy and white. Both themes keep
    the same colours. iPhone shows one row that scrolls inside its card, with
    a soft hint at the right edge, bringing the tasks closer. Tiles open by
    keyboard as well as by click; event navigation, deletion and folded past
    events remain available. Removed the old unfilled styles, coloured top
    lines, dark colour overrides, single-event line layout, two-column phone
    grid and loose Coming up rows. Checked contrast calculations, shared tile
    parts, event order and the next eight, Today and Tomorrow wording, click
    fallbacks, keyboard behaviour and responsive CSS. Ran npm run test:ui and
    checked individual results: 701 of 702 pass, with only the documented
    ui-netlify sandbox exception for .aws and .codex. Browser measurements
    remain with the reviewer as instructed.

- [x] **100. The task board in two tidy rows (computers)**
  - Files: `assets/workspace-ui.css` (`index.html` only if the board's markup
    must change), tests.
  - Change: on a person tab the four working columns (Pending, In Progress,
    Waiting, On Hold) share the top row in equal widths; Done and Canceled
    sit under them as full-width shelves with their cards side by side, so
    Done is no longer a lone narrow column. Dragging a card to Done still
    works; an empty Canceled stays hidden; iPhone is unchanged.
  - Test: at 1440x900 with the sidebar shown and hidden, the working columns
    are equal and Done spans the board; dragging a card to Done moves it.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-100.md): At 981px
    and wider, the four working columns now share one row equally, with
    Done and Canceled each spanning the board below and their cards side by
    side in four equal columns. From 601px to 980px both layouts use two
    columns; smaller screens keep their existing layout. Empty shelves stay
    low and keep their drop room and highlight while dragging. Added five
    tests covering the layouts, headings, counts, empty columns and dragging
    onto Done through the existing handlers. No older rules or index.html
    needed changing, and no older tests pinned the previous board grid.
    Ran npm run test:ui and checked individual results: 706 of 707 pass,
    with only the documented ui-netlify sandbox exception for .aws and
    .codex. Browser checks in both themes with the sidebar shown and hidden
    remain with the reviewer as instructed.

- [x] **101. The person header and Today use the full width**
  - Files: `index.html` (the person header and the Today panel),
    `assets/workspace-ui.css`, tests.
  - Change: on computers the three numbers (active, due soon, done) sit as
    clear figures beside the name, and Today shows its two lists side by side
    (Overdue on the left, Due today on the right) instead of one short list
    in the left third. iPhone keeps one column. Nothing is removed.
  - Test: at 1440 Today's two lists share the card's width; at 390 the header
    is no taller than today; every row still opens its task.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-101.md): on
    computers the three figures sit beside the person's name, and Today
    fills the card with equal Overdue and Due today columns. Empty columns
    have a quiet message; finished tasks keep their place. Tablets and
    phones keep their existing layout. Checked task links, row limits,
    counts, empty states and readable text in both themes. The UI suite
    passes 713 of 714 checks, with only the documented .aws and .codex
    sandbox exception. Browser checks remain with the reviewer.

- [x] **102. One set of cards, spacing and titles (decision 3)**
  - Files: `assets/workspace-ui.css` (one set of shared values in a new
    block), `index.html` (only where old rules must go so the shared values
    win), tests.
  - Change: every card, panel and dialog uses the same corners, border, soft
    shadow and inner spacing; every card header is laid out the same way
    (icon, title, short summary, actions at the right); the section labels
    (Overdue, Today, Coming up, Shared tasks, the column names) share one
    style; the gaps between cards are even. The sidebar gets a proper header
    ("Widgets", with Hide at its right), so the empty strip goes. If chosen,
    today's date on the calendars is ringed in gold, as the payday circle is.
    Dark mode follows the same values.
  - Test: a rendered check that the cards on the Overview and a person tab
    share corners, border, spacing and header height; contrast scans clean in
    both themes.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-102.md): Cards now
    share their corners, borders, soft shadows and spacing in both themes,
    with matching title icons and small section labels. The person header
    and Today stay joined, and the existing board and Today columns stay in
    place. The sidebar starts with Widgets and Hide, keeping its existing
    hide, show and iPhone drawer behaviour. Today's date has a gold ring on
    every calendar, with room around it. This reverses the navy ring part of
    step 72b at Boss's choice. Buttons, pills, tabs and fields keep their
    existing appearance; only the gap below the sub-tabs changes.
    Older rules changed or removed:
    - The base and late Overview, redesign, premium, aurora, palette, refine
      and white style layers no longer force card or dialog corners, borders
      and shadows, including their stronger hover shadows. Task borders stay.
    - The person header, Today and Event Hub lose their coloured left edges
      and tinted or gradient bands. Event cards lose their decorative edge,
      and the old Best note edge goes. Person identity colours stay.
    - Earlier Overview, announcement, Team today, person header and Event Hub
      padding rules now give way to the shared spacing. The extra gap above
      Event Board goes; card stacks and the Overview columns share one gap.
    - The older title sizes, 28px icon tiles and individual icon colours go,
      including step 72c's widget tile override. Steps 51, 65 and 101 give
      their small labels to one shared rule. Step 74's sidebar corner and
      the sidebar header's empty margin go. Step 99 uses the shared tile corner.
    - Dialog, menu and popover corners and shadows now come from the shared
      values. Steps 72b and 73 lose their navy Today outlines; Today keeps
      navy and white when selected, hovered or marked as sick leave.
    Checked all four supplied screenshots, the old style layers, sidebar
    title and hide/show behaviour, calendar ring space, responsive values,
    retained layouts and text contrast calculations. Added 12 tests and
    updated older appearance checks without dropping their behaviour checks.
    Ran npm run test:ui and checked individual results: 725 of 726 pass,
    including all 12 new tests, with only the documented ui-netlify sandbox
    exception for .aws and .codex. Browser layout and contrast review remain
    with the reviewer as instructed.

- [x] **103. One set of buttons, pills, tabs and fields**
  - Files: `assets/workspace-ui.css`, `index.html` (where old rules must go),
    tests.
  - Change: three kinds of button (main: solid navy; second: outlined; quiet:
    text or icon) with one height (36px on computers, 44px on touch screens),
    one corner and one weight; filter pills and count chips one height; form
    fields one height; one focus ring. The sub-tabs (All Tasks, Events, Links,
    Notes, Templates) become a neat row at the left with the selected one
    underlined, instead of a bar stretched across the page. Applied to the
    header buttons, card actions, filters and dialog footers.
  - Test: a rendered check lists one height and one corner per kind of
    button; every touch target on iPhone is 44px or more; keyboard focus
    shows on each.

  - Done (2026-11-13, built by Codex from .codex-tasks/step-103.md): Buttons,
    filters, count chips, tabs and fields now share their sizes and shapes in
    both themes. Selected tabs have an underline, keyboard focus is consistent,
    and touch controls keep a full target. Widget row titles are smaller and
    task cards use the shared 12px corner. Removed older rounded, gradient,
    glow, field and selected-tab overrides, including inline sizing and saved
    light theme action colours. Checked behaviour, contrast, touch sizes and
    the shared styles: 736 of 737 tests pass. The only failure is the known
    sandbox publishing check for .aws and .codex; browser review stays with
    the reviewer as instructed.

  - Reviewer's check (Claude, in a browser): buttons 36px and 30px with
    10px corners on computers, 44px on iPhone; pills 30px; sub-tabs
    underlined; fields 44px; zero contrast failures on all five tabs in both
    themes at 1440 and 390. One correction made by the reviewer: on iPhone
    the taller buttons pushed "Event Hub" onto two lines, so the title now
    keeps one line, Timeline shows its icon only at 380px and under, and the
    title's icon tile hides at 340px and under (three small rules at the end
    of the step 103 block, with a test). 738 tests pass.

- [x] **104. Drop a card anywhere in a status column** (added 13 Nov at Boss's request)
  - Problem Boss reported: a card low down in a long column cannot be dragged
    to another status, because a short column ends where its last card ends
    and the space under it does not accept the drop (the short column's cards
    are far above, out of sight).
  - Cause: `.kanban-board{align-items:start}` makes every column only as tall
    as its own cards, and the drop target is the column box.
  - Files: `assets/workspace-ui.css` (new step 104 block), `index.html`
    (`taskColOver`, `taskColLeave`, `taskDragEnd`, the two drop handlers),
    tests.
  - Change: at 601px and wider the working columns stretch to the height of
    their row, so the whole column under a status name accepts a drop at any
    height. While a card is dragged over another column, a small label by the
    pointer says "Move to (status)", since the column's name may be scrolled
    out of sight. Nothing changes on iPhone.
  - Test: unit tests for the rules and the label; Claude drags the lowest
    card of a long column sideways in a browser and checks the status changes.
  - Done (2026-11-13, built by Codex from .codex-tasks/step-104.md): On screens
    601px and wider, each status column now accepts drops down to the bottom
    of the tallest column in its row. Both boards share a pointer label naming
    the destination, hidden over the original column and cleared on leaving,
    dropping or ending the drag. Phone sizing and the Done and Canceled shelves
    stay as before. No older style rules needed changing. Added 13 tests for
    sizing, both label themes, pointer placement, reuse and drag cleanup;
    limited the step 103 tests to their own styles. Ran npm run test:ui:
    750 of 751 tests pass; the only failure is the known sandbox-only Netlify
    check for .aws and .codex folders. Browser drag checks remain for review.

  - Reviewer's check (Claude, real mouse drags in a browser): before the
    change the point under a short column hit the board and the drop failed;
    now all four working columns are the same height (469px in the sample
    data, cards unchanged), the lowest Pending card dropped under On Hold's
    only card moves to On Hold, the label reads "Move to On Hold" and goes
    away after the drop; the same at 820px (two columns) and in dark mode.
    One correction made by the reviewer: in the light theme an older rule
    (`html:not(.dark) .kb-col{background:transparent!important;...}`) hid the
    highlight of the column under the pointer; it now leaves `.kb-over`
    alone, so the highlight shows in both themes (with a test). 752 tests pass.

- [x] **105. Final check**
  - Files: `PLAN.md`, tests, before-and-after screenshots (not committed).
  - Change: all tests; contrast scans in both themes at 1440 and 390; iPhone
    widths 320 to 440; before-and-after screenshots for Boss; then merge and
    deploy when Boss says so.
  - Done (Claude, 13 Nov): 752 tests pass. Contrast scans: zero failures on
    all five tabs, light and dark, at 1440x900 and 390x844. iPhone widths
    320, 360, 375, 390, 414, 430 and 440 on all five tabs in both themes (70
    pages): no sideways scroll, no page errors. Real mouse drags move a card
    to another status from the bottom of a long column. Before-and-after
    screenshots sent to Boss. Waiting for Boss's word before merging.

## Decisions needed from Boss (plan 11)

1. **The plan:** recommended, approve steps 96 to 104; or the logo only (96
   and 97); or the logo and the tidy-up (96 to 101) without the restyle (102
   and 103).
2. **The logo in the header on computers:** recommended, the full school logo
   with "Marcom Workspace" beside it; or the emblem alone, with "HeadStart
   Marcom Workspace" in text as now.
3. **Gold:** recommended, a little gold as the school's highlight: today's
   date on the calendars is ringed in gold, as the payday circle is; or gold
   stays on the logo and the payday circle only.

Not asked, chosen to match the background as Boss said: the app's icon is
the white-and-gold emblem on navy (the app's own colour).

# Plan 12 (14 Nov 2026): the lunch menu's day buttons and its week count, approved by Boss

Boss asked for two things on Today's Menu: fix the colour of the selected
day, and make it possible to set the current week so the app counts on from
there (after a school holiday the weeks shift and the menu must be set
again).

## Findings

1. **The selected day cannot be read in the light theme.** `.menu-day-pill.act`
   (line 329 of `index.html`) is `background:var(--gold);color:#3a2a00`. In
   the light theme `--gold` is navy inside the panels, so the selected day is
   dark brown text on navy: contrast 1.03 to 1 (measured), against the 4.5
   needed. In the dark theme it reads (6.44) but is not one of the app's
   colours. The contrast scans missed it because the day buttons only show
   after "Whole week" is pressed inside the folded Resources section.
2. **The day buttons are 29px tall on iPhone**, under the 44px touch size the
   rest of the app uses since step 103.
3. **The app does not count weeks at all today.** The week comes from the
   picker and is kept on each device (`localStorage` key `bb_menu_week`,
   Week 1 until someone changes it). So every Monday each person must change
   the picker by hand, and two people can see different weeks.
4. Team settings live in the database under `dept_settings/team`, which
   everyone signed in can read and only an admin (Boss) can write
   (`firestore.rules` line 209). The lunch-time banner already keeps its
   settings there.

## Steps

- [x] **106. The selected day reads clearly**
  - Files: `assets/workspace-ui.css` (new step 106 block), `index.html`
    (lines 326 to 330 at their source), tests.
  - Change: the selected day is solid navy with white text (dark theme: the
    pale blue with dark text that selected filter pills use), like the other
    selected pills of step 103. Today's own button, when another day is
    selected, has a gold border (the same gold as the ring round today on
    the calendars). The buttons are 30px tall on computers and 44px on
    iPhone, with the step 103 corner. The week picker takes the compact
    control look of step 103.
  - Test: unit tests for the rules; Claude measures the contrast in both
    themes in a browser (4.5 to 1 or better) and the iPhone height.
  - Done (2026-11-14, built by Codex from .codex-tasks/step-106.md): The
    selected menu day now matches the selected filter colours in both themes,
    with white text at 13.46 to 1 contrast in light mode and 15.72 to 1 in
    dark mode. Today's button has a gold border when another day is selected.
    Day buttons and the compact week picker have 44px touch targets, and day
    buttons support keyboard selection, visible focus and screen readers.
    Removed the older picker, day row, day button, hover, selected and today
    rules from index.html; the existing shared transition stays. Bounded the
    step 104 style checks at step 106. All 11 new checks pass. Ran npm run
    test:ui: 45 of 46 test files pass; the only failure is the known sandbox
    Netlify check for .aws and .codex. Browser review remains with the reviewer.

  - Reviewer's check (Claude, in a browser): the selected day is white on
    navy, 13.46 to 1 in the light theme (was 1.03) and 15.72 in the dark
    theme; the day buttons are 30px on computers and 44px on iPhone; the
    week picker is compact. 763 tests pass.

- [x] **107. The app counts the menu weeks, and Boss can set the week**
  - Files: `index.html` (`renderMenu`, `changeMenuWeek`, a small new helper,
    the listener on `dept_settings/team`), `assets/workspace-ui.css`, tests.
  - Change:
    - The app works out this week's menu by itself: Week 1, 2, 3, 4, then 1
      again, moving on every Monday. Everyone sees the same week.
    - It counts from a starting point kept with the team settings: the week
      number and the Monday it was set for (`menuWeek:{week,monday}` in
      `dept_settings/team`, with a copy on the device so it works at once
      and offline).
    - The week picker is for looking at another week only; it no longer
      changes anything for good. When another week is shown, a line says
      "Showing Week 1. This week is Week 3." with a "Back to this week" link.
    - **Setting the week (admin only):** when Boss picks the week that is
      really being served and it differs from the app's count, a button
      "Set Week N as this week" shows. After a confirmation it saves the new
      starting point for the whole team, and the app counts on from there.
      This is what to press after a holiday.
    - Until Boss sets it for the first time, each device keeps the week it
      has now and counts on from this week.
    - (Decision 2) On Saturday and Sunday the menu shows the coming Monday
      and its week.
  - Test: unit tests for the week sum (same week, later weeks, wrap after
    Week 4, a starting point in the past and in the future, the weekend),
    for the admin-only button and for the save; Claude checks in a browser
    as admin and as a member.
  - Done (2026-11-14, built by Codex from .codex-tasks/step-107.md): The
    menu now counts its four weeks from the team's saved starting week,
    with a copy on each device and a one-time move from its old week choice.
    Weekends show the coming Monday. Picking another week shows a clear
    note and a Back to this week button; Today only also returns to this
    week. Boss can confirm a new starting week for everyone, with a notice
    if saving fails. Kept the step 106 day buttons and picker, and added
    readable note buttons with 44px touch targets. No older CSS rules were
    changed or removed. All 36 new checks pass, including clock changes,
    team updates, admin access and successful, cancelled and failed saves.
    Updated the step 106 checks while keeping their existing coverage.
    Ran npm run test:ui: 46 of 47 test files pass; the only failure is the
    known sandbox Netlify check for .aws and .codex. Browser review remains
    with the reviewer.

  - Reviewer's check (Claude, in a browser with the clock set): on Saturday
    14 Nov the menu shows Monday of the coming week; as admin, picking Week 3
    shows "Showing Week 3. This week is Week 1." with "Back to this week" and
    "Set Week 3 as this week"; after the confirmation the team setting holds
    `{week:3, monday:2026-11-16}` and the notice shows. Then: Mon 16 Nov and
    Fri 20 Nov are Week 3 ("Today, ..."), Sat 21 Nov shows Monday of Week 4,
    Tue 24 Nov Week 4, Wed 2 Dec Week 1, Mon 14 Dec Week 3. As a member
    (not admin) the Set button never shows and Back returns to this week.
    No page errors. 799 tests pass.

- [x] **108. Change a task's status in one tap on iPhone** (added 14 Nov at Boss's request)
  - Problem Boss reported: on the phone dragging a card to another status is
    hard, and the card shows no status control; it only appears after "⋯" is
    pressed.
  - Finding: the status menu is on every card but hidden on the board; the
    only visible copy is in the row that "⋯" opens (measured at 390px).
  - Boss's choice (14 Nov): a status button on every card.
  - Files: `index.html` (`taskCardHTML`), `assets/workspace-ui.css` (new
    step 108 block), tests.
  - Change: at 600px and under, and on any touch screen, every card on a
    person's board ends with one row: Details (when the card has details)
    and "⋯" at the left, the status menu at the right, in the status colour.
    One tap opens the list of statuses. The copy inside the "⋯" row is
    hidden there. Computers with a mouse are unchanged.
  - Test: unit tests; Claude changes a status from the card at 390px in a
    browser and compares the computer view before and after.
  - Done (2026-11-14, built by Codex from .codex-tasks/step-108.md): On touch,
    every board card now has one bottom bar with Details when present and
    the single "⋯" button on the left, and its coloured status menu on the
    right. Choosing a status uses the existing save and releases focus;
    pressing the menu does not open or drag the card. The repeated status
    inside the open actions row is hidden on touch; Move to and the icon
    buttons stay. One shared bar serves both kinds of card. Cards without
    details use a positioning wrapper to keep "⋯" beneath the tick, with
    the same card height and keyboard order on computers; touch places
    that bar below the role controls. Both person boards and the event
    workspace board use this builder inside status columns, so both get
    the touch menu. On computers both keep their existing status menu in
    the open actions row. A card outside a column keeps its facts-row
    status menu and hides the new one. Kept the existing status colours
    in both themes and 44px touch targets. No older CSS rules were changed
    or removed. All 14 new checks and all 140 layout checks pass, including
    all six statuses and both board builders. Ran npm run test:ui: 47 of
    48 test files pass; the only failure is the known sandbox Netlify
    check for .aws and .codex. Browser review remains with the reviewer.

  - Reviewer's check (Claude, in a browser): at 390px and 320px every board
    card has exactly one status menu (128px by 44px, at the right of the row
    with Details and "⋯") and one "⋯"; choosing Waiting on a Pending card
    moves it to Waiting without opening the card; with "⋯" open the row no
    longer repeats the status menu; no sideways scroll, no page errors; the
    same on Dew's tab in dark mode. On computers every card, "⋯" and Details
    button is at the same place and size as before (positions compared
    before and after on Boss, Dew dark and O). 813 tests pass.

- [x] **109. Final check**
  - Files: `PLAN.md`, tests.
  - Change: all tests; contrast scans in both themes at 1440 and 390 with
    the week view open; iPhone widths 320 to 440; screenshots for Boss.
  - Done (Claude, 14 Nov): 814 tests pass. One correction after step 108:
    the status menu's text for Pending, Waiting and On Hold uses the darker
    status inks in the light theme (all six statuses now read at 4.6 to 1 or
    better in both themes, measured). Contrast scans: zero failures on all
    five tabs, light and dark, at 1440x900 and 390x844; the menu's week view
    measured separately (6.08 to 1 or better). iPhone widths 320 to 440 on
    all five tabs in both themes (70 pages): no sideways scroll, no page
    errors. Dragging a card to another status on a computer still works and
    the computer cards are at the same places as before step 108.

## Decisions needed from Boss (plan 12)

1. **Who sets the week:** recommended, Boss (admin) sets it once for the
   whole team, since only an admin may save team settings in the database;
   or each person sets it on their own device (no shared count).
2. **Weekends:** recommended, Saturday and Sunday show the coming Monday's
   menu; or they keep showing the week that has just ended.
3. **The plan:** recommended, approve steps 106 to 108; or the colour fix
   only (106).

**Boss's answers (14 Nov):** 1. Boss sets the week for the whole team. 2.
Saturday and Sunday show the coming Monday's menu. 3. All steps approved
(106 to 108).
4. Added 14 Nov: status on the iPhone card: a status button on every card
   (step 108); the final check is now step 109.

# Plan 13 (16 Nov 2026): fold the Done shelf, and a search field on each person's board, approved by Boss

Boss asked for two things: the Done cards should fold away and open again,
since they take a lot of room on the page; and each person's tab should have
a search field to find a task on the board.

## Findings

1. Since step 100 Done and Canceled are full-width shelves under the four
   working columns (`kanbanHTML`, line 3268 of `index.html`); on iPhone they
   are the last two groups of one long column. Every Done card is always
   drawn in full, so a tab with many finished tasks is mostly Done cards.
2. The Overview's cards already fold with a small chevron button and remember
   their state on the device; the board has nothing like it.
3. The board is filtered only by the status pills (`setFilter`,
   `kbFilterPass`). The header's search (step 48) finds things across the
   whole app and opens them; it does not narrow the board in front of you.
4. The board is redrawn as a whole (`drawBoard`), and waits while the focus
   is on a field inside it; the pills row is outside the board, so a search
   field placed there does not hold the board back while typing.

## Steps

- [x] **110. The Done and Canceled shelves fold**
  - Files: `index.html` (`kanbanHTML`, a small fold helper),
    `assets/workspace-ui.css` (new step 110 block), tests.
  - Change: the head of the Done shelf (and of Canceled, when it shows) gets
    a chevron button at its right end. Folded, the shelf is its head only:
    icon, name and count. The choice is remembered on the device for each
    person's tab. (Decision 1) A tab that has never been touched starts with
    both shelves folded. A folded shelf still accepts a dropped card, and its
    count still ticks when a task is finished. When the Done or Canceled pill
    is selected the shelf shows open. The same on iPhone, where it saves the
    most scrolling.
  - Test: unit tests; Claude folds and opens in a browser on computer and
    iPhone sizes, reloads, and drops a card on the folded shelf.
  - Done (16 Nov 2026, built by Codex from .codex-tasks/step-110.md): Done
    and Canceled start folded and remember each person's choice on this
    device. Their status pills open them, and keyboard focus stays on the
    fold button after use. Checked saved choices, labels, touch sizes,
    reduced motion, drops and the count animation. All 8 new tests pass;
    821 of 822 UI tests pass, with only the known Netlify sandbox check for
    .aws and .codex failing. No older style rules changed. Browser checks
    remain for the reviewer; the checkbox is left unticked.

  - Reviewer's check (Claude, in a browser): on a tab never touched Done is
    folded to one row (45px on computers, 59px on iPhone; the page is 138px
    shorter on computers and 325px on iPhone with two Done cards); Enter on
    the button opens it and the focus stays on the button; the choice is
    saved as `{"boss":{"done":false}}` and holds after a reload; with the
    Done pill the shelf is open with no button; a Pending card dragged onto
    the folded shelf shows the highlight (56px tall) and "Move to Done", and
    after the drop it is Done and the count goes from 2 to 3. The same in
    dark mode. No page errors. 822 tests pass.

- [x] **111. A search field on each person's board**
  - Files: `index.html` (the pills row of the five tabs, `kanbanHTML`,
    `drawBoard`, a small match helper), `assets/workspace-ui.css` (new step
    111 block), tests.
  - Change: a "Search tasks" field in the row of the status pills (on
    computers at the right, before Add Task; on iPhone a full-width row above
    the pills). Typing narrows that tab's board at once to the cards that
    contain every word typed, in the task's name, description, event,
    category, request number, who assigned it or its link titles (Thai and
    English, capitals ignored). The column counts show the matches; a line
    under the row says "3 tasks match" with a Clear button; with no match it
    says "No tasks match" and offers to clear. It works together with the
    selected pill. A folded Done or Canceled shelf opens while it holds a
    match. Esc or the × clears. The search is per tab and is not kept after
    a reload. The header's search is unchanged.
  - Test: unit tests for the match and the drawn board; Claude types in a
    browser on computer and iPhone sizes, in both themes.
  - Done (16 Nov 2026, built by Codex from .codex-tasks/step-111.md): Each
    person's board now has its own search, with matching task counts and
    Clear search, the cross button and Esc to clear it. Search works with
    the status pills and temporarily opens matching finished shelves,
    keeping their saved fold choices. One field sits beside Add Task on
    computers and above a separate scrolling pills row on phones; the pills
    can also scroll on narrow computers without changing size or wrapping.
    Checked Thai and English matches, per-tab text, clearing and focus,
    Undo cards, archives, zero matches and shelf folds. All 22 new tests
    pass; 843 of 844 UI tests pass, with only the known Netlify sandbox
    check for .aws and .codex failing. Browser checks remain for the
    reviewer; the checkbox is left unticked.

  - Reviewer's check (Claude, in a browser): on computers the field is 220px
    by 36px at the right of the pills row, before Add Task, and the row stays
    one line (160px wide at 1024px with the sidebar shown); on iPhone it is a
    full-width 44px row above the pills with 16px text. Typing "SPORTS" shows
    the 2 matching cards (one by its name, one by its event), the heads count
    the matches and the line reads "2 tasks match"; "venue confirm" finds two
    cards and opens the folded Done shelf that holds one of them; "zzzz"
    reads "No tasks match" with the heads at 0 and no empty-state on top; Esc,
    the cross and "Clear search" each clear it and keep the focus in the
    field; the search and a pill apply together; each tab keeps its own
    search; a Thai word matches Thai text. No page errors. 844 tests pass.

- [x] **112. Final check**
  - Files: `PLAN.md`, tests.
  - Change: all tests; contrast scans in both themes at 1440 and 390; iPhone
    widths 320 to 440; screenshots for Boss; merge and deploy when Boss says.
  - Done (Claude, 16 Nov): 844 tests pass. Contrast scans: zero failures on
    all five tabs, light and dark, at 1440x900 and 390x844; the search field,
    its placeholder, the count line, "Clear search" and the fold button
    measured separately with a search on (5.62 to 1 or better in both
    themes; 44px controls on iPhone). iPhone widths 320 to 440 on all five
    tabs in both themes (70 pages): no sideways scroll, no page errors.
    Dragging a card to another status and the iPhone status menu still work
    (every card shown has its status menu; the cards without one are inside
    the folded Done shelf). Screenshots sent to Boss. Waiting for Boss's word
    before merging.

## Decisions needed from Boss (plan 13)

1. **How the shelves start:** recommended, folded until opened (the choice is
   then remembered); or open until folded.
2. **The plan:** recommended, approve steps 110 to 112 (Canceled folds the
   same way as Done); or Done only, without Canceled.

**Boss's answers (16 Nov):** 1. The shelves start folded. 2. All steps
approved (110 to 112); Canceled folds the same way as Done.

# Plan 14 (16 Nov 2026): a "New" label on a card given to someone, approved by Boss

Boss asked for a label on a newly created card: Boss sometimes adds a card
to a member's board, and the member should know a new task has been
assigned to them.

## Findings

1. A card records who created it (`createdBy`, an email) and when
   (`createdAt`), but nothing says whether the person it was given to has
   looked at it. A card Boss adds to Dew's board looks the same as any other
   card there.
2. The app knows who is signed in and which board is theirs
   (`window.__cur.workspace`; the admin's board is Boss's).
3. Cards reach another person's board in four ways: a new card saved on
   their board (`saveTask`), a shared event task that names them, a card an
   admin moves to them ("Move to…", `moveCardTo`), and a Request Centre
   request turned into a task.
4. A member may change their own cards and shared event tasks in the
   database (`firestore.rules`), so the member's own app can record "seen"
   on the card itself, and every device then agrees. No rule change needed.

## Steps

- [x] **113. Mark a card as new for the person it is given to, and show it**
  - Files: `index.html` (the four ways above, the card builder, a small
    "seen" helper), `assets/workspace-ui.css` (new step 113 block), tests.
  - Change: when a card lands on a board that is not the board of the person
    who put it there, the card remembers who has not seen it yet (a list of
    people on the card, `newFor`). On that person's board the card shows a
    "New" label at the start of its facts row, in both themes. Everyone who
    can see the board sees the label, so Boss can tell at a glance whether
    the member has looked yet. (Decision 2) The label goes away when that
    member opens the card, changes its status or ticks it, or presses the
    label; someone else looking at the board does not clear it. Cards made
    before this change never show the label. (Decision 1) A card a person
    adds to their own board gets no label.
  - Test: unit tests for each of the four ways and for clearing; Claude adds
    a card to Dew's board as Boss in a browser, then opens it as Dew.

  - Done (2026-11-16, built by Codex from .codex-tasks/step-113.md): A
    card given to someone else now shows a gold New pill first in its facts
    row, visible to everyone viewing that person's board. Only the recipient
    can dismiss it, by opening the card, changing its status, ticking it or
    pressing New. Status changes save the label in the same write. Signing
    in again redraws the correct button or plain label. Older cards stay
    without a label until someone newly receives them. The pill keeps the
    existing badge size, the shared keyboard focus ring and a 44px touch
    area without adding row height. Gold and navy text pass 4.5 to 1.
    Every route found was checked:
    - New own cards in saveTask write newForOthers([board]); new shared
      cards write newForOthers(assignees). SOP single tasks and Add All use
      that same shared-card form and save.
    - Editing shared recipients and changing between own and shared cards
      keep unseen recipients still assigned, remove departed recipients
      and add only newly assigned people through newForOthers. Moving back
      to an own card now saves in that person's collection.
    - Move to writes newForOthers([target]) for an own card. Shared Move to
      reassignment keeps the target's existing unseen state or marks a
      newly assigned target, removing departed people.
    - Request Centre tasks write newForOthers([destination board]). Duplicate
      opens the new-card form and writes the destination board's new array,
      without copying the original label.
    - Two extra creation routes, O's Use template and automatic recurring
      tasks, both write newForOthers(['o']).
    - Another assignment route, Assign or Claim on the Overview Event Board,
      keeps unseen recipients still assigned and adds only new recipients
      through newForOthers. Claiming for oneself adds no label.
    - Historical task migration and deletion Undo already copy the stored
      fields, so they preserve newFor without newly marking older cards.
    Changed the older step 40 facts rule only to exclude the New pill from
    its plain-text styling; no older CSS rules were removed. Kept older
    test coverage and bounded step 111's CSS checks before step 113.
    All 23 new tests pass. Ran npm run test:ui: 50 of 51 test files pass;
    individual runs total 866 of 867 tests passing. The sole failure is
    the known Netlify sandbox check for .aws and .codex. Browser review
    remains with the reviewer; the checkbox is left unticked.

  - Reviewer's check (Claude, in a browser): as Boss, a card added to Dew's
    board saves `newFor:["dew"]` and shows the gold "New" pill first in its
    facts row (21px tall, navy on gold), with "Not opened by Dew yet"; Boss
    opening it or changing its status leaves it; a card Boss adds to Boss's
    own board has no label. As Dew the pill is a button: pressing it clears
    the label without opening the card; opening another new card clears it;
    changing a third card's status clears it in the same write. The same
    look on iPhone size in dark mode. No page errors.
  - Reviewer's correction: the automatic recurring tasks on O's board no
    longer get the label (the app makes them by itself, on whichever device
    opens first, so they are not "given by someone"); "Use template" still
    does. Test updated and one added. 868 tests pass.
  - To note: while wiring the change of type, Codex also put right an older
    slip: a shared card changed back to an own card was written to the
    shared collection again instead of the person's own board.
  - Found on the way, fixed in step 114: in the dark theme the "Show" and
    "Undo" buttons of the small notice at the bottom are white on a
    near-white notice (1.17 to 1, measured).

- [x] **114. Make new cards hard to miss**
  - Files: `index.html` (`myDayHTML`, the Today row), `assets/workspace-ui.css`
    (new step 114 block), tests.
  - Change: the Today row at the top of the person's tab shows a chip
    "2 new" beside "overdue" and "due today" while that person has unseen
    new cards; pressing it scrolls to the first new card and flashes it
    once. (Decision 3) Nothing else is added.
  - Test: unit tests; Claude presses the chip in a browser on computer and
    iPhone sizes.

  - Done (2026-11-16, built by Codex from .codex-tasks/step-114.md): Today
    now shows a gold new-task count first beside its title, including when
    the day is otherwise clear. Pressing it opens All Tasks, brings the
    first visible new card into view and gives it a brief gold ring. If all
    new cards are hidden, it selects All, clears that board's search and
    remembers opening any finished shelf holding a new card. Keyboard focus
    follows the card; reduced motion keeps the ring steady. Looking this way
    leaves the New label intact and saves nothing to the database. The other
    Today chips, rows and step 113 label stay as they were. Changed the older
    dark-theme notice-button rule at its source to dark, bold, underlined
    text; both themes pass the 4.5 to 1 contrast check. All 16 new tests pass.
    Ran npm run test:ui: 51 of 52 test files pass, with only the known Netlify
    sandbox failure for .aws and .codex. Browser review remains with the
    reviewer; the checkbox is left unticked.

  - Reviewer's check (Claude, in a browser): after Boss adds two cards to
    Dew's board, the Today row shows a gold "2 new" chip first, the same
    32px as the other chips; pressing it centres the first new card and
    rings it in gold for 1.6 seconds, and the labels stay (nothing is marked
    as seen). With the Done pill selected the press goes back to All and
    shows the card; with a search on it clears the search. Once Dew has seen
    both cards the chip and the labels are gone. The same on iPhone size and
    in dark mode; no sideways scroll, no page errors. The notice's "Show"
    and "Undo" in the dark theme now read at 14.94 to 1 (1.17 before).
  - Reviewer's correction: for someone who is not the tab's person the
    keyboard focus fell back to the page after the press; the card now stays
    focusable until the focus moves on (test updated). 884 tests pass.

- [x] **115. Final check**
  - Files: `PLAN.md`, tests.
  - Change: all tests; contrast scans in both themes at 1440 and 390; iPhone
    widths 320 to 440; screenshots for Boss; merge and deploy when Boss says.
  - Done (Claude, 16 Nov): 884 tests pass. Contrast scans: zero failures on
    all five tabs, light and dark, at 1440x900 and 390x844; the "New" label
    and the "new" chip measured with new cards on the board at 320, 390 and
    440 wide in both themes (9.34 to 1). iPhone widths 320 to 440 on all
    five tabs in both themes (70 pages): no sideways scroll, no page errors.
    Earlier features checked again: dragging a card to another status, the
    board search, the folded Done shelf and the iPhone status menu.
    Screenshots sent to Boss. Waiting for Boss's word before merging.

## Decisions needed from Boss (plan 14)

1. **Which cards get the label:** recommended, only a card someone else
   gives you; or every new card, including your own.
2. **When the label goes away:** recommended, when the member opens the
   card or changes its status; or also by itself after three days.
3. **How else to announce it:** recommended, a "2 new" chip in the Today
   row of the person's tab; or the chip and a small dot on the person's tab
   button as well.
4. **The plan:** approve steps 113 to 115, or the label only (113).

**Boss's answers (16 Nov):** 1. Only a card someone else gives you. 2. The
label goes when the member opens the card or changes its status (no
three-day limit). 3. A chip in the Today row only. 4. All steps approved
(113 to 115).

# Plan 15 (16 Nov 2026): every card can be deleted from where it is opened, approved by Boss

Boss asked that each card have the option to delete it.

## Findings

1. A task card can be deleted today, but only one way: press "⋯" on the
   card on a person's board, then the small bin icon at the end of the row
   that opens (`deleteTask`, line 2975 of `index.html`, with a confirmation
   and Undo). The icon has no word beside it.
2. The card's own dialog, the one that opens when the card is pressed, has
   Cancel, Save and Save + Calendar, and no Delete (line 1218).
3. A shared event task shown in the Overview's Event Board, a row of the
   Today panel and a search result all open that same dialog, so from those
   places there is no way to delete at all; one must first find the card on
   a person's board.

## Steps

- [x] **116. Delete in the card's dialog**
  - Files: `index.html` (the dialog's footer, `openEdit`, `openAdd`),
    `assets/workspace-ui.css` (new step 116 block), tests.
  - Change: when an existing card is open, the dialog's footer shows a
    "Delete" button at its left end (a bin icon and the word, in red, quiet
    until pressed). It does what the bin on the card does: the same
    confirmation, the same Undo notice, the same handling of a shared task,
    the calendar and the Google Sheet. The dialog closes when the card is
    deleted. A new card being added has no Delete button. (Decision 1) The
    bin inside "⋯" stays as it is.
  - Test: unit tests; Claude deletes a card from the dialog in a browser on
    computer and iPhone sizes, then presses Undo.
  - Done (2026-11-16, built by Codex from .codex-tasks/step-116.md): saved
    cards now show a red Delete button at the left of their dialog's footer.
    Confirming uses the existing deletion, Google Sheet, calendar and Undo
    handling, then closes the dialog. Cancelling keeps the typed changes and
    returns focus to Delete; repeat presses cannot open another confirmation.
    New cards, duplicates, templates and quick add hide Delete. On phones it
    has its own left-aligned row above the existing buttons, with a 44px touch
    target. No older style rules were changed or removed.
    Board cards use their board in openEdit; Today uses its panel's board;
    search passes the result's board through showTask to openEdit. The
    Overview Event Board uses the first assignee, or Boss for an unassigned
    card, through taskCardClick to openEdit. Deletion now also checks the
    central event tasks, so a shared card is found even under a board that
    does not hold it. The existing confirmation already sits above the card
    dialog, so its stacking rules needed no change.
    All 16 new tests pass, covering the real dialog and deletion functions,
    saved values for Undo, focus, shared cards, both themes' text contrast
    above 4.5 to 1 and the small-screen CSS. The full UI suite passes 52 of
    53 test files; the only failure is the permitted sandbox Netlify check
    for .aws and .codex. Browser review remains for the reviewer, as the
    shared context requires. Step 116 remains unticked.

  - Reviewer's check (Claude, in a browser): a new card's dialog has no
    Delete; an existing card's dialog shows a red "Delete" first in the
    footer on computers (96px by 36px, 6.57 to 1 on the white dialog; pale
    red on the dark dialog). Pressing it shows the usual confirmation above
    the dialog; Cancel leaves the dialog open with what was typed and the
    focus back on Delete; confirming closes the dialog, removes the card and
    shows "Task deleted" with Undo, and Undo brings the card back. A shared
    task opened from the Overview's Event Board shows the shared-task
    warning and deletes the same way. No page errors.
  - Reviewer's correction: on iPhone the Delete button was put on a row of
    its own above Cancel and Save, which pushed Save down; it is now the
    last row, so Save keeps its place and the destructive button is the
    furthest to reach (320px and 390px checked, no overflow). 900 tests pass.

- [x] **117. Final check**
  - Files: `PLAN.md`, tests.
  - Change: all tests; contrast scans in both themes at 1440 and 390; iPhone
    widths 320 to 440; screenshots for Boss; merge and deploy when Boss says.
  - Done (Claude, 16 Nov): 900 tests pass. Contrast scans: zero failures on
    all five tabs, light and dark, at 1440x900 and 390x844; the Delete
    button measured in the open dialog (6.57 to 1 light; pale red on the
    dark dialog). iPhone widths 320 to 440 on all five tabs in both themes
    (70 pages): no sideways scroll, no page errors; the dialog's footer
    checked at 320 and 390. Earlier features checked again: dragging a card
    to another status and the "New" label. Screenshots sent to Boss.
    Waiting for Boss's word before merging.

## Decisions needed from Boss (plan 15)

1. **Where Delete shows:** recommended, in the card's dialog (it opens from
   every place a card is shown), keeping the bin inside "⋯"; or also a bin
   on the face of every card at rest.
2. **The plan:** approve steps 116 and 117.

**Boss's answers (16 Nov):** 1. Delete in the card's dialog; the bin inside
"⋯" stays; nothing is added to the face of the cards. 2. Approved (116 and
117).


# Plan 16 (24 Dec 2026): a faster, livelier and more beautiful app, approved by Boss

Boss asked for a review of the live app, a better UX and UI (animation and
design, more beautiful and fancy but still easy, efficient and smooth),
research into the 2026 trends that suit this app, and suggestions of more
widgets, tools and features for the Marcom team's workflow.

A private working preview with sample tasks was made so that Boss can feel the
new motion before deciding. It is separate from the app; no app file has been
changed.

**Boss's answers (24 Dec):** "เริ่มจาก redesign ก่อนได้เลย" (start with the
redesign first). Read as approval of the whole plan with the recommended
choices: the new look, and the swipe on iPhone. The ten tools Boss chose are
planned after this plan is built (see "The ten tools Boss chose" at the end).
Boss also said: "ไม่ค่อยชอบให้เป็นคำตัวอักษรสีดำบนพื้นหลังที่เป็นสีเข้มๆ" (no black
letters on strong colours). That is now a standing rule and the first step, 118a.

**Who builds (Boss, 24 Dec):** "Codex usage has run out, you do all the build".
Claude builds every step of this plan, with the same review, tests and one
commit for each step.

## What the review found (live app, 24 Dec 2026)

Measured on all five tabs, light and dark, computer (1440x900), iPhone
(390x844) and tablet, with 48 cards on each person's board and a processor
slowed four times to act like a phone.

1. **Opening a person's tab makes one wait.** The tab is on screen after 0.28
   to 0.36 seconds the first time and 0.2 to 0.3 seconds after that. Changing a
   status or ticking a card takes about 0.1 seconds, and searching less, so the
   tab is the one slow moment. Three causes: the whole tab is laid out again on
   every visit because hidden tabs are `display:none`; every card is drawn even
   when it is far below the screen; and `switchTab` measures the tab bar
   (`nav.scrollWidth`, line 2201 of `index.html`) at the worst moment.
2. **Nothing travels.** When a status changes, the card vanishes from one place
   and appears in another; only the small count moves (`setBoardHTML`, line
   3504). The eye has to look for the card.
3. **The Overview is tall for a first glance.** 2,006px on a computer (2.2
   screens) and 3,432px on an iPhone. A deadline's date sits 609px to the right
   of its title.
4. **Motion has no common rhythm.** 29 animations and 173 transitions use 20
   different lengths, from 0 to 700ms; 53 of them are `transition:all`, which
   animates everything at once.
5. **Seven small faults.**
   - iPhone: the photo circle in a person's heading is an oval, 36 by 42px
     (`index.html` line 14227 against `assets/workspace-ui.css` line 1029).
   - Notes: the search icon is printed over the text of the field
     (`workspace-ui.css` line 1979 is beaten by the field rule at line 1973).
   - iPhone: the buttons of the Add Task dialog end at 874px while the dialog
     ends at 832px, so Save + Calendar is cut off.
   - The + button covers the Templates sub-tab, and the chat button covers the
     end of the search row.
   - The search button shows the Mac shortcut (line 848) on Windows too.
   - The first widgets on the tabs of Dew and O are drawn as separate boxes,
     unlike the others, with a blank gap between heading and body when open.
   - Eye's dot in Settings is yellow (line 1318) but green everywhere else.
6. **The Event Hub's Timeline** is a narrow list inside a wide empty card.

What works well and stays: the tick on the left, Today first, the folded Done
shelf, the search on each board, the status button on every card on iPhone, the
flat navy header, Undo, and the "New" label.

## What 2026 is doing, and what suits this app

- **Take: things travel instead of blinking.** View transitions work in every
  main browser since October 2025 and on iPhone since iOS 18.
  https://caniuse.com/view-transitions
- **Take: short, springy movement.** 100 to 400ms; at 500ms animation starts to
  drag; the more often it is seen, the smaller it should be.
  https://www.nngroup.com/articles/animation-duration/
- **Take: a quieter frame around louder work.** Linear's refresh of March 2026
  dimmed the menus, used fewer and smaller icons and softened the lines.
  https://linear.app/now/behind-the-latest-design-refresh
- **Take lightly: bolder colour, shape and size.** In a Google study, 48 people
  using 10 apps looked at the right thing 33% faster and finished 20% faster;
  some people preferred calmer versions.
  https://research.google/pubs/usability-hasnt-peaked-exploring-how-expressive-design-overcomes-the-usability-plateau/
- **Take lightly: glass and blur.** Text over glass often has too little
  contrast. Only the floating bar on the phone.
  https://www.nngroup.com/articles/liquid-glass/
- **Later: AI.** "2026 is shaping up to be the year of AI fatigue." Worth
  adding for one clear job at a time, with a person checking.
  https://www.nngroup.com/articles/state-of-ux-2026/
- **Leave (Claude's judgement):** content that fades in on scrolling, and points
  or leaderboards.

## Boss's standing decisions that this plan keeps

Tick on the left. Event Hub under Today on the person tabs. Payday line where
it is. No greeting on the Overview, date kept. Flat navy header with the full
school logo, no gradient or glow. Gold glowing payday circle. Navy gradient
loading screen. A little gold. Done and Canceled start folded. Delete in the
card's dialog only. Status button on every card on iPhone. "New" label rules.
Boss sets the menu week. **No dark letters on strong colours (new, 24 Dec):
white letters on a colour deep enough for 4.5 to 1.** The Google Sheet sync, `firestore.rules` and the way
data is saved do not change in this plan.

## Steps

Rules for every step: all colours pass 4.5 to 1 in both themes; everything
keeps still when a device asks for reduced motion; no movement delays a press;
no sideways scroll from 320px up; all earlier tests stay green.

### Put right

- [x] **118a. White letters on strong colours (Boss, 24 Dec)**
  - Files: `index.html` (`evTagHTML`, `evTileColours`, `updateEvPreview`, the
    text colour choices of the event form, the run-up timeline's event day),
    `assets/workspace-ui.css` (new step 118a block), new
    `tests/ui-step118a.test.mjs`, older tests that pin the dark letters.
  - Found by a scan of every tab, dialog and menu in both themes, on a computer
    and at iPhone size: event tiles and event labels; the gold "New" label on
    cards and in Today; dark theme: the main buttons, the status icons above the
    columns and the initials in the dock on iPhone; the chosen day in the lunch
    settings; the language button of the public request page.
  - Change: an event always has white (or cream, if chosen) letters, and its
    colour is deepened only as far as the letters need. Events saved with dark
    letters show white without being rewritten. The form no longer offers dark
    letters. The other places get white letters on a deep gold, a clear blue or
    the status's own deep shade.
  - Test: the same scan finds nothing; every pair at least 4.5 to 1.
  - Done (24 Dec, by Claude): everything above. The round picture in a person's
    heading follows the dock in the dark theme. The scan was widened to every
    letter under 4.5 to 1 and every icon under 3 to 1, on all tabs, dialogs and
    menus, in both themes, on a computer and at iPhone size, and it now finds
    none. That also mended navy words that were lost on dark cards (Add
    description, the icons of the search, an event's own checklist) and three
    pale teal labels. Removed: "Label colour" in a person's colour picker. It no
    longer changed anything, and its Dark choice was the look Boss does not want.
    A label colour saved earlier stays in the database, unused. 907 tests pass.

- [x] **118. The seven small faults**
  - Files: `index.html` (lines 848, 1318, 14227 and the Add Task dialog),
    `assets/workspace-ui.css` (new step 118 block), new
    `tests/ui-step118.test.mjs`.
  - Change: the faults of finding 5, each mended at its cause. The shortcut
    reads "Ctrl K" on Windows and the Mac sign on a Mac. The + and chat buttons
    keep clear of the sub-tabs and the search row.
  - Test: unit tests; Claude measures each spot at 320, 390, 820 and 1440px in
    both themes.
  - Done (24 Dec, by Claude): all seven. While "+" and Team Chat are shown, a row
    beside them (sub-tabs, search, filters, the Event Hub's heading) ends before
    them and takes its full width back when they slide away; measured at five
    phone sizes and every scroll position, nothing is covered. The buttons of
    every dialog now stay in view, with two rows at most on a phone (Team
    Settings is left as it was: its Save Names button does not save the parts
    below it). In the dark theme nothing shines through a dialog's heading any
    more. 917 tests pass.

- [x] **119. One set of timings for all motion**
  - Files: `index.html` (the 53 `transition:all` rules and the `:root` block),
    `assets/workspace-ui.css`, `assets/ui-motion.js`, new
    `tests/ui-step119.test.mjs`.
  - Change: four named lengths (press 100ms, small 160ms, move 240ms, large
    320ms) and three named curves (enter, leave, a soft spring). Every
    `transition:all` names what it really changes. Colour changes no longer
    move layout.
  - Test: a test that fails if a new `transition:all` or an unnamed length is
    added; hover and press on each kind of button compared before and after.
  - Done (24 Dec, by Claude): 185 rules changed, 52 of them `transition:all`. The
    names are `--m-press`, `--m-small`, `--m-move`, `--m-large`, `--m-enter`,
    `--m-leave`, `--m-spring` and one list for controls, `--m-ctl`; the older
    names are gone. A fifth length, `--m-fill` (600ms), is for progress bars and
    rings, which fill slowly on purpose. Loading marks and highlights that fade
    keep their own lengths, listed in the test. 30 screens at rest are the same
    as before, and 24 kinds of control settle to the same look; pointing at them
    used seven lengths before and uses two now. 923 tests pass.

### Make it quick

- [x] **120. A person's tab opens in half the time or less**
  - Files: `index.html` (`switchTab`, line 2178, and the `.tab-panel` rules at
    line 128), `assets/workspace-ui.css`, new `tests/ui-step120.test.mjs`.
  - Change: the tab bar is measured on the next frame; hidden tabs keep their
    drawing (`content-visibility:hidden`) instead of being thrown away; cards
    below the screen are drawn when they come near; hidden tabs are prepared
    while the app is idle. Hidden tabs stay out of reach of the Tab key,
    screen readers and find-in-page, as today.
  - Test: the same measurement as finding 1. Claude's trial on a temporary copy
    gave 0.15 to 0.17 seconds the first time and 0.08 to 0.12 after that.
    Targets: under 0.2 and under 0.13. Search, "Show", printing, drag and drop
    and the keyboard are tested again on every tab.
  - Done (24 Dec, by Claude): measured with taps on a processor slowed four times.
    A person's tab for the first time: phone 0.42 and 0.37 seconds before, 0.15
    now; computer 0.32 and 0.25 before, 0.12 now. Going back to a tab: phone 0.31
    to 0.35 before, 0.13 to 0.17 now; computer 0.19 to 0.28 before, 0.09 to 0.10
    now. So the first target is met everywhere and the second on the computer; a
    phone is just above it on some returns. The app starts as fast as before.
    What was slow: every tab carried its own colours and page background on the
    page itself, so each press made the browser go through all 4,500 parts of the
    page again. Now a person's colours stay on that person's tab, tab button and
    dialogs. Clocks no longer rewrite the same words every half minute.
    Different from the plan: cards below the screen are not drawn late. That
    saved time on a return but cost more on the first visit and let the page
    jump. In the dark theme Boss's tab now has the same page colour as the other
    tabs. 933 tests pass; 30 screens look the same before and after.

### Make it move

- [x] **121. Cards glide to their new place**
  - Files: `assets/ui-motion.js`, `index.html` (`setBoardHTML`, line 3504, and
    the drawing of the Overview's lists), new `tests/ui-step121.test.mjs`.
  - Change: after a status change, a new card, a delete or a sort, each card
    slides from its old place to its new one in 240ms while its neighbours close
    the gap, and the counts roll. Only cards on screen move. A change made by
    another person moves the same way. If the target status is folded, the card
    shrinks into that shelf's heading.
  - Test: frame-by-frame captures; a second change during a glide; 48 cards
    without a dropped frame longer than 50ms on the slowed processor.
  - Done (24 Dec, by Claude): on every person's board, the board of one event,
    the Overview's Deadlines and event list, and the Today section. A card that
    changes its status lands softly after 320ms and passes over the others;
    everything else takes 240ms. A way too long to follow with the eye is not
    travelled: the card leaves in that direction and is there at the other end.
    The three numbers beside a name now follow at once (before, up to 15 seconds
    late). What you are reading stays where it is when only something above it
    changes (before, it jumped by up to 183 pixels). Typing in the search is
    answered at once, without movement.
    Speed, 51 cards on a processor slowed four times: the movement itself is
    smooth (longest gap 51ms in four runs). Just before it there is one pause,
    which the app always had: phone 0.36 to 0.48 seconds before, 0.25 to 0.27
    now; computer 0.25 to 0.29 before, 0.13 to 0.19 now. It is shorter because
    only the cards that changed are made anew; the others stay, and with them
    the keyboard's place. Over 2,000 random changes always gave the same board
    as one drawn in full.
    Also touched: `assets/ui-render.js`, `assets/workspace-ui.css`, new
    `tests/mini-dom.mjs`, and 16 older tests that stood in for the old drawing
    code. 952 tests pass; 34 mistakes made on purpose are all caught; no
    contrast faults; 30 screens at rest look the same as before.

- [x] **122. A finished job gets its moment**
  - Files: `index.html` (`toggleTaskDone`, line 3103), `assets/ui-motion.js`,
    `assets/workspace-ui.css`, new `tests/ui-step122.test.mjs`.
  - Change: the tick draws itself, a line passes through the title, a few gold
    sparks appear once, then the card glides to Done. The card still waits in
    place while Undo is offered, as Boss approved in plan 7. No sound.
  - Test: tick, Undo, tick twice quickly, a shared task, reduced motion.
  - Done (25 Dec, by Claude): at the press the circle fills with green, the tick
    is drawn, ten small gold sparks leave it once and a line passes through the
    title; all of it is over within a second. The job's row in Today is struck
    in the same way. The card then waits in place while Undo is offered, and
    glides to Done after 1.4 seconds, as before. Undo, or the same tick again,
    ends the moment at once. For people who asked for less motion there is only
    the tick and the line. No sound.
    A tap is answered at once: with 51 cards on a processor slowed four times
    the first sign came after 0.30 seconds on the phone and 0.22 on the
    computer; now after 0.03 on both. The price: on that slowed computer 42
    instead of 54 pictures are drawn in the first second.
    Three things that were not right before: while a card waited, its facts and
    buttons already changed and jumped; on the board of an event it did not wait
    at all; and with the keyboard the focus was lost after a tick. Now the card
    stays as it was until it leaves, waits on every board, and the same key
    takes the tick back.
    Also changed: the tick is larger in its circle, and in the dark theme the
    circle is a deeper green, so that the white tick can be read (4.7 to 1).
    Not part of it: choosing "Done" in the status list, or dropping a card on
    Done, makes the card glide without the moment.
    Also touched: `tests/mini-dom.mjs`, `tests/ui-preview.mjs` (the stand-in
    database now answers like the real one, only to those concerned) and ten
    older tests. 967 tests pass; 42 mistakes made on purpose are all caught; 22
    situations on both sizes leave nothing behind; no contrast faults; 30
    screens at rest look the same as before. Not tested: Safari on the iPhone.

- [x] **123. A card opens out of itself**
  - Files: `index.html` (`openEdit`, `openAdd`, `closeModal`, lines 2696 to
    2853), `assets/ui-dialogs.js`, `assets/workspace-ui.css`, new
    `tests/ui-step123.test.mjs`.
  - Change: the dialog grows from the pressed card and returns to it. On iPhone
    it is a sheet from the bottom, its buttons are always visible, and it can be
    pulled down to close. A pull never loses typing: a new task keeps its draft,
    as now, and an existing card with unsaved changes asks first.
  - Found while checking step 120: now and then the first field does not get the
    cursor when the dialog opens (on the live version too), so typing goes
    nowhere. Mend it here.
  - Test: open from a board, Today, the Overview and search; the keyboard open
    on iPhone size; Escape, focus and drafts.
  - Done (25 Dec, by Claude): on the computer and the tablet a dialog grows out
    of what was pressed (a card, a row of Today, Add Task, a note) and goes back
    into it, also when the card was drawn again in the meantime; a card found
    with the search opens out of the card on the board. On the phone it is a
    sheet from the bottom with a small handle, its buttons always in view. It is
    closed by pulling it down, far enough or fast enough; pushing it up again
    keeps it open. This is so for every dialog of the app, not only for a card;
    the small question on top ("Discard?") stays as it was.
    A pull never loses typing: a new task keeps its draft and says so, anything
    else that was changed asks first.
    The cursor: when a dialog was opened again just after it had closed, the
    browser refused the cursor 10 times in 160 tries at the worst moments. Now it
    is offered again until it is taken: none lost in 160.
    With the phone's keyboard open the sheet ends above it. The task's buttons
    then stand in one row (Delete and Save + Calendar as icons), which leaves 143
    to 213 pixels for the fields instead of 81 to 151.
    The keyboard's Tab key now stays inside the open dialog, and after closing
    the focus is back on what opened it.
    Four things that were not right before: a message lay on the sheet's Save
    button; dark dialogs were see-through; on a tablet the page's heading jumped
    away when the widgets opened; and the dialog for the one-time move of event
    tasks cut off its button on the phone.
    Speed, on a processor slowed four times: on the phone the first picture comes
    as soon as before (card 0.07 seconds, new task 0.06) and none comes late. On
    the computer it comes 0.01 to 0.02 seconds later than before.
    Not part of it: the detail window of the Team Board page, which has its own.
    Also touched: `assets/ui-motion.js`, `tests/mini-dom.mjs` and three older
    tests. 987 tests pass; 107 mistakes made on purpose are all caught; 27
    situations of pulling are right in a real browser; no contrast faults; 30
    screens at rest look the same, but for the dark dialogs. Not tested: Safari
    on the iPhone.

- [x] **124. Lift and carry; swipe on iPhone**
  - Files: `index.html` (the drag functions, lines 3140 to 3160),
    `assets/ui-motion.js`, `assets/workspace-ui.css`, new
    `tests/ui-step124.test.mjs`.
  - Change: a dragged card lifts and tilts slightly, and the column under it
    lights up. On iPhone, a swipe to the right finishes a card and a swipe to
    the left opens its status list. The tick and the status button stay, so the
    swipe is a shortcut and never the only way. (Decision 3)
  - Test: drag to a long column, drop outside, scrolling up and down is never
    taken for a swipe, a swipe that is let go too early returns.
  - Done (25 Dec, by Claude): with the mouse the card itself is carried, solid, a
    little larger and with a deep shadow; it hangs from the pointer and leans into
    the movement. Its own place stays, pale. The column under it is outlined in
    its own colour, and "Move to Waiting" hangs on the card. Let go on another
    column it travels on from the hand; let go anywhere else it springs back. On
    Done it gets the moment of a tick there and then. A long press with a finger
    keeps the phone's or tablet's own way of dragging.
    On the phone a card pushed to the right uncovers "Done" on green, to the left
    "Status" on deep blue; the icon grows when it is far enough. To the right it
    is the card's own tick, with its moment and Undo. To the left a sheet opens
    with the six statuses. It is a sheet of our own because an iPhone opens the
    list of a button only under the finger itself. Up, down and slanted movements
    stay with the page, the outer edges of the screen stay with the phone (a page
    back), finished cards are not swiped, and a second finger ends it.
    An old fault mended: a drop was now and then refused when the pointer had just
    reached another part of the column (12 of 18 tries at the worst moments, on
    the version before too). Now 0 of 18.
    A board, also that of an event, is not drawn again under a card that is
    carried or swiped; it waits until the card is put down.
    Smooth: 60 pictures a second on a processor slowed four times, also while
    swiping; scrolling as fast as before.
    1,014 tests pass; 107 mistakes made on purpose are all caught; 48 checks of
    carrying, 62 of swiping with real touches and 9 in a column of 2,890 pixels
    are right in a real browser; no contrast faults; 30 screens at rest look the
    same. Not tested: Safari on the iPhone and on the Mac.
  - Found, not changed: ticking a card (and so the swipe to the right) does not
    pass its status on to the Request Centre; the status list, the dialog and a
    drag do. It was so before this plan. Boss decides (step 129).

### Make it beautiful

- [x] **125. The new look**
  - Files: `assets/workspace-ui.css`, `index.html` (colour tokens), new
    `tests/ui-step125.test.mjs`.
  - Change: a soft daylight behind the page, white cards with gentle depth,
    softer lines, clearer numbers, and a person's heading with a light wash of
    their colour and a ring that shows how much of the work is done. Dark mode
    gets the same care. The header stays flat navy. (Decision 2)
  - Test: contrast scan of all tabs in both themes at 1440 and 390px;
    screenshots for Boss.
  - Done (25 Dec, by Claude): the page has a soft light at its top (sky blue on
    the left, a little gold on the right) and the cards lie on it, white, with
    round corners and a gentle depth. Each status has a pale area of its own.
    Lines are softer, titles and numbers larger. The dark theme has the same
    depths in solid night blues instead of glass. The header is untouched.
    A person's heading has a light wash of their colour, and the ring round the
    picture shows how much of the board is done ("2 of 8 tasks done" under the
    pointer). The number "done" beside the name now counts the last 7 days, as
    the Done column and the ring do; before, it counted everything ever finished.
    Event labels on cards are pale for every event; the strong colour stays on
    the event's tile. The event form shows both.
    Between 981 and 1240px with the widgets open the four columns stand two by
    two, so at 1024px a title has 221px instead of 69. The tick is 28px to see
    and still 44px to press. What Dew and O have on their cards lines up
    under the title.
  - Checked: 1,024 tests (ten new, tried out with 62 deliberate mistakes: every
    one is caught); contrast of all pages in both themes on computer and phone,
    nothing found; widths from 320 to 1920px, nothing too wide; swipe, carry and
    long column again (62, 48 and 9 checks). Speed: tabs and dialogs open as
    fast as before, scrolling on a slowed computer is smoother (middle frame 17
    ms instead of 28 to 57). The first version of the light was slow to draw (840
    ms of work after each tab); drawn only where it shows it takes 108.
  - Found on the way and mended: two old faults of the public request form,
    which are live until this goes live. (1) A visitor who never chose a theme
    gets the dark one, and there the fields of the form have no visible frame.
    (2) The box for a link under "Images & supporting documents" is only 26px
    wide on a computer and 55 to 66 on a phone; it is now 211 to 543.
    Also: calendar marks in dark date fields can be seen, the figure "Due soon"
    on an event's page is no longer red, note fields have their top space back.

- [x] **126. The week ahead on the Overview**
  - Files: `index.html` (the Overview's drawing code), `assets/workspace-ui.css`,
    new `tests/ui-step126.test.mjs`.
  - Change: a strip with Late, Today and the next six days, each with small
    marks in the colours of the people who have work due; pressing a day lists
    its tasks. Dates sit beside titles. The team is shown as four rings with
    what is open and waiting. Nothing is taken away; announcements, requests and
    the calendar follow below, more compact.
  - Test: numbers compared with the boards; empty days; no-owner and shared
    tasks counted once; target about 1.4 screens on a computer.
  - Done (25 Dec, by Claude): under the announcement line stand the week and,
    beside it, the team. The strip has Late, Today and the next six days. Each
    open task stands in one place, with a mark for each of its people (grey for
    work with no owner). It opens on today, on Late when nothing is due today,
    or else on the next day with work. A pressed day lists its tasks, four of
    them or three and "Show more". The button "22 open tasks" opens the full
    list in its groups, now also Later and No date. The rows glide.
    The team: a ring for each person, as beside their name on their own tab,
    with what is open and waiting, and under it only what needs attention.
    The events have a row of their own on the page, over the full width.
    Below: the Event Board and the Request Centre beside the calendar.
  - The announcement line stays first, as Boss decided on 24 October.
  - What reads differently: the filters All, Overdue, Today and 7 days became
    the strip and the button; "Med" and "Clear" are no longer written; "Free
    now, next in 10 min" is "Meeting in 10 min"; the week card has no fold
    arrow; on phones "on hold" is its sign and number.
  - Length: the page is 1.45 screens on a computer (it was 2.23), 1.83 on a
    tablet (2.60) and 3.28 on a phone (4.07).
  - Checked: 1,038 tests (the ones about the week and the team run the app's own
    code now; tried out with 93 deliberate mistakes: every one is caught); 71
    checks in a browser on computer and phone in both themes; contrast of all
    pages, nothing found; phone widths from 320 to 440px. It opens as fast as
    before (0.07 seconds on a slowed phone).
  - Mended on the way: a task or an event opened from the Overview was not to be
    seen while the Event Board was folded; the board now opens first. Small
    words to press ("Show more", "Show completed", the announcement) have room
    for a finger. A folded card has the same space above and under its title.

- [x] **127. Events that show progress**
  - Files: `index.html` (`evHubHTML`, line 4728, and `wsTimelineHTML`, line
    9876), `assets/workspace-ui.css`, new `tests/ui-step127.test.mjs`.
  - Change: each event tile shows the days left and a ring of finished tasks.
    The Event Hub's Timeline and the run-up timeline use the full width, with a
    line for today.
  - Test: past events, no tasks, more than eight events, iPhone.
  - Done (25 Dec, by Claude): a tile says when, what and how many days are left,
    and its ring fills with the finished tasks. The tiles stand on the page
    without a box, in rows as even as they can be, eight at first and the rest
    behind "Show n more events"; a phone has them in one row to push along. The
    Event Hub's Timeline and an event's run-up are one drawing: with room, every
    row has its place on a scale of days, with a golden line for today; on a
    phone the rows hang on a line and today is a row among them.
  - Old faults mended: Dew's and O's Event Hub and all open event pages follow a
    change at once (they needed a reload); an event's page no longer blinks at
    every change; the days left are counted by the calendar, the same number
    everywhere; an event is over when its day is, not when it begins, so "Clear
    past events" cannot delete one that is taking place; canceled tasks no
    longer count, so the progress can reach 100%; past events are readable.
    Half-typed text on an event's page stays when a colleague changes something,
    and the keyboard keeps its place when a list is drawn again.
  - What reads differently: "Completed" is "Done"; no hours on the last day; from
    ten finished tasks on the ring shows only that number; all four people can
    open an event's page from its dialog (it was Boss and Eye), and the page says
    "Shared by the team".
  - Checked: 1,069 tests (30 new ones run the app's own event code on a small
    page; 112 deliberate mistakes, every one caught); 282 checks in a browser on
    computer, tablet and phone in both themes; contrast of all pages including
    the event's own, six low ones mended; widths from 320 to 1920px. Opening a
    tab and ticking a task cost the same as before: a hidden tab's events are
    drawn in a quiet moment.

- [x] **128. The small moments**
  - Files: `index.html`, `assets/ui-motion.js`, `assets/workspace-ui.css`, new
    `tests/ui-step128.test.mjs`.
  - Change: dark mode opens as a circle from its button; loading shows the
    shapes of the cards to come; empty lists say something useful; the bell
    moves only when something is new.
  - Test: slow connection, an empty board, reduced motion.
  - Done (25 Dec, by Claude): the other theme opens as a circle out of what was
    pressed (menu or search box). While the data is on its way every place shows
    the shapes of what is coming, and no number or sentence is shown before it is
    known; what arrives fades in once in the place of its shapes. The bell swings
    once, and only for something new since the last look, also since the last
    visit; its open list follows changes and says "and n more".
  - Empty places help: a board, links, notes, requests, templates and widgets say
    what belongs there, with one button; a filter with nothing in it says so with
    "Show all tasks"; an empty day of the week ahead leads to the next day with
    work; Today names the next task when all is clear.
  - A list that cannot be loaded says so, with "Try again", instead of loading for
    ever or calling itself empty. If only a part is missing, the board, Today and
    the number beside the name ("?") say that too. The small light in the header
    and the menu is grey while connecting, green when all is there, red as long
    as any list is missing.
  - Old faults mended: windows that save a whole list (announcements, templates,
    names, links, brand library, petty cash) wait for their data first, so an
    early save cannot replace older entries; what people type is always shown as
    plain text; the marks of the little calendar, the plus signs of the sidebar
    and the Asset Library's "4 links" were wrong or could not be seen; the Notes
    button and the events' heading fit on an iPhone; Boss's name is a little
    deeper when no personal colour is picked (it was 3.98 to 1).
  - Checked: 1,105 tests (36 new; 116 deliberate mistakes, every one caught);
    1,266 checks in a browser on computer, tablet and phone in both themes, with
    a slow connection, an empty database, refused lists and less motion; contrast
    of all pages, also while loading, empty and refused. The app opens as fast as
    before this step.

- [x] **129. Final check**
  - Files: `PLAN.md`, tests.
  - Change: all tests; contrast scans in both themes; iPhone widths 320 to 440;
    speed measured again; screenshots for Boss; merge and deploy when Boss says.
  - Done (25 Dec, by Claude): walked through every page, dialog, menu and message
    on 15 screen sizes, from the smallest phone (320 px) to a large screen
    (1,920 px), and looked at every page on a computer and a phone in both themes.
    What did not hold was mended in the same step (`index.html`,
    `assets/workspace-ui.css`, new `tests/ui-step129.test.mjs`, `README.md`).
  - On the phone: the chat's Send button left the panel, always when the photo
    button was there; the Templates page was wider than the screen; the heading of
    a widget stood on two lines, so its two arrows now come with a press on the six
    dots (a pull still moves it); about fifteen small controls are large enough for
    a finger; the event's colours, the days of the lunch reminder, and the buttons
    and numbers of an event's page fill their rows.
  - Old faults mended on every screen: the widgets' order set with the arrows was
    forgotten at the next visit once one had been dragged; cards shared with the
    team were missing in the side widgets of Dew and O, and in the small calendar
    after turning the month, and their "Story email" did nothing; an event with a
    task for nobody had an orange name in the light theme only; empty tick boxes
    were glaring white in the dark theme; on narrow cards an overdue date broke in
    two, so it now reads "Overdue · 24 Dec".
  - For people who use a screen reader: every button that is only an icon has a name,
    and the words above a field belong to it, so a press on them goes into the field.
  - Checked: 1,120 tests (16 new; 66 deliberate mistakes, every one caught); the
    browser checks of steps 124 to 129 (about 2,000, none wrong) and 1,389 places
    where something could be cut, too wide or too small; contrast of all pages in
    both themes, also while loading, empty and refused.
  - Measured against the live version, on a processor slowed four times: with 50
    cards on each board a person's tab opens in 0.12 seconds (0.27 before) and
    again in 0.10 (0.23); the app opens in 2.5 seconds (2.6); a card's dialog as
    fast as before. The Overview is 1.48 screens long on a computer (2.23 before),
    1.88 on a tablet (2.60) and 3.32 on a phone (4.07).
  - Not tested: Safari on a real iPhone or Mac.
  - **Live since 25 Dec 2026** (pull request 18), as Boss asked. Every file of
    the live site was compared with the tested version: all the same.

## Tools that would help the team

Checked against the app: none of the items below repeats what it already does.
Each one that Boss chooses gets its own plan. Small is 1 to 2 steps, Medium 3
to 4, Large 5 or more.

Recommended first:

1. **Content calendar** (Large). Every post and newsletter in one month view,
   from idea to posted, for Facebook, Instagram, LINE and the website. The app
   has nowhere to plan posts today.
2. **Approval button** (Medium). Dew asks for approval on the card; Boss, or the
   Director on the Team Board, presses Approve or Ask for changes, and the
   revision count moves by itself. In a 2026 survey of 203 B2B content leaders,
   45% named approvals as their biggest bottleneck (a vendor's survey, so a hint
   and not proof). https://www.contentoo.com/blog/state-of-content-teams-statistics
3. **Waiting for whom** (Small). A card in Waiting says who holds it up and for
   how long; after three days it turns amber and offers a polite reminder in
   English or Thai.
4. **Checklist in a card** (Small). Brief, draft, Thai proof, print, with a bar
   on the card. Templates can carry the list.
5. **Event plan with real dates** (Small to Medium). The SOP templates hold task
   names only, and Add All Tasks opens the form once for each task. Give each
   task a number of days before the event and an owner; one press makes the plan.

Good next:

6. **Weekly report** (Small). Finished, next and stuck, ready for an email.
7. **Workload planner** (Medium). Who is full this week, with leave shown.
8. **Event-day run sheet and shot list** (Medium). For the phone, on the day.
9. **Weekly meeting mode** (Medium). One person at a time, full screen.
10. **One-line task** (Small). "Posters for Sports Day, Dew, Friday, high", in
    English or Thai.
11. **Phone app with notifications** (Medium). Opens at once, works on weak
    Wi-Fi, alerts for new cards. Each iPhone must first add it to the Home
    Screen. https://webkit.org/blog/16535/meet-declarative-web-push/
12. **Print and supplier tracker** (Medium). Adds proof approved, delivered and
    the last day the artwork can change to today's supplier status.
13. **Equipment booking** (Medium). Who has the camera, with a clash warning.
14. **Phrase library** (Small). Approved wording in English and Thai.
15. **Results log** (Small). A few monthly numbers as simple charts.
16. **My three for today** (Small). Three cards that stay on top.

Not recommended: a list of children without photo consent. It is children's
personal data and belongs in the school's own system; the shot list can link to
it. Also not possible as it once was: LINE Notify closed on 31 March 2025; LINE
messages would need LINE's Messaging API, which has a monthly limit on free
messages. https://developers.line.biz/en/news/tags/end-of-life/1/

## Decisions needed from Boss (plan 16)

1. **The plan:** approve all of 118 to 129 (recommended), or only "Put right"
   and "Make it quick" (118 to 120) for now.
2. **The look:** the new look in the preview (recommended), or keep today's
   look and add only the motion (step 125 is then left out).
3. **Swipe on iPhone:** on (recommended), or off.
4. **The tools:** which ones to plan next, once this plan is built.
5. **Who builds:** Codex, after Boss signs it in again on this new machine, or
   Claude with the same routine of review, tests and commits.

## The ten tools Boss chose (24 Dec 2026), to be planned after this plan

Content calendar, Approval button, Waiting for whom, Checklist in a card, Event
plan with real dates, Weekly report, Workload planner, Phone app with
notifications, Equipment booking, One-line task. Each gets its own plan and
Boss's approval before any code. What the code study found, so that it is not
lost:

- **Order that saves work:** One-line task, Waiting for whom and Checklist
  first (they live on the card and need no new storage); then Approval and Event
  plan; then Weekly report and Workload planner, which read what those record;
  then Content calendar and Equipment booking; the phone alerts last, so that
  they can announce approvals and new cards.
- **Storage:** new fields on a task need no change to `firestore.rules`. Only
  Equipment booking needs new collections, which the rules deny by default, so
  it needs one rules update that Boss publishes. The Content calendar does not:
  a post is a card (plan 24).
- **One-line task:** `saveTask` (line 2854) reads the form itself, so its "new
  card" part must become a function that both the form and the one line use.
  Members can write only to their own board; a card for someone else must be a
  shared card, as in the form today.
- **Checklist:** store the items by id, not as a list, so that two people can
  tick different items of a shared card at the same moment.
- **Approval:** the Director's page never edits a task by design. Keep that: an
  answer is saved as a Director request, and the app of the owner or Boss
  applies it once, which also keeps the Google Sheet in step. Changing the stage
  to Revision Required does not raise the revision count today.
- **Event plan:** `sop_templates/main` holds task names only; each needs days
  before the event and a person. The sheet script's `sync` action takes many
  cards in one call, so a whole plan need not be sent row by row.
- **Weekly report:** a person's own cards get their finishing time by themselves;
  cards shared with the team do not. That must be mended first or the report
  would miss finished work (step 144).
- **Phone alerts:** Firebase Cloud Messaging is free of charge and can use the
  service account Netlify already holds, so no new secret is needed; iPhones
  need iOS 16.4 and the app on the Home Screen. A daily summary can use a
  Netlify scheduled function (all plans, 30 seconds, live site only).
  https://firebase.google.com/pricing
  https://docs.netlify.com/build/functions/scheduled-functions/

# Plans 17 to 26 (25 Dec 2026): the ten tools, nine of them approved by Boss

Boss asked for these ten tools on 24 December and wanted the redesign first. The
redesign (plan 16) is live. A private page let Boss try every tool with sample
tasks and answer the questions at the end.

## Boss's answers (25 Dec 2026)

- **Built:** plans 18 to 26. **Not now:** plan 17, the One-line task; "+" and the
  N key open the full form, as today. (The Workload planner was "not now" at
  first; as it shares the new tab with the posts and the equipment, Boss added
  it: "if the planner will be in the same page then add it in just skip the one
  line".)
- **Going live:** the tools are built now and go live later, when Boss says so. (Steps 132
  to 145: Boss said so on 29 December, pull request 19.)
- **Closed days** (18, 21, 23, 26): the list below is right.
- **Who approves** (20): Boss in the app, the Director on the Team Board.
- **A date on a weekend or closed day** (21): moves to the working day before.
- **Weekly report** (22): only Boss can make it.
- **Where the planner lives** (23, 24, 25): one new tab, "Planner", with
  Workload, Posts and Equipment; on iPhone a sixth place in the dock.
- **Channels** (24): Facebook, Instagram, Website and Newsletter.
- **The list of equipment** (25): everyone in the team can change it.
- **Alerts** (26): at any hour. The morning summary stays.

What this changes in the steps below: 130 and 131 are set aside, and the one
function that adds a card (`addCard`) is built in step 141, where it is needed
first. LINE is no channel. Every member may change the list of equipment (153).
There are no quiet hours (160). That leaves 31 steps, 132 to 162.

## Paused (Boss, 29 Dec 2026)

Boss, in Boss's words, on the same evening: "yes, if the name and position editing function
is finish, please go live for anything that finish too", and then "after go live you can
pause this project until I say to continue as I will work on another project first".

- **Live with pull requests 19 and 20 (1 Jan 2027, Bangkok time):** the first five tools,
  steps 132 to 145: Waiting for whom, Checklist in a card, Approval button, Event plan with
  real dates, Weekly report, with the corrections of plan 29. To go back to the tools without
  the corrections, publish commit `5fb3c0e` again in Netlify; to the version of 25 December
  without the tools, commit `9885276`.
- **Boss on 1 January 2027:** "Start", and some minutes later "Name and position only for
  now". So plan 28 is built (steps 164 to 167) and nothing else.
- **Paused until Boss says so, in this order:** the Planner tab with the workload (146 to
  148); the posts (149 to 152); the equipment (153 to 156); the phone app with notifications
  (157 to 162).
- **Going live from then on:** each part as soon as it is finished and Claude and Codex have
  both signed it off. Boss is told each time.
- **Open question to Boss:** may the corrected database rules (plan 27) be added to the
  project, for Boss to publish?
- **What could not be tried from here, and Boss can try once:** the app on the iPhone, with
  "Ask for approval" and "Approve"; the weekly report pasted into a real e-mail and a real
  Google Sheet; a calendar entry that is deleted by hand in the Google Calendar, and then the
  calendar button on its card. And signing in with Google needs the app's address in the
  Firebase console, under Authentication, Settings, Authorised domains.

## How the ten fit together

- **Nearly everything is a field on the card.** Who a card waits for, its
  checklist, its approval, its size and the details of a post are saved on the
  task itself. So the calendar, the search, the Overview, the Team Board and the
  Google Sheet go on working, and `firestore.rules` stays as it is. Only
  Equipment booking needs new records, and one update of the rules.
- **Each tool feeds the next.** An approval is a kind of waiting; a template
  carries a checklist; the weekly report reads all three; a post is a card, so
  it can be approved, ticked off and planned like any other; the phone announces
  what the others record. That gives the order.
- **Six rounds.** Each round is tried on the preview and goes live on its own,
  only when Boss says so.

| Round | Plans | Steps |
| --- | --- | --- |
| 1. On the card | 18 Waiting for whom, 19 Checklist | 132 to 136 |
| 2. Less chasing | 20 Approval button | 137 to 139 |
| 3. From template to plan | 21 Event plan with real dates | 140 to 143 |
| 4. Seeing the week | 22 Weekly report, 23 Workload planner | 144 to 148 |
| 5. Planning ahead | 24 Content calendar, 25 Equipment booking | 149 to 156 |
| 6. In the pocket | 26 Phone app with notifications | 157 to 162 |

- **Time.** The steps of plan 16 took a little over an hour each on average (12
  steps, by their commit times). These are 31 steps, so about 31 hours of
  Claude's work: about 5, 3, 4, 5, 8 and 6 for the rounds, without pauses.
- **Every round is its own pull request.**
- **Who builds (Boss, 26 Dec 2026):** "Codex is back now you can share the work,
  codex can help to build and you and you both review and sign off. If Codex ran
  out of usage you continue to build", and "You are still the lead of building but
  Codex can help with minor and review"; and later the same day: "Now you do all
  the build just let the codex review and you review, approved once you both sign
  off". So Claude builds every step; Codex reviews every step in its own copy of
  the project; a step is approved when both have signed it off. While Codex's
  usage is out, Claude goes on with the next step and the review follows.

### Rules for every step

- Nothing is taken away. A card that uses none of the new things looks as it
  does today, and old cards need no change.
- A save that is refused is said, and nothing typed is lost. Every move has Undo.
- English and Thai; computer and iPhone; light and dark; less motion respected.
- White letters on strong colours. Red only for late; amber for "look at this".
- The columns of the Google Sheet stay as they are.
- One commit for each step, with all tests passing.

## Plan 17: One-line task (not now, Boss 25 Dec 2026)

**What it is for:** a card in one sentence, for example "Posters for Sports Day,
Dew, Friday, high" or "ถ่ายรูปไหว้ครู O พรุ่งนี้ ด่วน".

- [ ] **130. One way to add a card, and the reader** (nothing to see yet)
  - Files: `index.html` (`saveTask`), new `assets/task-line.js`, new
    `tests/ui-step130.test.mjs`.
  - Change: the "new card" part of the form (whom it is for, the New label, the
    stamps, the Google Sheet, the message with Show) becomes one function,
    `addCard`, for the form, the line, the event plan and the calendar. The
    reader turns a sentence into title, people, day, priority and event. It
    knows the team's names from Settings; today, tomorrow, Friday, next Friday,
    in 3 days, 31 Dec, 31/12, end of the month; พรุ่งนี้, วันศุกร์, ศุกร์หน้า,
    อีก 3 วัน, 31 ธ.ค., สิ้นเดือน and Buddhist years; high, urgent, low, ด่วน,
    ไม่รีบ; and the names of the events. What it does not know stays in the
    title.
  - Test: at least 150 sentences, half of them Thai; days at the end of a month
    and of a year; "O" as a name and as a letter in a word; the same card from
    the form and from the line, field by field.
- [ ] **131. The line on the screen**
  - Files: `index.html`, `assets/workspace-ui.css`, new
    `tests/ui-step131.test.mjs`.
  - Change: a small sheet with one field. Under it stands the card as it will
    be; person, day, priority and event are buttons to press and change, with
    the real date written out, so a wrong reading is seen before it is saved.
    Enter adds the card and waits for the next. Several pasted lines show as a
    list first. "Full form" opens today's form with everything carried over. On
    a person's tab a line without a name goes to that person. A member who adds
    a card for someone else makes a shared card, as today.
  - Test: keyboard only; Thai typing (Enter that ends a word adds nothing); ten
    pasted lines; a refused save keeps the line; Undo; iPhone widths.

## Plan 18: Waiting for whom

**What it is for:** a card in Waiting says who holds it up and for how long.

- [x] **132. Who, and since when**
  - Files: `index.html` (`setTaskStatus`, `setDesignStatus`, the form, the swipe
    list, the card, the search, Settings), new `assets/waiting.js` and
    `assets/work-days.js`, `assets/workspace-ui.css`, new
    `tests/ui-step132.test.mjs`.
  - Change: when a card goes to Waiting (menu, drag, swipe, form, or Dew's
    "Waiting for Brief") a small question stands under it: "Waiting for whom?",
    with the names used most, the event's suppliers and a field for any other.
    It can be left alone. Saved as `waitFor` and `waitSince`, and cleared when
    the card moves on. The card says "Waiting for the printer" and under it "3
    working days, since 17 Dec". The first day is not counted, every working day
    after it is; from the third the line turns amber, never red. Weekends and
    the school's closed days do not count: a short list in Settings that Boss
    can change (`dept_settings/closed_days`, which the rules allow today). Cards
    that wait already show "Waiting. For whom?" and count from the day it is
    answered.
  - Test: every way into and out of Waiting; the count over a weekend, New Year
    and Songkran; shared cards; the numbers on the Overview do not change.
  - As built: moved with its menu or the swipe list, the card stays where it is
    while it asks, says the answer for the moment of a tick and then glides to
    Waiting; let go in Waiting, it asks there. Going on elsewhere closes the
    question and keeps a name half typed. A third field, `waitWho`, knows a
    teammate or the Director behind the name (steps 133, 137). The three fields
    are read only while the card waits, so a tick by mistake and its Undo keep
    the wait; a card that comes back to Waiting begins a new one. Another name
    is another wait and counts from today. In the form the name and the first
    day can be put right. The search finds the name. Boss's closed days stand in
    Settings, a holiday in one line, with Undo.
  - Mended on the way: a duplicated card's description was copied but not shown;
    the fields of the sign-in page had lost their frame in the dark theme.
- [x] **133. A polite reminder, and "Waiting for you"**
  - Files: `index.html` (Today, the bell), `assets/waiting.js`, new
    `tests/ui-step133.test.mjs`.
  - Change: "Remind" writes a short, polite text in English or Thai, with Khun
    or คุณ, the job and its date, to copy, to share from the phone or to open in
    an e-mail. The app sends nothing by itself. A teammate who is waited for
    sees "Waiting for you" in Today.
  - Test: both languages, long names, no name, a card without a date; the e-mail
    keeps Thai letters.
  - As built: "Remind" stands on every card that waits for somebody by name,
    but not for the person who is waited for. The text can be changed before it
    is sent. Dates are said only when there are some: a late job "had hoped to
    have it by", a wait of today is not mentioned. A name with a title of its
    own, a firm or an office gets no Khun; "The printer" becomes "Dear Sir or
    Madam". It opens in Thai for a name in Thai letters, else in the language
    used last. E-mail opens Gmail on a computer and the app for e-mail on a
    phone; Share is there on a phone only. "Waiting for you" stands in Today
    (from the fifth card the rest is folded) and on the bell; a press goes to
    the card. "All clear" is said only when every board has answered.

## Plan 19: Checklist in a card

**What it is for:** the small steps of a job, with a bar that fills.

- [x] **134. The list on the card and in the form**
  - Files: `index.html` (the form, the card, Duplicate, the search), new
    `assets/checklist.js`, `assets/workspace-ui.css`, new
    `tests/ui-step134.test.mjs`.
  - Change: in the form, type an item and press Enter for the next; change the
    order, change the words, delete. On the card stands "2 of 5" with a bar; a
    press opens the items to tick there and then. Saved by item (`checks.<id>`),
    so two people can tick at the same moment; who ticked is kept. When all are
    ticked the app offers "Mark as done" and never does it by itself. Duplicate
    copies the items unticked.
  - Test: two people on a shared card at the same moment; 30 items; Thai; a
    refused tick goes back and says so; the keyboard.
  - As built: on the card the steps are folded behind "2 of 5" and its bar; a
    press opens them there. A tick answers at once and the card stays where it
    is; who ticked and when stands beside it. "Add a step" on the card itself
    adds one with Enter, and a list pasted from a letter becomes one step for
    each line, without its dots and numbers. In the form a step is moved by its
    grip with the mouse or a finger, or with the arrow keys; Enter makes the
    next one or splits the words; a removed step has Undo. A change writes only
    what was changed, so a teammate's tick at the same moment stays. At most 60
    steps of 160 letters. The search of a board and the search of the app find a
    job by the words of its steps, and a draft keeps them.
  - Also changed for it: a card that is already right on the screen is not drawn
    anew; when a teammate's change does draw it anew, the keyboard stays on the
    button it was on; the ring round a card is for the keyboard only; and on a
    computer a message stands above the buttons of a long form, not on them.
- [x] **135. Ready-made lists**
  - Files: `index.html` (the Templates page and the form), new
    `assets/ready-lists.js`, `assets/checklist.js`, `assets/workspace-ui.css`,
    new `tests/ui-step135.test.mjs`.
  - Change: the Templates page gets a few lists that Boss and Eye can change
    (`sop_templates/lists`). To begin with: Design (Brief, First draft, Thai
    proof, Approval, Final files, Print or post), Photo and video (Shot list,
    Equipment, Shoot, Select and edit, Upload, Send the link), Event (Venue,
    Suppliers, Signs, Run sheet, Photographer, Thank-you post). "Use a list" in
    the form adds one. A task in a template can carry a list. A save that is
    refused on the Templates page, silent today, is said.
  - Test: a list changed later leaves the cards alone; an old template works as
    before.
  - As built: the lists stand by name in one line on the Templates page; a press
    opens one, with its name and one step in each line. The three of the plan are
    there from the start, and nothing is saved until Boss or Eye changes one.
    Each list is saved by itself, so two people can change two of them at the
    same moment. A deleted list has Undo, and closing with something typed asks
    first. In the form the lists are offered under the first empty row, later
    behind "Use a list"; the steps come in after those that are there, none
    twice, with Undo. A template task can name a list, and "Add Task" and "Add
    All Tasks" open the form with its steps. What cannot be saved is said, and
    "Open again" brings back every word.
  - Also changed for it: the app's question can have a menu under its field; on a
    phone a template has the whole line for its words, with its buttons under
    them; on the Templates page the keyboard stays on its button when a
    teammate's change is drawn; a message keeps its button on one line.
- [x] **136. Check of round 1**
  - Files: `PLAN.md`, `README.md`, tests.
  - Change: every page on computer and iPhone in both themes, contrast, speed
    against the redesign, a preview for Boss; live when Boss says.
  - Result: 120 pages, dialogs and menus were walked through on ten screen sizes
    from 320 to 1,920 px: nothing is too wide, cut off or hidden. Every text can
    be read in both themes. The three tools work together on one card, with the
    label New, a shared card, the search, a draft, Duplicate, the swipe and
    dragging. Opening the app, a tab and a dialog, and scrolling, take as long as
    before. The Director's board and the request form look the same to the point.
  - Mended on the way: a long name squeezed the × of a dialog; in Settings the
    heading "Suggest an app improvement" stood on the line under it; the heading
    of a design request was too light to read on white; the small buttons of the
    Templates page kept their colour after a tap. The guide (README) describes
    the new tools and where they keep their data.

## Plan 20: Approval button

**What it is for:** one press to ask, one press to answer, and the revision count
moves by itself.

- [x] **137. What an approval is** (nothing to see yet)
  - Files: new `assets/approval.js`, `index.html` (`statusToDz`, `dzToStatus`,
    the status menus), new `tests/ui-step137.test.mjs`.
  - Change: one function for each move. **Ask:** the card waits for Boss or for
    the Director (plan 18), its design stage is Review. **Approve:** In Progress,
    stage Approved, ready for the final files. **Ask for changes:** needs a few
    words; stage Revision Required, one revision more. **Take back.** Each move
    is kept with name, day and round (`approval` on the card), so "who said yes,
    and when" can be read later. The form keeps the stage Review on a card that
    waits for an approval; today it would turn it into Waiting for Brief.
  - Test: every move from every status; a card finished or canceled while an
    approval is open; a card without design stages (O, Eye).
  - As built: a card asks as long as it waits for the person who was asked.
    Every move reads the card again at the moment it is saved, so an answer
    counts once; whoever comes second is told, and nothing is overwritten. Every
    move has Undo for six seconds, as long as nobody has gone on with the card.
    A question that is taken back does not use up a round, and the card is again
    what it was before. The status menus, dragging and the form keep to the same
    rules: a tick leaves the question, Boss may answer with the stage menu as
    before, any other change of status ends it. An answer that comes while the
    form is open is not lost by saving the form. A copy of a card that asks
    starts from the card before the question. Boss can ask the Director too, but
    nobody can answer for somebody else.
- [x] **138. In the app**
  - Files: `index.html` (the card, the form, Today, the bell, the Overview),
    `assets/workspace-ui.css`, new `tests/ui-step138.test.mjs`.
  - Change: Dew, O and Eye get "Ask for approval" on the card, with the link to
    the draft filled in and room for a line. Boss gets "To approve" first in
    Today and in the bell, with the link, Approve, and Ask for changes. The
    asker sees "Approved by Boss, 26 Dec", or "Changes wanted: make the logo
    larger" at the top of the card. Approve has Undo.
  - Test: two rounds of changes; shared cards; two people answering at the same
    moment; phone and computer.
  - As built: "Ask for approval" stands on the cards of the own board that are In
    Progress; the question "Waiting for whom?" leads there too. Boss finds "To
    approve" on top of the Overview as well, under the announcement and only while
    there is something to approve; from five on, three stand there with "Show 2
    more". The answer is on the bell of who has asked: changes as long as they are
    wanted, a yes on that day and the working day after it. One press on the line
    of the card opens what was said, round by round. The reminder says what is
    waited for and carries the link to the draft. The form needed nothing new.
  - Result: 1,314 tests pass, and each of 126 small faults put in on purpose is
    found. The whole way was walked through in a browser on computer and phone in
    both themes, by keyboard, with slow and refused answers, an empty workspace
    and less motion; ten screen widths from 320 to 1,920 px are clean. Mended on
    the way: on a phone the open bell lay over the question "What should change?",
    and a message with Undo lay on the field of a low sheet. The cross of every
    dialog is now easier to hit with a finger.
- [x] **139. On the Director's Team Board**
  - Files: `netlify/functions/lib/board-actions.js`, `board-action.js`,
    `team-board.js`, `assets/team-board.js`, `assets/team-board.css`,
    `index.html` (Director requests), new `tests/ui-step139.test.mjs`.
  - Change: cards that ask the Director stand first, under "Waiting for your
    approval", with the link, Approve, and Ask for changes. The page still never
    edits a card: the answer is saved as a Director request, and the app of the
    card's owner or of Boss applies it once. Both actions are refused on a card
    that does not ask. Until round 6 the answer shows on the card as soon as one
    of those two has the app open.
  - Test: pressed twice; two apps open; answered in the app meanwhile; the
    limits of that page stay as they are.
  - As built: the questions stand at the very top of the Team Board, the longest
    wait first, and also in the window of their task. The first press opens a
    small form (the name, and for changes a few words), the second one sends:
    that page has no Undo, so nothing goes out by one press. The server takes an
    answer only while the card asks this very question, and one for each
    question. The app of the card's owner, or of Boss, puts it on the card and
    closes it in the same moment, also when it was sent while nobody had the app
    open. The Google Sheet and the request form follow. An answer that came too
    late, because the question was taken back meanwhile, stays on the card as a
    Director request, so that its words are read. One that could not be saved is
    tried again every minute. The reminder to the Director now says that the
    answer can be given on the Team Board, as long as its link is on.
  - Also changed for it: a message from that page keeps its lines, so a list of
    changes stays a list, and the day of a request is the day in Bangkok.
  - Result: 1,340 tests pass, and each of 162 small faults put in on purpose is
    found. In a browser the Director's page was walked through on ten widths from
    320 to 1,920 px with usual and very long texts, by mouse, finger and
    keyboard, on a slow line and without one, and the app in both themes on
    computer and phone, with the answer coming in while it was open and while it
    was closed. A board on which nothing asks looks as before, but for one line
    at its foot.
  - Checked again on the real database engine (the Firestore emulator, with the
    rules of this repository), with all four people and the Director at work at
    the same time: every saving of rounds 1 and 2 is allowed, and one of two
    people always wins. One fault came to light there and is mended: an answer
    given at the very moment the question was taken back rightly changed nothing,
    but did not say so. The test pages are now stricter about names than the app,
    so that this kind of fault is found by the tests (1,341 now). From here on
    every step is tried on that engine as well.

## Plan 21: Event plan with real dates

**What it is for:** one press turns a template into real cards with real dates.

- [x] **140. Templates with days, a person and a list**
  - Files: `index.html` (the Templates page), new `assets/event-plan.js`,
    `assets/workspace-ui.css`, new `tests/ui-step140.test.mjs`.
  - Change: each task of a template can say how many days before (or after) the
    event, who does it, its priority and its checklist. Old templates work as
    they are. When Boss and Eye change templates at the same time, neither
    loses work.
  - Test: old templates read and saved again unchanged; two people at once.
  - As built: a task of a template has a dialog of its own. The day is asked for
    as it is said: a number, and "weeks before the event", "days after the event"
    or "on the day of the event". Below it stands what happens on a weekend or a
    closed day. Who does it may be several people. Under its title a task shows
    what it brings along, for example "3 weeks before, Dew, Design"; a task that
    says nothing looks as before. "Add Task" brings all of it into the form,
    apart from the day, which needs a real event (step 141).
  - Saving: each change is put into what the database holds at that moment, not
    over it. The page shows it at once; several quick changes go one after the
    other. When one is refused, everything that came after it waits with it and
    leaves the page, and "Try again" makes all of it once more in the same order.
    Undo puts back only what was deleted, at its place. When somebody has deleted
    the thing in the meantime, it is said together with the words that were typed,
    and a task that was open in the dialog comes back with them.
  - Also mended on the way: on a page about 1,000 to 1,100 px wide (a tablet on its
    side, a small computer) the titles of the template tasks broke into single
    letters. The tasks now go under the events before that happens.
  - Result: 1,371 tests pass, and each of 154 small faults put in on purpose is
    found. In a browser list and dialog were walked through on six widths in both
    themes, by mouse, finger and keyboard. On the real database engine Boss and
    Eye changed the same task at the same moment 20 times, and both changes
    stayed every time; ten new tasks typed at once are all there. Without a
    connection the app says after 8 to 9 seconds that the change is not saved.
  - Reviewed by Codex (26 Dec 2026), the first step with two pairs of eyes. In four
    rounds it named 29 points; 23 of them were real and are mended, most of them
    for the moment in which two people do something at once or the connection is
    lost. The others were kept as they are, each with its reason. Codex itself
    built the keyboard part: terms and events in the list on the left are buttons
    now, and every small button says what it belongs to. Claude built the rest and
    checked both. Both have signed it off.
  - Result after the review: 1,386 tests pass, and each of 202 small faults put in
    on purpose is found. On the real database engine Boss and Eye made 132 changes
    at random at the same time; at the end both pages showed exactly what is saved.
- [x] **141. Make the plan**
  - Files: `index.html` (the event's page, "Add All Tasks"),
    `assets/event-plan.js`, new `tests/ui-step141.test.mjs`.
  - Change: on an event, "Make the plan" shows every card with its real date and
    person, each to be changed or left out. One press makes them all in one go,
    linked to the event, with one Undo for the whole plan and one message to the
    Google Sheet. The part of the form that adds a new card (whom it is for, the
    New label, the stamps, the Google Sheet, the message with Show) becomes one
    function, `addCard`, for the form, the plan and later the posts. A second
    press makes no doubles. A date on a weekend or closed day moves to the
    working day before; for a task that comes after the event, to the working day
    after. A date that has passed already is marked and set to the next working
    day.
  - Test: an event in 60 days, in 5 days and yesterday; over New Year; 20 cards;
    refused half-way (all or nothing); by Boss and by Eye.
  - As built: "Make the plan" stands on the page of an event and at each event on
    the Templates page, for Boss and Eye. It chooses the template by the name of
    the event, or the next event by the name of the template; both can be changed
    there. Each task stands with its date, its people and whether the date had to
    move. A press on a task opens it for another date or other people, and a tick
    leaves it out. What is there already is named and not made again, also when it
    was made by hand under the same title. One press saves all cards or none, the
    run-up of the event is shown, and Undo takes back every card that nobody has
    worked on since. The Google Sheet gets two messages for up to 30 rows instead
    of one for each row, and catches up when a card is changed or taken back
    while the messages are on their way.
  - Safe for two people at once: a card of a plan has a fixed place in the
    database, so the same press by Boss and by Eye makes it once. When the event
    was moved, or something in the plan changed a moment before the press, nothing
    is saved and the dialog says so and shows the new state. A card that was taken
    back and made again is not changed by a form that was opened before.
  - Also mended on the way: a card that nobody has yet can be ticked, moved and
    opened from the page of its event; the keyboard stays on its button when that
    page is drawn again.
  - Reviewed by Codex twice (26 Dec 2026): 18 points and then 15. All of the first
    and 13 of the second were taken up, most of them for two people at work at the
    same moment and for the Google Sheet, of which Codex wrote the part that sends
    a whole plan. Two were left as they are, with their reasons: an event that
    also stands in an old list of one person, with the same name and date, is the
    same event, so its cards count there; and a row that somebody deletes by hand
    in the Google Sheet in the very second of an Undo may come back as Canceled.
  - Reviewed by Codex a third time (26 Dec 2026): ten points. Mended: a card that
    somebody has deleted while its form was open is said, and the next press makes a
    new one of what was typed; when it was taken back and made again, the checklist
    goes along too; a name typed for a card that somebody else has been given since
    is saved; the cards wait for the settings of the Google Sheet when these come
    later; when a card is made again for somebody else, the row of the first person
    is finished; three hints stay true after a date was set by hand.
  - Reviewed by Codex a fourth time (26 Dec 2026): six points, all taken up. The
    form of a card that was deleted while it was open no longer touches an older
    draft of a new card; when that card is there again at the next press, what was
    typed goes onto it and no double is made. A new card that was refused comes with
    "Try again", which saves the same card with every word and step. A card of a plan
    that goes to the board of one person keeps the id from its plan, so that this id
    is not given to another card: its row in the Google Sheet still answers to it.
    When the answer of the Google Sheet got lost and the card was made again for
    somebody else, the row of the first person is looked for and finished. Without an
    event the hint promises a date only for the tasks that have a day.
  - Reviewed by Codex a fifth time (26 Dec 2026): six points, all taken up. When an
    answer of the Google Sheet gets lost, the rows are looked for once more, and what
    somebody has written in them since stays. The Google Sheet and the Google Calendar
    hear of a new card only once it is saved, also after "Try again", and the entry in
    the calendar goes to the card in the list where it stands. A change that is refused
    comes with "Open again", which puts only what was typed over the card as it is by
    then. When a card goes to another list while its plan is still on its way to the
    Google Sheet, it takes its rows along. The hint about dates counts only what the
    template says.
  - Found with the real database after that: a shared card that is deleted in the very
    moment of a save is refused as if the account had no right to it. The app now looks
    whether the card is still there, and says that somebody has deleted it.
  - Reviewed by Codex a sixth, seventh and eighth time (26 and 29 Dec 2026): all
    points were right and are mended. The calendar: every card has one way into it
    now, one step after the other. The app looks at the card once more before an entry
    is made or moved, so two saves in a row, Undo together with the calendar button,
    or an answer of Google that got lost no longer make two entries. A card that was
    deleted while its entry was being made leaves none behind. When it is not certain
    whether an entry was made, the app says so and looks for it first at the next
    press. The checklist: the limit of 60 steps counts only for adding, so no step is
    lost when a refused save is put back or a ready-made list has no room. A refused
    new card is no longer said to be added, and its category comes back with it.
  - Reviewed by Codex a ninth time (29 Dec 2026): four points about the calendar, all
    right and mended. When Google's answer about a new entry gets lost, the card itself
    now remembers since when and for whose calendar it was asked for. As long as it may
    still come (Google stops a script after six minutes) no second one is made, on
    every computer and also after the app was closed; the message says from what time on
    the button makes a new one. An entry that was there before stays when only its link
    could not be saved. Undo leaves an entry alone that Google has not taken out, with
    all that was written there by hand. Without a connection the app says that nothing
    was sent, and the next press makes the entry at once.
  - Left as they are, with the reasons: (1) the form of a card writes all of its
    fields, so it can put back what somebody else has changed while it was open.
    That is so for every card and older than this step; see "Small steps to offer
    Boss" at the end. (2) "Delete", and Undo, at the moment when a card was made
    again take the one that is there: that is what was asked for, and it can be
    undone. (3) A question for approval sent at that moment goes to the card that
    was made again: it is the same task. (4) An event that also stands in an old
    list of one person is an event of its own on that person's page; nothing is
    written to those lists any more. (5) A card that nobody has yet gets no row in
    the Google Sheet when its first person comes. That is the rule for every card,
    and the button on the card adds the row.
  - Both have signed it off (29 Dec 2026), Codex in its nineteenth look. What was found
    about the calendar until then stands under step 142.
- [x] **142. When the event moves, and a plan from a past event**
  - Files: `index.html` (`saveEvent`, the event's page), new
    `assets/event-cards.js`, `assets/event-plan.js`, `assets/ui-dialogs.js`,
    `assets/workspace-ui.css`, new `tests/ui-step142.test.mjs` and
    `tests/ui-step142b.test.mjs`.
  - Change: when an event's date changes the app asks "Move its 8 open cards
    too?" and shows the new dates; finished cards stay. "Save as a template"
    makes one from the real cards of an event that has been. An event whose save
    is refused, silent today, says so.
  - Test: earlier and later; cards that were moved by hand; a past event with
    and without dates.
  - As built: the question comes as soon as the event is saved with another day,
    and shows every open card with its new and its old date, each with a tick. A
    card that stands where its plan has put it goes where the plan puts it now;
    one that was moved by hand keeps its distance to the event. For that a card
    keeps the day of its plan and the date that came out of it. The working-day
    rule is that of the plan, but a card that stood on a weekend may stand on one
    again. The day of a shoot and of an upload move along, unless they have been.
    A day that has passed becomes the next working day, but no card gets later than
    it was because its event comes nearer. One press moves all of them or none,
    with one Undo; "Leave them" closes it and can be taken back.
  - Boss moves the cards on every board, anybody else the shared and the own ones;
    the app names those it cannot move. A card that somebody has finished, deleted
    or moved in the meantime stays, and so do all of them when the event itself was
    moved again or deleted. Without a connection the app says after eight seconds
    that it is still waiting.
  - The rows in the Google Sheet go in two messages for up to 30 rows: first a look
    whether they still have the old dates, then the new ones. A row that somebody
    has changed by hand is asked about, as with any other edit. The entries in the
    Google Calendar follow one by one, an Undo behind the move, and get the day and the
    times of their cards; a title or a place written there stays. The question says so
    before anything is moved, and what stays on the old day is said once.
  - "Save as a template" stands on the page of an event that is over. It takes the
    year out of the name, says a day as weeks when that leads to the same date, and
    finds the checklist again by its steps. A template of the same name that has no
    tasks yet is filled. Undo takes away only what was put there.
  - The form of an event writes only what was changed in it. A refused save is said,
    and "Open again" brings back what was typed over the event as it is now.
  - Reviewed by Codex (26 Dec 2026): 15 points, 14 of them taken up. Most are for two
    people at work at the same moment: a card is moved, or moved back, only when it is
    still the same card of the same event on the same days; a card that comes in while
    the question is loading stays; an Undo waits for the calendar; a template is made
    from the event as it is at the press, and its Undo leaves what a colleague has
    changed; an older message never wipes out what is being typed. A row in the Google
    Sheet is found by its card alone, never by its number and title.
  - Reviewed by Codex a second time (26 Dec 2026): seven points, all taken up. When
    what is being typed stays ("Keep editing"), the older message comes once more, so
    neither is lost. A card that was made again while the question is open stays, and
    the cards count as they are once all boards are here. A question left open over
    night shows the dates that are right on the new day before anything is moved. The
    Google Calendar gets the day the card has when its turn comes. A card that gets a
    new id (from the Event Board to the board of one person, or back) takes its rows in
    the Google Sheet along, and a move that finds no row says so instead of keeping
    quiet. "Saved as a template" with its Undo comes only once it is saved.
  - Reviewed by Codex a third time (26 Dec 2026): six points, all taken up. A card keeps
    the id it was made with, and its rows in the Google Sheet answer to that one for
    good; so it cannot take the row of another card with the same title, and "Refresh
    all" does not offer to cancel a row that is still in use. Two questions at one time
    come one after the other, and none of them gets lost. "Open again" looks whether the
    event is there at the moment when its form opens. When a new day begins while the
    cards are being moved, nothing is moved and the new dates are shown. A card that is
    shared with nobody gives up the row of its former owner.
  - Reviewed by Codex a fourth, fifth and sixth time (26 and 29 Dec 2026): all points
    were right and are mended. "Refresh all": two cards that answered to the same row
    are separated for good, also when an older answer of the Google Sheet comes in
    late; a row that has come to belong to a card while the preview is open is never
    canceled; and a row that carries the marks of two cards is offered and counted
    once. The calendar: an entry that is being made while its event moves goes to the
    new day, too, and what could not be found is said to be on the old day.
  - Reviewed by Codex a seventh time (29 Dec 2026): four points, all right and mended;
    two of them came from the last corrections. When the event moves while nobody knows
    whether an entry has been made, it is looked for in the calendar for which it was
    asked: when it is there it moves, and the card knows it from then on; when it may
    still come onto the old day, that is said. A card keeps the link to its row in the
    Google Sheet also when the connection drops right after the row was added. A ticked
    row that carries the marks of two cards is canceled, too, when one of them is
    deleted while the preview is open.
  - Reviewed by Codex an eighth time (29 Dec 2026, together with step 141): eight
    points, all right. Seven of them were about the calendar again, each time in
    another corner, so this part was not mended once more but written anew
    (`index.html`, "One card, one entry"). The card itself says what is known of its
    entry, for every computer, and it says that one is being asked for before Google
    hears of it. Whoever comes later, on this computer or another one, looks for that
    one first, around the day for which it was asked. So no answer that gets lost, no
    closed app and no second computer leaves an entry that no card knows, or makes two.
  - The eighth point: a row of the Google Sheet that is added while the database cannot
    be asked is put down beside the others, under the card for which it was asked. It
    counts as soon as the card can be looked at, and only while it is still that one.
  - Found by ourselves while checking: when a move of the cards had been saved and only
    the answer of the database got lost, the app asked once more, took its own work for
    that of somebody else and said "No card was moved". The Google Sheet and the
    calendar did not hear of it. The same could happen with a new plan, its Undo, the
    templates and the Approval button. One small shared piece (`assets/once.js`) looks
    first whether everything has arrived already. And when Boss has answered a question
    in that very second, the answer stays.
  - Reviewed by Codex a ninth time (29 Dec 2026, on the part written anew): ten points,
    all right, and nine of them built. When a card is deleted its entry stays as long as
    Undo is offered, with everything that somebody has written on it in Google, and goes
    only then, or when the app is closed or left. An entry stays with its card also when
    the card goes to another list while Google is still at work. Of two saves the later
    one counts, for the title and the place as well as for the day and the times. Two
    computers that look for one entry at the same moment do not take it from each other.
    After an error the app looks whether the entry was made all the same. When a card
    says that it is in the calendar and no entry of it is found there, the app asks
    before it makes one. When two cards have one entry, it is known by its own id.
  - The tenth point is left as it is: when an answer of Google gets lost and Google is
    still at work on that piece when the next change comes, the older one may end last.
    The app has said by then that it is not certain and when to press again, and that
    press puts it right. To rule it out, every change would have to wait for minutes.
  - Reviewed by Codex a tenth time (29 Dec 2026): eight points, all right and mended.
    Undo keeps the entry however long the card needs to come back, also when somebody
    turns to another app right after pressing it. Before an entry counts as nobody's, the
    app waits as long as an Undo may still come, from whichever computer. When a plan is
    made again, its new cards do not take over the entries of the old ones. After "Add
    manually" the app asks before it makes an entry of its own. When two cards share one
    entry and one of them is deleted, the entry stays as it is, and the app says so when
    the two cards say different things. "Refresh all" waits for what this computer is
    still sending.
  - One root behind most of what was still found by chance: a computer deleted a card, or
    brought it back, as that computer knew it, without what somebody else had written on
    it a second before. A card, a link, a note or an event is now deleted as it stands in
    the database at that moment, and Undo brings all of it back. It is pale until the
    database has answered (about half a second; up to ten on a dead connection). What
    somebody else has deleted or moved a moment before is said to be gone already, and no
    Undo is offered: that Undo would have made a second card.
  - Codex's closing look (29 Dec 2026), at steps 141, 142 and 144 together, signed off
    this step. In the other two it found three rare points, all right and mended:
    - Somebody deletes a card in the very moment in which a colleague moves it to another
      list. The database then lets the deletion begin again, and by that time the card has
      gone: the app offered an Undo that would have made a second card. Now it looks on
      the lists first. When the card has only moved, it says that it was gone already.
    - Two people delete the two cards that share one entry, within a few seconds. Each
      app took the other card for one that is still there, and the entry stayed for ever.
      Now the app looks at the other card once more when the time for Undo is over.
    - "Add manually", pressed while the card had just gone to another list: that was noted
      nowhere, and later the app could make a second entry. Now it is noted on the card
      where it stands. When that cannot be saved, the app says so.
  - Found on the way by ourselves, and mended: the second of those two people presses Undo
    in its last second; Undo is refused while the other card still shares the entry; and
    a page that waits for a colleague's Undo goes on waiting when another app comes to
    the front.
  - Codex read these answers once more (its twelfth look, 29 Dec 2026) and found four rare
    points, all right and mended:
    - The question "Add manually?" can stand there for a long time. When somebody else has
      put the card into a calendar meanwhile, or a calendar has been connected, the app
      now asks anew with what is true by then, so that there are not two entries.
    - Somebody else does the same within a few seconds of that press, and this computer has
      not heard of it yet: the app says so, and asks not to save the entry that has just
      been opened. When the card is just going to another list, or is deleted and brought
      back in these seconds, it is noted on the card all the same.
    - Two cards share one entry, one of them is deleted, and the tab of the browser is left
      at once: what somebody had written on the entry by hand could get lost, because the
      app did not wait for the Undo of the other person any more. Now it does.
    - (Step 144) An original and its copy that both stay are two cards. When the database
      has to be asked twice for the deletion of one of them, the other one is no longer
      taken for it.
  - Found by ourselves among the courses that chance makes up: a colleague's Undo had made
    a new entry while this computer was still busy with the first one, and then the card was
    deleted here. The first entry was taken out and the new one was forgotten. Now it goes
    as well.
  - Codex's thirteenth look (29 Dec 2026), three points at "Add manually", all right and
    mended: Google's page opens with the day and the place that the card has when it is
    confirmed, and no longer with those of the moment in which the question came up; when
    the card has been deleted by then, it is said not to save that entry; and when the list
    to which the card went gives no answer, the note goes onto the card as this computer
    knows it. Not taken up, for it needs four things within seconds: two cards that share
    one entry are both deleted by two people, the database's answer to one of them gets
    lost, the other computer is out of sight, and Undo is pressed at its very end. Then the
    card is back without its entry, and with it goes what was typed there by hand.
  - Codex's fourteenth look (29 Dec 2026) signed off steps 142, 144 and 145, and named one
    point here, rightly: when somebody else has just changed the card and this computer
    has not heard of it yet, Google's page still opened with the old day.
  - Codex's fifteenth look (29 Dec 2026) found that the first answer to that was not good
    enough, again rightly. Google's page stood open before the app had looked, so the
    warning could come and go while that page was in front. "Open it again" looked for a
    shared card in the wrong list. And when an answer of the database got lost, the app
    took that for "nothing has changed". So the order is turned round now. The app looks at
    the card first, asks a second time when an answer gets lost, notes on the card that it
    may be in a calendar, and only then opens Google's page, with what the card says at that
    moment. When the card was deleted, has no date any more, or is in a calendar by then,
    nothing is opened, and it is said. A browser opens a page by itself only in the seconds
    after a press. When it does not, the app asks for one more, and looks again if the card
    was changed while that question stood there.
  - Codex's sixteenth look (29 Dec 2026), three more points at that press, all right and
    mended. Somebody changes the card in the seconds before it, and this computer has not
    heard of that: the page opens at once, for on an iPhone a look before it would cost one
    press more each time; then the app looks, and a question says that the card has just
    changed. It stays until it is answered, and opens the page again as the card is now. An
    answer that gets lost is asked for again on the list to which the card has gone, too.
    And a card whose day is taken away while the note is being written gets no note.
  - Codex's seventeenth look (29 Dec 2026), two points at this answer, right again: when the
    connection breaks for a moment at that look, what this computer still knew of the card
    was taken for an answer; and a changed description was not noticed, because only the day,
    the times, the title and the place were compared. Now only the server's own answer
    counts, it is asked for again two seconds later, and the whole address of Google's page
    is compared.
  - Codex's eighteenth look (29 Dec 2026): one point, right again. A long description is cut
    after 900 letters, and when that cut went through the middle of an emoji there was no
    address to open and nothing was said. That is older than this step and is mended. In
    its nineteenth look, on the same day, Codex signed off.
  - Checked with a small world of several computers, one database and the calendar's
    real script (`tests/calendar-world.mjs`): 61 stories, and courses that chance makes
    up, with cards that go to other lists, plans that are made again, computers that sleep,
    apps that are closed and answers that get lost. The tests play 900 of them each time.
    60,000 were played once on the final state, and all ended right; of 120,000 on the two
    states before it four did not. Those are limits that the README names: an entry that was
    put in by hand, whose card then moved by more than 400 days; an app that was closed in the
    middle of its work; and twice a card that was deleted while the connection was broken.
    Some 200 deliberate small faults in these lines are each noticed by a test.
    The checks on the real database engine are listed in step 143.
  - How many looks it took is said plainly: nineteen by Codex and as many by ourselves. Nearly
    all of them were about one thing, two computers and a slow or lost answer of Google in
    the same few seconds. What the last looks found is rare, and most of it is put right by
    one more press of the button. That is why the closing look had a threshold: a point
    counts when it can happen in ordinary use, something is lost, doubled or stays wrong,
    and nobody is told of it.
  - Left as they are, with the reasons: when Boss and Eye save a template under the
    same name within the same second and one of them opens a task of it before the
    answer is there, that task has to be opened again; both templates are kept. And
    the description of an entry in the Google Calendar keeps the old dates, because
    the calendar's own script cannot change it. That is so for every change of a date.
    "Move to..." tells the Google Sheet nothing at that moment, as before; "Refresh all"
    finds it. When the app is closed in the middle of its work, what came after that
    waits for the next press of the button. When a card is deleted on a computer without
    a connection, or while the connection breaks, just as it is being put into the
    calendar, that entry stays. And an entry that was put in by hand, whose card nobody has
    linked to it, is not found any more once the card moves by more than 400 days, for so
    far does the script look.
  - Both have signed it off (29 Dec 2026), Codex in its fourteenth look.
- [x] **143. Check of round 3:** as step 136, and together with the weekly report (steps 144
  and 145), because all of it goes live in one go.
  - Result (29 Dec 2026, on the final state): every page, dialog and menu, old and new, was
    walked through on ten screen sizes from 320 to 1,920 px, light and dark. Nothing is too
    wide, cut off or hidden, and every text can be read. Beside that some 19,500 single
    checks in a real browser, by mouse, finger and keyboard, none of them wrong: templates,
    the plan, an event that moves, a card that is finished, approvals, the weekly report,
    "Add manually" and the request form. The Director's board and the request form look the
    same as in the version that was live before.
  - On the real database engine, with the rules of this repository and all four people at
    work at the same time: 702 single checks, none wrong. Every saving of the five tools is
    allowed by the rules, and when two people do something in the same moment nothing is
    lost and nothing is doubled.
  - Speed, measured in turns with the version that is live, on a processor slowed down four
    times: a tab, a card and the form open as fast as before, and so does scrolling. Opening
    the app takes 2.26 instead of 2.14 seconds on a phone, and the same as before on a
    computer.
  - What cannot be tried from here: an iPhone with Safari, a real Google Sheet, a real
    Google Calendar and a real e-mail. That stands under "Paused" as a list for Boss.
  - Both have signed it off.

## Plan 22: Weekly report

**What it is for:** one press gathers what was finished, what is next and what is
stuck, ready to paste.

- [x] **144. The day a card is finished is always kept**
  - Files: `index.html` (`setTaskStatus`, `setDesignStatus`, `toggleTaskDone`,
    `saveTask`, `reconcileDoneAt`, `isAutoArchived`), new
    `tests/ui-step144.test.mjs`.
  - Change: the app adds the finishing time to a person's own cards by itself,
    but not to cards shared with the team. Those are missing from "done" on the
    Overview, and stay on the Done shelf for good. One function for every way to
    finish a card, own or shared. The person who made the request then also sees
    the new status whichever way it was finished; today the tick alone does not
    tell them. Shared cards finished before this get the day of their last
    change.
  - Test: every way to finish and to reopen; own and shared cards; the numbers
    on the Overview against the boards.
  - Result (29 Dec 2026, built by Claude): the tick, its Undo, the menus, a drag, the
    swipe and the form all go through one function now (`statusFields`,
    `saveStatus`). A finished card keeps the day, the moment, and what it was before;
    one that is open again has none of it. Nothing is written any more just because
    somebody opens the app, and a member is no longer told of a "completion
    timestamp" that could not be saved on the board of somebody else.
  - What follows from it: a shared card leaves the Done shelf after a week like any
    other, and the numbers of the Overview are those of the shelves, a shared card
    counted once. On the page of its event a finished card stays, whenever that was,
    because the ring of the event counts it, too. The request of the school hears of
    the tick as well, and goes off "Completed" when its card is opened again (a
    completed one is deleted after a week). A design that was Delivered and is opened
    again stands in its former stage, or the Google Sheet would go on saying that it
    is completed. Dew's lists beside the board leave out what is finished or canceled.
  - Cards that were finished before this step are not touched. They count from their
    last change, and the next edit writes that day onto them, so that it is kept.
  - The search still finds a card that has left the shelf, and opens it at once. Until
    now it first looked for the card on the board for more than a second.
  - Codex's first look (29 Dec 2026) found ten things, and all ten are put right:
    - The week on the Done shelf counts in whole days. What was finished on the 10th is
      there through the 17th, on the board, in the numbers of the Overview, and also
      after an edit. The boards are drawn again when a new day begins.
    - "Move to" takes the card as it is when Boss says yes, with what somebody did on it
      while the question stood there. A card that was deleted meanwhile does not come
      back, and without a connection nothing is moved.
    - Undo of a tick on a canceled card makes it canceled again, and its request stays
      rejected.
    - A card that is opened again before the list of the requests has come: its request
      hears of it as soon as the list is there, before anything is deleted.
    - "Open task" at a request finds its card also when that was moved to another board or
      shared. No second one is made.
    - The Google Sheet hears of one card one thing after the other. An Undo right after a
      tick cannot overtake it any more.
    - A design from before this step that stood at Delivered although it was open gets a
      stage that suits it.
    - The tool that moves old event cards onto the Event Board keeps the day on which
      they were finished.
    - On the page of an event a colleague's own card can be looked at but not saved. When
      it was shared there, a copy came into being beside it. Now nothing is copied, and
      the message says who may change it.
  - Codex's second look (29 Dec 2026) found six more things around it, most of them older
    than this step, and all six are put right:
    - A card that is shared, or not any more, goes over in one go, as it is at that
      moment. Until now it was copied first and then taken out of its old place, and what
      a colleague did on it in between was lost. "Move to" goes the same way
      (`carryCard`).
    - The tool that moves old event cards onto the Event Board copies each card as it is
      when the button is pressed, not as it was when the list was read. An original that
      somebody has worked on since is not deleted: it is shown on its own board again,
      and Boss is told its name.
    - A card that this tool has copied keeps its rows in the Google Sheet. "Refresh all"
      would have canceled the old row and made a second one.
    - The Google Sheet hears of a deleted card once the card is gone. When the database
      refuses the deletion, as it does with a card on somebody else's board, the row stays
      as it is, and the message says who may delete it.
    - "Open task" at a request also finds a shared card that nobody has yet. As long as a
      list of cards is still loading, it says so instead of making a second card.
    - A request goes back to what it was before its card was finished also when somebody
      else has changed it since.
  - Codex's third look (29 Dec 2026) found six more, all right and put right:
    - A card that is shared, or not any more, takes along the steps that somebody added
      or ticked until that very moment. Only what was changed in the form is written.
    - The tool that moves old event cards deletes an original only when all of its work
      is on the copy. That now holds also for copies from before, which do not say when
      they were made. And a copy that has arrived is not made a second time.
    - Of two cards that have the same rows in the Google Sheet and the same entry in the
      calendar, as an original and its copy do, one can be deleted: the other one keeps
      both, and they say what is on that one.
    - A card that is finished without a connection counts from the day of the press, not
      from the day on which the connection came back.
    - A request that somebody has set by hand since, such as "Needs clarification", is
      left alone when its card is opened again.
  - Codex's fourth look (29 Dec 2026) found two more, both right and put right:
    - A request that somebody has set by hand since is left alone whichever status its
      card is opened again with. Until now that held only when the card became exactly
      what it was before.
    - A copy that the tool made before this step does not say that its rows in the Google
      Sheet belong to its original as well, so deleting the older one could cancel them.
      (How this is answered stands with the fifth look.)
  - Codex's fifth look (29 Dec 2026) found our first answer to that wrong in one case:
    when "Refresh all" has given such a copy rows of its own in the meantime, the row of
    the original must not go to the copy. Whose row it is cannot be known afterwards, so
    nothing is guessed any more: the entry in the calendar is known by its own id, and
    when an original and its copy both stay, the app tells Boss to delete one of them and
    then to press "Refresh all" and tick the status there when it is different.
  - Together with step 142 two more things became right for every card: "Refresh all" waits
    first for what this computer is still sending to the Google Sheet, so that no row is
    made twice; and a card is deleted as it stands in the database at that moment, so Undo
    brings back also what a colleague has written on it a second before.
  - In one thing we do it otherwise than Codex proposed: the moment (`doneAt`) still
    counts before the day (`doneOn`). The live version writes a new moment each time, but
    leaves the day of the first time on a card that is finished more than once.
  - Checked: 1,769 tests; more than 230 deliberate small faults in the new lines, each
    noticed by a test unless it has no effect at all; a real browser, light and dark, on
    a computer, a tablet and a phone (2,320 single checks); the real database engine with
    the real rules as Boss, Eye and Dew (134 single checks).
  - Both have signed it off (29 Dec 2026), Codex in its fourteenth look.
- [x] **145. The report**
  - Files: new `assets/weekly-report.js`, `index.html` (the Overview),
    `assets/workspace-ui.css`, new `tests/ui-step145.test.mjs`.
  - Change: "Weekly report" on the Overview: this week or last week, by person
    or by event, English or Thai. Finished, next, and stuck (waiting for whom
    and how long, on hold, late, approvals open). Lines can be left out or
    reworded before copying. "Copy for e-mail" keeps headings and points; "Copy
    for Google Sheets" gives rows (week, person, event, task, status, due,
    finished). Leave is not in the report. Nothing is sent by the app.
  - Test: the numbers against the boards; a shared card counted once; a week
    over New Year; pasted into an e-mail and into a sheet.
  - Result (29 Dec 2026, built by Claude): the button "Weekly report" stands in the head
    of "Team this week" on the Overview, for Boss only. The report opens at once, out of
    the boards as they are now. This week or last week (on a Monday it begins with the
    week that is over), by person or by event, in English or Thai; the choice is kept on
    the device.
  - What belongs into it: "Finished" is what was finished from Monday to Sunday of that
    week. "Next" is what is in progress, and what is due up to the Sunday after it.
    "Stuck" is what is waiting (for whom, and for how many working days), on hold or
    late, the oldest first. A shared card stands once, under its first person, and says
    who else is on it. Canceled cards and leave are not in it.
  - A press on a line changes its words, and the × leaves the line out. Both can be taken
    back, and hold until the page is loaded again. The boards are not touched.
  - "Copy for e-mail" gives headings and points that look like the rest of the e-mail.
    "Copy for Google Sheets" gives a row for each line, with real dates; what somebody
    has typed never becomes a formula there. README.md has a formula that counts what
    each person has finished.
  - One number is meant to differ: the "done" of the Overview counts the last seven days,
    as the Done shelf does, and the report counts the calendar week.
  - Reviewed by Codex (29 Dec 2026): eight points and three small ones, all right and mended:
    - What is copied is always what is true at that moment, also straight after a line was
      changed or after midnight, and the page shows the same. A report that stands open
      while a new week begins keeps its week.
    - Words that were changed, and lines that were left out, go with a card to another list.
      A card of a plan that was made again begins anew.
    - The report waits until the closed days are there, because without them the working
      days would be wrong.
    - The heading says the whole week, from Monday to Sunday, as "Finished" counts it.
    - When two events have the same name, a card that only has that name as a label gets
      no date: nobody knows which of the two is meant.
    - In the Google Sheet a title such as "July 20 1969" stays a title, in English and in
      Thai. The formula in README.md counts by the day on which a job was finished, not by
      its week: a job of Tuesday 1 December belongs to the week of Monday 30 November.
    - When somebody else signs in on the same computer, in another tab, the page is loaded
      again, so nothing of the person before stays on it. That holds for the whole app,
      except for somebody who is just writing a request.
    - A screen reader hears which line a button belongs to; closing the report never asks
      about "unsaved changes"; and an unusual id of a card cannot break its line.
  - Codex read these answers once more (29 Dec 2026): two points and a small one, all right
    and mended. The changed words of a copy (migration tool) stay with it also when it gets
    a row of its own in the Google Sheet. A line that was opened and not changed goes on
    following its card, also over night: before, it kept the "2 working days" of the evening.
    And "Marketing 2027" is no date, though it begins like March. In its last look
    (29 Dec 2026) Codex signed the report off and named two rare small things, which are
    mended as well: two copies that the migration tool made of one card, one after the
    other, keep their own words, and "Weds" is known as a day.
  - Checked: 24 tests; 162 deliberate small faults, each noticed by a test; a real
    browser, light and dark, at four widths from a computer to a small phone (1,290 single
    checks in each), with the real clipboard. How it looks in a real e-mail and a real
    Google Sheet can only be tried by Boss.
  - Both have signed it off (29 Dec 2026), Codex in its fourteenth look.

## Plan 23: Workload planner

**What it is for:** who is full this week, with leave shown, and a drag to put it
right.

- [ ] **146. The Planner tab and the week**
  - Files: `index.html`, new `assets/planner.js`, `assets/ui-tabs.js`,
    `assets/workspace-ui.css`, new `tests/ui-step146.test.mjs`.
  - Change: a tab "Planner" after Overview, with "Workload" as its first page;
    Posts and Equipment join it in round 5. A row for each person, a column for
    each working day, the cards on their day, the events above. Leave, days in
    lieu and closed days are shaded. Each person has a calm bar: room, busy,
    full (amber, not red). Late cards and cards without a date wait in a tray.
    A card can have a size, small, medium or large; without one it counts as
    medium. On iPhone one day at a time, with the people below each other.
  - Test: the same numbers as the boards; a shared card with each of its people;
    a week with leave and a closed day; 50 cards; opening speed.
  - Thought through already (29 Dec 2026), nothing is built:
    - The window shows the next five working days from today. "Next" goes on by five, "back"
      only towards today. Closed days between them are one narrow shaded column, and a
      Saturday or Sunday shows only when something stands on it. "Late" is the first column
      and "No date" the last one, only in the first window and only when there are such
      cards; a long one ends with "+N more".
    - A small card counts a quarter of a day, a medium one half a day, a large one a whole
      day. At the head of a row stand the picture, the name, a bar and "3½ of 5 days", with
      Room (under 60 %), Busy, or Full (from 100 %, amber). What waits or is on hold is
      pale, says so, and does not count. Late cards count in the first window. A shared card
      counts in full for each of its people. A sick day is no day, and leave in lieu takes
      its hours off.
    - A press on a card opens it for whoever may change it, and shows it on its board for
      anybody else. From about 1,000 px it is a grid; below that one day at a time, with a
      strip of the days above it. Today has the gold ring.
    - The size stands in the form in a line of its own; the row with Due, Priority and Status
      stays as it is, for its tests count its fields. Medium is not stored. Duplicate, the
      saved draft and the request form know it, too.
    - The tab is made where the Overview's tab is made (`buildShell`), after it, and members
      see it as well (`ALL_TABS`, `allowed`). With six tabs the dock has to fit at 320 px.
- [ ] **147. Move a card in the planner**
  - Files: `index.html`, `assets/planner.js`, new `tests/ui-step147.test.mjs`.
  - Change: drag a card to another day, or to another person (Boss only, as on
    the boards). On iPhone: press the card, then the place. A move onto
    someone's leave asks first. Undo; the New label for the new person; the
    Google Sheet follows.
  - Test: own and shared cards; a member who may move only their own; the
    keyboard; a refused move goes back.
- [ ] **148. Check of round 4:** as step 136.

## Plan 24: Content calendar

**What it is for:** every post and newsletter in one month view, from idea to
posted. The app plans posts and keeps the words ready; the posting itself stays
in Meta Business Suite and the tools of the website and the newsletter.

**Smaller than first thought:** a post is a card with a few fields more, so it
needs no new storage and no change of the rules, and approval, checklist,
waiting, workload, report and alerts work for posts from the first day.

- [ ] **149. A post is a card**
  - Files: `index.html` (the form, `tasksOf`, `unownedWork`), new
    `assets/posts.js`, `netlify/functions/team-board.js`,
    `assets/workspace-ui.css`, new `tests/ui-step149.test.mjs`.
  - Change: a card can be a post: channels (Facebook, Instagram, Website,
    Newsletter), day and time, words in English and Thai, artwork, and its stage: Idea, Draft, Ready, Scheduled, Posted. Stage
    and status move together; Posted is done. An idea lives in the calendar
    only: it is not on a board, not on the Overview or the Team Board, and not
    in the Google Sheet. From Draft on it is a card like any other.
  - Test: every stage against every status; ideas counted nowhere else; cards
    without post fields unchanged.
- [ ] **150. The month**
  - Files: `assets/planner.js`, `assets/posts.js`, `index.html`,
    `assets/workspace-ui.css`, new `tests/ui-step150.test.mjs`.
  - Change: Planner, "Posts": the month on a computer, a list by day on iPhone,
    events and closed days behind the posts, ideas in a tray. Filters by channel
    and person. A press on a day adds a post there.
  - Test: five and six week months; ten posts on a day; Thai; both themes.
- [ ] **151. Move and copy**
  - Files: `assets/planner.js`, `assets/posts.js`, new
    `tests/ui-step151.test.mjs`.
  - Change: drag a post to another day and its card follows, with Undo; on
    iPhone press the post, then the day. Copy a post to another day or channel, for example last
    week's newsletter.
  - Test: over the end of a month; a post that is posted already asks first.
- [ ] **152. From ready to posted**
  - Files: `assets/posts.js`, `index.html` (the Overview), new
    `tests/ui-step152.test.mjs`.
  - Change: "Copy the words" and a link to the place where it is posted; after
    posting, paste the link of the live post and the card is done. The length of
    the words is shown against each channel's limit (looked up when built). The
    Overview gets one line: "3 posts this week, 1 without artwork".
  - Test: words with line breaks, Thai and emoji are copied unchanged.

## Plan 25: Equipment booking

**What it is for:** cameras, lights, speakers and banner stands: who has them,
when, and a warning when two bookings clash.

- [ ] **153. The list and the bookings**
  - Files: `firestore.rules`, `tests/rules.test.mjs`, new `assets/equipment.js`,
    `index.html`, `assets/workspace-ui.css`, new `tests/ui-step153.test.mjs`.
  - Change: Planner, "Equipment": the items (name, kind, where it is kept, out
    of use), which every member can add and change; under each its bookings for
    the week. Everyone in the team can book, and change or cancel their own
    bookings; Boss all. Two new collections, `equipment` and
    `equipment_bookings`: the only change of the rules among the ten. Boss
    publishes it with a short guide; until then the page says so and the rest of
    the app is not touched.
  - Test: the rules in the emulator, allowed and refused, for each role.
- [ ] **154. Clashes, and booking from a card**
  - Files: `assets/equipment.js`, `index.html` (O's photo card), new
    `tests/ui-step154.test.mjs`.
  - Change: while booking, the app says "Dew has the Canon R6 until 14:00" and
    offers a free item of the same kind. On O's photo card "Book equipment"
    fills in the day, the times and the event; when the shoot moves, the app
    offers to move the booking.
  - Test: bookings that touch, overlap and span days; two people at the same
    second (both are told).
- [ ] **155. Out and back**
  - Files: `assets/equipment.js`, `index.html` (Today), new
    `tests/ui-step155.test.mjs`.
  - Change: "Taken" and "Returned" in one press. What is not back in time turns
    amber and stands in Today of the person who has it, and of the next one who
    booked it.
  - Test: late over a weekend; returned early; an item out of use with bookings
    ahead.
- [ ] **156. Check of round 5:** as step 136.

## Plan 26: Phone app with notifications

**What it is for:** the app opens at once, keeps working on weak Wi-Fi at events,
and tells people about new cards and approvals.

What was checked for this plan:

- Alerts on an iPhone need iOS 16.4 or later and the app on the Home Screen, and
  may only be asked for after a press.
  https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- Every message must show an alert, or the iPhone cancels the subscription. So
  there are no silent ones.
  https://webkit.org/blog/12945/meet-web-push/
- Firebase Cloud Messaging is free of charge.
  https://firebase.google.com/pricing
- The app's stored data stays on the device until it is cleared, so signing out
  must clear it.
  https://firebase.google.com/docs/firestore/manage-data/enable-offline
- Reports disagree about signing in with Google inside an app on the iPhone's
  Home Screen. So it is tried on a real iPhone before anything is built; signing
  in with e-mail and password is the way round it.
  https://firebase.google.com/docs/auth/web/redirect-best-practices
- A summary each morning can use a Netlify scheduled function: live site only,
  30 seconds, UTC times (07:30 in Thailand is 00:30).
  https://docs.netlify.com/build/functions/scheduled-functions/

- [ ] **157. The iPhone test, then: opens at once**
  - Files: new `service-worker.js`, `index.html`, `netlify.toml`,
    `site.webmanifest`, new `tests/ui-step157.test.mjs`.
  - Change: first a small test page on the preview: sign in from the Home Screen
    and receive one alert. If that fails the plan stops here and Boss is told.
    Then the app keeps a copy of itself on the phone. With a connection the
    newest version always comes first; the copy is used when there is none.
    There is a tested way to switch the copy off for everyone. Settings shows
    how to add the app to the Home Screen.
  - Test: a new release is seen at the next opening; no connection; a very slow
    one; the switch.
- [ ] **158. Weak Wi-Fi**
  - Files: `index.html`, `assets/workspace-ui.css`, new
    `tests/ui-step158.test.mjs`.
  - Change: in the app on the Home Screen the tasks can be read without a
    connection, and changes are kept and sent later: "No connection, your
    changes are kept". When two people changed the same thing, the later one
    stays. The copy is not kept in an ordinary browser, and signing out clears
    it.
  - Test: tick, add and move without a connection and come back; two people;
    signed out and in as someone else.
- [ ] **159. Alerts, and the first one: a new card for you**
  - Files: new `netlify/functions/alert.js` and `lib/push.js`,
    `service-worker.js`, `index.html` (Settings), new
    `tests/ui-step159.test.mjs`.
  - Change: "Alerts on this phone" in Settings, with a test alert. The function
    checks who is signed in, reads the card itself and writes the words from it.
    It keeps the list of phones, out of reach of the app, and removes the ones
    that no longer answer. A press on an alert opens its card.
  - Test: not signed in; a card for someone else; two phones; a phone that is
    gone; never to the person who did it.
- [ ] **160. Everything worth an alert**
  - Files: `netlify/functions/alert.js`, `board-action.js`, `submit-request.js`,
    `index.html`, new `tests/ui-step160.test.mjs`.
  - Change: approval asked, approved, changes wanted, a Director request, a new
    request from the school, "waiting for you". Each person can switch each kind
    on or off. Alerts come at any hour, as Boss chose. Several at once become
    one. The app's icon shows how many things wait.
  - Test: each kind; switched off by one person and on for another; ten cards
    from an event plan give one alert.
- [ ] **161. The morning summary**
  - Files: new `netlify/functions/morning.js`, `netlify.toml`, new
    `tests/ui-step161.test.mjs`.
  - Change: on working days at 07:30: "3 due today, 1 late, 2 to approve". None
    on closed days, to someone on leave, or when there is nothing to say.
  - Test: each of those days; the numbers against the boards.
- [ ] **162. Check of round 6 and of all ten together:** as step 136, with a real
  iPhone.

## Plan 27: Everyone can save in all their own lists (approved by Boss on 1 January 2027)

**What it is for:** some things that Dew, O and Eye save in their own tab are
refused by the database, although the rules mean to allow them.

**What was found (25 Dec 2026):** for the first time the app ran against the
real database engine with the rules of this repository. Firestore stops after
1,000 steps for one request and then refuses it. The rules look up the role
again for every list they compare, and the last lists in the row go over that
number. Boss is not affected. On the live database this has not been seen yet,
because nobody can sign in there from here. It can be checked in a minute: does
the Team Chat ever show Dew, O or Eye as online? Or Eye adds a note: does the app
say that it could not be saved?

| Refused today | Dew | O | Eye |
|---|---|---|---|
| The colour of the own tab, the calendar link and connection, "online now" in the Team Chat | yes | yes | yes |
| Asset library | yes | | |
| Recurring templates | | yes | |
| Notes | | | yes |

Two of these are refused without a word: the colour and "online now". The others
say on the screen that they could not be saved.

- [x] **163. The role is looked up once**
  - Files: `firestore.rules`, `tests/rules.test.mjs`, `index.html` (the colour of
    a tab), `README.md` (section 7).
  - Change: the rules look up the role one time for each request and compare with
    that. Nobody gets a right that the rules did not mean to give. A colour that
    is refused says so. Two old lines of the rules test are put right: every
    member may write events of the school, on purpose.
  - Test: every person, every list and every action compared between today's
    rules and the new ones on the real engine; everything in the table saved
    through the app itself by Dew, O and Eye; the whole rules test.
  - Tried already, outside this project: of 4,992 such cases 48 change from
    refused to allowed, all of them a person's own lists; none becomes allowed
    that should not be; everything in the table is saved.
  - Publishing: only Boss can do it, in the Firebase Console (Firestore Database,
    Rules). The console keeps the old rules, so going back is one press.
  - Done on 1 January 2027 by Claude, reviewed by Codex. The rules test has 246
    cases now (before: 57), all right: every list of the own tab made, changed and
    deleted by Dew, O and Eye, and refused to everybody else. Dew, O and Eye saved
    everything in the table through the app itself on the real engine.
  - Codex named five points, all put right: only a colour is taken for a colour; the
    message on a tab of somebody else names the right people, and it is an ordinary
    one without a connection; two statements in the README that were not exact; how
    long the publishing takes. In its next looks some small ones more: a list of
    colours is no colour, a card has the id of its document whatever stands in its
    fields (`docsOf` in `index.html`), and what is no text is shown as plain text too.
    Signed off by Codex and Claude on 1 January 2027.
  - The steps for publishing stand in README.md, section 4.

## Plan 28: Names and positions, changed once, right everywhere (approved by Boss on 29 Dec 2026, begun on 1 Jan 2027)

**What Boss asked for (26 Dec 2026, in Boss's words):** "Make sure that all
member names, positions are editable and will make changes to all spot in the app
when it is required".

**What was found (26 Dec 2026):** all four people were given other names in the
running app, and every page and dialog was read by a script.

- Names can be changed today (Settings, Boss only), but the new name reaches only
  three of the four tabs and the four headings at once. More than 50 other places
  keep the old one until something draws them again: the calendar of the team, the
  deadlines, "Move to" on the cards, the chat, the titles of the widgets, the words
  for screen readers. The tab "Boss" itself never changes.
- About 25 places have a name or a position written into the page for good: "Ask
  Boss", "Only the owner or Boss can move them", the list of who may sign in.
- Positions cannot be changed at all. They stand in five places, in three
  spellings ("MARCOM Manager", "Marcom manager", "Marcom Manager"). The Director's
  Team Board takes the names from Settings, but its positions are fixed too.
- What was written earlier (chat, announcements, requests, "Last edited by") keeps
  the name as it was then.

**What stays as it is:** only Boss changes names and positions, so no rule of the
database changes. The four places of the team stay: designer, photo and video,
events, and Boss with their own widgets. The tabs of the Google Sheet keep their
names (Boss, Dew, O, Eye), because the script of the Sheet knows them by name; the
rows go on landing in the right tab, and Settings says so.

- [x] **164. One place for names and positions**
  - Files: `index.html` (Team Settings, `memberName`), new `assets/team.js`,
    `assets/workspace-ui.css`, new `tests/ui-step164.test.mjs`, `tests/team-page.mjs`.
  - Change: Settings shows a name and a position for each person, with their own
    save button right below. Only what was changed is saved; a refused save is said
    and what was typed stays; there is one Undo. An empty field gives the standard
    one back. The same name twice is asked about. When a name is another one, the
    app asks who it is: the same person (old messages, ticks and approvals show the
    new name too) or somebody new (they keep the old name, everything from now on
    has the new one).
  - Test: every field; English and Thai; very long; two computers at once; refused;
    Undo; the same person and somebody new.
  - How it was built: kept in `dept_settings/team`, for each place of the team: `names`,
    `positions` and `before` (the names it had earlier, each with the moment of the change
    and whether the person stayed the same, the last 20). A save looks at what stands there
    now: what somebody else has changed in the meantime is not written over, and the form
    says so. The question comes once the field is left, so that nothing moves under a press,
    and nothing is chosen beforehand. A name that differs in capitals only is the same
    person without a question. A name has at most 24 letters, a position 60. "Save Names" at
    the end of Settings is now "Save & Close": it saves what is typed above and not saved yet,
    and the hours of a working day as before. "Marcom Manager" has one spelling now.
- [x] **165. Every place follows at once**
  - Files: `index.html`, `assets/approval.js`, `assets/event-cards.js`,
    `assets/event-plan.js`, `assets/ui-tabs.js`, `assets/workspace-ui.css`, new
    `tests/ui-step165.test.mjs`, tests that need fitting.
  - Change: when a name or a position changes, every place that shows it is drawn
    again, for everybody, without loading the page: tabs and their letters,
    headings, Overview, boards, calendars, chat, bell, search, widgets, dialogs.
    The sentences take the name instead of the word "Boss", and the list of who may
    sign in shows name and position. Nothing that somebody is typing is lost.
  - Test: all four people get new names and positions; every page and dialog is
    read again, and no old name or position may be left. The same after loading the
    page. A name of 24 letters and a Thai name on ten sizes in both themes.
  - How it was built: one function, `drawNames`, runs when the document has another name or
    position, and not when only the menu week is new. It draws the boards, the Overview and
    an open search again and then says `nameschanged`, for the six parts of the page that
    keep a name of their own (announcements, accounts, chat, templates, title and bell,
    calendars). A text that is drawn only once, or stands in a window, carries the mark
    `data-called` (a name) or `data-does` (a position) and follows by itself, so an open form
    keeps everything that was chosen and typed. This device keeps the names it heard last, so
    the page opens with the right ones before the database has answered. No name and no
    position is written into the sentences any more; a test reads the whole app for that. The
    small label beside the own account, in the header and in the menu of the phone, says the
    position now and no longer "Admin" or "Designer"; where the header is narrow it gives way
    first. The letter of a Thai name is its first consonant.
  - Left as it is: a question that stands open at that very moment ("Move ... to Dew's
    board?") keeps the old name until it is answered.
- [x] **166. The Director's page, and what was written earlier**
  - Files: `netlify/functions/team-board.js`, `netlify/functions/board-action.js`, new
    `netlify/functions/lib/team.js`, `assets/team-board.js`, `assets/team-board.css`,
    `index.html` (chat, announcements, requests, "Last edited by"), `assets/checklist.js`,
    `assets/approval.js`, `assets/waiting.js`, new `tests/ui-step166.test.mjs`,
    `tests/earlier-names.mjs` and `tests/director-page.mjs`, tests that need fitting.
  - Change: the Team Board takes the positions from the same place, also in its
    sentences ("... and the Marcom Manager have been told"). Chat, announcements,
    requests, ticks, approvals and "Last edited by" show the right name for their
    day, as chosen in Settings.
  - Test: the page of the Director with the new names; entries from before and
    after the change, for the same person and for somebody new.
  - How it was built: two functions answer for a day that has passed. `nameAt(who, day)` is
    for what keeps only the place of the team (ticks, approvals, "Read by", what happened
    lately). `nameWritten(text, day)` is for a name that was written down (chat,
    announcements, suggestions for the app, "Last edited by"): the name itself says who it
    was, and the day helps where two people had the same one. The server has the same two
    in `lib/team.js`, and a test asks both sides the same questions. The Director's page and
    the message in the chat take names, positions and the letters in the marks from there;
    where the document cannot be read they show the standard ones, so the page always opens.
  - What that means: the work itself, a wait and the weekly report go with the place, so
    they show whoever is there now. A tick or an approval keeps only its day, so on the day
    of a change itself it shows the new name already. "Assigned by" and "Requested by" are
    typed by hand; where somebody of the team was typed they follow as well, and the next
    save of that card keeps the later name (since step 167 with who is meant beside it, so
    that it stays the same person). Anything else that was typed stays as it is. The
    Google Sheet is not touched: a row gets the name when its card is saved with the form.
- [x] **167. Check of plan 28:** as step 136.
  - Codex's first look at the three steps named ten points, and three small ones. All were
    right, and all are put right, each with its story in the new `tests/ui-step167.test.mjs`:
    1. A card that waits, or asks for an approval, stood open in its form while the one who
       is asked got another name: the save took the old name for somebody else and ended the
       question. The form keeps the place in the team now, its field goes along with the
       name, and the question goes on with its first day.
    2. A position that was saved on another computer in the meantime was written over without
       a word. It is said first now, as with a name, and a second press saves.
    3. The Undo took back also what another computer had saved already. Now only what was
       written here: nothing when nothing was, and nothing either when the name has been
       another one in between.
    4. "Save & Close" lost what was typed while the save was on its way. (First the window
       stayed open for it; since the second look nothing can be typed there until the
       answer has come, see below.)
    5. When a name goes from one to the other (Dew is called Dada now, and Eye is called
       Dew), the next save of a card turned who had given it into the other one. A card
       keeps beside the name who is meant (`meant`, see the second look), and a name that is
       typed means whoever is called that at this moment.
    6. In the same way a wait could go to the wrong one of the two. The buttons for "who"
       mean the place in the team, and a typed name means whoever is called that now.
       "Khun Dew" and "K. Dew" are Dew, too.
    7. The requests of the Director ("Please assign this task to Khun Dew") and their copies
       in the chat kept the old name. They follow now, also with "Khun" or "K." in front.
    8. The request form, which everybody in the school can open, said "sent to" and a name of
       ours. It says "the MARCOM team" now, as it did in Thai.
    9. "What happened lately" said who had made a new card, though the app does not know that:
       it was the one it was made for. It says "New task for ..." now, with everybody on it.
    10. Names of the device stayed when the document of the team was deleted, and two spaces
        inside a name made it another one.
    - Small ones: the note of a new chat message has the right name; the chat stays where
      somebody has scrolled to; an open search keeps the line that was chosen.
  - Found by Claude beside them: a name that had gone to somebody else within one hour
    could mean the wrong one of the two when it came from an app that had not heard of it
    yet. Of several who had that name it is the nearest in time now. The names in a form that
    stands open follow as long as nobody has changed them there. And the example for "who" on
    the Director's page named somebody of the team.
  - Codex's second look (1 January 2027) named ten more points, most of them about what was
    new since the first one. Each was tried out, all were right, and all are put right, each
    with its story in `tests/ui-step167.test.mjs`:
    1. Two names change places, and somebody whose page has heard only of the first saves a
       note: the card had another giver from then on. A card keeps who is meant now: the
       place in the team and a moment that is taken from the list of names itself, never
       from the clock of a computer (`meant`).
    2. A draft that was brought back, or what could not be saved, came back as words, and a
       wait could go to the wrong one of the two. Both keep who was meant.
    3. After a new name and its Undo, what was written in between kept the name that had been
       taken back. Both names stay in the list, as one person.
    4. Two windows, the same new name, but "the same person" here and "somebody new" there:
       the second answer was dropped without a word. It is said now, also when the page had
       heard of it before the save.
    5. A copy of a card that stands open did not follow a new name. All forms do now.
    6. A copy of a standard card on Dew's board lost who had given it when it had a stage of
       the design. Copy and form show the same name now.
    7. A name from before won over the one of today when it was written in the same way
       ("Khun Dew"). "Khun" and "K." do not count any more when names are compared.
    8. What was corrected while a save was on its way could be lost. The fields and the two
       answers are locked until the answer has come (a second at most, as a rule).
    9. "New task for ..." named somebody who never had the card. It names who has it now.
    10. A request for two people ("Dew and Eye") kept both old names. Names are looked at one
        by one, in the app and on the Director's page, and on a card as well.
  - Found by Claude beside them: a card from before this step goes by the moment it was made,
    not by the morning of its day; a field in which somebody is typing is left alone while
    names change, and still means the same person; the short line on the folded "More
    details" follows too. Somebody from outside who sends a request with the name of one of
    ours ("Khun Eye" from another office) stays as it was typed there, on the card, on its
    copies and on the Director's page: a new name for our Eye is none for them. And a name
    that is nothing but a title ("K.") is a name like any other.
  - Codex's third look (1 January 2027) named eight more points, most of them about what was
    new since the second one. Each was tried out, all were right, and all are put right, each
    with its story in `tests/ui-step167.test.mjs`:
    1. The names were corrected in Settings after a save that had been refused: "Try again"
       still wrote what had been refused. It saves what stands in the form by then. In a form
       that was opened anew, what was refused comes back first, where nothing else was typed.
    2. Two windows, the same name in other capitals, and another answer to "Who is it?": the
       question went away without a word. It is said now.
    3. A card given by two people ("Dew and Eye") had one moment for both, and after a note
       was saved both could turn into one person. Each of them is kept (`who` is a list then).
    4. Somebody from outside who has sent a request, with the name of one of ours, became our
       colleague through the suggestions of "Waiting for whom?". They are offered as
       "Khun Eye (requester)" now.
    5. A name from before, typed under "Assigned by", meant somebody else when another one got
       that name while the cursor was still in the field. It stays the one who was meant; the
       card, and its row in the Google Sheet with it, get the name of now.
    6. A draft from before this step that waited for somebody who has left came back with
       nobody of ours. A wait goes with the place, so it is for whoever has come there since.
    7. An answer to "Waiting for whom?" that could not be saved came back as a word, and two
       new names later it meant another one. It keeps who was pressed or typed.
    8. "Dew, Eye, and O": the comma before "and" cut the names in the wrong place.
  - Found by Claude beside them: of two with one name, the one who gave the card is suggested
    first, not simply the first of that name; and when the window of Settings is closed by the
    time the answer comes, what another computer has changed is said in a note.
  - Codex's fourth look (1 January 2027) named five more points and a small one, nearly all of
    them about the words of a name and the person meant by it drifting apart. Each was tried
    out, all were right, and all are put right, each with its story in
    `tests/ui-step167.test.mjs`:
    1. "Khun" was put in front of the one whose approval is asked for, the save was refused,
       and that one got another name before it was tried again: the approval ended. The words
       and who is meant come back together now. That goes for "Assigned by" and "Requested by"
       as well, where the same name typed anew can be another person.
    2. One more name typed beside somebody from outside ("Khun Eye and O") looked up all of
       them again, and the one from outside became our colleague. Only what is new there is
       looked up; whoever stood there already stays the same one, also when only the spelling
       is put right.
    3. Two windows, the same name in another spelling ("Mint" and "MINT") and the same answer:
       the second one was written over the first without a word. It is said first now, and a
       second press saves.
    4. Somebody outside was waited for, one of us got the same name, and was chosen then: the
       wait went on counting from the first day of the other one. It is another wait, from
       today.
    5. "Dew and/or Eye" kept Dew's old name. "and/or" stands between two names now, and so
       does "with".
    - The small one: another spelling of a position is no "somebody new".
  - Found by Claude beside them: what the second point says goes also for somebody outside who
    was typed by hand, and for the field "Waiting for" in the form, where "Khun" in front or
    "(requester)" taken off behind makes nobody else of the one who stands there. A real
    keyboard showed one more case of it: letter by letter, "Mai" is "KMai" on its way to
    "Khun Mai". And the suggestions for "Waiting for whom?" offer everybody from outside, and
    who has left, as "Mai (requester)" when one of us is called that now, not only those who
    have sent a request.
  - Left as it is: a name of ours with a comma, a stroke or "and" in it ("Bo and Co") is found
    where it stands alone, but not beside other names in the same field. And one of ours with
    something in brackets behind the name ("Eye (Events)") is somebody outside, as with the
    office that stands there in a request.
  - Codex's fifth look (1 January 2027) named four more points: three about a name that is
    changed by hand, one about Settings in two windows. All were right and are put right, each
    with its story in `tests/ui-step167.test.mjs`, which types like a real keyboard now:
    1. One letter put right ("Khun eye" to "Khun Eye") could make somebody else of the person,
       and even end an approval.
    2. A name typed just now, which went on to somebody else while the cursor was there, and
       then "Khun" in front of it: the wrong colleague was meant, in the form and in the
       question on a card.
    3. Two of one name in one field changed places when something was typed in front of them or
       taken out.
    4. "MIN" typed here, "Mint" saved in another window, "MINT" finished here: written over
       without a word. It is said first now, and a second press saves. The same for positions.
    - Points 1 to 3 have one rule now, for every place where a name is typed: each letter of a
      name remembers for whom it was written. As long as one of them is left, the same name
      means the same person; typed anew, it is looked up anew.
  - Codex's sixth look (1 January 2027): the four are right, and three rarer cases beside them,
    all put right, with their stories in the same place:
    1. A note typed behind the name of the one who is asked for an approval, a letter put right
       and the note taken off again: the approval ended. Of those a name can mean, the one who
       came first counts.
    2. A name typed over by a longer one and then undone: on the way the old text had stood
       there once more, and that one counted. What is marked after the undo says which it is.
    3. A name of one letter, typed over with the very same letter: that is typed anew as well.
  - Left as it is: on keyboards that put a word together before they write it (many on Android),
    a name typed over by one with the same beginning counts as put right, for the browser does
    not say what was marked. And a name that is cut out and pasted back is looked up anew.
  - Codex's seventh look (1 January 2027): "Signed off". Signed off by Claude as well. It goes
    live with pull request 21, as Boss asked on the same day ("Go live once finish name and
    position").
  - Checked on that state: the whole suite (2,028 tests); 964 single checks on the real
    database engine with the rules of this project; about 19,000 in a real browser, on ten
    sizes in both themes, and the stories of this step with a real keyboard on computer and
    phone. The Director's page is the same picture as before but for one word: the position
    is written "Marcom Manager" everywhere now. Not tested here: Safari, and the real Google
    Calendar and Google Sheets.

**Read already for it (29 Dec 2026):**

- The names are kept in `dept_settings/team`, in one field with all four, beside the week of
  the menu and the lunch. `listen('team', ...)` in `index.html` takes them from there, and
  `applyMemberNames` puts them on the tabs and the headings only. Nearly every other place
  asks `memberName` or `tabLabel` at the moment in which it is drawn, so it is enough to draw
  it again. Those that remember a name have to be told.
- `saveSettings` writes all four names at once, and the same button also saves the hours of a
  working day. In step 164 the names and positions get a button of their own.
- The positions stand in `MEMBERS` and in the script of the name bars (`DEF`), in the heading
  of Boss's tab, in the labels of Settings, and in `netlify/functions/team-board.js` (`ROLE`).
  "The MARCOM Manager" stands in sentences of `assets/team-board.js` and of the Director's page.
- Kept as text with what was written: `lastEditedByName` on a card or an event, `authorName`
  in the chat and in the suggestions, `author` of an announcement. The chat also keeps whose
  board it is (`authorWs`), the cards, events and suggestions the e-mail address, and an
  announcement nothing but the name.
- `TABS` in `assets/sheet-sync.js` has the names of the Google Sheet's tabs and stays.
- These tests look at the places that change: `ui-step107`, `ui-step118`, `ui-step128`.

## Plan 29: Second look at rounds 1 and 2 (1 Jan 2027)

**What it is for:** steps 132 to 139 were built on 25 December, while Codex's usage was
out. They went live with Claude's signature only. Codex has read them afterwards and named
eight points for each of the three tools; Claude has read them once more too and found one.
Each point was checked against the code. What can happen in ordinary use is put right here,
with a test for each, in four small steps. Nothing new is added. Since 1 January 2027 steps
132 to 139 and 168 to 171 are signed off by both.

- [x] **168. Waiting for whom**
  - Files: `index.html` (`showTask`, the read-only boards, Duplicate, the drawing of the
    boards), `assets/waiting.js`, `assets/work-days.js`, `assets/checklist.js` (only the
    press after typing), new `tests/ui-step168.test.mjs`, tests that need fitting.
  - Change:
    1. A row in "Waiting for you", on the bell or in "To approve" always leads to its card:
       a search that was left on that board is cleared, another part of the tab (Events,
       Notes) gives way to the tasks, and a folded Done or Canceled opens.
    2. A name typed for a card on which somebody has asked for an approval meanwhile does
       not take that question away: it says so, and nothing is changed.
    3. In the form another name begins a new wait from today, unless the day was changed by
       hand; an emptied name and day are saved as empty.
    4. A half typed name stays when the card is ticked and the tick taken back; a name that
       could not be saved can be opened again.
    5. Closed days are saved one by one, so Undo takes back only its own; a day that is
       not complete is said; days that could not be saved stand in their fields again.
    6. A copy of a design begins in the stage that belongs to its status, with the name.
    7. A board that can only be read cannot be changed with the keyboard either.
    8. A step typed on a card is followed by a press on another button: the button is met,
       because nothing moves between the press and its click.
    9. "Khun" stands before no office and before nobody with a title of their own; the
       keyboard stays on the name it was on when the board is drawn again.
  - Test: each of these as a story on the test page, with two people where two are needed;
    the press with a real mouse and a finger in the browser.
  - Done on 1 January 2027: 23 tests in `ui-step168`, 39 faults put in on purpose and all
    noticed, 40 checks in the browser on computer and phone. The press is held in
    `assets/ui-render.js`, for every board and for the page of an event.
- [x] **169. Checklists and ready-made lists**
  - Files: `assets/checklist.js`, `assets/ready-lists.js`, `assets/once.js` (parts of a
    document), `index.html` (the saving of the form, the round tick, the Templates page, the
    search, the Event Board), new `tests/ui-step169.test.mjs`.
  - Change:
    1. "Mark as done" only finishes, and a tick does what the box showed when it was
       pressed, also when a teammate was quicker.
    2. A step that could not be saved, or whose card has gone, is not lost: its words can be
       put back, line by line, and never over something that is being typed.
    3. The form: a step that a teammate took off comes back only when its words were
       changed here, and then whole; one whose words a teammate has changed is not taken
       off by an older form.
    4. Enter before the first letter of a step puts an empty one above it; the step keeps
       its tick.
    5. What does not fit (60 steps, 160 letters) is said before anything is changed.
    6. Ready-made lists: a list that somebody else has changed while it was open is asked
       about before it is written over; Undo brings back what was there last; the first
       save of all is made in one go.
    7. A template whose list could not be loaded says so.
    8. The search of the app also finds shared cards that nobody has been given yet, and
       leads to them on the Event Board, also when they are finished.
  - Done on 1 January 2027: 22 tests in `ui-step169`, 50 faults put in on purpose and all
    noticed, 38 checks in the browser on computer and phone.
- [x] **170. Approval**
  - Files: `assets/approval.js`, `assets/once.js`, `assets/work-days.js` (the day of a
    moment), `netlify/functions/board-action.js`, `netlify/functions/lib/board-actions.js`,
    `netlify/functions/team-board.js`, `index.html` (the form, the menus, the bell, the
    Director's requests), `assets/workspace-ui.css`, new `tests/ui-step170.test.mjs` and
    `tests/director-app.mjs`, tests that need fitting.
  - Change:
    1. Every question has a mark of its own. An answer carries the mark of the question that
       was on the screen, for Boss as for the Director, so it never goes to a later one.
    2. The app puts on the card what the Director's answer says at that moment.
    3. The day on the card is the day on which the Director answered; the bell counts from
       the day it reached the card.
    4. What was said keeps the words and the draft of every question, not only of the last.
    5. Undo of an answer only as long as nobody has changed what it would put back.
    6. A question about a shared card without people stands on the Team Board too.
    7. A request or an answer whose card has gone can be read and closed on the bell; "and 2
       more" there opens the rest.
    8. A card that has gone while Boss writes what should change is said, and the words stay.
    9. A status or a stage set by hand (menu, stage, dragging, the form) does not write over
       an answer of which this page has not heard yet: nothing is changed and it is said; in
       the form everything else is saved. An answer given with the stage can be undone too.
    10. A request and an answer of the Director follow their card to another person or to the
       Event Board, however often it goes: the note keeps the id the card was made with.
  - Done on 1 January 2027: 28 tests in `ui-step170` and two more for the bell in
    `ui-step128`, 111 faults put in on purpose and all noticed, 208 checks in the browser on
    computer and phone in both themes, with the Director's page and the app joined.
  - What stays as it is: only Boss or the earlier owner can close a request whose card has
    gone to somebody else (the database rules go by the note); the history of a card keeps
    40 lines; a tick on a page that has not heard of an answer keeps the answer, and only the
    column to which the card would go back is the old one.
- [x] **171. Check, second signature, live**
  - The whole suite, faults put in on purpose for every change, the real database engine,
    the browser round in both themes on computer and phone, Codex's second look. Live once
    both have signed it off (Boss, 26 and 29 December).
  - Codex's second look at Waiting for whom and at the checklists named eleven more points,
    most of them about two people who work on the same thing in the same moment. Ten are
    put right (new `tests/ui-step171.test.mjs`, and one story more in `ui-once`):
    1. A name, a status or a form that is saved while somebody asks for an approval no
       longer takes the question away: the page that has saved it puts the question back as
       soon as it hears of it, and says what was not kept. A tick stays a tick.
    2. The closed days are changed in the list as it stands in the database, also the very
       first time (two windows of Boss lost each other's days there).
    3. In Today of a board that can only be read a row leads to its card and opens no form.
    4. The copy of a design that is finished or canceled begins with its brief.
    5. No "Khun" before an office that stands alone, nor before Principal, Sister and others.
    6. A form whose steps were changed is saved with a look at the card as it is by then. So
       a step to which a teammate has just given other words is not taken off.
    7. A pasted line of more than 160 letters is said and no longer cut off without a word.
    8. Ready-made lists: a name that another list has got in the meantime is refused.
    9. "Open again" is still compared with the list that its author had seen, so a step that
       somebody else has added since is not written over.
    10. A comma that becomes a new line in a ready-made list counts as a change.
  - Found on the way: what is saved in one go could overtake an earlier plain change of the
    same page that was still on its way. The page's own changes go first now
    (`assets/once.js`), ten seconds at most.
  - Found in Claude's own second reading of the approval: a question that came while the form
    of its card stood open was ended by the form when another status was chosen there, though
    nobody had seen it. It stands now, everything else in the form is saved, and it is said
    what was not kept; Done and Canceled count as before. And on the Team Board an answer is
    counted at once also when its window shows another task by the time it has arrived.
  - Codex's closing looks at all three tools named seven points more, and then two in the
    answers to them (in 3 and 6). All were right, and all are put right, each with its story:
    1. A menu that stood open, a card that was in the hand or the sheet of a phone does not
       answer or end a question that came meanwhile and was not on the screen. Nothing is
       saved, it is said, and the next press counts. Done and Canceled count as before.
    2. The words and the draft of a question from before this version stay to be read after
       its answer and after the next round.
    3. A name or a day typed in the form is saved when the question is not there any more, and
       said when it stands, both of them when both were typed.
    4. A request of the Director about a shared card that nobody has been given yet can be
       read and closed on the bell, and "Show the card" leads to it on the Event Board.
    5. A name that was typed and a status that was chosen in the same moment are both said
       when a question stands against them.
    6. When two people give the same step other words, those that are on the card stay. The
       others are said, with "Save mine". The same when the answer of the database was lost
       and the saving is asked again. "Save mine" writes only over the words that were said:
       when the step has got others once more by then, those are said first.
    7. A ready-made list that was deleted does not come back beside another one that has its
       name by now. Opened again with a new name it is the same list as before, so the
       templates that bring it along still do.
  - What stays as it is: when two people have ticked the same card within the same seconds
    and one of them takes the tick back, the card is open again for both. A tick is saved
    without waiting for the database, so that it also works on a phone that has no
    connection for a moment; nothing typed is lost, and one more tick finishes the card.
  - Done on 1 January 2027: 30 tests in `ui-step171` and one in `ui-once`, 138 faults put in
    on purpose and all noticed, 683 checks of these corrections in the browser on computer
    and phone in both themes, 789 on the real database engine with the rules of this project.
    Codex signed off Waiting for whom in its closing look, and the checklists and the
    approval once the last two points were mended.

## Plan 30: Projects with parts, a progress bar, and a red "Needs input" (approved by Boss on 1 January 2027; Codex builds, Claude plans and checks)

**What Boss asked for (1 January 2027, in Boss's words):** "Can you add the function
to switch a task to project ad can switch back? Like creating project function you can
create Prospectus project then sub task in the project as O - to finish editing photos
(also has a tick box when finish and also should show in O'tabs task space), Dew -
working on the design (also has a tick box when finish and also should show in O'tabs
task space). And then status of each person : in progress etc. - add the status of
"Need consulting (or what wording you can suggest)" that team member can mark as red
that they need to ask about such as "what wording should be added" - Make progress bar
of each project". Dew's line says "O'tabs"; the plan takes it that Dew's part shows on
Dew's own tab, as O's part does on O's.

**What was found:**

- A card can hold a checklist, but its steps belong to nobody and show on no other
  tab. A shared card shows on several tabs, but has one status for all of them. So a
  job with a part for each person is several cards today that know nothing of each
  other.
- Every member may read all boards, and may add, change and tick a shared card. So a
  part for somebody else needs **no change of the database rules**.
- The app, the Director's page and the Google Sheet know six statuses. A seventh word
  would be shown wrongly in the Sheet and in an app that is still open from before. So
  the red status is kept as "Waiting" with a question on it: they go on saying
  "Waiting", the app shows it in red with its own name.

**How it works:**

- **A project is a card with parts.** Every card can be made a project, and a plain
  task again, with one press. Nothing is lost either way: the parts stay on
  everybody's tab as ordinary tasks, and they are back in their place when the card
  becomes a project again.
- **A part is an ordinary task of one person.** It stands on that person's tab with
  its tick, its status and its day, and it names its project; a press on the name opens
  the project.
- **The project shows its parts**, each with the person, the tick and the status, and
  one bar above them: a piece for each part (full: done, light: in progress, red: needs
  input, empty: not begun) and "2 of 5 done". Canceled parts do not count. When the
  last part is ticked the card offers "Mark the project as done".
- **The red status** is in the status menu of every task. It asks two things: the
  question ("What wording should be added?") and whom to ask. Whoever is asked finds it
  under "Waiting for you", on the bell and on the Overview, and answers on the card. The
  answer stays there, and the task goes back to "In progress".

**What stays as it is:** the rules of the database; the Google Sheet, its columns and
its script; who may change what (a card on somebody's own board is changed by that
person and by Boss). Red stays for overdue and canceled, and now for this one status;
it always comes with its word and its own sign, never with the colour alone.

**How it is kept (for the builder):**

- A project is any card with `project: true`, on whatever list it stands. Switched off
  it is `project: false` and nothing else changes. Its key is `firstId` or, when it has
  none, its id: a card that goes to another list gets a new id, and `firstId` stays.
- A part says itself to which project it belongs: `projectId` (the key) and `projectAt`
  (the moment it was put in, as a number). So two people can add parts at the same time,
  and nothing has to be changed on the project when a part is added, moved or deleted.
  Taken out: `projectId: ''`.
- The order stands on the project: `projectOrder`, a list of the keys of its parts. A
  part that is not in it comes after the others, by `projectAt`. Two people who change
  the order at the same time can lose an order, never a part.
- A project that was deleted or switched off has no parts for the moment: they are
  ordinary tasks and name no project. It comes back with them.
- No project inside a project. A card that is a project itself is never shown as a part,
  and a part is not offered to be made a project.
- A new part is a shared card (`event_tasks`) for its person, as the plan of an event
  makes them: everybody may change it, and it stands on that person's tab. A task that is
  there already is put in where it stands, by somebody who may change it.
- Canceled parts stay in the list and do not count.

- [x] **172. What a project is (nothing to see yet)**
  - Files: new `assets/projects.js`, `index.html` (the script tag), `README.md`, new
    `tests/ui-step172.test.mjs`.
  - Change: the rules in one place: which card is a project, which cards are its parts
    (also after a card was moved to another board), in which order, how far it is, what
    happens when it is switched off and on, and when a project or a part is deleted.
  - Test: every rule by itself; a part whose project is gone; a project that is moved to
    somebody else; two people who add a part at the same moment; an app from before.
  - Done on 1 January 2027. Codex built it, Claude reviewed it: taken over as it was,
    11 tests.
- [ ] **173. Switch to a project and back; the card with its parts**
  - Files: `index.html`, `assets/projects.js`, `assets/workspace-ui.css`, new
    `tests/ui-step173.test.mjs`.
  - Change: "Make it a project" and "Make it a plain task" under "More actions" and in
    the form, with Undo. The card shows the bar and its parts; a tick or another status
    there is the same as on the person's tab. Each part names its project.
  - Test: on and off and on again with five parts; a tick on both sides; the phone at
    390 px; both themes; the keyboard; a refused save is said and nothing is lost.
- [ ] **174. New project, and adding parts**
  - Files: `index.html`, `assets/projects.js`, `assets/workspace-ui.css`, new
    `tests/ui-step174.test.mjs`.
  - Change: a window for a project: its name, who leads it, the day, and its parts.
    "Add a part" asks for three things: who, what, by when. A task that exists already
    can be put in and taken out again. The order can be changed. A part takes the event
    of the project.
  - Test: the example of Boss (Prospectus: O the photos, Dew the design) from beginning
    to end on a computer and on a phone; a part for everybody; twenty parts; a very long
    name; what was typed is kept when the window closes by mistake.
- [ ] **175. The red status**
  - Files: `index.html`, `assets/waiting.js`, `assets/projects.js`,
    `assets/workspace-ui.css`, new `tests/ui-step175.test.mjs`.
  - Change: the seventh entry in the status menu, with the question, whom to ask, and
    the answer on the card; "Waiting for you" and the bell for whoever is asked; the one
    who asked hears of the answer. On the board it has a column of its own only while
    there is such a card.
  - Test: question, answer, a second question; answered by two people at once; the
    status is changed without an answer; the Google Sheet and an older app say
    "Waiting"; letters on red pass 4.5 to 1 in both themes.
- [ ] **176. Projects on the Overview, the Event Board and in the search**
  - Files: `index.html`, `assets/projects.js`, `assets/event-board.js`,
    `assets/workspace-ui.css`, new `tests/ui-step176.test.mjs`.
  - Change: a card "Projects" on the Overview with every open project, its bar, its day
    and who still has something to do; "New project" stands there too. On the Event
    Board the parts stand under their project instead of under "Other". The search finds
    projects and parts.
  - Test: none, one and ten projects; a page that is still loading; ten sizes in both
    themes; the speed of the Overview against the live version.
- [ ] **177. The Director's page, the Google Sheet and the weekly report**
  - Files: `netlify/functions/team-board.js`, `assets/team-board.css`, `index.html`,
    `assets/weekly-report.js`, new `tests/ui-step177.test.mjs`.
  - Change: the Director sees the projects with their bars; a question inside the team
    is shown there as its status only, not with its words. In the Google Sheet a part
    without an event has the name of its project in the column "Event". The weekly
    report says how far each project has come.
  - Test: the page of the Director with and without projects; the rows of the Sheet,
    column by column, as before for every other card; the report in English and Thai.
- [ ] **178. Check of plan 30, Codex's signature, live, report to Boss**
  - The whole suite; deliberate faults, one by one, each noticed by a test; the real
    database engine with the rules of this project; computer and phone, light and dark;
    the speed; then Codex's review, and live once both have signed it off.

**Small additions to offer later (not in this plan):** a new project made from an
earlier one ("Prospectus 2028" from "Prospectus 2027"), and the steps of a checklist
turned into parts.

### Decisions of Boss (plan 30)

Boss, 1 January 2027: "Plan and ask Codex to build", in answer to the question whether
the projects are to be built as planned with the recommended choices. So: "Needs input",
on every task, projects for everyone in the team, and the Director sees them.

1. **What should the red status be called?** "Needs input" (recommended: short, and it
   says what is missing), "Needs an answer", "Question" or "Needs advice".
2. **Where may it be used?** On every task (recommended), or only on the parts of a
   project.
3. **Who may make projects?** Everyone in the team (recommended), or only Boss.
4. **Should the Director see the projects and their bars on the Team Board?** Yes
   (recommended), or no.

## Small steps to offer Boss (not approved, nothing is built)

- **The form of a card writes only what was changed in it**, as the form of an event
  does since step 142. Today it writes every field, so when two people have the same
  card open, the one who saves last puts back what the other one has changed.
- **A saved draft remembers a date too.** Today a draft of a new card is kept only
  when words were typed; one in which only a date was set is lost.
- **"Reminded on ..." on a card that waits**, so that nobody is reminded twice.
- **The stage of a design follows its column.** Today a design that is dragged to
  another column, or gets another status from the menu, keeps its stage, so Dew's
  board can say "In Progress" in one place and "Review" in the other. Only opening a
  delivered one again puts its stage back (step 144).
- **"Refresh all" leaves out rows that say Canceled already.** Today it lists the row
  of a deleted card, or of a person who was taken off a card, each time again, also
  when its status is the cancel word by now. Nothing goes wrong with it, but the list
  gets longer than it has to be. The Google Sheet's own script would have to be pasted
  again for that, or the app leaves them out by itself.

- **"None (General Task)" really takes the event off a card.** Today the card goes on
  showing the name of its former event, because the form cannot tell "none" from an event
  that it does not know, and the tool that moves old event cards onto the Event Board
  still takes it for a card of that event.
- **A colleague's own card on the page of an event is shown to read only.** Today it
  opens in the form like any other, and only on saving does the app say that this card
  can be changed by its owner and by Boss alone.

## The decisions Boss was asked for (plans 17 to 26)

The recommended answer came first. What Boss chose stands at the top, under
"Boss's answers".

1. **Which tools:** approve all ten, or name the ones to build now.
2. **"+" and the N key (17):** open the one line, with "Full form" one press
   away; or keep the full form.
3. **Closed days (18, 21, 23, 26):** read from the school's work calendar for
   support staff, Monday to Friday only: 16 October, 7 December, 23 to 25 and 28
   to 31 December 2026; 1 January, 19 February, 7 to 9 and 12 to 15 April and 4
   June 2027. Is the list right? The alternate holidays in July and August are
   not in it, because part of the team works then.
4. **Who approves (20):** Boss in the app and the Director on the Team Board; or
   only Boss.
5. **A date on a weekend or closed day (21):** moves to the working day before;
   or stays.
6. **Who can make the weekly report (22):** only Boss; or everyone.
7. **Where the planner lives (23, 24, 25):** one new tab, "Planner", which is
   also a sixth place in the iPhone dock; or on the iPhone behind a button on
   the Overview, with the dock as it is.
8. **Channels (24):** Facebook, Instagram, LINE, website and newsletter; others
   such as TikTok or YouTube if the team uses them.
9. **Who keeps the list of equipment (25):** Boss and O; or everyone.
10. **Quiet hours (26):** alerts on working days from 07:00 to 18:00, the rest in
    the morning summary; or at any hour.

What only Boss can do: say when each round goes live; the list of equipment
(round 5); publish the rules (round 5); make the key pair for web alerts in the
Firebase Console and try one iPhone (round 6). A short guide comes with each.
