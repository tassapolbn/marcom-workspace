/* Step 142: when an event gets another day its open cards may move along, all in one go, with one Undo; an event that is
   over can be kept as a template; and the form of an event saves only what was changed in it. The form, event-cards.js, the
   Templates page and the cards of an event run here on a small page (board-page.mjs). Today is Thursday 17 December 2026;
   the school is closed from 23 December until 1 January. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, names as called, people, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 142: the cards of an event')).split(/\/\* Step 14[3-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const same = (a, b, what) => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & \'co\'';
const MAIN = 'sop_templates/main', LISTS = 'sop_templates/lists', GONE = null; /* what the test's database writes for "take it away" */

const t = (id, more) => ({ id, title: 'Task ' + id, ...more });
const ev = (id, name, date, more) => ({ id, name, date, time: '', category: '', notes: '', color: '', textColor: '', ...more });
const termsOf = (...tasks) => [{ id: 't1', name: 'Term 1', events: [{ id: 'e1', name: 'Sports Day', tasks }, { id: 'e2', name: 'Fair', tasks: [] }] }, { id: 't2', name: 'Term 2', events: [{ id: 'e3', name: 'Book Week', tasks: [t('k')] }] }];
const FEB = ev('ev', 'Sports Day', '2027-02-15', { color: '#d6336c' }); /* a Monday, in 60 days */
const DAY = 86400000, far = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

/* The page with its events, templates, shared cards and the cards on the boards. The database takes everything at once; the
   page hears of it when the test says so (hear). h.follow: what the Google Sheet and the calendar were told. */
function page({ tasks = [], terms = termsOf(...tasks), events = [FEB], cards = [], own = {}, answers = {}, ...options } = {}) {
  const docs = Object.fromEntries(events.map(({ id, ...data }) => ['school_events/' + id, data]));
  const h = boardPage({ templates: true, ...options, docs: { [MAIN]: { terms }, ...docs, ...options.docs } }), c = h.c;
  const more = h.document.createElement('div'); more.innerHTML = between('<div class="modal-overlay" id="event-modal"', '<script src="assets/ui-render.js">').replace(/<span class="t24-mount"[^>]*><\/span>/, '<input id="ev-time">'); h.document.body.appendChild(more);
  Object.assign(h, { events: plain(events), follow: [], closes: [], stays: [], old: {} });
  Object.defineProperty(c, 'schoolEvents', { get: () => h.events });
  Object.assign(c, { teamEvents: () => h.events, eventsRef: c.db.collection('school_events'), eventsRefOf: () => c.eventsRef, WS: people, curTab: () => 'boss', tabLabel: w => w,
    DATA: Object.fromEntries(['dew', 'o', 'junior'].map(w => [w, { events: [], eventsRef: c.db.collection(w + '_events') }])), eventsOf: w => h.events.concat((c.DATA[w] || {}).events || []),
    taskCanonicalWs: x => (x.assignees || [])[0] || '', stampEdit: () => ({ lastEditedAt: 'now', lastEditedBy: c.meEmail() }), createTaskForEvent() {}, evwsOpenEvent() {},
    sheetMoveMany: list => { h.follow.push(['sheet', ...plain(list.map(x => [x.who, x.id, x.before.dueDate, x.after.dueDate, x.before.__src || 'own', x.ref.list]))]); },
    gcsMoveMany: list => { h.follow.push(['calendar', ...list.map(x => x.id)]); } });
  c.MarcomDialogs.requestClose = (id, title, close, stay) => { if (!h.dirty) return close(); h.asked.push(title); h.closes.push(close); h.stays.push(stay); };
  vm.runInContext(read('assets/event-board.js') + 'var eventEditId=null,eventModalWho="boss",eventWas={};' + between('function evDays(', 'function evShowAll(') + between('const EV_COLORS=', 'function closeEventModal(')
    + between('function closeEventModal(', 'function deleteEvent(') + between('function eventRefById(', 'function eventLinkedWork(')
    + 'function evById(w,id){return evSorted(w).find(function(e){return e.id===id;})||null;}' + between('  /* as: the event as it was', '  window.evwsCards=tasksFor;') + 'window.evwsCards=tasksFor;', c);
  c.answers = { ...Object.fromEntries(['sop', 'ready-made lists', 'closed days', 'shared', 'events', ...people.map(w => w + ' tasks')].map(x => [x, true])), ...answers };
  /* The database has the event as soon as it is saved, the page a moment later. */
  const write = h.write; h.write = change => write(change).then(() => { const [list, id, data, how] = change; if (/events$/.test(list) && !how) { const at = list + '/' + id; h.docs[at] = { ...h.docs[at], ...plain(data) }; } });
  for (const { id, assignees = [], status = 'pending', ...rest } of cards) h.share(id, status, assignees, rest);
  for (const [w, list] of Object.entries(own)) for (const { id, status = 'pending', ...rest } of list) h.put(w, id, status, rest);
  return h;
}
const val = (h, id) => h.field(id).value;
const isOpen = (h, id = 'cards-modal') => h.field(id).classList.contains('open');
const form = (h, id = 'ev', who = 'boss') => { h.c.openEventModal(id, who); return h; };
const fill = (h, more) => { for (const [name, value] of Object.entries(more)) h.field('ev-' + name).value = value; return h; };
const save = async h => { h.c.saveEvent(); await h.settle(); return h; };
/* The form of the event is opened, gets its new day, and is saved. */
const move = async (h, date, more = {}, id = 'ev', who = 'boss') => { form(h, id, who); fill(h, { date, ...more }); return save(h); };
const events = h => h.writes.filter(w => w[0] === 'school_events');
const written = h => h.writes.filter(w => /tasks$/.test(w[0]));
const lines = h => [...h.field('cards-list').children];
const part = (h, row, name) => h.text(row.querySelector(name));
const names = h => isOpen(h) ? lines(h).map(r => part(h, r, '.pl-name')) : 'it is closed';
const dates = h => lines(h).map(r => part(h, r, '.pl-date'));
const notes = h => lines(h).map(r => part(h, r, '.pl-note'));
const marks = h => lines(h).map(r => r.querySelectorAll('.sop-mark').map(h.text));
const box = (h, id) => h.field('cards-on-' + id);
const ticks = h => lines(h).map(r => r.querySelector('input').checked);
const tick = (h, id, on) => { const b = id === 'all' ? h.field('cards-all') : box(h, id); b.checked = on; h.run(b, 'onchange'); return h; };
const title = h => h.text(h.field('cards-title')), hint = h => h.text(h.field('cards-hint')), count = h => h.text(h.field('cards-count')), button = h => h.text(h.field('cards-go'));
const go = async h => { h.press(h.field('cards-go')); await h.settle(); await h.settle(); return h; };
const leave = h => h.press(h.field('cards-leave'));
const last = h => h.toasts.at(-1);
/* The page hears of what was written. */
const hear = h => {
  for (const [list, id, data, how] of h.writes.splice(0)) {
    if (list === 'school_events') { h.doc(list + '/' + id, data); const at = h.events.findIndex(e => e.id === id); if (how === 'add') h.events.push({ id, ...data }); else h.events[at] = { ...h.events[at], ...data }; }
    else if (list === 'sop_templates') h.doc(list + '/' + id, data, how); else for (const [name, value] of Object.entries(data)) { const card = h.find(id); if (value === null) delete card[name]; else card[name] = value; }
  }
  return h;
};
/* What each card was given, without the stamps. */
const given = h => Object.fromEntries(written(h).map(([, id, { lastEditedAt, lastEditedBy, sortOrder, ...data }]) => [id, data]));
const due = h => Object.fromEntries(Object.entries(given(h)).map(([id, x]) => [id, x.dueDate]));

/* ---- The form of an event ---- */
test('the form of an event saves only what was changed in it, and nothing at all when nothing was', async () => {
  const h = page({ events: [ev('ev', 'Sports Day', '2027-02-15', { time: '09:00', notes: 'On the pitch', category: 'Exam week', color: '#d6336c', textColor: '#101010' })] });
  await save(form(h)); assert.deepEqual([h.writes, isOpen(h, 'event-modal'), h.toasts], [[], false, []]);
  await save(fill(form(h), { name: ' Sports Day 2027 ' })); assert.deepEqual(h.writes, [['school_events', 'ev', { name: 'Sports Day 2027' }]], 'neither the category that is not in the menu nor the dark letters are wiped');
  h.writes.length = 0; await save(fill(form(h), { notes: '', time: '' })); assert.deepEqual(h.writes, [['school_events', 'ev', { time: '', notes: '' }]], 'what was emptied is empty');
});

test('a new event gets everything the form holds, and needs a name and a date', async () => {
  const h = page({ events: [] }); form(h, null); assert.equal(h.text(h.field('event-modal-title')), 'Add Event \u00b7 Boss');
  for (const typed of [{}, { name: 'Fair', date: '' }, { name: '  ', date: '2027-03-01' }]) { await save(fill(h, typed)); assert.deepEqual([h.writes, h.toasts.splice(0).map(x => x.text), isOpen(h, 'event-modal')], [[], ['Please enter an event name and a date.'], true]); }
  await save(fill(h, { name: 'Fair', date: '2027-03-01' })); assert.deepEqual(h.writes, [['school_events', 'new1', { createdAt: 'now', name: 'Fair', date: '2027-03-01', time: '', category: '', notes: '', color: '', textColor: '' }, 'add']]);
  assert.equal(isOpen(h), false, 'a new event has no cards to ask about');
});

test('an event that is not saved is said, and "Open again" brings back what was typed over the event as it is now', async () => {
  const h = page(); h.refuse = 'unavailable'; await save(fill(form(h), { name: 'Big Sports Day', notes: 'Bring water' }));
  assert.match(last(h).text, /^Could not save the event: no/); assert.equal(last(h).actionLabel, 'Open again'); assert.equal(isOpen(h, 'event-modal'), false);
  h.events[0] = { ...h.events[0], time: '08:30', name: 'Sports Day (new)' }; h.refuse = false; last(h).action(); await h.settle();
  assert.deepEqual([val(h, 'ev-name'), val(h, 'ev-notes'), val(h, 'ev-time'), h.dirty], ['Big Sports Day', 'Bring water', '08:30', 1], 'it stands there as not saved yet');
  await save(h); assert.deepEqual(h.writes, [['school_events', 'ev', { name: 'Big Sports Day', notes: 'Bring water' }]], 'and what a colleague has changed in the meantime stays');
});

test('a new event that is not saved comes back as a new one, with everything that was typed', async () => {
  const h = page({ events: [] }); h.refuse = 'permission-denied'; form(h, null); await save(fill(h, { name: 'Fair', date: '2027-03-01', notes: 'Tents' }));
  assert.match(last(h).text, /^Could not save the event: your account does not have permission/); h.refuse = false; last(h).action(); await save(h);
  assert.deepEqual([h.writes.length, h.writes[0][3], h.writes[0][2].name, h.writes[0][2].notes], [1, 'add', 'Fair', 'Tents']);
});

test('an event that somebody has deleted in the meantime is said, and can be made again with all of its fields', async () => {
  const h = page({ events: [ev('ev', 'Sports Day', '2027-02-15', { notes: 'On the pitch' })] }); form(h); fill(h, { name: 'Big Sports Day' }); h.refuse = 'not-found'; await save(h);
  assert.match(last(h).text, /^Somebody has deleted this event in the meantime, so your changes are not saved\.$/); h.refuse = false; h.events.length = 0; last(h).action(); await save(h);
  assert.deepEqual([h.writes[0][3], h.writes[0][2].name, h.writes[0][2].date, h.writes[0][2].notes], ['add', 'Big Sports Day', '2027-02-15', 'On the pitch']);
});

test('an event out of an old list of one person is changed where it is kept, and so are its cards', async () => {
  const h = page({ events: [], cards: [{ id: 'a', eventId: 'old', dueDate: '2027-02-08' }], docs: { 'junior_events/old': { date: '2027-02-22' } } }); h.c.DATA.junior.events = [ev('old', 'Induction', '2027-02-15')];
  await move(h, '2027-02-22', {}, 'old', 'junior'); assert.deepEqual(h.writes, [['junior_events', 'old', { date: '2027-02-22' }]]); await go(h); assert.deepEqual(due(h), { a: '2027-02-15' });
});

/* ---- The question ---- */
test('an event that moves asks for its open cards, each with its old and its new day', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', topic: 'Sports Day: Poster', assignees: ['dew'], dueDate: '2027-02-01', priority: 'high' }, { id: 'b', eventId: 'ev', topic: 'Sports Day: Tent', dueDate: '2027-02-10' },
    { id: 'done', eventId: 'ev', status: 'done', dueDate: '2027-02-02' }, { id: 'off', eventId: 'ev', status: 'canceled', dueDate: '2027-02-02' }, { id: 'none', eventId: 'ev', dueDate: '' }, { id: 'other', eventId: 'x', dueDate: '2027-02-02' }],
  own: { o: [{ id: 'c', eventId: 'ev', topic: 'Photos', dueDate: '2027-02-15' }] } });
  await move(h, '2027-02-22'); assert.equal(isOpen(h), true); assert.equal(title(h), 'Move its 3 open cards too?'); assert.equal(h.text(h.field('cards-for')), 'Sports DayMon 15 Feb to Mon 22 Feb');
  assert.deepEqual(names(h), ['Poster', 'Tent', 'Photos'], 'without the name of the event'); assert.deepEqual(dates(h), ['Mon 8 Feb', 'Wed 17 Feb', 'Mon 22 Feb']); assert.deepEqual(notes(h), ['was Mon 1 Feb', 'was Wed 10 Feb', 'was Mon 15 Feb']);
  assert.deepEqual(marks(h), [['Dew', 'High priority'], ['No one yet'], ['O']]); assert.deepEqual([count(h), button(h), hint(h), h.text(h.field('cards-leave'))], ['3 of 3 cards', 'Move 3 cards', '', 'Leave them']);
  assert.deepEqual([h.field('cards-fields').hidden, h.field('cards-body').hidden], [true, false]); assert.deepEqual(events(h), [['school_events', 'ev', { date: '2027-02-22' }]]); assert.deepEqual(written(h), [], 'nothing is moved before the press');
});

test('one card is asked for in one', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }] }); await move(h, '2027-02-22'); assert.deepEqual([title(h), count(h), button(h)], ['Move its open card too?', '1 of 1 card', 'Move 1 card']);
});

test('nothing is asked when no day changes, the old or the new day is none, the new one is over, or no card has to move', async () => {
  const cards = [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }];
  for (const [what, setup, date, more] of [['the same day', { cards }, '2027-02-15', { name: 'Other' }], ['yesterday', { cards }, '2026-12-16'], ['no old day', { cards, events: [ev('ev', 'Sports Day', '')] }, '2027-02-22'],
    ['a day that is none', { cards, events: [ev('ev', 'Sports Day', 'soon')] }, '2027-02-22'], ['no cards', {}, '2027-02-22'], ['only finished ones', { cards: [{ ...cards[0], status: 'done' }, { id: 'b', eventId: 'ev', dueDate: '' }] }, '2027-02-22']]) {
    const h = page(setup); await move(h, date, more); assert.deepEqual([isOpen(h), h.toasts.length, events(h).length], [false, 0, 1], what);
    if (/day/.test(what)) { const slow = page(setup); delete slow.c.answers['dew tasks']; await move(slow, date, more); assert.equal(isOpen(slow), false, what + ', before all cards are here'); }
  }
  const today = page({ cards }); await move(today, '2026-12-17'); assert.equal(isOpen(today), true, 'today is no day that is over');
});

test('an event of last week that gets a day to come takes its open cards along', async () => {
  const h = page({ events: [ev('ev', 'Sports Day', '2026-12-10')], cards: [{ id: 'a', eventId: 'ev', dueDate: '2026-12-08' }, { id: 'b', eventId: 'ev', dueDate: '2026-12-14' }] });
  await move(h, '2027-02-11'); assert.deepEqual(dates(h), ['Tue 9 Feb', 'Mon 15 Feb']);
});

/* ---- Where a card goes ---- */
const cardAt = (dueDate, more) => ({ id: 'a', eventId: 'ev', dueDate, ...more });
const goes = async (from, to, card, setup = {}) => { const h = page({ events: [ev('ev', 'Sports Day', from)], cards: [card], ...setup }); await move(h, to); return isOpen(h) ? [...dates(h), ...notes(h)] : null; };
test('a card keeps its distance to the event, away from weekends and closed days', async () => {
  assert.deepEqual(await goes('2027-02-15', '2027-02-24', cardAt('2027-02-12')), ['Fri 19 Feb', 'was Fri 12 Feb'].map(x => x.replace('Fri 19 Feb', 'Thu 18 Feb')), 'three days before is a Sunday; Friday 19 February is a closed day');
  assert.deepEqual(await goes('2027-02-15', '2027-02-18', cardAt('2027-02-17')), ['Mon 22 Feb', 'was Wed 17 Feb'], 'two days after is a Saturday, and it moves away from the event');
  assert.deepEqual(await goes('2027-02-15', '2027-02-20', cardAt('2027-02-15')), ['Sat 20 Feb', 'was Mon 15 Feb'], 'the day of the event itself, also on a weekend');
  assert.deepEqual(await goes('2027-01-20', '2027-01-15', cardAt('2027-01-06')), ['Tue 22 Dec', 'was Wed 6 Jan'], 'over the holidays');
});

test('a card that was on a weekend before the event may be on one again', async () => {
  assert.deepEqual(await goes('2027-02-14', '2027-02-21', cardAt('2027-02-13')), ['Sat 20 Feb', 'was Sat 13 Feb'], 'the tents go up on the Saturday before');
  assert.deepEqual(await goes('2027-02-19', '2027-02-26', cardAt('2027-02-12')), ['Fri 19 Feb', 'was Fri 12 Feb'].map((x, i) => i ? x : 'Thu 18 Feb'), 'one of a school day is not on a closed day');
});

test('a day that has passed already becomes the next working day, in amber, or today when the event is that near', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-01-11' }, { id: 'b', eventId: 'ev', dueDate: '2027-02-12' }] }); await move(h, '2027-01-08');
  assert.deepEqual([dates(h), notes(h)], [['Fri 18 Dec', 'Tue 5 Jan'], ['was Mon 11 Jan \u00b7 Fri 4 Dec has passed', 'was Fri 12 Feb']]); assert.deepEqual(lines(h).map(r => r.querySelector('.pl-note').classList.contains('pl-passed')), [true, false]);
  assert.deepEqual(await goes('2027-02-15', '2026-12-18', cardAt('2027-02-10')), ['Thu 17 Dec', 'was Wed 10 Feb \u00b7 Sun 13 Dec has passed']);
});

test('a card never gets later because its event comes nearer, and one that keeps its day is not asked for', async () => {
  assert.equal(await goes('2027-02-15', '2027-01-08', cardAt('2026-12-17')), null, 'due today: it is not put off until tomorrow'); assert.deepEqual(await goes('2027-02-15', '2027-01-08', cardAt('2026-12-21')), ['Fri 18 Dec', 'was Mon 21 Dec \u00b7 Fri 13 Nov has passed']);
  assert.equal(await goes('2027-02-15', '2027-01-08', cardAt('2026-12-18')), null, 'due on the next working day already');
  assert.equal(await goes('2027-02-15', '2027-02-16', cardAt('2027-02-12')), null, 'three days before is a Saturday now, which goes back to that Friday');
});

test('a card that is late and would be late again stays late; one that gets a day to come moves', async () => {
  assert.equal(await goes('2027-01-15', '2027-01-18', cardAt('2026-12-09')), null, 'it would be due on 12 December, which is over as well');
  assert.deepEqual(await goes('2027-01-15', '2027-02-15', cardAt('2026-12-09')), ['Fri 8 Jan', 'was Wed 9 Dec']);
});

test('a card where its plan has put it goes where the plan puts it now, one that was moved by hand keeps its distance', async () => {
  /* Two weeks before 16 January is Saturday 2 January; the school is closed until then, so the plan has put it on 22 December. */
  const card = (dueDate, more) => cardAt(dueDate, { planTask: 'k1', planDay: -14, planDue: '2026-12-22', ...more });
  assert.deepEqual(await goes('2027-01-16', '2027-01-30', card('2026-12-22')), ['Fri 15 Jan', 'was Tue 22 Dec'], 'two weeks before the new day, whatever has become of its template');
  assert.deepEqual(await goes('2027-01-16', '2027-01-30', card('2026-12-22', { planDay: undefined, planDue: undefined }), { tasks: [t('k1', { day: -14 })] }), ['Tue 5 Jan', 'was Tue 22 Dec'], 'it has got its day by hand: 25 days before');
  assert.deepEqual(await goes('2027-01-16', '2027-01-30', card('2027-01-12')), ['Tue 26 Jan', 'was Tue 12 Jan'], 'moved by hand');
  /* Made on 14 December for a day that had passed then: the next working day after that one. */
  assert.deepEqual(await goes('2026-12-22', '2027-01-22', card('2026-12-15', { planDue: '2026-12-15' })), ['Fri 8 Jan', 'was Tue 15 Dec']);
});

test('a card of a plan stays one: back on the old day of the event it is back on its old day; one that was moved by hand leaves it', async () => {
  const card = { planTask: 'k1', planDay: -14, planDue: '2027-02-01' }, h = page({ cards: [cardAt('2027-02-01', card), cardAt('2027-02-03', { ...card, id: 'b' })] });
  /* Two weeks before 22 December has passed, so it comes as near as it can; the one of three days later as well. */
  await move(h, '2026-12-22'); await go(h); assert.deepEqual(given(h), { a: { dueDate: '2026-12-18', planDue: '2026-12-18' }, b: { dueDate: '2026-12-18', planDue: '' } }); hear(h);
  await move(h, '2027-02-15'); await go(h); assert.deepEqual(given(h), { a: { dueDate: '2027-02-01', planDue: '2027-02-01' }, b: { dueDate: '2027-02-11' } }, 'the plan still knows its day; by hand it is four days before the event now'); const { undo } = last(h); hear(h);
  undo(); await h.settle(); await h.settle(); assert.deepEqual(given(h), { a: { dueDate: '2026-12-18', planDue: '2026-12-18' }, b: { dueDate: '2026-12-18' } }, 'Undo puts back both');
});

test('a card of a plan that keeps its day while its shoot moves along keeps what its plan says of it', async () => {
  /* Sixty days before the nearer day has passed, so the card stays where it is, on the day of its plan or on one given by hand. */
  const card = (id, planDue) => cardAt('2026-12-17', { id, planTask: id, planDay: -60, planDue, mdTaken: '2027-02-10' }), h = page({ cards: [card('a', '2026-12-17'), card('b', '2026-12-16')] });
  await move(h, '2027-02-08'); await go(h); assert.deepEqual(written(h).map(([, id, data]) => [id, Object.keys(data).sort()]), ['a', 'b'].map(id => [id, ['lastEditedAt', 'lastEditedBy', 'mdTaken', 'sortOrder']])); assert.deepEqual(given(h), { a: { mdTaken: '2027-02-03' }, b: { mdTaken: '2027-02-03' } });
});

test('an event that comes nearer makes no card later, one that is put off may', async () => {
  /* Today is a Saturday, and so is the day before Sunday 20 December: the plan would have the card today, when that Friday was. */
  const card = cardAt('2026-12-18', { planDay: -1, planDue: '2026-12-18' }), today = { now: '2026-12-19T10:00:00' };
  assert.equal(await goes('2026-12-21', '2026-12-20', card, today), null); assert.deepEqual(await goes('2026-12-19', '2026-12-20', card, today), ['Sat 19 Dec', 'was Fri 18 Dec']);
});

test('a shoot, an upload and the day the watermark goes move along, but not one that has been', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', topic: 'Both', assignees: ['o'], dueDate: '2027-02-17', mdTaken: '2027-02-15', mdUpload: '2027-02-18', mdWatermark: '2027-03-04' }, { id: 'b', eventId: 'ev', topic: 'Shoot only', assignees: ['o'], dueDate: '', mdTaken: '2027-02-13' },
    { id: 'c', eventId: 'ev', topic: 'Has been', assignees: ['o'], dueDate: '2027-02-16', mdTaken: '2026-12-10', mdUpload: '2026-12-11', mdWatermark: '2027-02-20' }, { id: 'd', eventId: 'ev', topic: 'No upload', assignees: ['o'], dueDate: '2027-02-16', mdTaken: '', mdWatermark: '2027-02-20' }] });
  await move(h, '2027-02-22'); assert.deepEqual(names(h), ['Shoot only', 'Has been', 'No upload', 'Both']); assert.deepEqual(marks(h)[3], ['O', 'Shoot Mon 22 Feb', 'Upload Thu 25 Feb']);
  assert.deepEqual([dates(h)[0], notes(h)[0], marks(h)[0]], ['Sat 20 Feb', 'was Sat 13 Feb', ['O', 'Shoot Sat 20 Feb']]); await go(h);
  assert.deepEqual(given(h), { a: { dueDate: '2027-02-24', mdTaken: '2027-02-22', mdUpload: '2027-02-25', mdWatermark: '2027-03-11' }, b: { mdTaken: '2027-02-20' }, c: { dueDate: '2027-02-23' }, d: { dueDate: '2027-02-23' } });
});

test('a shoot whose day has passed comes as near as it can, but never later than it was', async () => {
  const shoot = more => ({ id: 'a', eventId: 'ev', dueDate: '', ...more }), at = async (more, to) => { const h = page({ cards: [shoot(more)] }); await move(h, to); if (!isOpen(h)) return null; const r = [dates(h)[0], notes(h)[0]]; await go(h); return [...r, given(h).a]; };
  assert.deepEqual(await at({ mdTaken: '2027-01-11', mdUpload: '2027-02-16' }, '2027-01-08'), ['Fri 18 Dec', 'was Mon 11 Jan \u00b7 Fri 4 Dec has passed', { mdTaken: '2026-12-18', mdUpload: '2027-01-11' }]); assert.equal(await at({ mdTaken: '2026-12-17' }, '2027-01-08'), null, 'a shoot of today is not put off because the event comes nearer');
  assert.deepEqual(await at({ mdTaken: '2026-12-17' }, '2027-02-22'), ['Tue 22 Dec', 'was Thu 17 Dec', { mdTaken: '2026-12-22' }], 'but with an event that is put off');
});

test('cards that know only the name of their event are asked for too, also when it gets another name with its new day', async () => {
  const h = page({ cards: [{ id: 'a', eventLabel: 'Sports Day', topic: 'Sports Day: Poster', dueDate: '2027-02-01' }, { id: 'b', eventId: 'gone', eventName: ' sports  day ', dueDate: '2027-02-02' }, { id: 'c', eventLabel: 'Fair', dueDate: '2027-02-02' }] });
  await move(h, '2027-02-22', { name: 'Big Sports Day' }); hear(h); h.hear('marcom-answer').forEach(fn => fn()); h.wait(300);
  assert.equal(h.events[0].name, 'Big Sports Day'); assert.deepEqual(names(h), ['Poster', 'Shared b']); assert.equal(h.text(h.field('cards-for')), 'Big Sports DayMon 15 Feb to Mon 22 Feb');
});

test('when a card that moves is in the Google Calendar, it is said that its entry takes the times of the card', async () => {
  const says = 'Entries in the Google Calendar move along and get the times of their cards: times that were only typed there by hand are lost.', linked = { gcalEventId: 'g1', gcalOwner: 'boss', calendarAddedAt: 'then' };
  for (const [entry, said] of [[{}, ''], [linked, says], [{ gcalEventId: 'g1' }, says], [{ calendarAskedAt: 'then', calendarAskedDay: '2027-02-01' }, says], [{ calendarAddedAt: 'then' }, says], [{ gcalEventId: null, calendarAddedAt: null, calendarAskedAt: null }, '']]) { const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', ...entry }, { id: 'b', eventId: 'ev', dueDate: '2027-02-02' }] }); await move(h, '2027-02-22'); assert.equal(hint(h), said); }
  /* One that stays, because it is over or on the board of somebody else, does not count. */
  const over = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', status: 'done', ...linked }, { id: 'b', eventId: 'ev', dueDate: '2027-02-02' }] }); await move(over, '2027-02-22'); assert.equal(hint(over), '');
  for (const mine of [linked, {}]) { const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', ...mine }], own: { dew: [{ id: 'c', eventId: 'ev', dueDate: '2027-02-03', ...linked }] }, role: 'o' }); await move(h, '2027-02-22', {}, 'ev', 'o'); assert.equal(hint(h), '1 more card is on the board of Dew. Only the owner or Boss can move it.' + (mine.gcalEventId ? ' ' + says : '')); }
});

/* ---- Whose cards ---- */
test('a member moves the shared cards and the own ones; those on the boards of others are named', async () => {
  const setup = { cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', assignees: ['dew'] }], own: { o: [{ id: 'b', eventId: 'ev', dueDate: '2027-02-02' }], dew: [{ id: 'c', eventId: 'ev', dueDate: '2027-02-03' }], junior: [{ id: 'd', eventId: 'ev', dueDate: '2027-02-04' }, { id: 'e', eventId: 'ev', dueDate: '2027-02-05' }] } };
  const h = page({ ...setup, role: 'o', open: 'o' }); await move(h, '2027-02-22', {}, 'ev', 'o'); assert.deepEqual([names(h), title(h)], [['Shared a', 'Task b'], 'Move its 2 open cards too?']);
  for (const again of [1, 2]) { assert.equal(hint(h), '3 more cards are on the boards of Dew and Eye. Only the owner or Boss can move them.', 'also when it is drawn again'); h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); } await go(h); assert.deepEqual(written(h).map(w => w.slice(0, 2)), [['event_tasks', 'a'], ['o_tasks', 'b']]);
  const boss = page(setup); await move(boss, '2027-02-22'); assert.deepEqual([names(boss).length, hint(boss)], [5, '']); await go(boss); assert.deepEqual(written(boss).map(w => w[0]), ['event_tasks', 'o_tasks', 'dew_tasks', 'junior_tasks', 'junior_tasks']);
  const one = page({ cards: setup.cards, own: { dew: setup.own.dew }, role: 'o' }); await move(one, '2027-02-22', {}, 'ev', 'o'); assert.equal(hint(one), '1 more card is on the board of Dew. Only the owner or Boss can move it.');
});

test('when all of them are on the boards of others that is said, and nothing is asked', async () => {
  const own = { dew: [{ id: 'c', eventId: 'ev', dueDate: '2027-02-03' }] }, h = page({ own, role: 'junior' }); await move(h, '2027-02-22', {}, 'ev', 'junior');
  assert.deepEqual([isOpen(h), last(h).text], [false, 'Its open card is on the board of Dew, so it stays where it is. Only the owner or Boss can move it.']);
  const two = page({ own: { dew: own.dew, o: [{ id: 'd', eventId: 'ev', dueDate: '2027-02-03' }] }, role: 'junior' }); await move(two, '2027-02-22', {}, 'ev', 'junior'); assert.equal(last(two).text, 'Its 2 open cards are on the boards of Dew and O, so they stay where they are. Only the owner or Boss can move them.');
});

/* ---- Ticks ---- */
const three = () => ({ cards: ['a', 'b', 'c'].map((id, i) => ({ id, eventId: 'ev', dueDate: '2027-02-0' + (i + 1) })) });
test('what loses its tick stays; without any tick there is nothing to press', async () => {
  const h = page(three()); await move(h, '2027-02-22'); tick(h, 'b', false); assert.deepEqual([ticks(h), count(h), button(h), h.field('cards-all').checked, h.field('cards-all').indeterminate], [[true, false, true], '2 of 3 cards', 'Move 2 cards', false, true]);
  assert.deepEqual(lines(h).map(r => r.classList.contains('pl-off')), [false, true, false]); tick(h, 'b', true); assert.deepEqual([ticks(h), button(h), h.field('cards-all').indeterminate, lines(h)[1].classList.contains('pl-off')], [[true, true, true], 'Move 3 cards', false, false]); tick(h, 'all', false); assert.deepEqual([ticks(h), h.field('cards-go').disabled, h.field('cards-all').indeterminate], [[false, false, false], true, false]); await go(h); assert.deepEqual(written(h), []);
  tick(h, 'all', true); assert.deepEqual([ticks(h), h.field('cards-all').checked, h.field('cards-go').disabled], [[true, true, true], true, false]); tick(h, 'a', false); await go(h); assert.deepEqual(due(h), { b: '2027-02-09', c: '2027-02-10' });
});

test('"Leave them" needs no second question, and "Move them" brings it back as it was', async () => {
  const h = page(three()); await move(h, '2027-02-22'); h.dirty = 1; tick(h, 'b', false); assert.equal(h.dirty, 0, 'a tick is nothing that could be lost'); leave(h);
  assert.deepEqual([isOpen(h), h.asked, written(h), last(h).text, last(h).actionLabel], [false, [], [], 'Its open cards stay where they are.', 'Move them']);
  last(h).action(); assert.deepEqual([isOpen(h), ticks(h)], [true, [true, false, true]]); h.run(h.document.querySelector('#cards-modal .modal-close'), 'onclick'); assert.equal(isOpen(h), false);
});

/* ---- The press ---- */
test('the press gives all cards their new days in one go, says so, and tells the Google Sheet and the calendar', async () => {
  const h = page({ ...three(), own: { o: [{ id: 'o1', eventId: 'ev', dueDate: '2027-02-08' }] } }); h.find('a').sortOrder = 4; await move(h, '2027-02-22'); await go(h);
  assert.deepEqual(written(h), [['event_tasks', 'a', '2027-02-08'], ['event_tasks', 'b', '2027-02-09'], ['event_tasks', 'c', '2027-02-10'], ['o_tasks', 'o1', '2027-02-15']].map(([list, id, dueDate]) => [list, id, { sortOrder: GONE, dueDate, lastEditedAt: 'now', lastEditedBy: 'admin@example.test' }]), 'a place that was given by hand goes with the old day');
  h.wait(9000); assert.deepEqual([isOpen(h), last(h).text, typeof last(h).undo], [false, '4 cards moved along with Sports Day', 'function']);
  assert.deepEqual(h.follow, [['sheet', ['', 'a', '2027-02-01', '2027-02-08', 'event', 'event_tasks'], ['', 'b', '2027-02-02', '2027-02-09', 'event', 'event_tasks'], ['', 'c', '2027-02-03', '2027-02-10', 'event', 'event_tasks'], ['o', 'o1', '2027-02-08', '2027-02-15', 'own', 'o_tasks']].map(x => Array.isArray(x) && x[4] === 'event' ? ['boss', ...x.slice(1)] : x), ['calendar', 'a', 'b', 'c', 'o1']]);
});

test('the Google Sheet and the calendar hear what the database has of a card, also what this page has not heard of yet', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }] }), told = [], link = { boss: { tab: 'Boss', row: 5, title: 'Poster' } }; h.ahead.a = { sheetRows: link, gcalEventId: 'g1', topic: 'Poster' };
  for (const to of ['sheetMoveMany', 'gcsMoveMany']) h.c[to] = list => told.push(...plain(list).map(x => [x.before, x.after])); await move(h, '2027-02-22'); await go(h); assert.equal(told.length, 2);
  for (const [before, after] of told) assert.deepEqual([before, after].map(x => [x.dueDate, x.sheetRows, x.gcalEventId, x.topic, x.__src]), ['2027-02-01', '2027-02-08'].map(day => [day, link, 'g1', 'Poster', 'event']));
});

test('the cards wait for the event: they move once it is saved, and stay when it is refused', async () => {
  let done, refuse; const h = page(three()), ref = h.c.eventsRef, slow = new Promise((yes, no) => { done = yes; refuse = no; });
  h.c.eventsRef = { ...ref, doc: id => ({ ...ref.doc(id), update: () => slow }) }; await move(h, '2027-02-22'); await go(h); assert.deepEqual([written(h), button(h), h.field('cards-body').inert, isOpen(h)], [[], 'Moving...', true, true]);
  assert.equal(h.text(h.field('cards-leave')), 'Close', 'to leave them is over'); h.wait(7999); assert.equal(h.toasts.length, 0); h.wait(1); assert.deepEqual(h.toasts.map(x => x.text), ['Still waiting for the connection. The cards move as soon as the event is saved.']); h.toasts.length = 0;
  h.press(h.field('cards-go')); h.doc('school_events/ev', { date: '2027-02-22' }); done(); await h.settle(); await h.settle(); assert.deepEqual([written(h).length, isOpen(h)], [3, false], 'a second press is none');
  const no = page(three()), other = no.c.eventsRef, wait = new Promise((yes, bad) => { refuse = bad; }); no.c.eventsRef = { ...other, doc: id => ({ ...other.doc(id), update: () => wait }) }; await move(no, '2027-02-22'); await go(no);
  refuse(Object.assign(new Error('no'), { code: 'permission-denied' })); await no.settle(); await no.settle(); no.wait(9000); assert.deepEqual([written(no), isOpen(no), no.toasts.length], [[], false, 1]); assert.match(last(no).text, /^Could not save the event/);
});

test('an event whose day is refused closes the question; "Move them" does nothing after that', async () => {
  const h = page(three()); h.refuse = 'unavailable'; form(h); fill(h, { date: '2027-02-22' }); h.c.saveEvent(); assert.equal(isOpen(h), true); leave(h); const again = last(h).action; await h.settle(); assert.match(last(h).text, /^Could not save the event/); again(); assert.equal(isOpen(h), false);
  const open = page(three()); open.refuse = 'unavailable'; await move(open, '2027-02-22'); assert.deepEqual([isOpen(open), open.toasts.length], [false, 1]);
});

test('a card that was finished, deleted or given another day in the meantime stays, and is said', async () => {
  const h = page(three()); await move(h, '2027-02-22'); h.ahead = { a: { status: 'done' }, b: { dueDate: '2027-02-04' } }; await go(h); assert.deepEqual(due(h), { c: '2027-02-10' });
  assert.equal(last(h).text, '1 card moved along with Sports Day. 2 stay where they are: somebody has changed them in the meantime.');
  const gone = page(three()); await move(gone, '2027-02-22'); gone.ahead = { a: null }; await go(gone); assert.equal(last(gone).text, '2 cards moved along with Sports Day. 1 stays where it is: somebody has changed it in the meantime.');
  const all = page(three()); await move(all, '2027-02-22'); all.ahead = { a: null, b: null, c: { status: 'canceled' } }; await go(all); assert.deepEqual([written(all), all.follow, last(all).text, last(all).undo], [[], [], 'No card was moved: somebody has changed them in the meantime.', undefined]);
  const shoot = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', mdTaken: '2027-02-15' }] }); await move(shoot, '2027-02-22'); shoot.ahead = { a: { mdTaken: '2027-02-16' } }; await go(shoot); assert.equal(last(shoot).text, 'No card was moved: somebody has changed it in the meantime.');
  const words = page(three()); await move(words, '2027-02-22'); words.ahead = { a: { topic: 'Another title', status: 'waiting', assignees: ['o'], notes: 'x' } }; await go(words); assert.equal(written(words).length, 3, 'other words, people or another open status change nothing');
});

test('a card that belongs to another event by now, was made again, or has got a shoot since, stays; so it does at Undo', async () => {
  const card = { id: 'a', eventId: 'ev', eventLabel: 'Sports Day', planRun: 'r1', dueDate: '2027-02-01', mdTaken: '', mdUpload: '2027-02-16', mdWatermark: '2027-03-02' }, changes = [{ eventId: 'fair' }, { eventLabel: 'Fair' }, { planRun: 'r2' }, { mdTaken: '2027-02-15' }, { mdUpload: '2027-02-17' }, { mdWatermark: '' }];
  for (const change of changes) {
    const what = JSON.stringify(change), h = page({ cards: [card, { ...card, id: 'b' }] }); await move(h, '2027-02-22'); h.ahead = { a: change }; await go(h); assert.deepEqual(Object.keys(given(h)), ['b'], what); assert.equal(last(h).text, '1 card moved along with Sports Day. 1 stays where it is: somebody has changed it in the meantime.');
    const back = page({ cards: [card, { ...card, id: 'b' }] }); await move(back, '2027-02-22'); await go(back); const { undo } = last(back); hear(back); back.ahead = { a: change }; undo(); await back.settle(); await back.settle(); assert.deepEqual(Object.keys(given(back)), ['b'], 'Undo, ' + what); assert.equal(last(back).text, '1 stays where it is: somebody has changed it in the meantime.');
  }
  const bare = page({ cards: [{ id: 'a', eventName: 'Sports Day', dueDate: '2027-02-01' }] }); await move(bare, '2027-02-22'); bare.ahead = { a: { eventId: '', eventLabel: 'Sports Day', mdTaken: '', planRun: '' } }; await go(bare); assert.deepEqual(due(bare), { a: '2027-02-08' }, 'nothing and an empty field are the same');
});

test('the message about the connection comes for as long as anything is on its way', async () => {
  const h = page(three()), { db } = h.c, real = db.runTransaction; let done; db.runTransaction = fn => new Promise(yes => { done = () => yes(real(fn)); }); await move(h, '2027-02-22'); await go(h); assert.equal(button(h), 'Moving...'); h.wait(7999); assert.equal(h.toasts.length, 0); h.wait(1);
  assert.deepEqual(h.toasts.map(x => x.text), ['Still waiting for the connection.'], 'the event is saved by now'); done(); await h.settle(); await h.settle(); assert.deepEqual([written(h).length, last(h).text], [3, '3 cards moved along with Sports Day']); h.wait(9000); assert.equal(h.toasts.length, 2);
  const no = page(three()); await move(no, '2027-02-22'); hear(no); no.refuse = 'unavailable'; await go(no); no.wait(9000); assert.equal(no.toasts.length, 1, 'refused: only that is said'); assert.match(last(no).text, /^Could not save the new dates/);
});

test('"Open again" and "Move them" do not wipe out what is being typed in the same dialog by now', async () => {
  const h = page({ events: [FEB, ev('ev2', 'Fair', '2027-03-01')] }); h.refuse = 'unavailable'; await save(fill(form(h), { notes: 'Bring water' })); const { action } = last(h); h.refuse = false; form(h, 'ev2'); fill(h, { notes: 'Tents' }); h.dirty = 1; action();
  assert.deepEqual([h.asked, val(h, 'ev-name'), val(h, 'ev-notes')], [['Discard your changes?'], 'Fair', 'Tents']); h.dirty = 0; h.closes[0](); await h.settle(); assert.deepEqual([val(h, 'ev-name'), val(h, 'ev-notes'), h.dirty], ['Sports Day', 'Bring water', 1]); await save(h); assert.deepEqual(h.writes, [['school_events', 'ev', { notes: 'Bring water' }]]);
  const m = page({ events: [FEB, { ...HALL, id: 'hall' }], cards: [...three().cards, { id: 'x', eventId: 'hall', status: 'done' }] }); await move(m, '2027-02-22'); leave(m); const them = last(m).action; m.c.MarcomCards.keep('boss', 'hall'); m.type(m.field('cards-name'), 'Open House, small'); m.dirty = 1; m.toasts.length = 0; them();
  assert.deepEqual([m.asked, title(m), val(m, 'cards-name')], [['Discard your changes?'], 'Save as a template', 'Open House, small']); m.closes[0](); assert.deepEqual([isOpen(m), title(m), m.toasts], [true, 'Move its 3 open cards too?', []]); them(); assert.deepEqual([m.asked.length, title(m)], [1, 'Move its 3 open cards too?'], 'pressed twice');
});

test('when what is being typed stays, the older message comes once more, so that nothing is lost', async () => {
  for (const [why, text] of [['unavailable', /^Could not save the event/], ['not-found', /^Somebody has deleted this event in the meantime/]]) {
    const h = page({ events: [FEB, ev('ev2', 'Fair', '2027-03-01')] }); h.refuse = why; await save(fill(form(h), { notes: 'Bring water' })); h.refuse = false; if (why === 'not-found') h.events.shift();
    form(h, 'ev2'); fill(h, { notes: 'Tents' }); for (const n of [1, 2]) { h.dirty = 1; const { action } = last(h); h.toasts.length = 0; action(); assert.equal(h.toasts.length, 0); h.stays.at(-1)(); assert.deepEqual([h.toasts.length, last(h).actionLabel, val(h, 'ev-name'), val(h, 'ev-notes'), isOpen(h, 'event-modal')], [1, 'Open again', 'Fair', 'Tents', true], why + n); assert.match(last(h).text, text); }
    await save(h); h.dirty = 0; h.writes.length = 0; last(h).action(); assert.deepEqual([val(h, 'ev-name'), val(h, 'ev-notes')], ['Sports Day', 'Bring water']); await save(h); assert.deepEqual([h.writes[0][2].notes, h.writes[0][3]], ['Bring water', why === 'not-found' ? 'add' : undefined]);
  }
  const m = page({ events: [FEB, { ...HALL, id: 'hall' }], cards: [...three().cards, { id: 'x', eventId: 'hall', status: 'done' }] }); await move(m, '2027-02-22'); leave(m); const them = last(m).action; m.c.MarcomCards.keep('boss', 'hall'); m.type(m.field('cards-name'), 'Open House, small'); m.dirty = 1; m.toasts.length = 0; them(); m.stays[0]();
  assert.deepEqual([title(m), val(m, 'cards-name'), m.toasts.length, last(m).text, last(m).actionLabel], ['Save as a template', 'Open House, small', 1, 'Its open cards stay where they are.', 'Move them']); m.dirty = 0; last(m).action(); assert.equal(title(m), 'Move its 3 open cards too?');
});

test('when another event is moved while the question is open, that one is asked, and the first can be brought back', async () => {
  const h = page({ events: [FEB, ev('ev2', 'Fair', '2027-03-01')], cards: [...three().cards, { id: 'x', eventId: 'ev2', dueDate: '2027-02-24' }] }); await move(h, '2027-02-22'); await move(h, '2027-03-08', {}, 'ev2');
  assert.deepEqual([title(h), last(h).text, last(h).actionLabel], ['Move its open card too?', 'Its open cards stay where they are.', 'Move them']); last(h).action(); assert.equal(title(h), 'Move its 3 open cards too?');
});

test('somebody else moves the event while its form is open here: each card counts from the day it stands for', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-08' }, { id: 'b', eventId: 'ev', dueDate: '2027-02-09' }] }); form(h, 'ev', 'junior');
  h.events[0] = { ...h.events[0], date: '2027-02-22' }; h.find('b').dueDate = '2027-02-16'; h.share('c', 'pending', [], { eventId: 'ev', dueDate: '2027-02-19' }); await save(fill(h, { date: '2027-03-01' }));
  assert.match(h.text(h.field('cards-for')), /Mon 15 Feb to Mon 1 Mar/, 'as the form has shown it'); await go(h); assert.deepEqual(due(h), { a: '2027-02-22', b: '2027-02-23', c: '2027-02-26' }, 'one that stayed where it was, one that moved along with the event, one that is new');
  const none = page({ events: [ev('ev', 'Sports Day', '')], cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-08' }] }); form(none); none.events[0] = { ...none.events[0], date: '2027-02-15' }; await save(fill(none, { date: '2027-02-22' })); assert.match(none.text(none.field('cards-for')), /Mon 15 Feb to Mon 22 Feb/); await go(none); assert.deepEqual(due(none), { a: '2027-02-15' });
  const later = page({ events: [FEB, ev('ev2', 'Fair', '2027-02-10')], cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-08' }] }); form(later); later.c.closeEventModal(); later.events[0] = { ...later.events[0], date: '2027-02-22' }; await move(later, '2027-03-01'); await go(later); assert.deepEqual(due(later), { a: '2027-02-15' }, 'opened again it counts from what the form shows now');
  const no = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-08' }] }); no.refuse = 'unavailable'; await move(no, '2027-03-01'); no.refuse = false; no.events[0] = { ...no.events[0], date: '2027-02-22' }; last(no).action(); assert.equal(val(no, 'ev-date'), '2027-03-01'); no.events[0] = { ...no.events[0], date: '2027-02-15' }; await save(no);
  assert.match(no.text(no.field('cards-for')), /Mon 22 Feb to Mon 1 Mar/, 'after "Open again" from the day the event had then, not from the one that was typed'); await go(no); assert.deepEqual(due(no), { a: '2027-02-15' });
});

test('a card that is deleted at the very moment of the press: the others move', async () => {
  const h = page(three()); let tries = 0; const { db } = h.c, real = db.runTransaction; db.runTransaction = fn => { tries++; return real(fn); }; await move(h, '2027-02-22');
  h.refused = id => id === 'b' && (h.ahead = { b: null }, true); await go(h); await h.settle(); assert.deepEqual([tries, due(h), last(h).text], [2, { a: '2027-02-08', c: '2027-02-10' }, '2 cards moved along with Sports Day. 1 stays where it is: somebody has changed it in the meantime.']);
  const no = page(three()); let asked = 0; const { db: other } = no.c, run = other.runTransaction; other.runTransaction = fn => { asked++; return run(fn); }; await move(no, '2027-02-22'); no.refused = () => true; await go(no); await no.settle(); assert.deepEqual([asked, written(no), isOpen(no)], [2, [], true], 'what may not be changed is refused twice'); assert.match(last(no).text, /^Could not save the new dates: your account does not have permission/); assert.equal(no.toasts.length, 1);
  asked = 0; no.refused = null; no.refuse = 'unavailable'; await go(no); assert.equal(asked, 1, 'any other refusal is said at once');
});

test('a transaction that has to be tried again counts each card once, as it is the second time', async () => {
  const h = page(three()), { db } = h.c, real = db.runTransaction; db.runTransaction = async fn => { await fn({ get: doc => doc.get(), update() {} }); h.ahead = { a: { status: 'done' } }; return real(fn); }; await move(h, '2027-02-22'); await go(h);
  assert.deepEqual([due(h), last(h).text, h.follow[0].slice(1).map(x => x[1])], [{ b: '2027-02-09', c: '2027-02-10' }, '2 cards moved along with Sports Day. 1 stays where it is: somebody has changed it in the meantime.', ['b', 'c']]);
});

test('the cards were moved and only the answer of the database was lost: the message, the Google Sheet and the calendar have them all the same, and so has Undo', async () => {
  const h = page(three()); await move(h, '2027-02-22'); await go(hear(h).lose(hear));
  assert.deepEqual([h.writes, last(h).text, h.follow], [[], '3 cards moved along with Sports Day', [['sheet', ...['a', 'b', 'c'].map((id, i) => ['boss', id, '2027-02-0' + (1 + i), h.find(id).dueDate, 'event', 'event_tasks'])], ['calendar', 'a', 'b', 'c']]]);
  h.follow.length = 0; h.lose(hear); last(h).undo(); await h.settle(); await h.settle(); assert.deepEqual(['a', 'b', 'c'].map(id => h.find(id).dueDate), ['2027-02-01', '2027-02-02', '2027-02-03']); assert.deepEqual([h.toasts.length, h.follow.map(x => x[0])], [1, ['sheet', 'calendar']], 'and nothing is said to have stayed');
});
test('when somebody has moved or deleted the event in the meantime its cards stay', async () => {
  const h = page(three()); await move(h, '2027-02-22'); h.doc('school_events/ev', { date: '2027-03-01' }); await go(h);
  assert.deepEqual([written(h), isOpen(h), last(h).text], [[], false, 'Somebody has moved this event to another day in the meantime, so its cards stay where they are.']);
  const gone = page(three()); await move(gone, '2027-02-22'); gone.docs['school_events/ev'] = null; await go(gone); assert.deepEqual([written(gone), isOpen(gone), last(gone).text], [[], false, 'Somebody has deleted this event in the meantime, so its cards stay where they are.']);
});

test('days that are refused are said; the question stays with its ticks, or comes back when it was closed', async () => {
  const h = page(three()); await move(h, '2027-02-22'); hear(h); tick(h, 'b', false); h.refused = () => true; await go(h); assert.deepEqual([written(h), isOpen(h), button(h), h.field('cards-body').inert, last(h).action], [[], true, 'Move 2 cards', false, undefined]); assert.match(last(h).text, /^Could not save the new dates/);
  h.press(h.field('cards-go')); leave(h); assert.equal(isOpen(h), false); await h.settle(); await h.settle(); assert.equal(last(h).actionLabel, 'Open again'); h.refused = null; last(h).action(); assert.deepEqual([isOpen(h), ticks(h)], [true, [true, false, true]]); await go(h); assert.deepEqual(due(h), { a: '2027-02-08', c: '2027-02-10' });
});

test('closed while they move, they move all the same, and it is said', async () => {
  const h = page(three()); await move(h, '2027-02-22'); h.press(h.field('cards-go')); const before = h.toasts.length; leave(h); assert.deepEqual([isOpen(h), h.toasts.length], [false, before], 'no "Move them": they do'); await h.settle(); await h.settle(); assert.deepEqual([written(h).length, last(h).text], [3, '3 cards moved along with Sports Day']);
});

/* ---- Undo ---- */
test('Undo gives them their old days and places back, the Google Sheet and the calendar hear of it', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01', sortOrder: 7 }, { id: 'b', eventId: 'ev', dueDate: '', mdTaken: '2027-02-15' }] }); await move(h, '2027-02-22'); await go(h); const { undo } = last(h); hear(h); h.follow.length = 0; undo(); await h.settle(); await h.settle();
  assert.deepEqual(written(h).map(([, id, { lastEditedAt, lastEditedBy, ...data }]) => [id, data, lastEditedBy]), [['a', { sortOrder: 7, dueDate: '2027-02-01' }, 'admin@example.test'], ['b', { sortOrder: GONE, mdTaken: '2027-02-15' }, 'admin@example.test']]);
  assert.deepEqual(h.follow, [['sheet', ['boss', 'a', '2027-02-08', '2027-02-01', 'event', 'event_tasks'], ['boss', 'b', '', '', 'event', 'event_tasks']], ['calendar', 'a', 'b']]); assert.equal(events(h).length, 0, 'the event keeps its new day');
});

test('Undo leaves what somebody has changed since, and says so; refused, it can be tried again', async () => {
  const h = page(three()); await move(h, '2027-02-22'); await go(h); const { undo } = last(h); hear(h); h.find('a').dueDate = '2027-02-11'; h.find('b').status = 'done'; undo(); await h.settle(); await h.settle(); assert.deepEqual(due(h), { c: '2027-02-03' }); assert.equal(last(h).text, '2 stay where they are: somebody has changed them in the meantime.');
  h.writes.length = 0; h.find('a').dueDate = '2027-02-08'; h.find('b').status = 'pending'; h.refused = () => true; undo(); await h.settle(); await h.settle(); assert.match(last(h).text, /^Could not save the change/); assert.equal(last(h).actionLabel, 'Try again'); h.refused = null; last(h).action(); await h.settle(); await h.settle(); assert.equal(written(h).length, 3);
});

/* ---- While it is open ---- */
test('until the lists are here it waits, then it asks; when there is nothing to ask it goes away', async () => {
  const h = page(three()), here = h.c.answers['dew tasks']; delete h.c.answers['dew tasks']; await move(h, '2027-02-22'); assert.deepEqual([isOpen(h), title(h), h.field('cards-body').hidden, h.field('cards-go').disabled, h.field('cards-wait').querySelectorAll('.gh-box').length], [true, 'Move its open cards too?', true, true, 1]);
  h.c.answers['dew tasks'] = here; const say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); }; say(); assert.deepEqual([title(h), h.field('cards-body').hidden, h.field('cards-wait').innerHTML], ['Move its 3 open cards too?', false, '']);
  h.find('b').status = 'done'; say(); assert.deepEqual([title(h), names(h)], ['Move its 2 open cards too?', ['Shared a', 'Shared c']]); h.find('a').status = h.find('c').status = 'done'; say(); assert.deepEqual([isOpen(h), h.toasts.length], [false, 0]);
  for (const list of ['closed days', 'shared', ...people.map(w => w + ' tasks')]) {
    const no = page({ ...three(), answers: { [list]: false } }); await move(no, '2027-02-22'); assert.match(h.text(no.field('cards-wait')), /could not be loaded/, list); assert.deepEqual([no.field('cards-go').disabled, no.field('cards-body').hidden], [true, true]);
    const slow = page(three()); delete slow.c.answers[list]; await move(slow, '2027-02-22'); assert.equal(slow.field('cards-wait').querySelectorAll('.gh-box').length, 1, list);
  }
  for (const list of ['sop', 'ready-made lists']) { const no = page({ ...three(), answers: { [list]: false } }); await move(no, '2027-02-22'); assert.equal(title(no), 'Move its 3 open cards too?', 'no need of ' + list); }
  const keeps = over([{ topic: 'A' }]); delete keeps.c.answers['ready-made lists']; keep(keeps); assert.deepEqual([isOpen(keeps), keeps.field('cards-wait').querySelectorAll('.gh-box').length, keeps.field('cards-go').disabled], [true, 1, true], 'a template needs them');
});

test('a card that comes in while the question is still loading stands where it is', async () => {
  const h = page(three()), say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); }; delete h.c.answers['closed days']; await move(h, '2027-02-22'); assert.equal(h.field('cards-body').hidden, true);
  h.share('n', 'pending', [], { eventId: 'ev', dueDate: '2027-02-22' }); h.find('b').dueDate = '2027-02-09'; h.c.answers['closed days'] = true; say(); assert.deepEqual(names(h), ['Shared a', 'Shared c'], 'made for the new day, or moved by hand already'); await go(h); assert.deepEqual(due(h), { a: '2027-02-08', c: '2027-02-10' });
  const all = page(three()); delete all.c.answers['o tasks']; await move(all, '2027-02-22'); all.put('o', 'late', 'pending', { eventId: 'ev', dueDate: '2027-02-05' }); all.c.answers['o tasks'] = true; all.hear('marcom-answer').forEach(fn => fn()); all.wait(300); assert.equal(names(all).length, 4, 'while a whole board is still missing its cards are no new ones');
});

test('the cards count as they are once all boards are here, also while something else is still missing', async () => {
  const h = page(three()), say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); }; for (const list of ['closed days', 'o tasks']) delete h.c.answers[list]; await move(h, '2027-02-22'); h.c.answers['o tasks'] = true; say(); assert.equal(h.field('cards-body').hidden, true);
  h.share('n', 'pending', [], { eventId: 'ev', dueDate: '2027-02-22' }); h.c.answers['closed days'] = true; say(); assert.deepEqual(names(h), ['Shared a', 'Shared b', 'Shared c'], 'made for the new day');
});

test('a card that was taken back and made again with its plan while the question is open was made for the new day: it stays', async () => {
  const cards = ['a', 'b'].map(id => ({ id: 'p_ev_' + id, eventId: 'ev', planTask: id, planRun: 'r1', dueDate: '2027-02-08' })), say = h => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); };
  const h = page({ cards }); await move(h, '2027-02-22'); const [card] = h.c.eventTasks.splice(0, 1); say(h); assert.deepEqual(names(h), ['Shared p_ev_b']); h.c.eventTasks.push({ ...card, planRun: 'r2' }); say(h); assert.deepEqual(names(h), ['Shared p_ev_b'], 'the same day, set by hand'); await go(h); assert.deepEqual(due(h), { p_ev_b: '2027-02-15' });
  const back = page({ cards }); await move(back, '2027-02-22'); const [same_] = back.c.eventTasks.splice(0, 1); say(back); back.c.eventTasks.push(same_); say(back); assert.equal(names(back).length, 2, 'put back by Undo it is the same card');
  const byName = page({ cards: [{ id: 'a', eventName: 'Sports Day', dueDate: '2027-02-01' }] }); await move(byName, '2027-02-22'); byName.find('a').eventId = 'ev'; say(byName); assert.equal(names(byName).length, 1, 'one that learns the id of its event meanwhile is the same card');
});

test('left open over night, what is right now is shown before anything is moved', async () => {
  const cards = [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }, { id: 's', eventId: 'ev', dueDate: '2027-02-02', mdTaken: '2026-12-17' }], NIGHT = '2026-12-18T09:00:00', SAID = 'A new day has begun, so no card was moved yet. Please look at the dates once more.', shoot = h => given(h).s && given(h).s.mdTaken;
  const h = page({ cards }); await move(h, '2027-02-22'); h.toasts.length = 0; assert.match(marks(h).join(), /Shoot/); h.clock.now = NIGHT; await go(h); assert.deepEqual([written(h), h.toasts.map(x => x.text), isOpen(h), button(h)], [[], [SAID], true, 'Move 2 cards']); assert.doesNotMatch(marks(h).join(), /Shoot/, 'it has been'); await go(h); assert.deepEqual([Object.keys(given(h)), shoot(h)], [['a', 's'], undefined]);
  /* Without a connection the event itself waits until the next day. */
  for (const closed of [false, true]) {
    const w = page({ cards }), real = w.write; let save; w.write = change => change[0] === 'school_events' ? new Promise(yes => { save = () => yes(real(change)); }) : real(change); form(w); fill(w, { date: '2027-02-22' }); w.c.saveEvent(); await go(w); assert.equal(button(w), 'Moving...'); if (closed) leave(w); w.toasts.length = 0; w.clock.now = NIGHT; save(); await w.settle(); await w.settle(); await w.settle();
    assert.deepEqual([written(w), w.toasts.map(x => x.text), isOpen(w), button(w)], [[], [SAID], true, 'Move 2 cards'], String(closed)); w.wait(9000); assert.equal(w.toasts.length, 1, 'nothing is waited for any more'); await go(w); assert.deepEqual([Object.keys(given(w)), shoot(w), last(w).text], [['a', 's'], undefined, '2 cards moved along with Sports Day']);
  }
  const same_ = page({ cards }); await move(same_, '2027-02-22'); same_.clock.now = NIGHT; same_.hear('marcom-answer').forEach(fn => fn()); same_.wait(300); same_.toasts.length = 0; await go(same_); assert.deepEqual([Object.keys(given(same_)), shoot(same_)], [['a', 's'], undefined], 'what came in since has shown it already');
});

test('a new day that begins while the cards are read, or when the database starts once more: nothing is moved, and the dates are shown once more', async () => {
  const cards = [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }, { id: 's', eventId: 'ev', dueDate: '2027-02-02', mdTaken: '2026-12-17' }], NIGHT = '2026-12-18T00:00:05', SAID = 'A new day has begun, so no card was moved yet. Please look at the dates once more.';
  const reads = h => { const there = h.there; h.there = (list, id) => { h.clock.now = NIGHT; return there(list, id); }; }, twice = h => { const run = h.c.db.runTransaction; let first = true; h.c.db.runTransaction = async go => { if (first) { first = false; await go({ get: doc => doc.get(), update() {} }); h.clock.now = NIGHT; } return run(go); }; };
  for (const late of [reads, twice]) for (const closed of [false, true]) {
    const h = page({ cards }); await move(h, '2027-02-22'); h.toasts.length = 0; h.follow.length = 0; late(h); h.press(h.field('cards-go')); if (closed) leave(h); await h.settle(); await h.settle();
    assert.deepEqual([written(h), h.toasts.map(x => x.text), h.follow, isOpen(h), button(h)], [[], [SAID], [], true, 'Move 2 cards'], late.name + closed); assert.doesNotMatch(marks(h).join(), /Shoot/, 'it has been'); await go(h); assert.deepEqual([Object.keys(given(h)), given(h).s.mdTaken, last(h).text], [['a', 's'], undefined, '2 cards moved along with Sports Day']);
  }
  /* What is taken back is as it was, on whatever day. */
  const back = page({ cards }); await move(back, '2027-02-22'); await go(back); const undo = last(back).undo; hear(back); reads(back); undo(); await back.settle(); await back.settle(); assert.deepEqual(due(back), { a: '2027-02-01', s: '2027-02-02' });
});

test('"Open again" looks whether the event is there when the question about the other one has been answered, not before', async () => {
  for (const [code, there, then, id] of [['unavailable', true, false, null], ['unavailable', true, true, 'ev'], ['not-found', false, true, 'ev'], ['not-found', false, false, null]]) {
    const h = page({ events: [FEB, ev('ev2', 'Fair', '2027-03-15')] }), was = h.events[0]; form(h); fill(h, { name: 'Sports Week', notes: 'Bring water' }); h.refuse = code; await save(h); h.refuse = false; if (!there) h.events.shift(); form(h, 'ev2'); fill(h, { notes: 'Tents' }); h.dirty = 1; last(h).action(); assert.equal(h.asked.length, 1);
    /* Somebody else deletes it, or takes it back, while the question is open. */
    h.events = h.events.filter(e => e.id !== 'ev'); if (then) h.events.push({ ...was, notes: 'From Dew', time: '09:00' }); h.closes.at(-1)(); assert.deepEqual([vm.runInContext('eventEditId', h.c), val(h, 'ev-name'), val(h, 'ev-notes'), val(h, 'ev-date'), val(h, 'ev-time')], [id, 'Sports Week', 'Bring water', '2027-02-15', then ? '09:00' : ''], code + there + then);
  }
});

test('the keyboard stays on its card while others come and go', async () => {
  const h = page(three()); await move(h, '2027-02-22'); const say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); }; box(h, 'b').focus(); h.find('a').status = 'done'; say(); same(h.document.activeElement, box(h, 'b')); h.find('b').status = 'done'; say(); same(h.document.activeElement, h.field('cards-all'), 'its card has gone: the tick for all of them');
  h.field('cards-leave').focus(); h.find('a').status = 'pending'; say(); same(h.document.activeElement, h.field('cards-leave')); assert.deepEqual(names(h), ['Shared a', 'Shared c']);
  const cross = h.document.querySelector('#cards-modal .modal-close'); cross.focus(); h.find('a').status = 'done'; say(); same(h.document.activeElement, cross, 'a button without a name of its own');
});

test('a card that somebody moves while the question is open, or that comes in later, stays where it is', async () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }, { id: 'b', eventId: 'ev', dueDate: '2027-02-02', mdTaken: '2027-02-15' }, { id: 'c', eventId: 'ev', dueDate: '2027-02-03' }], own: { dew: [{ id: 'd', eventId: 'ev', dueDate: '2027-02-04' }] }, role: 'o' }), say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); };
  await move(h, '2027-02-22', {}, 'ev', 'o'); assert.deepEqual([names(h).length, hint(h).slice(0, 12)], [3, '1 more card ']); h.find('a').dueDate = '2027-02-08'; h.find('b').mdTaken = '2027-02-22'; h.find('d').dueDate = '2027-02-11'; h.share('n', 'pending', [], { eventId: 'ev', dueDate: '2027-02-09' }); say(); assert.deepEqual([names(h), hint(h)], [['Shared c'], '']);
  leave(h); const { action } = last(h); h.find('c').topic = 'Another title'; action(); assert.deepEqual(names(h), ['Another title'], 'also after "Move them"'); await go(h); assert.deepEqual(due(h), { c: '2027-02-10' });
  const photo = page({ cards: ['mdTaken', 'mdUpload', 'mdWatermark', 'none'].map((id, i) => ({ id, eventId: 'ev', dueDate: '2027-02-0' + (i + 1), mdTaken: '2027-02-15', mdUpload: '2027-02-16', mdWatermark: '2027-02-17' })) }); await move(photo, '2027-02-22'); for (const id of ['mdTaken', 'mdUpload', 'mdWatermark']) photo.find(id)[id] = '2027-02-19'; photo.hear('marcom-answer').forEach(fn => fn()); photo.wait(300); assert.deepEqual(names(photo), ['Shared none'], 'each of the four dates counts');
});

test('while they are on their way the list does not change under the hand', async () => {
  const h = page(three()); await move(h, '2027-02-22'); const list = names(h); h.press(h.field('cards-go')); h.find('a').dueDate = '2027-02-08'; h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); assert.deepEqual([names(h), dates(h)[0], button(h)], [list, 'Mon 8 Feb', 'Moving...']); await h.settle(); await h.settle();
});

test('names are shown as they were typed', async () => {
  const h = page({ events: [ev('ev', nasty, '2027-02-15')], cards: [{ id: 'a', eventId: 'ev', topic: nasty + ': ' + nasty, dueDate: '2027-02-01' }] }); await move(h, '2027-02-22'); assert.deepEqual([names(h), h.document.querySelectorAll('#cards-modal img').length], [[nasty], 0]); assert.ok(h.text(h.field('cards-for')).startsWith(nasty)); await go(h); assert.ok(last(h).text.endsWith('along with ' + nasty));
});

/* ---- An event that is over becomes a template ---- */
/* An event of Saturday 21 November 2026, and what was done for it. The page goes to the template when it is saved. */
const HALL = ev('ev', 'Open House 2026', '2026-11-21', { color: '#0d9488' });
const STEPS = ['Brief', 'First draft', 'Thai proof', 'Approval', 'Final files', 'Print or post'];
const ready = { [LISTS]: { lists: { d: { name: 'Design', place: 1, steps: STEPS }, v: { name: 'Photo and video', place: 2, steps: ['Shoot', 'Edit'] }, n: { name: 'Nothing yet', place: 3, steps: [] } } } };
/* The steps of a card are kept in any order; their place says which one comes first. */
const checks = (...list) => Object.fromEntries(list.map((text, i) => ['s' + i, { text, place: i + 1, done: i === 0 }]).reverse());
const over = (cards, { docs, ...options } = {}) => {
  const h = page({ events: [HALL], cards: cards.map((card, i) => ({ id: 'c' + i, eventId: 'ev', status: 'done', ...card })), ...options, docs: { ...ready, ...docs } });
  h.went = []; Object.assign(h.c, { switchTab: w => h.went.push(w), switchSub: (w, sub) => h.went.push(w + '/' + sub) });
  for (const w of ['boss', 'junior']) { const tab = h.document.createElement('button'); tab.className = 'st-sop'; h.field('panel-' + w).appendChild(tab); }
  return h;
};
const keep = (h, w = 'boss') => { h.c.MarcomCards.keep(w, 'ev'); return h; };
const terms = h => plain(h.docs[MAIN].terms);
const template = (h, name) => plain(h.c.__sopTerms()).flatMap(x => x.events.map(e => ({ term: x.id, ...e }))).filter(e => e.name === name);
/* The tasks of a template without the ids they were given. */
const bare = list => list.map(({ id, ...rest }) => rest);
const pick = (h, value) => { h.field('cards-term').value = value; h.run(h.field('cards-term'), 'onchange'); return h; };
const kept = async (h, term = 't2') => { if (term) pick(h, term); h.press(h.field('cards-go')); await h.settle(); await h.settle(); return h; };

test('the page of an event that is over offers to keep it, to the two who look after the templates', () => {
  const offer = (h, w = 'boss', e = HALL) => { const box = h.document.createElement('div'); box.innerHTML = h.c.MarcomCards.offerHTML(w, e, h.c.evwsCards(w, e.id)); return box; }, cards = [{ topic: 'A' }, { topic: 'B', status: 'pending' }, { topic: 'C', status: 'canceled' }];
  const box = offer(over(cards)); assert.equal(box.textContent.replace(/\s+/g, ' ').trim(), 'For next time' + 'The event is over. Its 2 cards can be the plan of the next one, each with its day and its people. Save as a template'); assert.equal(offer(over([cards[0]])).textContent.includes('Its card can be the plan'), true);
  assert.ok(offer(over(cards, { role: 'junior', open: 'junior' }), 'junior').innerHTML); for (const role of ['dew', 'o']) assert.equal(offer(over(cards, { role, open: role }), role).innerHTML, '', role);
  assert.equal(offer(over([cards[2]])).innerHTML, '', 'only a canceled one'); assert.equal(offer(over([])).innerHTML, ''); for (const [date, there] of [['2026-12-16', true], ['2026-12-17', false], ['2027-02-15', false], ['', false]]) assert.equal(!!offer(over(cards), 'boss', { ...HALL, date }).innerHTML, there, date);
  const h = over(cards), button = offer(h).querySelector('button'); h.press(button); assert.ok(isOpen(h)); assert.match(html, /MarcomCards\.offerHTML\(w,ev,ts\)/);
});

test('the dialog shows each card with its day, its people, its priority and its list', () => {
  const h = keep(over([{ topic: 'Open House 2026: Thank-you post', dueDate: '2026-11-24', assignees: ['junior'], priority: 'low', status: 'pending' }, { topic: 'Open House 2026: Poster', dueDate: '2026-10-30', assignees: ['dew'], checks: checks(...STEPS) },
    { topic: 'Ask the parents', dueDate: '' }, { topic: 'Balloons', dueDate: '2026-11-20', status: 'canceled' }, { topic: 'Photos', dueDate: '2026-11-21', assignees: ['o', 'junior'], checks: checks('Shoot', 'Edit', 'More') }, { topic: 'Book the hall', dueDate: '2026-10-09', assignees: ['boss'], priority: 'high' }]));
  assert.deepEqual([title(h), h.text(h.field('cards-for')), val(h, 'cards-name'), val(h, 'cards-term'), h.field('cards-fields').hidden], ['Save as a template', 'Open House 2026Sat 21 Nov', 'Open House', '', false]);
  assert.deepEqual(names(h), ['Book the hall', 'Poster', 'Photos', 'Thank-you post', 'Ask the parents']); assert.deepEqual(dates(h), ['6 weeks before', '3 weeks before', 'On the day', '3 days after', 'No day']); assert.deepEqual(notes(h), [null, null, null, null, null]);
  assert.deepEqual(marks(h), [['Boss', 'High priority'], ['Dew', 'Design'], ['O, Eye'], ['Eye', 'Low priority'], ['No one yet']]); assert.deepEqual([count(h), button(h), h.text(h.field('cards-leave')), hint(h)], ['5 of 5 cards', 'Save 5 tasks', 'Cancel', '']);
  assert.deepEqual(h.field('cards-term').options.map(o => h.text(o)), ['Choose a term', 'Term 1', 'Term 2']);
});

test('the name of a template has no year', () => {
  for (const [name, bareName] of [['Sports Day 2026', 'Sports Day'], ['Open House (2026)', 'Open House'], ['2026 Graduation', 'Graduation'], ['Yearbook 2026-2027', 'Yearbook'], ['Yearbook 2026/27 cover', 'Yearbook cover'], ['\u0e27\u0e31\u0e19\u0e44\u0e2b\u0e27\u0e49\u0e04\u0e23\u0e39 2569', '\u0e27\u0e31\u0e19\u0e44\u0e2b\u0e27\u0e49\u0e04\u0e23\u0e39'], ['Loy Krathong', 'Loy Krathong'], ['2026', '2026'], ['Year 11 Exams', 'Year 11 Exams'], ['Run 5000 m', 'Run 5000 m']])
    assert.equal(val(keep(over([{ topic: 'A' }], { events: [{ ...HALL, name }] })), 'cards-name'), bareName, name);
});

test('a day is said as weeks when these lead to the same date', () => {
  const said = (date, dueDate, more) => dates(keep(over([{ topic: 'A', dueDate, ...more }], { events: [{ ...HALL, date }] })))[0];
  assert.equal(said('2026-11-16', '2026-11-02'), '2 weeks before'); assert.equal(said('2026-11-16', '2026-11-03'), '13 days before'); assert.equal(said('2026-11-21', '2026-11-13'), '1 week before', 'the Friday before that Saturday'); assert.equal(said('2026-11-16', '2026-11-30'), '2 weeks after');
  assert.equal(said('2026-11-21', '2026-11-30'), '1 week after', 'a week after is a Saturday, which goes on to Monday 30 November'); assert.equal(said('2026-11-21', '2026-11-27'), '6 days after');
  assert.equal(said('2026-11-20', '2025-11-20'), '365 days before'); assert.equal(said('2026-11-20', '2025-11-19'), 'No day', 'more than a year before is no day of a plan'); assert.equal(said('2026-11-21', '2027-12-01'), 'No day');
  /* From a plan: the day that its plan has for it, as long as the card is where the plan has put it. */
  const plan = (dueDate, more) => said('2026-11-21', dueDate, { planTask: 'k1', planDay: -8, planDue: '2026-11-13', ...more });
  assert.equal(plan('2026-11-13'), '8 days before'); assert.equal(plan('2026-11-10'), '11 days before', 'moved by hand'); assert.equal(plan('2026-11-13', { planDue: '' }), '1 week before', 'it has left its plan'); assert.equal(plan('', { planDue: undefined }), 'No day'); assert.equal(plan('2026-11-21', { planDay: 0, planDue: '2026-11-21' }), 'On the day');
});

test('a card brings the list whose steps it has now, and when these were changed the one it came with', () => {
  const list = (steps, more) => marks(keep(over([{ topic: 'A', planTask: 'k1', checks: steps && checks(...steps), ...more }], { tasks: [t('k1', { list: 'd' })] })))[0][1];
  assert.equal(list(['Shoot', 'Edit']), 'Photo and video', 'it came with the other one'); assert.equal(list(STEPS), 'Design'); assert.equal(list(['Shoot', 'Edit', 'More']), 'Design'); assert.equal(list(['Edit', 'Shoot'], { planTask: 'k9' }), undefined, 'in another order they are not that list'); assert.equal(list(['Shoot', 'Edit'], { planTask: '' }), 'Photo and video');
  assert.equal(list(null), undefined, 'one without steps has no list any more'); const gone = { s0: { text: 'Shoot', place: 1 }, s1: null, s2: { text: 'Edit', place: 2 } }; assert.equal(marks(keep(over([{ topic: 'A', checks: gone }])))[0][1], 'Photo and video', 'a step that was taken away does not count');
});

test('the day of the event is put right while its template is being made: its cards count from the new one, also at the very press', async () => {
  const setup = [{ topic: 'A', dueDate: '2026-11-21' }], h = keep(over(setup)); assert.deepEqual(dates(h), ['On the day']); h.events[0] = { ...h.events[0], date: '2026-11-28', name: 'Open House' }; h.hear('marcom-answer').forEach(fn => fn()); h.wait(300);
  assert.deepEqual([dates(h), h.text(h.field('cards-for'))], [['1 week before'], 'Open HouseSat 28 Nov']); await kept(h); hear(h); assert.deepEqual(bare(terms(h)[1].events[1].tasks), [{ day: -7, title: 'A' }]);
  const press = keep(over(setup)); pick(press, 't2'); press.events[0] = { ...press.events[0], date: '2026-11-28' }; await kept(press, ''); hear(press); assert.deepEqual(bare(terms(press)[1].events[1].tasks), [{ day: -7, title: 'A' }]);
  const gone = keep(over(setup)); gone.events.length = 0; await kept(gone); hear(gone); assert.deepEqual(bare(terms(gone)[1].events[1].tasks), [{ day: 0, title: 'A' }], 'the event was deleted: what stood there is kept');
});

test('a term has to be chosen, unless there is only one or one has this template already', async () => {
  const h = keep(over([{ topic: 'A' }])); await kept(h, ''); assert.deepEqual([h.writes, last(h).text, isOpen(h)], [[], 'Please choose a term.', true]); same(h.document.activeElement, h.field('cards-term'));
  h.field('cards-name').value = '  '; await kept(h); assert.deepEqual([h.writes, last(h).text], [[], 'Please give the template a name.']); same(h.document.activeElement, h.field('cards-name'));
  const one = keep(over([{ topic: 'A' }], { terms: [{ id: 't9', name: 'All year', events: [] }] })); assert.equal(val(one, 'cards-term'), 't9');
  const again = keep(over([{ topic: 'A' }], { events: [{ ...HALL, name: 'BOOK  week 2026' }] })); assert.equal(val(again, 'cards-term'), 't2'); assert.equal(hint(again), 'There is a template with this name in this term already. This one is added beside it.');
  pick(again, 't1'); assert.equal(hint(again), ''); pick(again, 't2'); h.type(again.field('cards-name'), 'Book Fair'); again.run(again.field('cards-name'), 'oninput'); assert.equal(hint(again), '', 'another name');
  const empty = keep(over([{ topic: 'A' }], { events: [{ ...HALL, name: 'Fair' }] })); assert.deepEqual([val(empty, 'cards-term'), hint(empty)], ['t1', ''], 'one without tasks is filled');
  const bareOne = keep(over([{ topic: 'A' }])); tick(bareOne, 'all', false); await kept(bareOne); assert.deepEqual([bareOne.writes, isOpen(bareOne), bareOne.field('cards-go').disabled], [[], true, true], 'nothing is ticked');
  const none = keep(over([{ topic: 'A' }], { terms: [] })); assert.equal(hint(none), 'There is no term yet. Please add one on the Templates page first.');
});

test('the press makes a template of the ticked cards, shows it, and says so', async () => {
  const h = keep(over([{ topic: 'Open House 2026: Poster', dueDate: '2026-10-30', assignees: ['dew'], priority: 'high', checks: checks(...STEPS) }, { topic: 'Photos', dueDate: '2026-11-21', assignees: ['o', 'junior'], priority: 'medium' }, { topic: 'Balloons', dueDate: '2026-11-20' }, { topic: 'Ask the parents', dueDate: '' }]));
  tick(h, 'c2', false); assert.equal(button(h), 'Save 3 tasks'); h.run(h.field('cards-name'), 'oninput'); assert.deepEqual(ticks(h), [true, false, true, true], 'typing leaves the ticks'); await kept(h);
  assert.equal(isOpen(h), false); hear(h); const made = terms(h)[1].events; assert.deepEqual(made.map(e => e.name), ['Book Week', 'Open House']); assert.deepEqual(bare(made[1].tasks), [{ day: -21, title: 'Poster', who: ['dew'], priority: 'high', list: 'd' }, { day: 0, title: 'Photos', who: ['o', 'junior'] }, { title: 'Ask the parents' }]);
  assert.equal(new Set(made[1].tasks.map(k => k.id)).size, 3); assert.deepEqual([last(h).text, h.went], ['Saved as a template: Open House', ['boss', 'boss/sop']]); assert.match(h.text(h.field('sop-boss-right')), /Open House.*Poster/); assert.deepEqual(plain(terms(h)[0]), plain(termsOf()[0]), 'the others stay as they are');
  assert.deepEqual(written(h), [], 'no card is touched');
});

test('one of the same name that has no tasks yet is filled, and one that has some gets a twin', async () => {
  const h = keep(over([{ topic: 'A' }], { events: [{ ...HALL, name: 'fair 2026' }] })); await kept(h, ''); hear(h); assert.deepEqual(terms(h)[0].events.map(e => [e.id, e.name, e.tasks.length]), [['e1', 'Sports Day', 0], ['e2', 'Fair', 1]]);
  last(h).undo(); await h.settle(); await h.settle(); hear(h); assert.deepEqual(terms(h)[0].events.map(e => [e.id, e.tasks.length]), [['e1', 0], ['e2', 0]], 'it was there before, so it stays');
  const twin = keep(over([{ topic: 'A' }], { events: [{ ...HALL, name: 'Book Week' }] })); await kept(twin, ''); hear(twin); assert.deepEqual(terms(twin)[1].events.map(e => [e.name, bare(e.tasks)]), [['Book Week', [{ title: 'Task k' }]], ['Book Week', [{ title: 'A' }]]]);
});

test('Undo takes away what was put there and nothing else, and it comes once the template is saved', async () => {
  const h = keep(over([{ topic: 'A' }, { topic: 'B' }])); await kept(h); hear(h); last(h).undo(); await h.settle(); await h.settle(); hear(h); assert.deepEqual(terms(h), plain(termsOf()));
  const more = keep(over([{ topic: 'A' }])); await kept(more); hear(more); const made = terms(more); made[1].events[1].tasks.push(t('own')); more.doc(MAIN, { terms: made, rev: 9 }, 'set'); last(more).undo(); await more.settle(); await more.settle(); hear(more); assert.deepEqual(terms(more)[1].events[1].tasks.map(k => k.id), ['own'], 'what somebody has added since stays, and so its template');
  const quick = keep(over([{ topic: 'A' }])); pick(quick, 't2'); quick.press(quick.field('cards-go')); assert.deepEqual([template(quick, 'Open House').length, quick.toasts], [1, []], 'it is shown at once, but not yet called saved'); await quick.settle(); await quick.settle(); assert.deepEqual(quick.toasts.map(x => [x.text, !!x.undo]), [['Saved as a template: Open House', true]]);
  last(quick).undo(); assert.equal(template(quick, 'Open House').length, 0); await quick.settle(); await quick.settle(); hear(quick); assert.deepEqual(terms(quick), plain(termsOf()), 'pressed before the page has heard of it');
});

test('Undo leaves what a colleague has changed in the template since, and says so', async () => {
  const back = async (change, { heard = true, name = 'Open House 2026', term = 't2' } = {}) => {
    const h = keep(over([{ topic: 'A', dueDate: '2026-11-21', assignees: ['dew'] }, { topic: 'B' }], { events: [{ ...HALL, name }] })); await kept(h, term); hear(h); const { undo } = last(h), now = terms(h), at = now.flatMap(x => x.events).find(e => e.tasks.some(k => k.title === 'B')); change(at, now);
    if (heard) h.doc(MAIN, { terms: now, rev: 9 }, 'set'); else { h.docs[MAIN] = { terms: now, rev: 9 }; let more = true; const { db } = h.c, real = db.runTransaction; db.runTransaction = async fn => { await real(fn); h.docs[MAIN] = plain(h.writes.at(-1)[2]); if (more) { more = false; h.c.__sopMoveTerm('t1', 1); } }; /* the next change is made here already, and the page has not heard the news yet */ }
    h.toasts.length = 0; undo(); await h.settle(); await h.settle(); hear(h); const left = terms(h).flatMap(x => x.events).find(e => e.id === at.id); return [left && [left.name, left.tasks.map(k => k.title)], h.toasts.map(x => x.text)];
  };
  const SAID = ['Somebody has worked on this template in the meantime, so what they did stays.'];
  for (const heard of [true, false]) {
    for (const [change, title = 'A'] of [[k => { k.title = 'Big A'; }, 'Big A'], [k => { k.day = -3; }], [k => { k.who = ['dew', 'o']; }], [k => { k.priority = 'high'; }], [k => { k.list = 'd'; }]]) assert.deepEqual(await back(e => change(e.tasks[0]), { heard }), [['Open House', [title]], SAID], String(change) + heard);
    assert.deepEqual(await back(e => { e.name = 'Open Day'; }, { heard }), [['Open Day', []], SAID]); assert.deepEqual(await back(e => { e.tasks.push(t('own')); }, { heard }), [['Open House', ['Task own']], SAID]);
  }
  assert.deepEqual(await back(e => { e.tasks = e.tasks.map(({ id, title, ...more }) => ({ ...more, title, id })).reverse(); }), [undefined, []], 'another order is no change'); assert.deepEqual(await back(() => {}), [undefined, []]);
  assert.deepEqual(await back(() => {}, { name: 'Fair', term: '' }), [['Fair', []], []], 'one that was filled was there before'); assert.deepEqual(await back(e => { e.tasks[1].title = 'Big B'; }, { name: 'Fair', term: '' }), [['Fair', ['Big B']], SAID]);
  const h = keep(over([{ topic: 'A' }])); await kept(h); hear(h); const { undo } = last(h), now = terms(h); now[1].events[1].name = 'Open Day'; h.docs[MAIN] = { terms: now, rev: 9 }; h.refuse = 'unavailable'; h.toasts.length = 0; undo(); await h.settle(); await h.settle(); assert.equal(h.toasts.length, 1); assert.match(last(h).text, /^Could not save the templates/); h.refuse = false; last(h).action(); await h.settle(); await h.settle(); assert.equal(last(h).text, SAID[0], 'after "Try again" as well');
});

test('the template stands there once while the database and the page each have it', async () => {
  const h = keep(over([{ topic: 'A' }])), { db } = h.c, real = db.runTransaction, seen = []; db.runTransaction = async fn => { await real(fn); hear(h); seen.push(template(h, 'Open House').length); }; await kept(h); seen.push(template(h, 'Open House').length); assert.deepEqual(seen, [1, 1]);
});

test('a template that is refused is said, and "Try again" makes it once', async () => {
  const h = keep(over([{ topic: 'A' }])); h.refuse = 'unavailable'; await kept(h); assert.deepEqual([h.toasts.length, last(h).undo], [1, undefined], 'only that; there is nothing to take back'); assert.match(last(h).text, /^Could not save the templates/); assert.equal(template(h, 'Open House').length, 0, 'it is not shown as if it were there'); h.refuse = false; last(h).action(); await h.settle(); await h.settle(); hear(h); assert.equal(template(h, 'Open House').length, 1); assert.equal(last(h).text, 'Saved as a template: Open House');
  const gone = keep(over([{ topic: 'A' }])); pick(gone, 't2'); gone.docs[MAIN] = { terms: [termsOf()[0]] }; gone.press(gone.field('cards-go')); await gone.settle(); await gone.settle(); assert.deepEqual([gone.writes, last(gone).text], [[], 'Nothing was changed: somebody has deleted it in the meantime. You had written: Open House'], 'its term has gone');
});

test('a colleague who has saved another template in the meantime loses nothing', async () => {
  const h = keep(over([{ topic: 'A' }])); pick(h, 't2'); const other = termsOf(t('new')); other[1].events.push({ id: 'e9', name: 'Fun Run', tasks: [t('r')] }); h.docs[MAIN] = { terms: other, rev: 4 }; h.press(h.field('cards-go')); await h.settle(); await h.settle(); hear(h);
  assert.deepEqual([terms(h)[0].events[0].tasks.map(k => k.id), terms(h)[1].events.map(e => e.name)], [['new'], ['Book Week', 'Fun Run', 'Open House']]);
});

test('what was typed is asked about before it is lost; without anything typed it just closes', () => {
  const h = keep(over([{ topic: 'A' }])); leave(h); assert.deepEqual([isOpen(h), h.asked, h.toasts], [false, [], []]); keep(h); h.dirty = 1; h.run(h.document.querySelector('#cards-modal .modal-close'), 'onclick'); assert.deepEqual([isOpen(h), h.asked], [true, ['Discard your changes?']]); h.closes[0](); assert.equal(isOpen(h), false);
  h.dirty = 1; keep(h); tick(h, 'c0', false); assert.equal(h.dirty, 1, 'a tick does not make it forget what was typed');
});

test('only Boss and Eye can keep it, and not before the templates are here', () => {
  for (const [role, may] of [['admin', true], ['junior', true], ['dew', false], ['o', false]]) { const h = over([{ topic: 'A' }], { role }); keep(h); assert.equal(isOpen(h), may, role); }
  const h = over([{ topic: 'A' }]); delete h.c.answers.sop; keep(h); assert.deepEqual([isOpen(h), last(h).text], [false, 'The templates are still loading. Please try again in a moment.']); const gone = over([{ topic: 'A' }]); gone.c.MarcomCards.keep('boss', 'no such event'); assert.equal(isOpen(gone), false);
});

test('a card that comes in, or goes, while the template is being made is shown as it is', () => {
  const h = keep(over([{ topic: 'A' }, { topic: 'B' }])), say = () => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); }; h.type(h.field('cards-name'), 'My name'); pick(h, 't2'); tick(h, 'c0', false); h.find('c1').status = 'canceled'; h.share('n', 'pending', ['o'], { eventId: 'ev', topic: 'New' }); say();
  assert.deepEqual([names(h), ticks(h), val(h, 'cards-name'), val(h, 'cards-term')], [['New', 'A'], [true, false], 'My name', 't2']); h.c.eventTasks.length = 0; say(); assert.deepEqual([isOpen(h), count(h), h.field('cards-go').disabled], [true, '0 of 0 cards', true], 'what was typed is not taken away');
});

/* ---- The look ---- */
test('the dialog is built like that of the plan: a title, a list, two buttons, and every tick has a name', () => {
  const h = page({ cards: [{ id: 'a', eventId: 'ev', dueDate: '2027-02-01' }] }), modal = h.field('cards-modal'); same(modal.querySelector('.modal-header .modal-title'), h.field('cards-title'), 'ui-dialogs.js names the dialog after it');
  assert.ok(modal.querySelector('.modal-close').getAttribute('aria-label')); for (const id of ['cards-name', 'cards-term']) assert.ok(modal.querySelectorAll('label').some(l => l.getAttribute('for') === id), id); assert.equal(h.field('cards-hint').getAttribute('role'), 'status', 'it is read out when it changes');
  assert.match(html, /<script src="assets\/event-plan\.js"><\/script>\s*<script src="assets\/event-cards\.js"><\/script>/, 'it is built on the plan'); assert.match(block, /@media\(max-width:600px\),\(pointer:coarse\)/); assert.match(block, /font-size:16px/, 'no zoom on the iPhone'); assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i, 'only the colours of the app'); assert.doesNotMatch(block, /!important/);
});
