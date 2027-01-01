/* Step 141: "Make the plan" turns a template into cards with real dates, all in one go, with one Undo. The Templates page,
   event-plan.js and the event functions run here on a small page (board-page.mjs). Today is Thursday 17 December 2026; the
   school is closed from 23 December until 1 January. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, people, plain } from './board-page.mjs';
import { eventPage as eventsPage } from './event-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 141: the plan of an event')).split(/\/\* Step 14[2-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const same = (a, b, what) => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & \'co\'';
const MAIN = 'sop_templates/main', LISTS = 'sop_templates/lists';

const t = (id, more) => ({ id, title: 'Task ' + id, ...more });
const ev = (id, name, date, more) => ({ id, name, date, ...more });
const termsOf = (...tasks) => [{ id: 't1', name: 'Term 1', events: [{ id: 'e1', name: 'Sports Day', tasks }, { id: 'e2', name: 'Fair', tasks: [] }] }, { id: 't2', name: 'Term 2', events: [{ id: 'e3', name: 'Book Week', tasks: [t('k')] }] }];
const FEB = ev('ev', 'Sports Day', '2027-02-15', { color: '#d6336c' }); /* a Monday, in 60 days */

/* The page with its templates, events and shared cards. The database takes everything at once; the page hears of it when the
   test says so (hear). h.went: which event's run-up was shown; h.sheet: what the Google Sheet was told; h.sent: what
   sheetSyncMany gave back. */
function page({ tasks = [t('a')], terms = termsOf(...tasks), events = [FEB], cards = [], ...options } = {}) {
  const docs = Object.fromEntries(events.map(({ id, ...data }) => ['school_events/' + id, data]));
  const h = boardPage({ templates: true, ...options, docs: { [MAIN]: { terms }, ...docs, ...options.docs } }), c = h.c;
  Object.assign(h, { events: plain(events), went: [], sheet: [], closes: [], stays: [], rows: null });
  Object.defineProperty(c, 'schoolEvents', { get: () => h.events });
  Object.assign(c, { teamEvents: () => h.events, eventRefById: id => h.events.some(e => e.id === id) ? c.db.collection('school_events') : null, evwsPlanned: (...where) => h.went.push(where.join()),
    stampEdit: () => ({ lastEditedAt: 'now', lastEditedBy: c.meEmail() }), sheetSyncMany: list => { h.sheet.push(['add', plain(list.map(({ who, id, task }) => ({ who, id, topic: task.topic, src: task.__src })))]); return h.sent = Promise.resolve(list); },
    sheetCancelMany: (sent, ids) => { same(sent, h.sent, 'the rows of this plan'); h.sheet.push(['cancel', plain(ids)]); return Promise.resolve(); } });
  c.MarcomDialogs.requestClose = (id, title, close, stay) => { if (!h.dirty) return close(); h.asked.push(title); h.closes.push(close); h.stays.push(stay); };
  vm.runInContext(read('assets/event-board.js') + between('function evDays(', 'function evShowAll(') + between('function evOkClr(', 'const EV_TEXT_COLORS'), c);
  for (const { id, assignees, status = 'pending', ...more } of cards) h.share(id, status, assignees || [], more);
  return h;
}
const make = (h, { w = 'boss', event = 'ev', tpl = '' } = {}) => { h.c.MarcomPlan.make(w, event, tpl); return h; };
const isOpen = h => h.field('plan-modal').classList.contains('open');
const lines = h => [...h.field('plan-list').children];
const part = (h, row, name) => h.text(row.querySelector(name));
const names = h => lines(h).map(r => part(h, r, '.pl-name'));
const dates = h => lines(h).map(r => part(h, r, '.pl-date'));
const notes = h => lines(h).map(r => part(h, r, '.pl-note'));
const marks = h => lines(h).map(r => r.querySelectorAll('.sop-mark').map(h.text));
const box = (h, id) => h.field('pl-on-' + id);
const ticks = h => lines(h).map(r => { const b = r.querySelector('.pl-tick input'); return b && b.checked; });
const count = h => h.text(h.field('plan-count')), button = h => h.text(h.field('plan-add')), hint = h => h.text(h.field('plan-hint'));
const tick = (h, id, on) => { const b = id === 'all' ? h.field('plan-all') : box(h, id); b.checked = on; h.run(b, 'onchange'); return h; };
const person = (h, id, w, on) => { const b = h.field('plan-list').querySelectorAll('.pl-row').find(r => r.querySelector('#pl-on-' + id)).querySelectorAll('.evt-chip input').find(x => x.value === w); b.checked = on; h.run(b, 'onchange'); return h; };
const due = (h, id, day) => { const f = h.field('pl-due-' + id); f.value = day; h.run(f, 'onchange'); return h; };
const choose = (h, value) => { h.field('plan-pick').value = value; h.run(h.field('plan-pick'), 'onchange'); return h; };
const add = async h => { h.press(h.field('plan-add')); await h.settle(); return h; };
const last = h => h.toasts.at(-1);
const written = h => h.writes.filter(w => w[0] === 'event_tasks');
/* The page hears of what was written. */
const hear = h => {
  for (const [list, id, data, how] of h.writes.splice(0)) if (list === 'event_tasks') {
    if (how === 'delete') h.c.eventTasks.splice(h.c.eventTasks.findIndex(x => x.id === id), 1); else h.c.eventTasks.push({ __src: 'event', id, ...data });
  }
  return tell(h);
};
const tell = h => { h.hear('marcom-answer').forEach(go => go()); return h.wait(300); };

/* ---- The dates ---- */
const WHEN = [
  /* today, the event, the task's day: the card's date, and what is said beside it */
  ['2026-12-17', '2027-02-15', -42, '2027-01-04', ''], ['2026-12-17', '2027-02-15', 0, '2027-02-15', ''],
  ['2026-12-17', '2027-02-15', -58, '2026-12-18', 'moved from Sat 19 Dec'], ['2026-12-17', '2027-02-15', -50, '2026-12-22', 'moved from Sun 27 Dec'], ['2026-12-17', '2027-02-15', -45, '2026-12-22', 'moved from Fri 1 Jan'], ['2026-12-17', '2027-02-15', -44, '2026-12-22', 'moved from Sat 2 Jan'],
  ['2026-12-17', '2027-02-15', -60, '2026-12-17', ''], ['2026-12-17', '2027-02-15', -61, '2026-12-18', 'Wed 16 Dec has passed'], ['2026-12-17', '2027-02-15', -90, '2026-12-18', 'Tue 17 Nov has passed'],
  ['2026-12-17', '2027-02-15', 4, '2027-02-22', 'moved from Fri 19 Feb'], ['2026-12-17', '2027-02-15', 5, '2027-02-22', 'moved from Sat 20 Feb'], ['2026-12-17', '2027-02-15', 2, '2027-02-17', ''],
  /* in five days, just before the holidays */
  ['2026-12-17', '2026-12-22', -1, '2026-12-21', ''], ['2026-12-17', '2026-12-22', -3, '2026-12-18', 'moved from Sat 19 Dec'], ['2026-12-17', '2026-12-22', -5, '2026-12-17', ''], ['2026-12-17', '2026-12-22', -7, '2026-12-18', 'Tue 15 Dec has passed'], ['2026-12-17', '2026-12-22', 1, '2027-01-04', 'moved from Wed 23 Dec'],
  /* tomorrow and today: what is late comes today, for the next working day would not be before the event any more */
  ['2026-12-17', '2026-12-18', -3, '2026-12-17', 'Tue 15 Dec has passed'], ['2026-12-17', '2026-12-17', -1, '2026-12-17', 'Wed 16 Dec has passed'], ['2026-12-17', '2026-12-17', 0, '2026-12-17', ''], ['2026-12-17', '2026-12-17', 2, '2026-12-21', 'moved from Sat 19 Dec'],
  /* yesterday */
  ['2026-12-17', '2026-12-16', -7, '2026-12-18', 'Wed 9 Dec has passed'], ['2026-12-17', '2026-12-16', 0, '2026-12-18', 'Wed 16 Dec has passed'], ['2026-12-17', '2026-12-16', 1, '2026-12-17', ''], ['2026-12-17', '2026-12-16', 3, '2026-12-21', 'moved from Sat 19 Dec'],
  /* an event on a Saturday stays on its day, and so does what is done on it */
  ['2026-12-17', '2027-01-16', 0, '2027-01-16', ''], ['2026-12-17', '2027-01-16', -14, '2026-12-22', 'moved from Sat 2 Jan'], ['2026-12-17', '2027-01-16', 1, '2027-01-18', 'moved from Sun 17 Jan'],
  /* made in the holidays: the working day before is over already */
  ['2026-12-26', '2027-01-09', -12, '2027-01-04', 'moved from Mon 28 Dec'], ['2026-12-26', '2027-01-02', -7, '2026-12-26', ''], ['2026-12-26', '2027-01-04', -3, '2026-12-26', 'moved from Fri 1 Jan'], ['2026-12-26', '2027-01-05', -3, '2027-01-04', 'moved from Sat 2 Jan']];
test('a task is due on its day before or after the event, never on a closed day and never in the past', () => {
  for (const [now, date, day, want, note] of WHEN) {
    const h = make(page({ now: now + 'T10:00:00', tasks: [t('a', { day })], events: [ev('ev', 'Sports Day', date)] })), what = now + ', event ' + date + ', day ' + day;
    assert.equal(h.field('pl-due-a').value, want, what); assert.equal(notes(h)[0] || '', note, what);
    assert.equal(!!lines(h)[0].querySelector('.pl-passed'), / has passed$/.test(note), what);
  }
});
test('the days on which the school is closed are those of the Settings, and a new one counts at once', () => {
  const h = make(page({ tasks: [t('a', { day: -28 })], closed: ['2027-01-15'] })); assert.deepEqual([dates(h), notes(h)], [['Mon 18 Jan'], [null]]);
  h.closed(['2027-01-15', '2027-01-18']); tell(h); assert.deepEqual([dates(h), notes(h)], [['Thu 14 Jan'], ['moved from Mon 18 Jan']]);
});
test('by their days, those without one at the end; a task without a day and an event without a date have none', () => {
  const tasks = [t('a'), t('b', { day: 2 }), t('c', { day: -21 }), t('d', { day: 0 }), t('e')], h = make(page({ tasks }));
  assert.deepEqual(names(h), ['Task c', 'Task d', 'Task b', 'Task a', 'Task e']); assert.deepEqual(dates(h), ['Mon 25 Jan', 'Mon 15 Feb', 'Wed 17 Feb', 'Set a date', 'Set a date']); assert.deepEqual(notes(h), [null, null, null, null, null]);
  const open = make(page({ tasks, events: [ev('ev', 'Sports Day', '')] })); assert.deepEqual(names(open), tasks.map(x => x.title)); assert.deepEqual(dates(open), Array(5).fill('Set a date')); assert.match(hint(open), /^This event has no date yet/); assert.ok(open.field('plan-days').hidden);
});

/* ---- What the dialog shows ---- */
test('from the page of an event the template with its name is chosen, else the one whose name is a part of it', () => {
  const terms = [{ id: 't1', name: 'Term 1', events: [{ id: 'x', name: 'Day', tasks: [t('x')] }, { id: 'e1', name: 'Sports Day', tasks: [t('a'), t('b')] }, { id: 'e2', name: 'Fair', tasks: [] }] }, { id: 't2', name: 'Term 2', events: [{ id: 'e3', name: 'Book Week', tasks: [t('k', { day: -7 }), t('late', { day: -28 })] }] }];
  for (const [name, want] of [['Sports Day', 'e1'], [' sports  DAY', 'e1'], ['Sports Day 2027', 'e1'], ['Primary Sports Day', 'e1'], ['Teacher Day', 'x'], ['Book', 'e3'], ['Fair', ''], ['Holiday', ''], ['Books', ''], ['', '']])
    assert.equal(make(page({ terms, events: [ev('ev', name, '2027-02-15')] })).field('plan-pick').value, want, name);
  assert.equal(make(page({ terms: [{ id: 't1', name: 'Term 1', events: [{ id: 'long', name: 'Sports Day 2027', tasks: [t('x')] }, { id: 'same', name: 'Sports Day', tasks: [t('a')] }] }] })).field('plan-pick').value, 'same', 'the same name is better than a longer one');
  const h = make(page({ terms })), pick = h.field('plan-pick'); assert.ok(isOpen(h)); assert.equal(h.text(h.field('plan-pick-name')), 'Template'); assert.deepEqual(pick.querySelectorAll('optgroup').map(g => g.getAttribute('label')), ['Term 1', 'Term 2']);
  assert.deepEqual(pick.options.map(h.text), ['Choose a template', 'Day \u00b7 1 task', 'Sports Day \u00b7 2 tasks', 'Book Week \u00b7 2 tasks']); const top = h.field('plan-for').firstChild; assert.equal(h.text(top), 'Sports DayMon 15 Feb \u00b7 60 days'); assert.match(top.getAttribute('style'), /^--ev:#[0-9a-f]{6};color:#ffffff$/);
  choose(h, ''); assert.deepEqual([names(h), hint(h), h.field('plan-add').disabled, h.field('plan-every').hidden], [[], 'Choose a template, and its tasks stand here with their dates.', true, true]); choose(h, 'e3'); assert.deepEqual([names(h), button(h)], [['Task late', 'Task k'], 'Add 2 cards'], 'by its own days');
  assert.match(hint(make(page({ terms: [{ id: 't1', name: 'Term 1', events: [] }] }))), /^No template has any tasks yet/);
});
test('from the Templates page the next event with its name is chosen, never one that is over', () => {
  const events = [ev('old', 'Sports Day', '2026-01-16'), ev('older', 'Sports Day', '2025-01-17'), ev('late', 'Sports Day', '2027-02-15'), ev('next', 'Sports Day', '2027-01-16'), ev('open', 'Sports Day', ''), ev('w', 'Book Week', '2027-01-20')], h = page({ events });
  h.press(h.field('sop-boss-right').querySelectorAll('button').find(b => h.text(b) === 'Make the plan')); const pick = h.field('plan-pick'); assert.ok(isOpen(h)); assert.equal(pick.value, 'next'); assert.equal(h.text(h.field('plan-pick-name')), 'Event'); assert.equal(h.text(h.field('plan-for')), 'Sports DayTerm 1');
  assert.deepEqual(pick.querySelectorAll('optgroup').map(g => [g.getAttribute('label'), g.querySelectorAll('option').map(h.text)]), [['Coming events', ['Sports Day \u00b7 16 Jan 2027', 'Book Week \u00b7 20 Jan 2027', 'Sports Day \u00b7 15 Feb 2027', 'Sports Day']], ['Past events', ['Sports Day \u00b7 16 Jan', 'Sports Day \u00b7 17 Jan 2025']]]);
  assert.equal(h.text(pick.options[0]), 'No event yet'); assert.equal(make(page({ events: [events[0]] }), { event: '', tpl: 'e1' }).field('plan-pick').value, '');
});
test('who does it, how urgent it is and which list it brings stands under it; who is not named is the one whose tab it is', () => {
  const tasks = [t('a', { day: -28, who: ['o', 'dew'], priority: 'high', list: 'design' }), t('b', { priority: 'normal' })], h = make(page({ tasks }));
  assert.deepEqual(marks(h), [['4 weeks before', 'Dew, O', 'High priority', 'Design'], ['Boss']]); assert.deepEqual(marks(make(page({ tasks, open: 'dew' }), { w: 'dew' }))[1], ['Dew']);
  person(h, 'b', 'boss', false); assert.deepEqual(marks(h)[1], ['No one yet']); person(h, 'b', 'junior', true); person(h, 'b', 'dew', true); assert.deepEqual(marks(h)[1], ['Dew, Eye'], 'in the order of the team');
});
test('all are ticked to begin with; the tick on top is for all of them, and the button counts', () => {
  const h = make(page({ tasks: [t('a'), t('b'), t('c')] })), all = h.field('plan-all'), state = () => [ticks(h), all.checked, all.indeterminate, count(h), button(h), h.field('plan-add').disabled];
  assert.deepEqual(state(), [[true, true, true], true, false, '3 of 3 tasks', 'Add 3 cards', false]); tick(h, 'b', false); assert.deepEqual(state(), [[true, false, true], false, true, '2 of 3 tasks', 'Add 2 cards', false]); assert.deepEqual(lines(h).map(r => r.classList.contains('pl-off')), [false, true, false]);
  tick(h, 'all', false); assert.deepEqual(state(), [[false, false, false], false, false, '0 of 3 tasks', 'Add the cards', true]); tick(h, 'c', true); assert.equal(button(h), 'Add 1 card'); tick(h, 'all', true); assert.deepEqual(state()[0], [true, true, true]);
});
test('a press on a task opens its fields, and what is changed there stays, whatever else is chosen', () => {
  const h = make(page({ tasks: [t('a', { day: -28, who: ['dew'] }), t('b', { day: -21 })], events: [FEB, ev('ev2', 'Fair', '2027-03-15')] }), { event: '', tpl: 'e1' }), line = h.field('pl-line-a'), row = line.parentNode;
  assert.equal(h.field('plan-pick').value, 'ev'); assert.equal(line.getAttribute('aria-expanded'), 'false'); h.press(line); assert.ok(row.classList.contains('pl-open')); assert.equal(line.getAttribute('aria-expanded'), 'true'); h.press(h.field('pl-line-b')); assert.ok(row.classList.contains('pl-open'), 'another one closes nothing');
  assert.deepEqual(row.querySelectorAll('.evt-chip input').map(b => [b.value, b.checked]), [['boss', false], ['dew', true], ['o', false], ['junior', false]]); assert.equal(h.field('pl-due-a').value, '2027-01-18');
  due(h, 'a', '2027-01-02'); person(h, 'a', 'o', true); tick(h, 'b', false); assert.deepEqual([dates(h)[0], notes(h)[0], marks(h)[0]], ['Sat 2 Jan', null, ['4 weeks before', 'Dew, O']], 'a day set by hand stays where it was put'); assert.deepEqual(names(h), ['Task a', 'Task b']);
  due(h, 'a', ''); assert.equal(dates(h)[0], 'Set a date'); due(h, 'a', '2027-12-01'); assert.deepEqual(names(h), ['Task a', 'Task b'], 'nothing changes its place under the hand');
  choose(h, 'ev2'); assert.deepEqual([dates(h), marks(h)[0], ticks(h)], [['Mon 15 Feb', 'Mon 22 Feb'], ['4 weeks before', 'Dew, O'], [true, false]], 'the day was meant for the other event'); assert.ok(lines(h)[0].classList.contains('pl-open'));
  h.press(h.field('pl-line-a')); assert.ok(!lines(h)[0].classList.contains('pl-open')); assert.equal(h.field('pl-line-a').getAttribute('aria-expanded'), 'false');
  h.press(h.field('pl-line-a')); h.c.MarcomPlan.leave(); h.closes.pop()(); assert.ok(lines(make(h, { event: '', tpl: 'e1' })).every(r => !r.classList.contains('pl-open')), 'the next plan begins anew');
});
test('what is missing is said in one line, with the way to the template', () => {
  const say = (tasks, more) => hint(make(page({ tasks, ...more }))), day = { day: -28 };
  assert.equal(say([t('a', day)]), ''); assert.equal(say([t('a', day), t('b')]), '1 task does not say yet when it is due. Press a task to give it a date here, or say it once in the template, for every year.');
  assert.match(say([t('a', day), t('b'), t('c')]), /^2 tasks do not say yet when they are due\./); assert.match(say([t('a'), t('b')]), /^The template does not say yet when its tasks are due\./);
  assert.equal(say([t('a', day), t('b')], { cards: [{ id: 's', topic: 'Task b', eventId: 'ev' }] }), '', 'what is there already needs none');
  const h = make(page({ tasks: [t('a', day), t('b')] })), shown = []; assert.ok(!h.field('plan-days').hidden); h.c.__sopShow = id => shown.push(id); h.press(h.field('plan-days')); assert.deepEqual([shown, isOpen(h)], [['e1'], false]);
  assert.ok(make(page({ tasks: [t('a', day)] })).field('plan-days').hidden); assert.match(hint(make(page(), { event: '', tpl: 'e3' })), /^Without an event the cards go to the Event Board/);
  const without = tasks => hint(make(page({ tasks, events: [] }), { event: '', tpl: 'e1' })), go = ' the cards go to the Event Board as they stand here.';
  assert.deepEqual([without([t('a', day)]), without([t('a', day), t('b')]), without([t('a'), t('b')])], ['Choose the event, and every card gets its date. Without one' + go, 'Choose the event, and every task that has a day gets its date. Without one' + go, 'Without an event' + go], 'nothing is promised that cannot be');
});
test('what is said stays true when a card has been given its date by hand', () => {
  const hand = (h, ...ids) => { ids.forEach(id => due(h, id, '2027-02-01')); return h; }, two = [t('a', { day: -28 }), t('b'), t('c')];
  const h = make(page({ tasks: two })); assert.match(hint(h), /^2 tasks do not say yet/); hand(h, 'b'); assert.match(hint(h), /^1 task does not say yet/); hand(h, 'c'); assert.deepEqual([hint(h), h.field('plan-days').hidden], ['', true]); due(h, 'c', ''); assert.match(hint(h), /^1 task does not say yet/); due(h, 'c', '2027-02-01'); due(h, 'a', ''); assert.deepEqual([hint(h), h.field('plan-days').hidden], ['', true], 'its template does say when');
  const open = hand(make(page({ tasks: two, events: [ev('ev', 'Sports Day', '')] })), 'a'); assert.equal(hint(open), 'This event has no date yet, so the plan cannot say when its cards are due.'); const none = hand(make(page({ tasks: two, events: [] }), { event: '', tpl: 'e1' }), 'a'); assert.equal(hint(none), 'Choose the event, and every task that has a day gets its date. Without one the cards go to the Event Board as they stand here.');
});
test('a day set by hand before there is an event stays on a task that gets none from it, and goes with the next event', async () => {
  const twice = [ev('x', 'Fair', '2027-03-15'), ev('y', 'Concert', '2027-03-22')], h = make(page({ tasks: [t('a', { day: -28 }), t('b')], events: twice }), { event: '', tpl: 'e1' }), by = () => { const all = names(h).map((name, i) => [name.slice(-1), dates(h)[i]]).sort(); return all.map(x => x[1]); }, all = 'Choose the event, and every task that has a day gets its date. Without one the cards go to the Event Board as they stand here.';
  assert.equal(hint(h), all); due(h, 'b', '2027-02-01'); assert.deepEqual([by(), hint(h)], [['No date', 'Mon 1 Feb'], all], 'the date of b says nothing about which task gets its own from the event'); due(h, 'a', '2027-02-02'); assert.equal(hint(h), all);
  choose(h, 'x'); assert.deepEqual([by(), hint(h)], [['Mon 15 Feb', 'Mon 1 Feb'], ''], 'a has a day in its template'); choose(h, 'y'); assert.deepEqual(by(), ['Mon 22 Feb', 'Set a date'], 'that day was meant for the other event'); assert.match(hint(h), /^1 task does not say yet/);
  due(h, 'b', '2027-02-03'); choose(h, ''); assert.deepEqual(by(), ['No date', 'No date']); due(h, 'b', '2027-02-04'); choose(h, 'x'); await add(h); assert.deepEqual(written(h).map(w => [w[1], w[2].dueDate, 'planDue' in w[2] && w[2].planDue]).sort(), [['p_x_a', '2027-02-15', '2027-02-15'], ['p_x_b', '2027-02-04', false]]);
});
test('a new day that begins while the cards are saved: nothing is added, and the dates are shown once more', async () => {
  const SAID = 'A new day has begun, so no card was added yet. Please look at the dates once more.', NIGHT = '2026-12-18T00:00:05', start = () => make(page({ tasks: [t('a', { day: -60 }), t('b', { day: -14 })] })), late = h => { const there = h.there; h.there = (list, id) => { h.clock.now = NIGHT; return there(list, id); }; return h; };
  const h = late(start()); assert.deepEqual([dates(h), notes(h)], [['Thu 17 Dec', 'Mon 1 Feb'], [null, null]]); await add(h); assert.deepEqual([written(h), h.toasts.length, last(h).text, last(h).action, isOpen(h), button(h)], [[], 1, SAID, undefined, true, 'Add 2 cards']);
  assert.deepEqual([dates(h), notes(h)], [['Mon 21 Dec', 'Mon 1 Feb'], ['Thu 17 Dec has passed', null]]); await add(h); assert.deepEqual(written(h).map(w => [w[2].dueDate, w[2].assignedDate]), [['2026-12-21', '2026-12-18'], ['2027-02-01', '2026-12-18']]);
  /* Closed in the meantime: it can be had again. */
  const w = late(start()); w.press(w.field('plan-add')); w.c.MarcomPlan.leave(); assert.ok(!isOpen(w)); await w.settle(); assert.deepEqual([written(w), last(w).text, last(w).actionLabel, last(w).duration], [[], SAID, 'Open again', 9000]); last(w).action(); assert.deepEqual([isOpen(w), dates(w)], [true, ['Mon 21 Dec', 'Mon 1 Feb']]); await add(w); assert.equal(written(w).length, 2);
  /* The database may start once more by itself: then every time counts. */
  const again = start(), run = again.c.db.runTransaction; let times = 0; again.c.db.runTransaction = async go => { await go({ get: doc => doc.get(), set() { times++; }, update() {}, delete() {} }); again.clock.now = NIGHT; return run(go); }; await add(again); assert.deepEqual([times, written(again), last(again).text], [2, [], SAID]);
});
test('of an event that is over only what comes after it is ticked', () => {
  const h = make(page({ tasks: [t('a', { day: -7 }), t('b', { day: 0 }), t('c', { day: 3 }), t('d')], events: [ev('ev', 'Sports Day', '2026-12-16')] }));
  assert.deepEqual([names(h), ticks(h)], [['Task a', 'Task b', 'Task c', 'Task d'], [false, false, true, false]]); assert.equal(hint(h), 'This event is over, so at first only what comes after it is ticked.'); assert.equal(h.text(h.field('plan-for')), 'Sports DayWed 16 Dec \u00b7 Done'); tick(h, 'a', true); assert.equal(button(h), 'Add 2 cards');
});
test('what people type is always shown as plain text, and an id breaks nothing', () => {
  const odd = 'a\'b&lt;c', x = make(page({ terms: [{ id: 't1', name: 'Term 1', events: [{ id: odd, name: 'Sports Day', tasks: [t(odd)] }] }] })); assert.equal(x.field('plan-pick').value, odd); x.press(x.field('pl-line-' + odd)); assert.ok(lines(x)[0].classList.contains('pl-open')); tick(x, odd, false); due(x, odd, '2027-01-04'); assert.deepEqual([ticks(x), dates(x)], [[false], ['Mon 4 Jan']]);
  const own = 'a"b\'c<d>', y = make(page({ events: [ev(own, 'Sports Day', '2027-02-15')] }), { event: '', tpl: 'e1' }); assert.equal(y.field('plan-pick').value, own);
  const h = make(page({ terms: [{ id: 't1', name: nasty, events: [{ id: 'e1', name: nasty, tasks: [{ id: 'a', title: nasty, who: ['dew'] }] }] }], events: [ev('ev', nasty, '2027-02-15')], cards: [{ id: 's', topic: 'x', eventId: 'ev' }] }));
  assert.equal(names(h)[0], nasty); assert.equal(h.field('plan-modal').querySelectorAll('img').length, 0); assert.equal(h.field('plan-pick').querySelector('optgroup').getAttribute('label'), nasty); assert.equal(box(h, 'a').getAttribute('aria-label'), 'Add ' + nasty); assert.ok(h.text(h.field('plan-for')).startsWith(nasty));
});

/* ---- What it makes ---- */
test('one press makes all cards in one go, each with everything a card has', async () => {
  const h = make(page({ tasks: [t('a', { title: ' Poster  and flyer ', day: -28, who: ['junior', 'dew'], priority: 'high', list: 'design' }), t('b', { title: 'Tent' }), t('c', { title: 'Left out' })] })); tick(h, 'c', false); person(h, 'b', 'boss', false); await add(h);
  assert.deepEqual(h.writes.map(w => [w[0], w[1], w[3]]), [['event_tasks', 'p_ev_a', 'set'], ['event_tasks', 'p_ev_b', 'set']]); const [a, b] = h.writes.map(w => w[2]), run = a.planRun; delete a.checks; delete a.planRun; assert.ok(run && b.planRun === run, 'the same mark on all cards of one plan');
  assert.deepEqual(a, { topic: 'Sports Day: Poster and flyer', description: '', dueDate: '2027-01-18', status: 'pending', category: '', priority: 'high', assignedBy: '', assignedDate: '2026-12-17', attachment: '', notes: '', done: false, links: [], eventId: 'ev', eventName: 'Sports Day', eventLabel: 'Sports Day', assignees: ['dew', 'junior'], planTask: 'a', planDay: -28, planDue: '2027-01-18',
    owner: 'dew', newFor: ['dew', 'junior'], createdAt: 'now', createdBy: 'admin@example.test', lastEditedAt: 'now', lastEditedBy: 'admin@example.test' });
  assert.deepEqual([b.topic, b.dueDate, b.priority, b.assignees, b.owner, b.newFor, 'checks' in b, 'planDue' in b], ['Sports Day: Tent', '', 'medium', [], '', [], false, false]);
  assert.ok(!isOpen(h)); assert.deepEqual([last(h).text, last(h).duration, !!last(h).undo], ['2 cards added to Sports Day', 10000, true]); assert.deepEqual(h.sheet, [['add', [{ who: 'boss', id: 'p_ev_a', topic: 'Sports Day: Poster and flyer', src: 'event' }, { who: 'boss', id: 'p_ev_b', topic: 'Sports Day: Tent', src: 'event' }]]]); assert.deepEqual(h.errors, []);
});
test('a card keeps how far from the event its plan has put it, and on which day that came out; one that got its date by hand does not', async () => {
  const h = make(page({ tasks: [t('a', { day: -1 }), t('b', { day: 0 }), t('c', { day: -90 }), t('d', { day: 3 }), t('e')] })); due(h, 'd', '2027-02-18'); due(h, 'e', '2027-02-01'); await add(h);
  assert.deepEqual(Object.fromEntries(written(h).map(([, id, x]) => [id.slice(5), [x.dueDate, x.planDay, x.planDue]])), { a: ['2027-02-12', -1, '2027-02-12'], b: ['2027-02-15', 0, '2027-02-15'], c: ['2026-12-18', -90, '2026-12-18'], d: ['2027-02-18', undefined, undefined], e: ['2027-02-01', undefined, undefined] });
});
test('each card gets the steps of its own list, in their order, as they are written now', async () => {
  const h = make(page({ tasks: [t('a', { list: 'design' }), t('b', { list: 'mine' }), t('c', { list: 'gone' }), t('d', { list: 'design' })], docs: { [LISTS]: { lists: { design: { name: 'Design', place: 1, steps: ['Brief', 'Draft', 'Thai proof', 'Print'] }, mine: { name: 'Mine', place: 9, steps: ['First of all', ' then  this ', 'the end'] } } } } })); await add(h);
  const steps = h.writes.map(w => Object.values(w[2].checks || {})), design = ['Brief', 'Draft', 'Thai proof', 'Print'];
  assert.deepEqual(plain(steps), [design, ['First of all', 'then this', 'the end'], [], design].map(list => list.map((text, i) => ({ text, place: i + 1, done: false }))));
  const keys = h.writes.flatMap(w => Object.keys(w[2].checks || {})); assert.equal(new Set(keys).size, keys.length, 'every step has a name of its own');
});
test('it is the same for Eye, and a card for oneself is not new', async () => {
  const h = make(page({ role: 'junior', open: 'junior', tasks: [t('a'), t('b', { who: ['boss', 'junior'] })] }), { w: 'junior' }); await add(h); const [a, b] = h.writes.map(w => w[2]);
  assert.deepEqual([a.assignees, a.newFor, b.newFor, b.owner, a.createdBy, a.lastEditedBy], [['junior'], [], ['boss'], 'boss', 'junior@example.test', 'junior@example.test']); assert.equal(h.sheet[0][1][0].who, 'junior'); hear(h); assert.deepEqual(h.went, ['junior,ev']);
});
test('the run-up of the event is shown once the cards are on the page, or after a second', async () => {
  const h = make(page()); await add(h); h.wait(500); assert.deepEqual(h.went, []); h.c.eventTasks.push({ __src: 'event', id: 'other' }); h.wait(100); assert.deepEqual(h.went, []); h.c.eventTasks.push({ __src: 'event', id: 'p_ev_a' }); h.wait(50); assert.deepEqual(h.went, ['boss,ev']); h.wait(3000); assert.equal(h.went.length, 1);
  const slow = make(page()); await add(slow); slow.wait(999); assert.equal(slow.went.length, 0); slow.wait(1); assert.equal(slow.went.length, 1);
});
test('twenty cards are one message each to the database, the Google Sheet and the page', async () => {
  const tasks = Array.from({ length: 20 }, (_, i) => t('n' + i, { day: i - 15 })), h = make(page({ tasks })); await add(h); assert.equal(written(h).length, 20); assert.equal(new Set(h.writes.map(w => w[1])).size, 20); assert.deepEqual([h.toasts.length, h.sheet.length, last(h).text], [1, 1, '20 cards added to Sports Day']);
});
test('without an event the cards go to the Event Board under the name of the template, and have no dates', async () => {
  const h = make(page({ tasks: [t('a', { day: -7 }), t('b')], events: [] }), { event: '', tpl: 'e1' }); assert.deepEqual([h.field('plan-pick').value, dates(h)], ['', ['No date', 'No date']]); assert.ok(h.field('plan-days').hidden); await add(h);
  const [a, b] = h.writes; assert.deepEqual([a[2].topic, a[2].eventId, a[2].eventName, a[2].eventLabel, a[2].dueDate, a[2].planTask], ['Sports Day: Task a', '', '', 'Sports Day', '', 'a']); assert.deepEqual([a[1], b[1]], ['p_0_a', 'p_0_b']); assert.equal(last(h).text, '2 cards added to the Event Board'); hear(h); h.wait(2000); assert.deepEqual(h.went, []);
});
test('all or nothing: when the save is refused no card is there, and everything stands as it was', async () => {
  const h = make(page({ tasks: [t('a', { day: -28 }), t('b')] })); due(h, 'b', '2027-01-20'); h.refuse = 'permission-denied'; await add(h); assert.ok(isOpen(h)); h.wait(2000); assert.deepEqual([h.writes, h.sheet, h.went], [[], [], []]); assert.match(last(h).text, /^Could not save the plan: /); assert.ok(!last(h).action, 'it is still open'); assert.equal(button(h), 'Add 2 cards'); assert.deepEqual(dates(h), ['Mon 18 Jan', 'Wed 20 Jan']);
  h.press(h.field('plan-add')); assert.equal(button(h), 'Adding...'); assert.ok(!h.field('plan-add').disabled, 'the keyboard stays on it'); h.c.MarcomPlan.leave(); assert.ok(!isOpen(h)); assert.deepEqual(h.asked, [], 'it is being saved: nothing to ask'); await h.settle();
  h.dirty = 0; last(h).action(); assert.ok(isOpen(h)); assert.deepEqual(dates(h), ['Mon 18 Jan', 'Wed 20 Jan']); h.c.MarcomPlan.leave(); assert.deepEqual(h.asked, ['Discard your changes?'], 'it asks again as before'); h.refuse = false; await add(h); assert.equal(written(h).length, 2);
});
test('when only one of the cards is refused, none of them is there', async () => {
  const h = make(page({ tasks: [t('a'), t('b'), t('c')] })), saves = [], run = h.c.db.runTransaction; h.c.db.runTransaction = go => { saves.push(1); return run(go); }; h.refused = id => id === 'p_ev_c'; await add(h);
  assert.deepEqual([h.writes, h.sheet, saves.length, isOpen(h), button(h)], [[], [], 1, true, 'Add 3 cards']); h.refused = null; await add(h); assert.deepEqual([written(h).length, h.sheet[0][1].length, saves.length], [3, 3, 2]);
});
test('while it is being saved nothing can be changed any more; refused, it can again', async () => {
  const h = make(page()), body = h.field('plan-body'); assert.ok(!body.inert); h.refuse = 'unavailable'; h.press(h.field('plan-add')); assert.ok(body.inert); await h.settle(); assert.ok(!body.inert && isOpen(h)); assert.match(block, /#plan-body\[inert\]\{opacity:/);
});
test('while it is being saved a second press does nothing, and it may be closed', async () => {
  const h = make(page()); h.press(h.field('plan-add')); h.press(h.field('plan-add')); h.c.MarcomPlan.leave(); assert.ok(!isOpen(h)); await h.settle(); assert.deepEqual([written(h).length, h.toasts.length], [1, 1]); hear(h); assert.equal(h.went.length, 1);
});
test('when the database starts again in the middle, each card is still made once', async () => {
  const h = make(page({ tasks: [t('a'), t('b')] })), real = h.c.db.runTransaction; h.c.db.runTransaction = async run => { await run({ get: doc => doc.get(), set() {} }); return real(run); }; await add(h); assert.deepEqual([written(h).length, last(h).text, h.sheet[0][1].length], [2, '2 cards added to Sports Day', 2]);
});
test('the cards are there and only the answer of the database was lost: they count as added, the Google Sheet is told of them, and Undo takes them back', async () => {
  const h = make(page({ tasks: [t('a'), t('b')] })); await add(h.lose(hear)); assert.deepEqual([h.writes, h.c.eventTasks.length, last(h).text, h.sheet.map(x => [x[0], x[1].map(k => k.id)])], [[], 2, '2 cards added to Sports Day', [['add', ['p_ev_a', 'p_ev_b']]]]);
  h.lose(hear); last(h).undo(); await h.settle(); assert.deepEqual([h.writes, h.c.eventTasks.length, h.sheet[1], h.toasts.length], [[], 0, ['cancel', ['p_ev_a', 'p_ev_b']], 1]);
  /* Eye has made the same plan a moment before: those are not his. */
  const two = make(page({ tasks: [t('a'), t('b')] })), run = two.c.db.runTransaction; two.c.db.runTransaction = async fn => { two.c.db.runTransaction = run; await fn({ get: doc => doc.get(), set: ({ id }, data) => two.c.eventTasks.push({ __src: 'event', id, ...data, createdBy: 'junior@example.test' }) }); return run(fn); }; await add(two);
  assert.deepEqual([written(two), two.sheet, last(two).text], [[], [], 'All of these cards are there already.']);
});
test('a plan that is opened while the last one is being saved stays open', async () => {
  const h = make(page()); h.press(h.field('plan-add')); h.c.MarcomPlan.leave(); make(h, { event: '', tpl: 'e3' }); await h.settle(); assert.ok(isOpen(h)); assert.deepEqual([names(h), last(h).text], [['Task k'], '1 card added to Sports Day']);
});
test('one Undo takes the whole plan back, in the Google Sheet too', async () => {
  const h = make(page({ tasks: [t('a', { list: 'design' }), t('b')] })), turned = x => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).reverse().map(([name, value]) => [name, turned(value)])) : x;
  await add(h); hear(h); h.c.eventTasks.splice(0, 2, ...h.c.eventTasks.map(turned)); last(h).undo(); await h.settle(); assert.deepEqual(h.writes, [['event_tasks', 'p_ev_a', null, 'delete'], ['event_tasks', 'p_ev_b', null, 'delete']]);
  assert.deepEqual([h.sheet.slice(1), h.toasts.length], [[['cancel', ['p_ev_a', 'p_ev_b']]], 1]); hear(h); make(h); assert.equal(button(h), 'Add 2 cards', 'and it can be made again');
});
test('Undo leaves a card on which somebody has worked since, and says so', async () => {
  const work = { 'checks.x.done': true, status: 'in-progress', dueDate: '2027-01-05', sortOrder: 3, notes: 'Tent ordered', createdBy: 'junior@example.test' };
  for (const [name, value] of Object.entries(work)) {
    const h = make(page({ tasks: [t('a', { list: 'design' }), t('b')] })); await add(h); hear(h); const card = h.find('p_ev_a'); h.change('p_ev_a', { [name.replace('.x.', '.' + Object.keys(card.checks)[0] + '.')]: value });
    h.toasts[0].undo(); await h.settle(); assert.deepEqual([written(h).map(w => w[1]), h.sheet.at(-1), last(h).text], [['p_ev_b'], ['cancel', ['p_ev_b']], '1 card stays: somebody has worked on it in the meantime.'], name);
  }
  const all = make(page({ tasks: [t('a'), t('b')] })); await add(all); hear(all); for (const id of ['p_ev_a', 'p_ev_b']) all.change(id, { status: 'done' }); last(all).undo(); await all.settle(); assert.deepEqual([all.writes, all.sheet.length, last(all).text], [[], 1, '2 cards stay: somebody has worked on them in the meantime.']);
});
test('a card that was made again in the meantime is another card, also when it is the same in every word', async () => {
  const h = make(page()); await add(h); const { undo } = last(h), first = h.writes[0][2]; h.docs['event_tasks/p_ev_a'] = null; make(h); await add(h); const second = h.writes.at(-1)[2]; assert.deepEqual({ ...second, planRun: first.planRun }, first); assert.notEqual(second.planRun, first.planRun);
  h.docs['event_tasks/p_ev_a'] = second; h.writes.length = 0; undo(); await h.settle(); assert.deepEqual(h.writes, []); assert.equal(last(h).text, '1 card stays: somebody has worked on it in the meantime.');
});
test('a card that was only looked at, or got its row in the Google Sheet, is taken back; one that is gone already is no matter', async () => {
  const h = make(page({ tasks: [t('a', { who: ['dew', 'o'] }), t('b'), t('c')] })); await add(h); hear(h); h.change('p_ev_a', { newFor: ['o'], lastEditedAt: 'later', lastEditedBy: 'dew@example.test', createdAt: 'then' }); h.change('p_ev_b', { sheetRows: { boss: { row: 7 } }, sheetRow: null });
  h.ahead.p_ev_c = null; last(h).undo(); await h.settle(); assert.deepEqual([written(h).map(w => w[1]), h.sheet.at(-1)[1], h.toasts.length], [['p_ev_a', 'p_ev_b'], ['p_ev_a', 'p_ev_b'], 1]);
});
test('an Undo that is refused can be tried again', async () => {
  const h = make(page()); await add(h); hear(h); h.refuse = 'unavailable'; h.toasts[0].undo(); await h.settle(); assert.deepEqual([h.writes, h.sheet.length], [[], 1], 'the rows stay, as the cards do'); assert.match(last(h).text, /^Could not save the change: /); assert.equal(last(h).actionLabel, 'Try again');
  h.refuse = false; last(h).action(); await h.settle(); assert.deepEqual([h.writes.length, h.sheet[1][0]], [1, 'cancel']);
});
test('when the database starts an Undo again in the middle, what it said the first time does not count', async () => {
  const h = make(page({ tasks: [t('a'), t('b')] })); await add(h); hear(h); const real = h.c.db.runTransaction; h.c.db.runTransaction = async run => { await run({ get: doc => doc.get(), delete() {} }); h.change('p_ev_a', { status: 'done' }); return real(run); };
  last(h).undo(); await h.settle(); assert.deepEqual([written(h).map(w => w[1]), h.sheet.at(-1)[1], last(h).text], [['p_ev_b'], ['p_ev_b'], '1 card stays: somebody has worked on it in the meantime.']);
});
test('"Open again" never throws away another plan that is open by now', async () => {
  const h = make(page({ tasks: [t('a', { day: -28 })] })); due(h, 'a', '2027-01-20'); h.refuse = 'unavailable'; h.press(h.field('plan-add')); h.c.MarcomPlan.leave(); await h.settle(); assert.ok(!isOpen(h));
  make(h, { event: '', tpl: 'e3' }); due(h, 'k', '2027-02-01'); h.dirty = 0; last(h).action(); assert.deepEqual([h.asked, names(h)], [['Discard your changes?'], ['Task k']], 'it asks first'); h.closes.pop()(); assert.deepEqual([isOpen(h), names(h), dates(h)], [true, ['Task a'], ['Wed 20 Jan']], 'then the first one is back with everything in it');
});
test('when the other plan stays open, the first one can still be had, as often as it is asked for', async () => {
  for (const [why, text] of [['refused', /^Could not save the plan/], ['moved', /^Somebody has just moved this event to another day/]]) {
    const h = make(page({ tasks: [t('a', { day: -28 })] })); due(h, 'a', '2027-01-20'); if (why === 'moved') h.docs['school_events/ev'].date = '2027-03-01'; else h.refuse = 'unavailable'; h.press(h.field('plan-add')); h.c.MarcomPlan.leave(); await h.settle(); h.refuse = false;
    make(h, { event: '', tpl: 'e3' }); due(h, 'k', '2027-02-01'); for (const n of [1, 2]) { h.dirty = 0; const { action } = last(h); h.toasts.length = 0; action(); assert.equal(h.toasts.length, 0); h.stays.at(-1)(); assert.deepEqual([names(h), dates(h), h.toasts.length, last(h).actionLabel], [['Task k'], ['Mon 1 Feb'], 1, 'Open again'], why + n); assert.match(last(h).text, text); }
    last(h).action(); h.closes.at(-1)(); assert.deepEqual([isOpen(h), names(h), dates(h)], [true, ['Task a'], ['Wed 20 Jan']]);
  }
});

/* ---- What is saved is what stood there ---- */
const news = 'Something in this plan has changed a moment ago. Please look at it once more.';
test('what has come in and is not shown yet: a press shows it and saves nothing, the next one saves what stands there', async () => {
  const start = more => make(page({ tasks: [t('a', { day: -28, list: 'design' })], events: [FEB, ev('ev2', 'Sports Day 2', '2027-03-15')], ...more })), said = h => [h.writes.length, last(h).text, isOpen(h), h.field('plan-body').inert];
  const task = start(); task.doc(MAIN, { terms: termsOf(t('a', { title: 'Another one', day: -7 }), t('b')) }, 'set'); assert.deepEqual([names(task), button(task)], [['Task a'], 'Add 1 card']); await add(task); assert.deepEqual([said(task), names(task), button(task)], [[0, news, true, false], ['Another one', 'Task b'], 'Add 2 cards']);
  await add(task); assert.deepEqual(written(task).map(w => [w[1], w[2].topic, w[2].dueDate]), [['p_ev_a', 'Sports Day: Another one', '2027-02-08'], ['p_ev_b', 'Sports Day: Task b', '']]);
  const moved = start(); moved.events[0] = { ...FEB, date: '2027-03-01' }; moved.docs['school_events/ev'].date = '2027-03-01'; await add(moved); assert.deepEqual([said(moved), dates(moved)], [[0, news, true, false], ['Mon 1 Feb']]); await add(moved); assert.equal(written(moved)[0][2].dueDate, '2027-02-01');
  const gone = start(); gone.events.shift(); gone.docs['school_events/ev'] = null; await add(gone); assert.deepEqual([said(gone), names(gone), hint(gone), gone.field('plan-add').disabled], [[0, news, true, false], [], 'This event is not there any more.', true], 'and no plan without an event is made of it');
  const card = start(); card.share('p_ev2_a', 'pending', ['dew'], { topic: 'Sports Day 2: Task a', eventId: 'ev', planTask: 'a' }); await add(card); assert.deepEqual([said(card), notes(card)], [[0, news, true, false], ['Already there: Pending']], 'a card that was given to this event');
  const list = start(); assert.match(marks(list)[0].join(), /Design/); list.doc(LISTS, { lists: { photo: { name: 'Photo', place: 1, steps: ['Shoot'] } } }, 'set'); await add(list); assert.deepEqual(said(list), [0, news, true, false]); assert.doesNotMatch(marks(list)[0].join(), /Design/); await add(list); assert.ok(!('checks' in written(list)[0][2]));
  const steps = start(); steps.doc(LISTS, { lists: { design: { name: 'Design', place: 1, steps: ['Only this'] } } }, 'set'); await add(steps); assert.deepEqual(said(steps), [0, news, true, false], 'the steps too'); await add(steps); assert.deepEqual(Object.values(written(steps)[0][2].checks).map(x => x.text), ['Only this']);
  const other = start(); other.events[1].name = 'Another name'; other.doc(MAIN, { terms: [...termsOf(t('a', { day: -28, list: 'design' })), { id: 't9', name: 'Term 9', events: [] }] }, 'set'); await add(other); assert.equal(written(other).length, 1, 'what changes nothing in these cards stops nobody');
});
test('that time has passed is not a change: the cards carry the time and the name of the press', async () => {
  const h = page({ tasks: [t('a', { list: 'design' }), t('b')] }); let now = 0; h.c.firebase.firestore.FieldValue.serverTimestamp = () => ++now; make(h);
  await add(h); const cards = written(h).map(w => w[2]); assert.equal(last(h).text, '2 cards added to Sports Day'); assert.equal(cards.length, 2);
  assert.deepEqual(cards.map(c => [c.createdAt, c.createdBy, c.lastEditedBy, c.owner, plain(c.newFor)]), [1, 2].map(n => [n, 'admin@example.test', 'admin@example.test', 'boss', []]));
});
test('a tick goes by what stands there, also when the template has changed a moment ago', () => {
  const h = make(page({ tasks: [t('a', { who: ['dew'] }), t('b')] })); h.doc(MAIN, { terms: termsOf(t('a', { who: ['o'] }), t('n')) }, 'set'); person(h, 'a', 'junior', true); assert.deepEqual(marks(h)[0], ['Dew, Eye'], 'Dew was ticked, and Eye is now');
  const all = make(page({ tasks: [t('a'), t('b')] })); all.doc(MAIN, { terms: termsOf(t('a'), t('n')) }, 'set'); tick(all, 'all', false); assert.deepEqual([names(all), ticks(all)], [['Task a', 'Task n'], [false, true]], 'the new one was not meant');
  const gone = make(page({ tasks: [t('a'), t('b')] })); gone.doc(MAIN, { terms: termsOf(t('b')) }, 'set'); person(gone, 'a', 'dew', true); assert.deepEqual([names(gone), gone.errors], [['Task b'], []]);
});
test('closed in the meantime, a plan whose event was moved can be opened again; one whose event is gone only with another event', async () => {
  const run = async (by, now) => { const h = make(page({ tasks: [t('a', { day: -28 })] }), by); h.docs['school_events/ev'] = now; h.press(h.field('plan-add')); h.c.MarcomPlan.leave(); await h.settle(); return h; };
  const event = {}, tpl = { event: '', tpl: 'e1' }, moved = await run(event, { date: '2027-03-01' }); assert.ok(!isOpen(moved)); assert.equal(last(moved).actionLabel, 'Open again'); moved.events[0].date = '2027-03-01'; last(moved).action(); assert.deepEqual([isOpen(moved), dates(moved)], [true, ['Mon 1 Feb']]);
  assert.ok(!last(await run(event, null)).action, 'there is nothing to go back to'); const other = await run(tpl, null); other.events = []; last(other).action(); assert.deepEqual([isOpen(other), hint(other), names(other)], [true, 'This event is not there any more. Please choose another one.', []]);
});

/* ---- No doubles ---- */
test('what is there already is shown as it stands and cannot be added again', async () => {
  const cards = [{ id: 'p_ev_a', topic: 'Sports Day: Another title', eventId: 'ev', planTask: 'a', status: 'done', assignees: ['o'], dueDate: '2027-01-05', priority: 'high' }, { id: 's2', topic: 'task B', eventId: 'ev', status: 'canceled' }, { id: 's3', topic: 'Sports Day:  Task c', eventId: 'ev', status: 'in-progress' }, { id: 's4', topic: 'Task d', eventId: 'other' }];
  const h = page({ tasks: ['a', 'b', 'c', 'd', 'e'].map(id => t(id, { who: ['junior'], day: -28, list: 'design' })), events: [FEB, ev('other', 'Fair', '2027-03-01')], cards }); h.put('dew', 'own1', 'waiting', { topic: 'Task e', eventId: 'ev', dueDate: '2027-01-06' }); make(h);
  const there = lines(h).filter(r => r.classList.contains('pl-there')); assert.deepEqual(names(h), ['Another title', 'Task e', 'Task d', 'task B', 'Task c']); assert.deepEqual(there.map(r => [part(h, r, '.pl-name'), part(h, r, '.pl-date'), part(h, r, '.pl-note'), r.querySelectorAll('.sop-mark').map(h.text)]).sort(), [['Another title', 'Tue 5 Jan', 'Already there: Done', ['O', 'High priority']], ['Task c', 'No date', 'Already there: In Progress', ['No one yet']], ['Task e', 'Wed 6 Jan', 'Already there: Waiting', ['Dew']], ['task B', 'No date', 'Already there: Canceled', ['No one yet']]], 'the card as it is, not the task of the template');
  assert.equal(h.field('plan-list').querySelectorAll('button').length, 1); assert.equal(count(h), '1 of 1 task, 4 already there'); await add(h); assert.deepEqual(written(h).map(w => w[1]), ['p_ev_d']);
  hear(h); make(h); assert.deepEqual([hint(h), button(h), h.field('plan-add').disabled, h.field('plan-every').hidden, h.field('plan-days').hidden], ['All of these cards are there already.', 'Add the cards', true, true, true]);
});
test('without an event picked for it a card counts by its name while it is open; one of last year does not', () => {
  const cards = [{ id: 's1', topic: 'Task a', eventLabel: 'sports  day' }, { id: 's2', topic: 'Task b', eventLabel: 'Sports Day', status: 'done' }, { id: 's3', topic: 'Task c', eventId: 'gone', eventName: 'Sports Day' }, { id: 's4', topic: 'Task d', eventId: 'old', eventName: 'Sports Day' }, { id: 's5', topic: 'Task e', eventLabel: 'Fair' }, { id: 's6', topic: 'Task f', eventLabel: 'Sports Day', status: 'canceled' }, { id: 's7', topic: 'Sports Day: Task g', eventLabel: 'Sports Day' }];
  const events = [ev('ev', 'Sports Day 2027', '2027-02-15'), ev('old', 'Sports Day', '2026-01-16')], tasks = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => t(id)), there = h => lines(h).filter(r => r.classList.contains('pl-there')).map(r => part(h, r, '.pl-name')); assert.deepEqual(there(make(page({ events, tasks, cards }))), ['Task a', 'Task c', 'Task g'], 'by the name of the template');
  const none = make(page({ events, tasks, cards }), { event: '', tpl: 'e1' }); choose(none, ''); assert.deepEqual(there(none), ['Task a', 'Task c', 'Task g'], 'without an event it is the same');
});
test('a card that carries the name of another template or event never stands in the way', () => {
  const events = [ev('ev', 'Fair', '2027-02-15')], cards = [{ id: 's1', topic: 'Task a', eventLabel: 'Sports Day' }], there = h => lines(h).some(r => r.classList.contains('pl-there'));
  assert.ok(!there(choose(make(page({ events, cards })), 'e1')), 'the template Sports Day for the Fair: the card belongs to the Sports Day'); assert.ok(there(make(page({ events, cards }), { event: '', tpl: 'e3' })) === false);
  assert.ok(there(make(page({ events: [ev('ev', 'Primary Sports Day', '2027-02-15')], cards }))), 'one name is a part of the other: it is the same thing'); assert.ok(!there(choose(make(page({ events: [ev('ev', '', '')], cards: [{ id: 's2', topic: 'Task a' }], terms: [{ id: 't1', name: 'Term 1', events: [{ id: 'e9', name: 'x', tasks: [t('a')] }] }] })), 'e9')), 'no name is no name');
});
test('one card made by hand stands for one task only, and never for one that a card of the plan has', () => {
  const tasks = [t('a', { title: 'Poster' }), t('b', { title: 'Poster' }), t('c', { title: 'Tent' })], there = cards => lines(make(page({ tasks, cards }))).map(r => r.classList.contains('pl-there'));
  assert.deepEqual(there([{ id: 's', topic: 'Poster', eventId: 'ev' }]), [true, false, false]); assert.deepEqual(there([{ id: 's', topic: 'Poster', eventId: 'ev', planTask: 'c' }]), [false, false, true], 'it is the card of task c, whatever it is called now');
});
test('two people press at the same moment: the second one adds only what is missing', async () => {
  const h = make(page({ tasks: [t('a'), t('b')] })); h.ahead = {}; const there = h.there; h.there = (list, id) => list === 'event_tasks' && id === 'p_ev_a' ? Promise.resolve({ exists: true, data: () => ({ eventId: 'ev' }) }) : there(list, id); await add(h);
  assert.deepEqual(written(h).map(w => w[1]), ['p_ev_b']); assert.equal(last(h).text, '1 card added to Sports Day. 1 was there already.'); assert.deepEqual(h.sheet[0][1].map(x => x.id), ['p_ev_b']); hear(h); last(h).undo(); await h.settle(); assert.deepEqual(h.writes.map(w => w[1]), ['p_ev_b'], 'Undo leaves the card of the other one alone');
  const all = make(page()); all.there = (list, id) => Promise.resolve({ exists: true, data: () => list === 'event_tasks' ? { eventId: 'ev', status: 'done' } : { date: FEB.date } }); await add(all); assert.deepEqual([all.writes, last(all).text, !!last(all).undo, all.sheet, all.went, isOpen(all)], [[], 'All of these cards are there already.', false, [], [], false]); all.wait(2000); assert.deepEqual(all.went, []);
});
test('a card of the plan that was given to another event since does not stand in the way, and still there are no doubles', async () => {
  const h = make(page()), cards = { p_ev_a: { eventId: 'elsewhere' } }, there = h.there; h.there = (list, id) => list === 'event_tasks' ? Promise.resolve({ exists: !!cards[id], data: () => cards[id] }) : there(list, id);
  await add(h); assert.deepEqual([h.writes[0][1], h.writes[0][2].eventId, h.writes[0][2].planTask, h.sheet[0][1][0].id], ['p_ev_a_2', 'ev', 'a', 'p_ev_a_2']);
  cards.p_ev_a_2 = { eventId: 'ev' }; h.c.eventTasks.length = 0; h.writes.length = 0; make(h); await add(h); assert.deepEqual([h.writes, last(h).text], [[], 'All of these cards are there already.'], 'the other one at the same moment finds the second card');
  cards.p_ev_a_2 = { eventId: '' }; make(h); await add(h); assert.equal(h.writes[0][1], 'p_ev_a_3');
});
test('without an event the same: no doubles while the cards are open, and new ones once those of last time are done', async () => {
  const plan = { event: '', tpl: 'e3' }, h = make(page({ events: [] }), plan); await add(h); assert.equal(h.writes[0][1], 'p_0_k'); hear(h); const [card] = h.c.eventTasks.splice(0); h.ahead = {}; const there = h.there;
  h.there = (list, id) => id === 'p_0_k' ? Promise.resolve({ exists: true, data: () => card }) : there(list, id); make(h, plan); assert.equal(button(h), 'Add 1 card', 'the page has not heard of it yet'); await add(h); assert.deepEqual([h.writes, last(h).text], [[], 'All of these cards are there already.']);
  for (const status of ['done', 'canceled']) { card.status = status; h.writes.length = 0; make(h, plan); await add(h); assert.equal(h.writes[0][1], 'p_0_k_2', status); }
});
test('the dialog and the save go by the same rule: a card without an event that was given another name is not in the way', async () => {
  const h = make(page({ cards: [{ id: 'p_0_a', topic: 'Sports Day: Task a', eventId: '', eventLabel: 'Fair', planTask: 'a' }], events: [] }), { event: '', tpl: 'e1' }); assert.equal(button(h), 'Add 1 card'); await add(h); assert.deepEqual(written(h).map(w => w[1]), ['p_0_a_2']); assert.equal(last(h).text, '1 card added to the Event Board');
  const kept = make(page({ cards: [{ id: 'p_ev_a', topic: 'Sports Day: Task a', eventId: '', eventLabel: 'Sports Day', planTask: 'a', status: 'done' }] })); assert.equal(button(kept), 'Add 1 card', 'the event was taken off it, and it is done'); await add(kept); assert.deepEqual(written(kept).map(w => w[1]), ['p_ev_a_2']);
});
test('the event was deleted or moved in the meantime: that is said, and no card is made', async () => {
  const h = make(page({ tasks: [t('a', { day: -28 })] })); h.docs['school_events/ev'] = { name: 'Sports Day', date: '2027-03-01' }; await add(h); assert.deepEqual([h.writes, isOpen(h)], [[], true]); assert.match(last(h).text, /^Somebody has just moved this event to another day/); assert.ok(!last(h).action, 'it is still open'); h.events[0].date = '2027-03-01'; tell(h); assert.deepEqual(dates(h), ['Mon 1 Feb']); await add(h); assert.equal(written(h)[0][2].dueDate, '2027-02-01');
  const gone = make(page()); gone.docs['school_events/ev'] = null; await add(gone); assert.deepEqual(gone.writes, []); assert.match(last(gone).text, /^Somebody has deleted this event/); gone.events = []; tell(gone); assert.deepEqual([hint(gone), names(gone), gone.field('plan-add').disabled, gone.text(gone.field('plan-for'))], ['This event is not there any more.', [], true, '']);
});

/* ---- While it is open ---- */
test('what others change comes in, and a field in use stays under the hand', () => {
  const h = make(page({ tasks: [t('a', { day: -28 }), t('b', { day: -21 })] })), field = h.field('pl-due-b'); h.press(h.field('pl-line-b')); field.focus(); field.value = '2027-01-30'; tell(h); same(h.field('pl-due-b'), field, 'the same field'); assert.equal(field.value, '2027-01-30'); same(h.document.activeElement, field);
  h.doc(MAIN, { terms: termsOf(t('a', { day: -28 }), t('n', { day: -40 }), t('b', { day: -14, title: 'New words' })) }, 'set'); tell(h); assert.deepEqual(names(h), ['Task a', 'New words', 'Task n'], 'a new one comes at the end'); assert.equal(h.document.activeElement.id, 'pl-due-b', 'the keyboard is still there'); assert.ok(lines(h)[1].classList.contains('pl-open'));
  h.share('s', 'pending', ['dew'], { topic: 'Task a', eventId: 'ev' }); tell(h); assert.equal(notes(h)[0], 'Already there: Pending'); assert.deepEqual(ticks(h), [null, true, true], 'there is nothing to tick any more'); h.doc(MAIN, { terms: [] }, 'set'); tell(h); assert.deepEqual(names(h), []); assert.match(hint(h), /^No template has any tasks yet/);
  const tpl = make(page(), { event: '', tpl: 'e1' }); tpl.doc(MAIN, { terms: [] }, 'set'); tell(tpl); assert.deepEqual([hint(tpl), tpl.field('plan-add').disabled], ['This template is not there any more.', true]); tpl.c.MarcomPlan.leave(); tell(tpl); assert.deepEqual(tpl.errors, []);
});
test('a date half written stays, whatever comes, goes or changes above and below it', () => {
  const day = -28, h = make(page({ tasks: [t('a', { day }), t('b', { day }), t('c', { day })] })), row = lines(h)[1], field = h.field('pl-due-b'), put = tasks => { h.doc(MAIN, { terms: termsOf(...tasks) }, 'set'); tell(h); }; h.press(h.field('pl-line-b')); field.focus(); field.value = '';
  const stays = what => { same(lines(h).find(r => r.dataset.row === 'b'), row, what); same(h.document.activeElement, field, what); assert.equal(field.value, '', what); };
  const moved = []; const before = h.field('plan-list').insertBefore; h.field('plan-list').insertBefore = function (node, at) { moved.push(node.dataset.row); return before.call(this, node, at); };
  put([t('a', { day }), t('b', { day }), t('c', { day }), t('n')]); stays('a new one'); put([t('b', { day, title: 'Other words' }), t('c', { day }), t('n')]); stays('the first one is gone'); assert.deepEqual([names(h), box(h, 'b').getAttribute('aria-label')], [['Other words', 'Task c', 'Task n'], 'Add Other words']);
  h.share('s', 'pending', ['dew'], { topic: 'Task c', eventId: 'ev' }); tell(h); stays('one is a card by now'); assert.deepEqual(moved, ['n', 'there c'], 'and what stands there is never put in again');
  h.share('s2', 'pending', ['dew'], { topic: 'Other words', eventId: 'ev' }); tell(h); assert.equal(h.document.activeElement.id, 'plan-pick', 'its own row is gone: the keyboard goes on at the top');
  h.field('plan-add').focus(); put([t('n')]); assert.deepEqual([names(h), h.document.activeElement.id], [['Task n'], 'plan-add'], 'anywhere else it stays where it is');
});
test('a date that is only looked at follows the event, so what stands in the field is what is saved', async () => {
  const h = make(page({ tasks: [t('a', { day: -28 })] })), field = h.field('pl-due-a'), move = date => { h.events[0] = { ...FEB, date }; h.docs['school_events/ev'].date = date; tell(h); }; h.press(h.field('pl-line-a')); field.focus(); assert.equal(field.value, '2027-01-18');
  move('2027-03-01'); assert.deepEqual([field.value, dates(h)], ['2027-02-01', ['Mon 1 Feb']]); move('2027-03-08'); assert.equal(field.value, '2027-02-08', 'every time'); field.value = '2027-02-10'; move('2027-03-15'); assert.equal(field.value, '2027-02-10', 'what is being written stays'); h.run(field, 'onchange'); assert.deepEqual(dates(h), ['Wed 10 Feb']); await add(h); assert.equal(written(h)[0][2].dueDate, '2027-02-10');
});
test('the people who are ticked are those the card gets, also when the template names others in the meantime', async () => {
  const h = make(page({ tasks: [t('a', { who: ['dew'] })] })), chips = () => h.field('plan-list').querySelectorAll('.evt-chip').map(x => [x.dataset.w, x.classList.contains('on'), x.querySelector('input').checked]).filter(x => x[1] || x[2]);
  h.doc(MAIN, { terms: termsOf(t('a', { who: ['o', 'junior'] })) }, 'set'); tell(h); assert.deepEqual(chips(), [['o', true, true], ['junior', true, true]]); person(h, 'a', 'o', false); assert.deepEqual(chips(), [['junior', true, true]]); await add(h); assert.deepEqual(written(h)[0][2].assignees, ['junior']);
});
test('it waits until everything is there: templates, checklists, closed days, events and all boards', () => {
  const lists = ['sop', 'ready-made lists', 'closed days', 'events', 'dew events', 'o events', 'junior events', 'shared', 'boss tasks', 'dew tasks', 'o tasks', 'junior tasks'];
  for (const missing of lists) {
    const h = page(); h.c.answers = Object.fromEntries(lists.filter(x => x !== missing).map(x => [x, true])); make(h); assert.ok(isOpen(h) && h.field('plan-body').hidden, missing); assert.ok(h.field('plan-add').disabled); assert.ok(h.field('plan-wait').children.length); h.c.answers[missing] = true; tell(h); assert.ok(!h.field('plan-body').hidden, missing); assert.equal(h.field('plan-wait').children.length, 0); assert.equal(h.field('plan-pick').value, 'e1', 'and the template is chosen then'); assert.equal(button(h), 'Add 1 card');
  }
  const h = page(); h.c.answers = Object.fromEntries(lists.map(x => [x, x !== 'events'])); make(h); assert.match(h.text(h.field('plan-wait')), /The plan could not be loaded/);
});
test('closing asks only when something was changed by hand', () => {
  const h = make(page({ tasks: [t('a'), t('b')] })); choose(h, 'e3'); h.dirty = 1; choose(h, 'e1'); h.press(h.field('pl-line-a')); h.dirty = 0; h.press(h.field('plan-modal').querySelector('.modal-close')); assert.deepEqual([isOpen(h), h.asked], [false, []]);
  for (const change of [x => tick(x, 'a', false), x => due(x, 'a', '2027-01-04'), x => person(x, 'a', 'o', true)]) { change(make(h)); h.asked.length = 0; h.press(h.field('plan-modal').querySelectorAll('.modal-footer button')[0]); assert.deepEqual([isOpen(h), h.asked], [true, ['Discard your changes?']]); h.closes.pop()(); assert.ok(!isOpen(h)); h.dirty = 0; }
  make(h); assert.deepEqual(ticks(h), [true, true], 'the next plan begins anew'); h.c.MarcomPlan.leave();
  const x = make(page({ events: [FEB, ev('ev2', 'Fair', '2027-03-15')] }), { event: '', tpl: 'e1' }); due(x, 'a', '2027-01-04'); choose(x, 'ev2'); x.c.MarcomPlan.leave(); assert.deepEqual([isOpen(x), x.asked], [false, []], 'the day by hand went with the other event');
});
test('only who looks after the templates makes a plan', () => {
  for (const [role, may] of [['admin', true], ['boss', true], ['junior', true], ['dew', false], ['o', false]]) {
    const h = make(page({ role })); assert.deepEqual([h.c.MarcomPlan.may(), isOpen(h)], [may, may], role); assert.equal(h.field('sop-boss-right').querySelectorAll('button').some(b => h.text(b) === 'Make the plan'), may, role);
  }
});

/* ---- The event's own page, and two events with one name ---- */
const eventPage = (h, WS = ['boss', 'dew', 'o', 'junior']) => { h.c.WS = WS; h.c.evById = (w, id) => h.events.find(e => e.id === id); h.c.taskCanonicalWs = x => (x.assignees || [])[0] || ''; vm.runInContext(between('  function tasksFor(w,id,as){', '  function nmW'), h.c); return id => plain(h.c.tasksFor('boss', id)); };
test('two Open Days in one year stay apart, in the lists and in the count', () => {
  const events = [ev('one', 'Open Day', '2026-11-07'), ev('two', 'Open Day', '2027-02-06')], cards = [{ id: 'a', eventId: 'one', eventName: 'Open Day', status: 'done' }, { id: 'b', eventId: 'two', eventName: 'Open Day' }, { id: 'c', eventLabel: 'open day' }, { id: 'd', eventId: 'gone', eventName: 'Open Day' }, { id: 'e', eventId: 'one', eventLabel: 'Fair' }];
  const h = page({ events, cards }), of = eventPage(h); assert.deepEqual(of('one').map(x => x.id), ['a', 'c', 'd', 'e']); assert.deepEqual(of('two').map(x => x.id), ['b', 'c', 'd'], 'what only carries the name still belongs to both');
  assert.deepEqual(plain(h.c.evWork(h.events)), { one: { done: 1, all: 4, linked: 4 }, two: { done: 0, all: 3, linked: 3 } });
});
test('two events with one name on one day stay apart as well', () => {
  const h = page({ events: [ev('one', 'Open Day', '2027-02-06'), ev('two', 'Open Day', '2027-02-06')], cards: [{ id: 'a', eventId: 'one', eventName: 'Open Day' }, { id: 'b', eventId: 'two', eventName: 'Open Day' }] }), of = eventPage(h);
  h.c.teamEvents = () => [h.events[0]]; /* the Overview shows only one of them */
  assert.deepEqual([of('one').map(x => x.id), of('two').map(x => x.id)], [['a'], ['b']]); assert.equal(h.c.evWork([h.events[0]]).one.all, 1);
});
test('on the page of its event a card does without the name of it; the card itself keeps its title', () => {
  const cards = ['Sports Day: Poster', 'sports  day:  Tent', 'Sports Day', 'Sports Day: ', 'Sports Days: Photos', 'After Sports Day: Tidy up'].map((topic, i) => ({ id: 's' + i, topic, eventId: 'ev' })), h = page({ cards }), of = eventPage(h);
  assert.deepEqual(of('ev').map(x => x.topic), ['Poster', 'Tent', 'Sports Day', 'Sports Day: ', 'Sports Days: Photos', 'After Sports Day: Tidy up']); assert.deepEqual(h.c.eventTasks.map(x => x.topic), cards.map(x => x.topic));
  Object.assign(h.c.eventTasks[0], { eventLabel: 'Sports Day' }); h.events[0].name = 'Games 2027'; h.c.eventTasks[1].topic = 'Games 2027: Tent'; assert.deepEqual(of('ev').map(x => x.topic).slice(0, 3), ['Poster', 'Tent', 'Sports Day'], 'also when the event has another name by now');
});
test('a card that nobody has yet works on the page of its event like any other', async () => {
  const h = page({ cards: [{ id: 's', topic: 'Tent', eventId: 'ev', checks: { x: { text: 'Book it', place: 1, done: false } } }] }), c = h.c, last = async () => { await h.settle(); const now = h.writes.splice(0); assert.equal(now.length, 1); assert.deepEqual(now[0].slice(0, 2), ['event_tasks', 's']); return now[0][2]; };
  assert.ok(!people.some(w => c.tasksOf(w).length), 'it is on no tab'); c.toggleTaskDone('boss', 's'); assert.equal((await last()).status, 'done'); c.setTaskStatus('boss', 's', 'in-progress'); assert.equal((await last()).status, 'in-progress'); c.setDesignStatus('boss', 's', 'Review'); assert.equal((await last()).dzStatus, 'Review');
  h.change('s', { status: 'waiting' }); c.MarcomWait.ask('boss', 's'); c.MarcomWait.answer('Printer'); assert.equal((await last()).waitFor, 'Printer'); c.MarcomChecks.tick(h.document.createElement('button'), 'boss', 's', 'x'); assert.equal((await last())['checks.x.done'], true);
  vm.runInContext(between('function moveCardTo(', 'function openLinksHub('), c); c.uiConfirm = () => Promise.resolve(true); c.moveCardTo('boss', 's', 'dew'); assert.deepEqual((await last()).assignees, ['dew']);
});
test('somebody else has been given the card in the meantime: a press on the old board leaves it alone, its own dialog finds it', () => {
  const h = page({ cards: [{ id: 's', assignees: ['o'], status: 'done' }] }), { c } = h; same(c.cardOn('dew', 's'), undefined); same(c.cardOn('o', 's'), c.eventTasks[0]); same(c.cardOn('dew', 's', true), c.eventTasks[0]);
  c.setTaskStatus('dew', 's', 'in-progress'); c.toggleTaskDone('dew', 's'); assert.ok(!h.writes.some(w => w[0] === 'event_tasks'), 'nothing is written on it'); h.writes.length = 0;
  c.openEdit('dew', 's'); assert.equal(h.field('m-topic').value, 'Shared s'); h.field('m-evt-on').checked = true; h.field('m-notes').value = 'typed'; c.saveTask(); assert.deepEqual([h.writes[0][0], h.writes[0][1], h.writes[0][2].notes], ['event_tasks', 's', 'typed'], 'and what was typed goes onto it');
});
test('a card of a plan that was taken back and made again while it was open: that is said before anything is written on it', async () => {
  const h = make(page()), { c } = h; await add(h); hear(h); c.openEdit('boss', 'p_ev_a'); h.field('m-evt-on').checked = true; h.field('m-notes').value = 'typed'; c.eventTasks[0] = { ...c.eventTasks[0], planRun: 'other', notes: 'new' }; c.__calAfterSave = true; h.toasts.length = 0;
  c.saveTask(); assert.deepEqual([h.writes, h.toasts.map(x => x.text), h.field('modal').classList.contains('open'), h.field('m-notes').value, c.__calAfterSave], [[], ['This card was deleted and made again while it was open here. Save once more to put what stands here onto it.'], true, 'typed', false]);
  c.saveTask(); assert.deepEqual(h.writes.map(w => [w[1], w[2].notes]), [['p_ev_a', 'typed']]); assert.ok(!h.field('modal').classList.contains('open')); c.openEdit('boss', 'p_ev_a'); h.field('m-evt-on').checked = true; c.saveTask(); assert.equal(h.writes.length, 2, 'opened anew it is saved at once');
});
const STEPS = { [LISTS]: { lists: { design: { name: 'Design', place: 1, steps: ['Brief', 'Draft', 'Print'] } } } };
test('what was done to the checklist goes onto the card that was made again, in the place of its own steps', async () => {
  const h = make(page({ tasks: [t('a', { list: 'design' })], docs: STEPS })), { c } = h; await add(h); hear(h); const card = c.eventTasks[0], old = Object.keys(card.checks); c.openEdit('boss', 'p_ev_a'); h.field('m-evt-on').checked = true;
  const fields = () => h.field('ck-rows').querySelectorAll('.ck-text'); h.type(fields()[1], 'Second draft'); h.press(h.field('ck-rows').querySelectorAll('.ck-tick')[0]);
  c.eventTasks[0] = { ...card, planRun: 'other', checks: { n1: { text: 'Brief', place: 1, done: false }, n2: { text: 'Draft', place: 2, done: false }, n3: { text: 'Print', place: 3, done: false } } }; c.saveTask(); assert.deepEqual(h.writes, []); c.saveTask(); await h.settle();
  const now = { ...c.eventTasks[0], checks: { ...c.eventTasks[0].checks } }; for (const [name, value] of Object.entries(h.writes[0][2])) if (name.startsWith('checks.')) { const [, id, ...rest] = name.split('.'); assert.equal(rest.length, 0, 'whole steps'); if (value) now.checks[id] = value; else delete now.checks[id]; }
  assert.deepEqual(Object.keys(now.checks).sort(), [...old].sort(), 'its own three are gone'); assert.equal(c.MarcomChecks.words(now), 'Brief\nSecond draft\nPrint'); assert.deepEqual(old.map(id => now.checks[id].done), [true, false, false]);
});
test('a card that was deleted while it was open: that is said, and the next press makes a new one of what stands there', async () => {
  for (const own of [false, true]) {
    const h = page(), { c } = h, checks = { s1: { text: 'Brief', place: 1, done: true, by: 'dew', on: '2026-12-16' }, s2: { text: 'Draft', place: 2, done: false } }, more = { topic: 'Poster', notes: 'old', planTask: 'a', planRun: 'r', planDue: '2027-02-01', checks }; if (own) h.put('boss', 's', 'pending', more); else h.share('s', 'pending', ['dew'], more);
    c.evtPeopleGet = () => ['dew']; c.openEdit('boss', 's'); assert.equal(h.text(h.field('modal-title')), own ? 'Edit Task' : 'Edit Event Task'); h.field('m-evt-on').checked = !own; h.field('m-notes').value = 'typed'; h.type(h.field('ck-rows').querySelectorAll('.ck-text')[1], 'Second draft'); h.own.boss.length = c.eventTasks.length = 0; c.__calAfterSave = true;
    let synced = 0; c.syncModalDelete = () => { synced++; }; c.saveTask(); assert.deepEqual([h.writes, h.toasts.map(x => x.text), h.field('modal').classList.contains('open'), h.text(h.field('modal-title')), h.field('m-notes').value, c.modalState.editId, c.__calAfterSave, synced],
      [[], ['This card is not there any more: somebody has deleted or moved it since you opened it. Save once more to make a new one of what stands here.'], true, 'Add Task', 'typed', null, false, 1]);
    c.saveTask(); assert.equal(h.writes.length, 1); const [list, id, data, how] = h.writes[0]; assert.deepEqual([list, how, data.topic, data.notes, data.createdBy, 'planTask' in data, 'planRun' in data], [own ? 'boss_tasks' : 'event_tasks', 'set', 'Poster', 'typed', 'admin@example.test', false, false]); assert.ok(id !== 's' && data.createdAt, 'without its time nobody would see it');
    assert.deepEqual(data.checks, { s1: { text: 'Brief', place: 1, done: true, by: 'dew', on: '2026-12-16' }, s2: { text: 'Second draft', place: 2, done: false } }); assert.ok(!h.field('modal').classList.contains('open'));
  }
});
test('the draft of a new card from before stays when the card in the form was deleted: there is one place for each person', () => {
  const h = page(), { c } = h, body = h.document.body; h.document.addEventListener = (type, fn) => body.addEventListener(type, fn); vm.runInContext(read('assets/task-draft.js'), c); const topic = () => c.MarcomDraft.read('boss')?.fields['m-topic'];
  c.openAdd('boss'); h.type(h.field('m-topic'), 'An idea of last week'); h.wait(400); c.closeModal(); assert.equal(topic(), 'An idea of last week'); const older = { ...h.saved };
  h.put('boss', 's', 'pending', { topic: 'Poster' }); c.openEdit('boss', 's'); h.own.boss.length = 0; c.saveTask(); assert.equal(h.text(h.field('modal-title')), 'Add Task'); h.type(h.field('m-notes'), 'more words'); h.wait(400); assert.deepEqual(h.saved, older, 'while something is typed');
  c.saveTask(); assert.deepEqual(h.writes.map(w => w[2].notes), ['more words']); assert.deepEqual(h.saved, older, 'and when it is saved');
  c.openAdd('boss'); h.type(h.field('m-topic'), 'A new job'); h.wait(400); assert.equal(topic(), 'A new job'); c.saveTask(); assert.equal(topic(), undefined, 'a new card from the start clears it as before');
});
test('a card that was deleted while it was open and is there again at the next press gets what was typed, and no double is made of it', async () => {
  const AGAIN = 'This card was deleted and made again while it was open here. Save once more to put what stands here onto it.';
  for (const own of [false, true]) for (const run of ['first', 'second']) {
    const h = page(), { c } = h, card = { topic: 'Poster', eventId: 'ev', planTask: 'a', planRun: 'first' }, there = planRun => own ? h.put('boss', 's', 'pending', { ...card, planRun }) : h.share('s', 'pending', ['boss'], { ...card, planRun });
    const away = () => { (own ? h.own.boss : c.eventTasks).length = 0; }, titles = []; c.syncModalDelete = () => titles.push([h.text(h.field('modal-title')), c.modalState.editId]);
    there('first'); c.openEdit('boss', 's'); titles.length = 0; h.field('m-evt-on').checked = !own; h.field('m-notes').value = 'typed'; away(); c.saveTask(); there(run); h.toasts.length = 0; c.__calAfterSave = true; c.saveTask();
    assert.deepEqual([h.writes, h.toasts.map(x => x.text), c.__calAfterSave, titles], [[], [AGAIN], false, [['Add Task', null], [own ? 'Edit Task' : 'Edit Event Task', 's']]], run); assert.ok(h.field('modal').classList.contains('open'));
    if (run === 'second') { away(); h.toasts.length = 0; c.saveTask(); assert.match(last(h).text, /^This card is not there any more/, 'and deleted once more'); there('third'); c.saveTask(); assert.equal(last(h).text, AGAIN); }
    c.saveTask(); await h.settle(); assert.deepEqual(h.writes.map(w => [w[0], w[1], w[2].notes, w[3]]), [[own ? 'boss_tasks' : 'event_tasks', 's', 'typed', undefined]], 'onto the card that is there'); assert.ok(!h.field('modal').classList.contains('open'));
  }
});
test('a new card that was refused is not lost: "Try again" saves the same one with every word and step, and makes no double', async () => {
  const h = page(), { c } = h, sent = [], real = h.write; h.write = change => { sent.push(plain(change)); return real(change); }; c.openAdd('boss'); h.field('m-topic').value = 'Poster'; h.field('m-notes').value = 'typed'; h.field('m-checks-wrap'); c.MarcomChecks.putBack([{ text: 'Brief' }, { text: 'Print', done: true }]); h.refuse = 'unavailable'; c.saveTask(); await h.settle();
  assert.deepEqual([h.writes, last(h).text.startsWith('Could not save the task'), last(h).actionLabel], [[], true, 'Try again']); last(h).action(); await h.settle(); assert.equal(h.toasts.filter(x => x.actionLabel === 'Try again').length, 2, 'refused once more it is said once more');
  h.refuse = false; last(h).action(); await h.settle(); assert.equal(h.writes.length, 1); const [list, id, data, how] = h.writes[0]; assert.deepEqual([list, how, data.topic, data.notes, Object.values(data.checks).map(s => s.text), !!data.createdAt, data.createdBy], ['boss_tasks', 'set', 'Poster', 'typed', ['Brief', 'Print'], true, 'admin@example.test']);
  assert.deepEqual([...new Set(sent.map(w => w[1]))], [id], 'one card, however often'); assert.deepEqual(sent[0][2], sent[2][2]);
});
test('a card of a plan that goes to the board of one person keeps the id it was made with, and that id is not given to another card', async () => {
  const h = await add(make(page({ events: [FEB, ev('fair', 'Fair', '2027-03-01')] }))), { c } = h; hear(h); const [card] = c.eventTasks; assert.equal(card.id, 'p_ev_a'); c.openEdit('boss', 'p_ev_a'); h.field('m-evt-on').checked = false; h.field('m-topic').value = 'Fair poster'; c.saveTask(); await h.settle();
  const [[list, id, data], gone] = h.writes; assert.deepEqual([list, data.firstId, data.planTask, data.topic, gone], ['boss_tasks', 'p_ev_a', 'a', 'Fair poster', ['event_tasks', 'p_ev_a', null, 'delete']]); hear(h);
  h.put('boss', id, 'pending', { ...data, eventId: 'fair', eventName: 'Fair' }); make(h); assert.equal(button(h), 'Add 1 card'); await add(h); assert.deepEqual(written(h).map(w => [w[1], w[2].eventId, 'firstId' in w[2]]), [['p_ev_a_2', 'ev', false]], 'its row in the Google Sheet still answers to the old id');
  h.writes.length = 0; h.put('dew', 'too', 'pending', { eventId: 'fair', eventName: 'Fair', planTask: 'a', firstId: 'p_ev_a_2' }); make(h); await add(h); assert.deepEqual(written(h).map(w => w[1]), ['p_ev_a_3'], 'the second one has gone the same way');
  /* Back among the shared cards: it is still the one from its plan. */
  h.writes.length = 0; c.openEdit('boss', id); h.field('m-evt-on').checked = true; c.saveTask(); await h.settle(); assert.deepEqual([h.writes[0][0], h.writes[0][2].firstId], ['event_tasks', 'p_ev_a']);
  /* One that is not from a plan keeps its first id as well: its rows in the Google Sheet answer to it. */
  const other = page(); other.share('s', 'pending', ['boss']); other.c.openEdit('boss', 's'); other.field('m-evt-on').checked = false; other.c.saveTask(); await other.settle(); assert.deepEqual([other.writes[0][0], other.writes[0][2].firstId], ['boss_tasks', 's']);
});
test('a name that was typed for a card that somebody else has been given in the meantime is not lost', () => {
  const h = page({ cards: [{ id: 's', assignees: ['dew'], status: 'waiting' }] }), { c } = h; c.MarcomWait.ask('dew', 's'); c.MarcomWait.typed('Khun Nok'); c.eventTasks[0].assignees = ['o']; c.MarcomWait.save({ querySelector: () => ({ focus() {} }) });
  assert.deepEqual(h.writes.map(w => [w[0], w[1], w[2].waitFor]), [['event_tasks', 's', 'Khun Nok']]);
  const form = page({ cards: [{ id: 's', assignees: ['dew'], status: 'waiting' }] }); form.c.openEdit('dew', 's'); form.field('m-evt-on').checked = true; form.c.eventTasks[0].assignees = ['o']; form.pick('m-priority', 'high'); assert.equal(form.field('m-wait-since').value || '', '', 'nobody has said since when: no day is made up for it');
});
test('in the form a card that nobody has yet stays so; a new one, and one of an own board, name the person', () => {
  const h = page(), { c } = h; Object.assign(c, { knownEvents: () => [], esc: c.escHtml, order: () => people, nm: c.memberName, stampText: () => '', evtToggle() {} }); vm.runInContext(between('window.evtFill=function(', 'window.evtPeopleSync='), c);
  const on = (task, who) => { c.evtFill(task, who); return h.field('m-evt-people').querySelectorAll('.evt-chip').filter(x => x.classList.contains('on') && x.querySelector('input').checked).map(x => x.dataset.w); };
  assert.deepEqual([on({ __src: 'event', assignees: [] }, 'boss'), on({ __src: 'event', assignees: ['o', 'dew'] }, 'boss'), on({ topic: 'x' }, 'dew'), on(null, 'junior')], [[], ['dew', 'o'], ['dew'], ['junior']]);
});
test('the button stands on the page of an event for those two alone, and the run-up is shown when the cards are there', () => {
  const head = role => { const h = page({ role }); Object.assign(h.c, { esc: h.c.escHtml, accBtn: () => 'btn-navy' }); vm.runInContext(between('  function planBtn(', '  window.evwsPlanned'), h.c); return h.c.planBtn('dew', FEB); };
  assert.match(head('admin'), /onclick="MarcomPlan\.make\('dew',&quot;ev&quot;\)"/); assert.equal(head('dew'), ''); assert.equal((html.match(/\+planBtn\(w,ev\)/g) || []).length, 3);
  const h = page(), shown = [], place = h.document.createElement('div'); place.id = 'boss-sub-events'; h.field('panel-boss').appendChild(place); Object.assign(h.c, { ST: { boss: { open: 'ev', tab: 'overview' } }, evwsTab: (...a) => shown.push(a.join()) }); vm.runInContext(between('  var FIELD=', '  /* Step 121: the cards of an event') + between('  window.evwsPlanned=', '  function wsHeadHTML('), h.c);
  h.c.evwsPlanned('boss', 'ev'); h.c.evwsPlanned('boss', 'x'); h.c.ST.boss.tab = 'tasks'; h.c.evwsPlanned('boss', 'ev'); assert.deepEqual(shown, ['boss,timeline']); h.c.ST.boss.tab = 'notes'; place.innerHTML = '<div class="ews-body"><textarea id="note"></textarea></div>'; h.field('note').defaultValue = ''; h.field('note').value = 'Half a sen'; h.c.evwsPlanned('boss', 'ev'); assert.equal(shown.length, 1, 'something half written stays'); h.field('note').value = ''; h.c.evwsPlanned('boss', 'ev'); assert.equal(shown.length, 2);
});
test('with the keyboard: it stays on its button when the page of the event shows another part', () => {
  const h = eventsPage({ events: [{ id: 'fair', name: 'Fair', day: 6 }], shared: [{ id: 's', eventId: 'fair', assignees: [], due: 2 }] }), at = () => h.document.activeElement, button = (does, who = 'boss') => h.page(who).querySelectorAll('button').find(b => (b.getAttribute('onclick') || '').includes(does)), tab = () => h.text(h.page('boss').querySelector('.ews-tab.act'));
  h.c.evwsOpenEvent('boss', 'fair'); button("evwsTab('boss','timeline')").focus(); h.c.evwsTab('boss', 'timeline'); assert.equal(tab(), 'Timeline'); same(at(), button("evwsTab('boss','timeline')"), 'on the tab that was pressed'); assert.ok(at().isConnected !== false && h.page('boss').contains(at()));
  button("evwsTab('boss','overview')").focus(); h.c.evwsTab('boss', 'overview'); button("evwsAddTask(").focus(); h.c.evwsPlanned('boss', 'fair'); assert.equal(tab(), 'Timeline'); same(at(), button("evwsAddTask("), 'and on the head, when the run-up is shown');
  h.document.byMouse = true; button("evwsTab('boss','notes')").focus(); h.c.evwsTab('boss', 'notes'); assert.ok(!h.page('boss').contains(at()), 'a press with the mouse puts it nowhere'); h.document.byMouse = false; h.c.evwsBack('boss'); assert.ok(h.page('boss').querySelector('.ews') === null);
});
test('the run-up is not shown over a form that is open, whatever was changed in it', () => {
  const h = eventsPage({ events: [{ id: 'fair', name: 'Fair', day: 6, suppliers: [{ id: 's1', name: 'Tents', status: 'Contacted' }] }] }), tab = () => h.text(h.page('boss').querySelector('.ews-tab.act')); h.c.evwsOpenEvent('boss', 'fair'); h.c.evwsTab('boss', 'suppliers');
  h.c.evwsForm('boss', 'supplier', 's1'); h.c.evwsPlanned('boss', 'fair'); assert.match(tab(), /^Suppliers/); h.c.evwsCancelForm('boss'); h.c.evwsPlanned('boss', 'fair'); assert.equal(tab(), 'Timeline');
});
test('an event that is in an old list of one person as well is the same event, and so are its cards', () => {
  const h = eventsPage({ events: [{ id: 'fair', name: 'Fair', day: 6 }], shared: [{ id: 's', eventId: 'old', eventName: 'Fair', assignees: ['dew'], due: 2 }] }); h.c.DATA.dew.events = [{ id: 'old', name: ' fair', date: h.date(6) }];
  assert.equal(h.c.evWork(h.c.teamEvents()).fair.all, 1); h.c.DATA.dew.events[0].date = h.date(9); const work = h.c.evWork(h.c.teamEvents()); assert.deepEqual([work.fair.all, work.old.all], [0, 1], 'on another day it is another one');
});
test('"Open the template" goes to it on the own Templates page', () => {
  for (const [role, w] of [['admin', 'boss'], ['junior', 'junior']]) {
    const h = page({ role, open: w, terms: [...termsOf(t('a')), { id: 't3', name: 'Term 3', events: [{ id: 'far', name: 'Far away', tasks: [t('z')] }] }] }), went = []; Object.assign(h.c, { switchTab: x => went.push(x), switchSub: (x, sub, tab) => went.push(x + '/' + sub + '/' + !!tab) }); const tab = h.document.createElement('button'); tab.className = 'st-sop'; h.field('panel-' + w).appendChild(tab);
    h.c.__sopSearch(w, 'nothing'); h.c.__sopShow('far'); assert.deepEqual(went, [w, w + '/sop/true']); assert.match(h.text(h.field('sop-' + w + '-right')), /Far away/); assert.match(h.text(h.field('sop-' + w + '-right')), /Task z/, 'and the search does not hide it'); went.length = 0; h.c.__sopShow('lost'); assert.deepEqual(went, []);
  }
  assert.match(html, /<button class="sub-tab act-boss st-sop" onclick="switchSub\('boss','sop',this\)">/); assert.match(html, /<button class="sub-tab st-sop" onclick="switchSub\(\\''\+w\+'\\',\\'sop\\',this\)">/);
});
test('the old way, one form after the other, has left nothing behind', () => {
  for (const name of ['index.html', 'assets/task-draft.js', 'assets/ui-dialogs.js', 'assets/ready-lists.js']) assert.doesNotMatch(read(name), /__sop(Batch|OpenNext|AddAll|Saving)|Add All Tasks/, name);
});

/* ---- Its look ---- */
test('looks: hidden is hidden, a finger finds everything, and nothing makes an iPhone zoom', () => {
  assert.ok(block.length > 500); for (const id of ['plan-body', 'plan-days', 'plan-every']) assert.match(block, new RegExp('#' + id + '[^{}]*\\)\\[hidden\\]\\{display:none;\\}')); assert.match(block, /\.pl-row:not\(\.pl-open\) \.pl-more\{display:none;\}/);
  assert.match(block, /@media\(max-width:600px\),\(pointer:coarse\)\{\s*html body #plan-modal :is\(\.form-input,\.form-select\)\{font-size:16px;\}\s*#plan-modal \.evt-chip\{min-height:40px;\}\s*#plan-days\{min-height:40px;\}/); assert.match(block, /\.pl-line\{[^}]*min-height:44px/); assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{\.pl-caret\{transition:none;\}\}/);
  assert.match(block, /\.pl-passed\{[^}]*color:var\(--st-waiting-ink,var\(--st-waiting\)\)/); assert.doesNotMatch(block, /#[0-9a-f]{3,6}\b(?![^{]*\{)/i, 'its colours are those of the app');
});
test('each name in the dialog belongs to one thing only, and every field has a name', () => {
  const h = make(page({ tasks: [t('a'), t('b')] })), all = h.field('plan-modal').querySelectorAll('[id]').map(e => e.getAttribute('id')); assert.equal(new Set(all).size, all.length); for (const id of all) assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length <= 1, true, id);
  for (const field of h.field('plan-modal').querySelectorAll('input,select')) assert.ok(field.getAttribute('aria-label') || field.closest('label') || h.field('plan-modal').querySelectorAll('label').some(l => l.getAttribute('for') === field.getAttribute('id')), field.getAttribute('id'));
  assert.equal(h.field('plan-hint').getAttribute('role'), 'status'); assert.match(read('assets/ui-dialogs.js'), /\|plan-modal\|/);
});
