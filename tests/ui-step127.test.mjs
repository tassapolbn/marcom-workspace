/* Step 127: events show their progress. The app's own code runs here on a small page (event-page.mjs).
   Today is Friday 25 December 2026, half past eleven. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { eventPage, people, html, css, motion, between } from './event-page.mjs';

const block = css.slice(css.indexOf('/* Step 127:')), flat = block.replace(/\/\*[\s\S]*?\*\//g, '');
const plain = value => JSON.parse(JSON.stringify(value));
const left = el => parseFloat(el.getAttribute('style').match(/left:(-?[\d.]+)%/)[1]);
const width = el => parseFloat(el.getAttribute('style').match(/width:(-?[\d.]+)%/)[1]);
const fair = { id: 'fair', name: 'Fair', day: 7, color: '#4B8FD0' };
const tasks = (list, more = {}) => list.map(status => ({ eventId: 'fair', status, due: 2, ...more }));

/* ---- One measure of time, one count of work ---- */
test('days are counted by the calendar, the same on the tile, on the Overview, in the time line and on its page', () => {
  for (const [day, time, says, when] of [[7, '', '7 days', '1 Jan'], [2, '09:00', '2 days', '27 Dec · 09:00'], [1, '23:59', 'Tomorrow', '26 Dec · 23:59'], [0, '08:00', 'Today', '25 Dec · 08:00'], [400, '', '400 days', '29 Jan 2028']]) {
    const h = eventPage({ events: [{ id: 'e', name: 'Gala', day, time }] }), over = h.document.getElementById('ov-countdown');
    assert.deepEqual(h.tiles(), [[when, 'Gala', says, '']]); assert.deepEqual(h.tiles('', over), h.tiles());
    assert.equal(h.tile('e').getAttribute('aria-label'), 'Gala, ' + when + ', ' + says);
    h.c.toggleEvTimeline(); assert.equal(h.text(h.all('.tl-when')[0]), when + ' ' + says);
    h.press(h.all('.tl-row')[0]);
    assert.equal(h.text(h.page('boss').querySelector('.evc-cd')), says); assert.equal(h.text(h.page('boss').querySelector('.ews-mini-num')), says);
  }
});

test('events stand in the order of their days and hours; one without an hour comes after the others of its day', () => {
  const h = eventPage({ events: [{ name: 'All day', day: 3 }, { name: 'Evening', day: 3, time: '18:00' }, { name: 'Morning', day: 3, time: '07:30' }, { name: 'Before', day: 2 }] });
  assert.deepEqual(h.tiles().map(t => t[1]), ['Before', 'Morning', 'Evening', 'All day']);
});

test('a name is shown as it was typed, on every page', () => {
  const name = '<b onclick="x">Fair</b> & "more"', h = eventPage({ events: [{ ...fair, name }], own: { boss: tasks(['done']) } }), over = h.document.getElementById('ov-countdown');
  const plainly = box => { assert.ok(!box.querySelector('b[onclick]')); assert.ok(box.textContent.includes(name)); assert.ok(h.document.body.querySelectorAll('[aria-label]').every(el => !/&(lt|quot|amp);/.test(el.getAttribute('aria-label')))); };
  plainly(h.hub('boss')); plainly(over); assert.equal(h.tile('fair').getAttribute('aria-label'), name + ', 1 Jan, 7 days. 1 of 1 tasks done');
  h.c.toggleEvTimeline(); plainly(h.hub('boss')); h.c.evwsBack('boss'); plainly(h.page('boss')); h.c.evwsOpenEvent('boss', 'fair'); plainly(h.page('boss')); h.c.evwsTab('boss', 'timeline'); plainly(h.page('boss'));
});

test('an event is over when its day is, not when it begins; only then can it be cleared away', async () => {
  const h = eventPage({ events: [{ id: 'morning', name: 'Assembly', day: 0, time: '08:00' }, { id: 'gone', name: 'Sports Day', day: -1 }, { id: 'open', name: 'Some day', day: null }] });
  h.clock.now = '2026-12-25T23:59:30'; h.c.renderAllEvHubs();
  assert.deepEqual(h.tiles().map(t => t.slice(1, 3)), [['Assembly', 'Today'], ['Some day', 'No date']], 'an event without a date stands last');
  assert.deepEqual(h.all('.ev-past .ev-chip').map(el => el.dataset.ev), ['gone']);
  await h.c.clearPastEvents('boss');
  assert.deepEqual(h.saved, [['events', 'gone', 'deleted']]);
  h.clock.now = '2026-12-26T00:00:30'; h.c.renderAllEvHubs();
  assert.deepEqual(h.tiles().map(t => t[1]), ['Some day']);
  assert.equal(h.text(h.tile('morning').querySelector('.ev-chip-cd')), 'Done'); assert.match(h.tile('morning').className, /ev-chip-past/);
});

test('the ring counts what the event\'s own page shows: all four people, shared cards by link or by name, each once; canceled work does not count', () => {
  const h = eventPage({ events: [fair, { id: 'other', name: 'Other', day: 9 }],
    own: { boss: tasks(['done', 'pending']), dew: tasks(['done']), o: tasks(['waiting', 'canceled']), junior: [{ eventId: 'other', status: 'done' }] },
    shared: [{ eventId: 'fair', assignees: ['dew', 'o'], status: 'in-progress' }, { eventLabel: '  FAIR ', status: 'done' }, { eventId: 'fair', eventLabel: 'Fair', assignees: ['boss'], status: 'on-hold' }, { eventLabel: 'Fairly', status: 'done' }] });
  assert.deepEqual(plain(h.c.evWork(h.c.schoolEvents)), { fair: { done: 3, all: 7, linked: 8 }, other: { done: 1, all: 1, linked: 1 } });
  assert.deepEqual(h.tiles().map(t => t[3]), ['3/7', 'all']);
  for (const who of people) {
    h.c.evwsOpenEvent(who, 'fair'); h.c.evwsTab(who, 'tasks');
    assert.equal(h.page(who).querySelectorAll('.task-card').length, 8, who + ': as many cards as linked');
    h.c.evwsTab(who, 'overview');
    assert.equal(h.text(h.page(who).querySelector('.ews-prog-pct')), '43%'); assert.equal(h.text(h.page(who).querySelector('.ews-prog-note')), '3 of 7 event tasks completed');
    h.c.evwsBack(who);
    assert.deepEqual(h.page(who).querySelectorAll('.evc-proglbl').map(h.text), ['3 of 7 tasks done · 43%', '1 of 1 tasks done · 100%']);
    assert.equal(h.text(h.page(who).querySelector('.evc-meta').children[0]), '8');
  }
});

test('a ring says how much is done: none without work, a tick when it is all of it, one number when two do not fit', () => {
  const ring = (done, open) => { const h = eventPage({ events: [fair], own: { dew: tasks([...Array(done).fill('done'), ...Array(open).fill('pending')]) } }), tile = h.tile('fair'), svg = tile.querySelector('.mh-ring');
    return [h.ring(tile), svg && svg.getAttribute('style'), svg && tile.querySelector('.ev-ring').getAttribute('title'), tile.getAttribute('aria-label').split('. ')[1]]; };
  assert.deepEqual(ring(0, 0), ['', null, null, undefined]);
  assert.deepEqual(ring(0, 3), ['0/3', '--done:0', '0 of 3 tasks done', '0 of 3 tasks done']);
  assert.deepEqual(ring(3, 5), ['3/8', '--done:0.375', '3 of 8 tasks done', '3 of 8 tasks done']);
  assert.deepEqual(ring(12, 4), ['12', '--done:0.75', '12 of 16 tasks done', '12 of 16 tasks done']);
  assert.deepEqual(ring(4, 0), ['all', '--done:1', '4 of 4 tasks done', '4 of 4 tasks done']);
  const only = eventPage({ events: [fair], own: { dew: tasks(['canceled']) } });
  assert.equal(only.ring(only.tile('fair')), '', 'canceled work alone is no work');
  only.c.evwsBack('boss'); assert.equal(only.text(only.page('boss').querySelector('.evc-proglbl')), 'No tasks to do yet');
});

/* ---- The tiles ---- */
test('rows are as even as they can be, and never more of them than needed', () => {
  for (let n = 1; n <= 8; n++) {
    const h = eventPage({ events: Array.from({ length: n }, (_, i) => ({ day: i })) }), style = h.all('.ev-grid')[0].getAttribute('style');
    for (const fit of [2, 3, 4, 5, 6]) {
      const cols = +style.match(new RegExp('--fit' + fit + ':(\\d+)'))[1], rows = Math.ceil(n / cols);
      assert.ok(cols <= fit, n + ' events where ' + fit + ' fit: ' + cols); assert.equal(rows, Math.ceil(n / fit), 'no row more than needed');
      assert.ok(rows === 1 || n - cols * (rows - 1) >= cols / 3, 'the last row is not a leftover');
    }
  }
  const [five] = [eventPage({ events: Array.from({ length: 5 }, (_, i) => ({ day: i })) }).all('.ev-grid')[0].getAttribute('style')];
  assert.equal(five, '--fit2:2;--fit3:3;--fit4:3;--fit5:5;--fit6:5', 'five where four fit: three and two');
});

test('eight events, and the rest behind a button; each list opens by itself and stays open', () => {
  const events = Array.from({ length: 13 }, (_, i) => ({ id: 'n' + i, day: i })), h = eventPage({ events }), more = who => h.hub(who).querySelector('.ev-more');
  assert.equal(h.all('.ev-chip').length, 13, 'all are in the page: a phone has them in one row'); assert.ok(h.all('.ev-grid')[0].matches('.ev-eight'));
  assert.equal(h.text(more('boss')), 'Show 5 more events');
  h.press(more('boss'));
  assert.ok(!more('boss')); assert.ok(!h.all('.ev-eight').length); assert.ok(h.document.activeElement === h.all('.ev-chip')[8], 'the keyboard goes on at the ninth');
  assert.deepEqual(plain(h.document.activeElement.lastFocus), { preventScroll: true });
  h.c.renderAllEvHubs(); assert.ok(!more('boss')); assert.ok(more('dew'), 'Dew\'s list is as it was');
  const row = h.document.getElementById('ov-countdown'); assert.equal(h.text(row.querySelector('.ev-more')), 'Show 5 more events');
  h.press(row.querySelector('.ev-more')); assert.ok(!row.querySelector('.ev-more')); assert.ok(h.document.activeElement === row.querySelectorAll('.ev-chip')[8]);
  assert.equal(h.text(eventPage({ events: events.slice(0, 9) }).hub('boss').querySelector('.ev-more')), 'Show 1 more event');
  assert.ok(row.querySelector('.ev-long')); assert.ok(!eventPage({ events: events.slice(0, 8) }).all('.ev-long').length, 'a long list ends with tiles of the same size, a short one fills its last row');
  assert.match(flat, /@media\(min-width:601px\)\{\.ev-eight>\.ev-chip:nth-child\(n\+9\)\{display:none;\}\.ev-long>\.ev-chip\{flex-grow:0;\}\}/); assert.match(flat, /\.ev-more\{display:none!important;\}/, 'a phone needs no button');
});

test('with only past events the hub says so, and they are open to look at; past ones are all shown, the latest first', () => {
  const h = eventPage({ events: Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, name: 'Past ' + i, day: -20 + i })) });
  assert.match(h.text(h.all('.ev-empty')[0]), /^No event ahead\./); assert.equal(h.text(h.all('.ev-past-toggle')[0]), 'Past events (10)');
  assert.deepEqual(h.all('.ev-chip').map(el => el.dataset.ev), ['p9', 'p8', 'p7', 'p6', 'p5', 'p4', 'p3', 'p2', 'p1', 'p0']); assert.ok(!h.hub('boss').querySelector('.ev-more'));
  assert.ok(h.document.getElementById('ov-cd-card').hidden, 'and the Overview has no row of events');
  assert.match(h.text(eventPage().all('.ev-empty')[0]), /^No events yet\./);
});

test('a row pushed along stays where it is when it is drawn again; the row of past events is another one', () => {
  const h = eventPage({ events: [fair, { id: 'b', day: 9 }, { id: 'old', day: -3 }] }), row = name => h.all('.ev-grid').find(el => el.dataset.keep === name);
  row('boss').scrollLeft = 180; const was = row('boss');
  h.work({ own: { dew: tasks(['pending']) } });
  assert.ok(row('boss') !== was, 'drawn again'); assert.equal(row('boss').scrollLeft, 180); assert.ok(!row('past').scrollLeft);
  h.events([{ id: 'old', day: -3 }]); assert.ok(!row('past').scrollLeft, 'it does not take the place of the other');
});

test('the keyboard stays on its tile, its button and its row when something else is drawn again; a mouse leaves no frame behind', () => {
  const h = eventPage({ events: [fair, { id: 'b', name: 'Ball', day: 9 }, { id: 'old', day: -3 }] }), on = () => h.document.activeElement; let n = 0;
  const change = () => h.events([{ id: 'new' + ++n, name: 'New ' + n, day: 1 }, fair, { id: 'b', name: 'Ball', day: 9 }, { id: 'old', day: -3 }]);
  const stays = find => { const was = find(); was.focus(); change(); assert.ok(on() !== was, 'made anew'); assert.ok(on() === find()); assert.deepEqual(plain(on().lastFocus), { preventScroll: true }); };
  stays(() => h.tile('b')); stays(() => h.tile('fair').querySelector('.ev-chip-del')); stays(() => h.all('.ev-past-toggle')[0]);
  h.c.toggleEvTimeline(); h.wait(900); stays(() => rowOf(h, 'Ball'));
  h.document.byMouse = true; rowOf(h, 'Fair').focus(); change(); assert.ok(on() === h.document.body);
  h.document.byMouse = false; rowOf(h, 'Fair').focus(); h.events([{ id: 'b', name: 'Ball', day: 9 }]); assert.ok(on() === h.document.body, 'its event is gone');
  const outside = h.page('dew'); outside.focus(); change(); assert.ok(on() === outside);
});

/* ---- The time line ---- */
const rowOf = (h, name, box) => h.rows(box).find(el => el.matches('.tl-row') && h.text(el.querySelector('.tl-name')) === name);
const when = (h, box) => h.rows(box).map(el => el.matches('.tl-row') ? h.text(el.querySelector('.tl-name')) : h.text(el));

test('the scale begins with today or what is late, and ends with the last day; what is far away ends at its edge', () => {
  const { c } = eventPage(), range = days => plain(c.tlRange(days));
  assert.deepEqual(range([0]), [0, 7]); assert.deepEqual(range([4, 42]), [0, 42]); assert.deepEqual(range([-3, 10]), [-3, 10]);
  assert.deepEqual(range([-2, -1]), [-2, 5], 'a week at least'); assert.deepEqual(range([-90, -60]), [-90, -60], 'all of it long over: today is not on it');
  assert.deepEqual(range([5, 900]), [0, 366], 'a year at most'); assert.deepEqual(range([-300, 20]), [-20, 20], 'what is late takes no more room than what is to come'); assert.deepEqual(range([-300, 3]), [-14, 3]);
  assert.deepEqual(range([-900, -400]), [-766, -400]);
});

test('the scale names a few days at most, never two on top of each other', () => {
  const { c, clock } = eventPage();
  for (const now of ['2026-12-25', '2027-02-27', '2028-02-29', '2026-07-01']) for (const last of [3, 7, 9, 12, 13, 20, 30, 42, 43, 60, 84, 85, 120, 190, 191, 300, 366]) for (const late of [0, -1, -5, -14]) {
    clock.now = now + 'T11:30:00';
    const [from, to] = c.tlRange([late, last]), marks = c.tlMarks(from, to, new c.Date()), where = now + ' ' + from + ' to ' + to;
    assert.ok(marks.length >= 1 || to - from < 32, where + ' has names'); assert.ok(marks.length <= 7, where + ': ' + marks.length);
    marks.forEach((m, i) => { assert.ok(m.d >= from && m.d <= to); if (i) assert.ok((m.d - marks[i - 1].d) / (to - from) >= .12, where + ': ' + marks[i - 1].text + ' and ' + m.text); });
  }
  clock.now = '2026-12-25T11:30:00';
  assert.deepEqual(plain(c.tlMarks(-3, 7, new c.Date())).map(m => m.text), ['23 Dec', '25 Dec', '27 Dec', '29 Dec', '31 Dec'], 'every second day, today among them');
  assert.deepEqual(plain(c.tlMarks(0, 42, new c.Date())).map(m => m.text), ['28 Dec', '4 Jan', '11 Jan', '18 Jan', '25 Jan', '1 Feb'], 'Mondays');
  assert.deepEqual(plain(c.tlMarks(0, 120, new c.Date())).map(m => m.text), ['Jan', 'Feb', 'Mar', 'Apr'], 'months');
});

test('the hub\'s time line: every event on its day, with a bar from today, one line for today, and its ring', () => {
  const h = eventPage({ events: [{ id: 'far', name: 'Far', day: 500 }, { id: 'now', name: 'Now', day: 0 }, { ...fair, day: 183 }, { id: 'none', name: 'Someday', day: null }, { id: 'old', day: -3 }], own: { boss: tasks(['done', 'pending']) } });
  h.c.toggleEvTimeline();
  assert.deepEqual(when(h), ['Today 25 Dec', 'Now', 'Fair', 'Far', 'No date yet', 'Someday'], 'with little room today is a row among them');
  const part = (name, what) => rowOf(h, name).querySelector(what);
  assert.equal(left(part('Now', '.tl-dot')), 0); assert.ok(!part('Now', '.tl-bar'), 'nothing to wait for');
  assert.equal(left(part('Fair', '.tl-dot')), 50); assert.deepEqual([left(part('Fair', '.tl-bar')), width(part('Fair', '.tl-bar'))], [0, 50]); assert.equal(h.ring(rowOf(h, 'Fair')), '1/2');
  assert.ok(!part('Far', '.tl-dot'), 'more than a year away: no day on the scale'); assert.ok(part('Far', '.tl-bar.tl-off')); assert.equal(width(part('Far', '.tl-bar')), 100);
  assert.ok(!part('Someday', '.tl-bar') && !part('Someday', '.tl-dot')); assert.equal(h.text(part('Someday', '.tl-when')), '');
  const lines = h.all('.tl')[0].getAttribute('style'); assert.match(lines, /--tl-lines:linear-gradient\(var\(--tl-now\),var\(--tl-now\)\) 0% 0\/2px 100% no-repeat,/); assert.doesNotMatch(lines, /--tl-goal/);
  assert.equal(h.text(h.all('.tl-scale')[0]).slice(-5), 'Today'); assert.ok(h.all('.ev-past .ev-chip').length === 1, 'past ones stay tiles below it');
  h.press(rowOf(h, 'Fair')); assert.equal(h.page('boss').querySelector('.ews').dataset.page, 'fair overview');
  h.press(rowOf(h, 'Fair').querySelector('.ev-chip-del')); assert.deepEqual(h.asked.map(a => a.title), ['Delete "Fair"?']);
});

const runUp = list => {
  const h = eventPage({ events: [fair], own: Object.fromEntries(people.map(w => [w, list.filter(t => t.of === w).map(t => ({ eventId: 'fair', ...t }))])), shared: list.filter(t => !t.of).map(t => ({ eventId: 'fair', ...t })) });
  h.c.evwsOpenEvent('dew', 'fair'); h.c.evwsTab('dew', 'timeline'); h.box = h.page('dew'); return h;
};
test('the run-up: tasks on their days, today between what was and what comes, the event after the tasks of its own day', () => {
  const h = runUp([{ of: 'boss', topic: 'Late', due: -1 }, { of: 'dew', topic: 'Sent', due: -2, status: 'done' }, { of: 'o', topic: 'Dropped', due: 3, status: 'canceled' }, { of: 'junior', topic: 'On the day', due: 7 },
    { of: 'o', topic: 'After', due: 9 }, { topic: 'Nobody\'s', due: 0 }, { topic: 'Three', due: 5, assignees: ['junior', 'o', 'boss'], status: 'waiting' }, { of: 'dew', topic: 'Whenever' }]), row = name => rowOf(h, name, h.box);
  assert.deepEqual(when(h, h.box), ['Sent', 'Late', 'Today 25 Dec', 'Nobody\'s', 'Dropped', 'Three', 'On the day', 'Fair', 'After', 'No date yet', 'Whenever']);
  assert.deepEqual(h.rows(h.box).filter(el => el.matches('.tl-row')).map(el => el.getAttribute('data-tone')), ['done', 'late', 'pending', 'canceled', 'waiting', 'pending', null, 'pending', 'pending']);
  assert.ok(row('Fair').matches('.tl-goal')); assert.match(h.box.querySelector('.tl').getAttribute('style'), /^--ev:#[0-9a-f]{6};--tl-lines:.*var\(--tl-goal\)/);
  assert.deepEqual([left(row('Late').querySelector('.tl-bar')), width(row('Late').querySelector('.tl-bar'))].map(Math.round), [9, 9], 'from its day to today'); assert.ok(row('Late').querySelector('.tl-bar').matches('.tl-back'));
  for (const name of ['Sent', 'Dropped']) { assert.ok(!row(name).querySelector('.tl-bar'), name + ' waits for nothing'); assert.ok(row(name).querySelector('.tl-dot')); assert.ok(row(name).querySelector('s')); }
  assert.deepEqual(['Late', 'Sent', 'Nobody\'s', 'Three', 'Whenever', 'Fair'].map(name => h.text(row(name).querySelector('.tl-when'))), ['24 Dec Overdue', '23 Dec', '25 Dec Due today', '30 Dec 5 days left', 'No date', '1 Jan 7 days']);
  assert.ok(row('Late').querySelector('.tl-when .od')); assert.ok(!row('Three').querySelector('.od'));
  assert.deepEqual(row('Three').querySelector('.tl-lead').children.map(el => [el.dataset.member, el.textContent]), [['junior', 'E'], ['o', 'O'], [undefined, '+1']]);
  assert.ok(row('Nobody\'s').querySelector('.ov-dl-unowned'));
  assert.equal(row('Three').getAttribute('aria-label'), 'Three, Eye and O and Boss, 30 Dec, 5 days left, Waiting'); assert.equal(row('Nobody\'s').getAttribute('aria-label'), 'Nobody\'s, No owner, 25 Dec, Due today, Pending');
  assert.equal(row('Fair').getAttribute('aria-label'), 'Event day: Fair, 1 Jan, 7 days');
  h.press(row('Late')).press(row('Three')).press(row('Fair'));
  assert.deepEqual(h.said.map(([what, a, b]) => [what, a, what === 'event' ? b : h.box.innerHTML.includes(b)]), [['task', 'boss', true], ['task', 'junior', true], ['event', 'fair', 'dew']], 'each opens where it can be changed');
});

test('the names of the scale keep clear of "Today" and of "Event day"; on one day only one of them is written', () => {
  for (const [day, due] of [[7, -2], [1, 0], [0, 3], [30, 5], [3, 60], [-20, -30], [2, -40]]) {
    const h = eventPage({ events: [{ ...fair, day }], own: { boss: [{ eventId: 'fair', due }] } }); h.c.evwsOpenEvent('boss', 'fair'); h.c.evwsTab('boss', 'timeline');
    const names = h.page('boss').querySelector('.tl-axis').children.map(el => [el.textContent, left(el)]).sort((a, b) => a[1] - b[1]);
    names.forEach(([name, at], i) => { if (i) assert.ok(at - names[i - 1][1] >= 12, 'day ' + day + ': ' + names[i - 1] + ' and ' + name + ' ' + at); });
    assert.equal(names.filter(([name]) => name === 'Today').length, day < -14 ? 0 : 1);
  }
});

test('an event without a date has a time line of its tasks, without a day everything leads to', () => {
  const h = eventPage({ events: [{ ...fair, day: null }], own: { boss: [{ eventId: 'fair', topic: 'Book the hall', due: 3 }] } }); h.c.evwsOpenEvent('boss', 'fair'); h.c.evwsTab('boss', 'timeline');
  assert.deepEqual(when(h, h.page('boss')), ['Today 25 Dec', 'Book the hall']); assert.ok(!h.page('boss').querySelector('.tl-goal'));
});

test('without tasks the page says how the time line begins; a task and an event with the same words in them are safe', () => {
  const none = runUp([]); assert.match(none.text(none.box), /No tasks on this event’s timeline yet\./); assert.ok(!none.box.querySelector('.tl'));
  const h = runUp([{ of: 'boss', topic: '<b onclick="x">"Hi" & \'bye\'</b>', due: 1 }]); assert.ok(!h.box.querySelector('.tl-name b')); assert.equal(h.box.querySelector('.tl-name').textContent, '<b onclick="x">"Hi" & \'bye\'</b>');
});

test('the bars grow when a time line is opened, not when it is drawn again', () => {
  const h = eventPage({ events: [fair] }); assert.ok(h.hub('dew').querySelector('.ev-grid')); h.c.toggleEvTimeline();
  assert.ok(h.all('.tl')[0].matches('.tl-enter')); assert.ok(h.hub('dew').querySelector('.tl')); assert.ok(!h.hub('dew').querySelector('.tl-enter'), 'only where it can be seen');
  h.wait(900); assert.ok(!h.all('.tl-enter').length); h.work({ own: { boss: tasks(['done']) } }); assert.ok(!h.all('.tl-enter').length);
  h.c.evwsOpenEvent('boss', 'fair'); h.c.evwsTab('boss', 'timeline'); assert.ok(h.page('boss').querySelector('.tl-enter'));
  assert.match(flat, /@media\(prefers-reduced-motion:no-preference\)\{\s*\.tl-enter \.tl-bar\{animation:tl-grow var\(--m-fill\) var\(--m-enter\) backwards;\}/);
});

/* ---- Live for everybody ---- */
test('a change of any task reaches all four hubs and all open event pages, in one drawing, without a new page', () => {
  const h = eventPage({ events: [fair], own: { dew: tasks(['pending', 'pending']) } });
  for (const who of people) { h.c.evwsOpenEvent(who, 'fair'); h.c.evwsTab(who, 'tasks'); }
  const pages = people.map(w => h.page(w).firstElementChild), heads = people.map(w => h.page(w).querySelector('.ews-head')), drawn = [], quiet = h.quiet;
  h.c.drawEvents = (was => who => { drawn.push(who); was(who); })(h.c.drawEvents);
  h.c.DATA.dew.tasks[0].status = 'done'; h.c.drawEventsSoon(); h.c.drawEventsSoon(); h.c.drawEventsSoon(); h.wait(60);
  assert.deepEqual(drawn, ['boss'], 'three changes at once are one drawing, of the tab on the screen'); assert.equal(h.quiet, quiet + 1, 'the others are made ready in a quiet moment');
  people.forEach((w, i) => {
    assert.deepEqual(h.tiles(w).map(t => t[3]), ['1/2'], w);
    assert.deepEqual(h.page(w).querySelectorAll('.kb-col').filter(el => el.querySelector('.task-card')).map(el => el.dataset.status), ['pending', 'done'], w);
    assert.ok(h.page(w).firstElementChild === pages[i], 'the page stays, so it does not fade in again');
    assert.ok(h.page(w).querySelector('.ews-head') !== heads[i], 'its head has a new number, so it is new');
  });
  assert.deepEqual(drawn, people, 'each once, when it is needed');
  const body = h.page('dew').querySelector('.task-card'); h.c.drawEventsSoon(); h.wait(60); assert.ok(h.page('dew').querySelector('.task-card') === body, 'nothing changed, nothing is drawn');
  /* One page that cannot be drawn does not keep the others from following. */
  const said = [], refresh = h.c.evwsRefresh; h.c.console = { error: (...a) => said.push(a[0]) }; h.c.evwsRefresh = w => { if (w === 'boss') throw Error('broken'); refresh(w); };
  h.c.DATA.dew.tasks[1].status = 'done'; h.c.drawEventsSoon(); h.wait(60);
  assert.deepEqual(people.map(w => h.tiles(w)[0][3]), ['all', 'all', 'all', 'all']); assert.deepEqual(said, ['[events] not drawn']);
  assert.match(html, /var _reh=window\.renderAllEvHubs;\s*if\(typeof _reh==='function'\)\{ window\.renderAllEvHubs=function\(\)\{ _reh\(\); scheduleRO\(\); \}; \}/, 'and the Overview after a change of an event');
  for (const draw of ['renderMember(who){', 'renderBoss(){']) assert.match(between('function ' + draw, '\n}'), /drawEventsSoon\(\);\s*$/, draw + ' ends with it');
});

test('half-typed text stays when a colleague changes something; the rest of the page follows, and the text\'s part when it is done', () => {
  const h = eventPage({ events: [{ ...fair, suppliers: [{ id: 's', name: 'Florist' }] }] }), change = what => { h.c.schoolEvents = h.c.schoolEvents.map(e => ({ ...e, ...what })); h.c.renderAllEvHubs(); };
  h.open('dew'); h.c.evwsOpenEvent('dew', 'fair'); h.c.evwsTab('dew', 'suppliers'); h.c.evwsForm('dew', 'supplier');
  const field = h.document.getElementById('sup-name'); field.defaultValue = ''; field.value = 'Phuket Par';
  change({ name: 'Spring Fair', suppliers: [{ id: 's', name: 'Florist' }, { id: 'u', name: 'Caterer' }] });
  assert.ok(h.document.getElementById('sup-name') === field, 'typed, but not in focus'); assert.equal(field.value, 'Phuket Par');
  assert.equal(h.text(h.page('dew').querySelector('.ews-name')), 'Spring Fair'); assert.equal(h.page('dew').querySelector('.ews-tab.act').textContent.trim(), 'Suppliers 2'); assert.doesNotMatch(h.text(h.page('dew').querySelector('.ews-body')), /Caterer/);
  change({ category: 'Outing' }); assert.match(h.text(h.page('dew').querySelector('.ews-sub')), /Outing/);
  let looked = 0; h.c.MarcomUI.setHTML = (was => (...a) => { looked++; return was(...a); })(h.c.MarcomUI.setHTML);
  h.wait(1500); assert.ok(h.document.getElementById('sup-name') === field); assert.equal(h.timers.length, 1, 'one timer, however many changes'); assert.equal(looked, 0, 'it only looks whether the text is done');
  h.open('boss'); h.wait(150); assert.equal(h.timers.length, 0, 'nobody looks while another tab is open'); h.open('dew'); assert.ok(h.document.getElementById('sup-name') === field); h.wait(600); assert.equal(h.timers.length, 1);
  field.value = ''; field.focus(); h.wait(150); assert.ok(h.document.getElementById('sup-name') === field, 'in focus');
  field.blur(); h.wait(150); assert.match(h.text(h.page('dew').querySelector('.ews-body')), /Caterer/); assert.equal(h.timers.length, 0);
});

test('a person\'s own step is seen at once, also while its field has the focus; a card in the hand keeps the board', () => {
  const h = eventPage({ events: [{ ...fair, suppliers: [{ id: 's', name: 'Florist', status: 'Quoted' }] }], own: { boss: tasks(['pending']) } });
  h.c.evwsOpenEvent('boss', 'fair'); h.c.evwsTab('boss', 'suppliers'); h.page('boss').querySelector('select').focus();
  h.c.schoolEvents[0].suppliers = [{ id: 's', name: 'Florist', status: 'Paid' }]; h.c.evwsSupStatus('boss', 'fair', 's', 'Paid');
  assert.ok(h.page('boss').querySelector('.sup-paid')); assert.deepEqual(plain(h.saved), [['events', 'fair', { suppliers: [{ id: 's', name: 'Florist', status: 'Paid' }] }]]);
  h.c.evwsTab('boss', 'tasks'); const card = h.page('boss').querySelector('.task-card'); card.classList.add('kb-dragging');
  h.c.bossTasks[0].status = 'waiting'; h.c.drawEventsSoon(); h.wait(60); assert.ok(h.page('boss').querySelector('.task-card') === card);
  card.classList.remove('kb-dragging'); h.wait(150); assert.equal(h.page('boss').querySelector('.task-card').closest('.kb-col').dataset.status, 'waiting');
});

test('another event or another tab is a new page, which fades in; a deleted event leads back to the list, the past ones last', () => {
  const h = eventPage({ events: [fair, { id: 'b', name: 'Ball', day: 2 }, { id: 'old', name: 'Old', day: -9 }] }); h.c.evwsOpenEvent('o', 'fair'); const page = h.page('o').firstElementChild;
  h.c.evwsTab('o', 'files'); assert.ok(h.page('o').firstElementChild !== page); assert.equal(h.page('o').firstElementChild.dataset.page, 'fair files');
  h.c.schoolEvents = h.c.schoolEvents.filter(e => e.id !== 'fair'); h.c.renderAllEvHubs();
  assert.deepEqual(h.page('o').querySelectorAll('.evc-name').map(h.text), ['Ball', 'Old']); assert.ok(h.page('o').querySelectorAll('.evc-card')[1].matches('.evc-past.evc-grey'));
});

test('a ring fills on from where it was, and tiles travel to their new place', () => {
  const place = el => { const row = el.closest('.ev-grid'); return el.matches('.ev-chip') && row ? { left: 200 * row.children.indexOf(el), top: 0, width: 190, height: 118 } : el.matches('.evhub-body') ? { left: 0, top: 0, width: 1000, height: 118 } : null; };
  const h = eventPage({ events: [fair, { id: 'b', name: 'Ball', day: 9 }], own: { dew: tasks(['done', 'pending', 'pending', 'pending']), boss: [{ eventId: 'b', status: 'done' }, { eventId: 'b' }] }, moving: true, layout: place });
  h.c.DATA.dew.tasks[1].status = 'done'; h.c.drawEventsSoon(); h.wait(60);
  const [fill] = h.tile('fair').querySelector('.mh-part').animations; assert.deepEqual([fill.frames[0], fill.options.duration], [{ strokeDashoffset: '--done:0.25', offset: 0 }, 600]);
  assert.equal(h.tile('b').querySelector('.mh-part').animations.length, 0, 'the other ring has nothing new');
  h.events([fair, { id: 'b', name: 'Ball', day: 9 }, { id: 'new', name: 'New', day: 1 }]);
  assert.deepEqual(h.tiles().map(t => t[1]), ['New', 'Fair', 'Ball']); assert.equal(h.tile('fair').animations.length, 1); assert.match(JSON.stringify(h.tile('fair').animations[0].frames), /translate\(-200px/);
});

/* ---- The looks ---- */
const channel = v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), lum = v => v.map(channel).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }, mix = (a, share, b) => a.map((v, i) => v * share + b[i] * (1 - share));

test('white and cream letters read on every tile, at both ends of its colour, also when the event is over', () => {
  const { c } = eventPage(), ends = selector => { const rule = flat.match(new RegExp('(?:^|\\n)' + selector.replace('.', '\\.') + '\\{([^}]*)\\}'))[1];
    return [...rule.match(/linear-gradient\(155deg,([^;]*)\)/)[1].matchAll(/color-mix\(in srgb,var\(--ev\) (\d+)%,(#[0-9a-f]{6})\)/g)].map(m => [m[1] / 100, rgb(m[2])]); };
  const [tile, past] = [ends('.ev-chip'), ends('.ev-chip-past')]; assert.deepEqual([tile.length, past.length], [1, 2]);
  const presets = JSON.parse(html.match(/const EV_COLORS=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  for (const color of [...presets, '#4B8FD0', '#ffffff', '#000000', '#ffe08a', '#808080', '']) for (const textColor of ['', '#ffffff', '#fdf3da', '#16202e']) {
    const { fill, text } = c.evTileColours({ color, textColor });
    for (const [share, other] of [[1, rgb(fill)], ...tile, ...past]) { const got = ratio(mix(rgb(fill), share, other), rgb(text)); assert.ok(got >= 4.5, color + ' ' + textColor + ' at ' + share + ': ' + got.toFixed(2)); }
  }
  assert.doesNotMatch(css + html, /\.(ev-chip-past|evc-past)\{[^}]*opacity/, 'what is over is not faded');
});

test('in the light theme every state reads on its own tint; the sign of a button has the colour of its word', () => {
  const token = name => [...css.matchAll(new RegExp('--st-' + name + ':(#[0-9a-fA-F]{6})', 'g'))].map(m => m[1])[0], white = [1, 1, 1];
  const grounds = { pending: 'pending', progress: 'progress', waiting: 'waiting', hold: 'hold' };
  for (const name in grounds) assert.ok(ratio(rgb(token(name + '-ink')), mix(rgb(token(name)), .15, white)) >= 4.5, name);
  for (const done of html.match(/html:not\(\.dark\)[^{]*\{[^}]*--st-done:#[0-9a-fA-F]{6}/g).map(rule => rule.slice(-7))) for (const under of [white, rgb('#f4f6fa')])
    assert.ok(ratio(rgb(token('done-ink')), mix(rgb(done), .15, under)) >= 4.5, 'done on ' + done);
  assert.match(css, /\.ov-dl-st\[data-status="done"\]\{--s:var\(--st-done\);--s-ink:var\(--st-done-ink,var\(--st-done\)\);\}/); assert.match(flat, /\.tab-panel \.ews-card-h \.btn i\{color:inherit;\}/);
});

test('all four can go from an event\'s dialog to its page, and the page says that it is shared by all', () => {
  assert.match(html, /if\(MEMBER_ORDER\.includes\(eventModalWho\)\)r\+='<button[^\n]*evwsOpenEvent\([^\n]*Open event workspace/);
  const h = eventPage({ events: [fair] }); for (const who of people) { h.c.evwsBack(who); assert.equal(h.text(h.page(who).querySelector('.evc-shared')), 'Shared by the team'); }
});

test('the hub has no box; its tiles stand on the page, in one row under the page\'s edge on a phone', () => {
  for (const [, selector, body] of (css + html).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g))
    if (selector.split(',').some(one => /\.evhub$/.test(one.trim()))) assert.doesNotMatch(body, /background|border|box-shadow|overflow/, selector);
  const phone = flat.match(/@media\(max-width:600px\)\{([\s\S]*?)\n\}/)[1]; assert.match(phone, /margin:-3px -12px -12px;padding:3px 12px 18px;/); assert.match(phone, /\.ev-grid>\.ev-chip\{flex:1 0 168px;scroll-snap-align:start;\}/);
});

test('with more room every row stands on the scale, with less it hangs on a line; both forms have the same parts', () => {
  const wide = flat.slice(flat.indexOf('@container (min-width:620px){')).split('\n}')[0], narrow = flat.slice(flat.indexOf('.tl-box{'), flat.indexOf('@container (min-width:620px){'));
  assert.match(narrow, /\.tl-scale,\.tl-rail\{display:none;\}/); assert.match(wide, /\.tl-now,\.tl-lead::before\{display:none;\}/); assert.match(wide, /background:var\(--tl-lines\)/);
  for (const token of ['now', 'mark', 'goal']) assert.match(narrow, new RegExp('--tl-' + token + ':'), token + ' has a colour');
  for (const status of ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled', 'late']) assert.match(flat, new RegExp('\\.tl-row\\[data-tone="' + status + '"\\]\\{--tone:'));
  assert.doesNotMatch(flat.match(/\.tl-row\[data-tone="canceled"\]\{[^}]*\}/)[0], /danger|overdue|st-cancel/, 'canceled is grey: red is for what is late');
  assert.match(flat, /:hover\)? and \(pointer:fine\)\{\.tl-row:not\(\.tl-goal\):hover/);
});

test('nothing of the old tiles and time lines is left', () => {
  for (const [name, text] of [['index.html', html], ['workspace-ui.css', css], ['ui-motion.js', motion]])
    assert.doesNotMatch(text, /evCountdown|evCountLabel|evProgress|tlStatusChip|ev-tl-|ews-tl|\.ev-item|\.ev-prog|evb-(green|amber|red|grey)|evu-(green|red)/, name);
});
