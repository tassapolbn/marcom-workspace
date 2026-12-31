/* Step 145: the weekly report. weekly-report.js with the app's own boards, dates and waiting times on a small page
   (board-page.mjs), and the button on the Overview (overview-page.mjs). Unless a test says otherwise today is Wednesday
   30 December 2026, a day on which the school is closed. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, plain } from './board-page.mjs';
import { overview } from './overview-page.mjs';

const asset = name => readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8') + '\n', words = asset('weekly-report.js');
const LISTS = ['boss tasks', 'dew tasks', 'o tasks', 'junior tasks', 'shared', 'events', 'closed days'], here = Object.fromEntries(LISTS.map(l => [l, true]));
const nasty = '<img src="x" onerror="alert(1)"> & "co"';
/* The page of Boss; saved: the last choice on this device; answers: what each list has said so far. */
function page({ now = '2026-12-30T10:00:00', role = 'admin', saved, answers, events = [] } = {}) {
  const h = boardPage({ now, role }), { c } = h, at = id => h.field(id);
  if (saved) h.saved.mc_report = saved;
  if (answers) c.answers = answers;
  Object.assign(c, { schoolEvents: events, DATA: {} });
  vm.runInContext(between('function teamEvents(){', 'function eventsRefOf(') + asset('ui-render.js') + asset('event-board.js') + words, c);
  const report = at('report-modal'), text = el => h.text(el);
  return Object.assign(h, { report, open: () => (c.MarcomReport.open(), h), isOpen: () => report.classList.contains('open'),
    choose: to => h.press(report.querySelector('[data-to="' + to + '"]')), chosen: () => report.querySelectorAll('.tc-ask-name').filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.to),
    title: () => text(report.querySelector('.rep-title')), counts: () => text(report.querySelector('.rep-counts')),
    /* What is on the screen: {name of the group: {done: [...], next: [...], stuck: [...]}} */
    shows: () => Object.fromEntries(report.querySelectorAll('.rep-group').map(g => [text(g.querySelector('h4')), Object.fromEntries(g.querySelectorAll('.rep-part').map(p => [p.className.split('rep-')[2], p.querySelectorAll('.rep-words').map(text)]))])),
    all: () => report.querySelectorAll('.rep-words').map(text), line: part => report.querySelectorAll('li').find(li => li.textContent.includes(part)),
    /* A list has answered. */
    answered() { h.hear('marcom-answer').forEach(fn => fn({ type: 'marcom-answer' })); return h.wait(300); } });
}
/* One card of Boss, and what the report says of it: 'done|...', 'next|...', 'stuck|...' or ''. */
const says = (status, more, options, lang = 'en') => { const h = page({ ...options, saved: JSON.stringify({ lang }) }).put('boss', 'a', status, { topic: 'A', ...more }).open(), [group] = Object.values(h.shows()); return group ? Object.entries(group).map(([kind, lines]) => kind + '|' + lines.join('+')).join() : ''; };

/* ---- What belongs into it ---- */
test('finished in this week, next up to the end of the week after, or stuck: every card stands in one place, or is not said', () => {
  const day = d => ({ doneAt: new Date(d + 'T09:00:00').getTime() });
  for (const [status, more, is] of [
    ['done', day('2026-12-28'), 'done|A'], ['done', day('2027-01-03'), 'done|A'], ['done', day('2026-12-27'), ''], ['done', day('2027-01-04'), ''], ['done', { doneOn: '2026-12-29', dueDate: '2026-11-01' }, 'done|A'], ['done', {}, ''],
    ['canceled', { dueDate: '2026-12-30' }, ''],
    ['pending', {}, ''], ['pending', { dueDate: '2026-12-30' }, 'next|A (due Wed 30 Dec)'], ['pending', { dueDate: '2027-01-10' }, 'next|A (due Sun 10 Jan)'], ['pending', { dueDate: '2027-01-11' }, ''], [undefined, { dueDate: '2026-12-31' }, 'next|A (due Thu 31 Dec)'],
    ['in-progress', {}, 'next|A (in progress)'], ['in-progress', { dueDate: '2027-03-05' }, 'next|A (due Fri 5 Mar)'], ['in-progress', { dueDate: '2027-08-20' }, 'next|A (due Fri 20 Aug 2027)'],
    ['pending', { dueDate: '2026-12-29' }, 'stuck|A (late, was due Tue 29 Dec)'], ['in-progress', { dueDate: '2026-12-01' }, 'stuck|A (late, was due Tue 1 Dec)'],
    ['on-hold', {}, 'stuck|A (on hold)'], ['on-hold', { dueDate: '2026-12-29' }, 'stuck|A (on hold, was due Tue 29 Dec)'], ['on-hold', { dueDate: '2027-01-29' }, 'stuck|A (on hold)'],
  ]) assert.equal(says(status, more), is, status + ' ' + JSON.stringify(more));
});

test('what waits says for whom and how long in working days, also when it waits for an approval', () => {
  /* The school is closed from Wednesday 23 December to Friday 1 January. */
  for (const [more, is] of [
    [{ waitFor: 'Khun Somchai', waitSince: '2026-12-14' }, 'waiting for Khun Somchai, 6 working days'], [{ waitFor: 'the  printer ', waitSince: '2026-12-21' }, 'waiting for the printer, 1 working day'], [{ waitFor: 'the printer', waitSince: '2026-12-22' }, 'waiting for the printer since Tue 22 Dec'],
    [{ waitFor: 'the printer' }, 'waiting for the printer'], [{ waitSince: '2026-12-21' }, 'waiting, 1 working day'], [{}, 'waiting'], [{ dzStatus: 'Waiting for Brief', waitSince: '2026-12-21' }, 'waiting for the brief, 1 working day'],
    [{ waitWho: 'dew', waitFor: 'An old name', waitSince: '2026-12-30' }, 'waiting for Dew since Wed 30 Dec'], [{ waitWho: 'director', waitFor: 'The Director', waitSince: '2026-12-14', dueDate: '2026-12-18' }, 'waiting for the Director, 6 working days, was due Fri 18 Dec'],
    [{ waitWho: 'boss', waitSince: '2026-12-21', approval: { state: 'asked', by: 'dew', of: 'boss' } }, 'waiting for approval by Boss, 1 working day'],
  ]) { const card = says('waiting', more); assert.equal(card, 'stuck|A (' + is + ')', JSON.stringify(more)); }
});

test('a card with several people stands once, under the first one, and says who else is on it; one without a person comes last', () => {
  const h = page().share('s', 'pending', ['o', 'boss', 'junior'], { dueDate: '2026-12-31' }).share('n', 'pending', [], { dueDate: '2026-12-31', eventLabel: 'Sports Day' }).share('t', 'on-hold', ['junior', 'dew']).put('dew', 'd', 'pending', { dueDate: '2026-12-30' }).put('boss', 'b', 'on-hold').open();
  assert.deepEqual(h.shows(), { Boss: { stuck: ['Task b (on hold)'] }, Dew: { next: ['Task d (due Wed 30 Dec)'] }, O: { next: ['Shared s (due Thu 31 Dec), with Boss and Eye'] }, Eye: { stuck: ['Shared t (on hold), with Dew'] }, 'Nobody yet': { next: ['Shared n (Sports Day, due Thu 31 Dec)'] } });
  assert.equal(h.counts(), '3 next, 2 stuck'); h.choose('event');
  assert.deepEqual(h.shows(), { 'Sports Day': { next: ['Nobody yet: Shared n (due Thu 31 Dec)'] }, 'Everything else': { next: ['Dew: Task d (due Wed 30 Dec)', 'O, Boss and Eye: Shared s (due Thu 31 Dec)'], stuck: ['Boss: Task b (on hold)', 'Eye and Dew: Shared t (on hold)'] } });
});

test('the numbers are those of the boards, whichever way they are laid out: 200 cards of all kinds, each counted by hand', () => {
  const statuses = ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled'], people = ['boss', 'dew', 'o', 'junior'], h = page({ events: [{ id: 'e1', name: 'Open Day', date: '2027-01-16' }] }); let seed = 7; const pick = n => (seed = seed * 16807 % 2147483647) % n;
  const day = n => new Date(Date.UTC(2026, 11, 30 + n)).toISOString().slice(0, 10), count = { done: 0, next: 0, stuck: 0 };
  for (let i = 0; i < 200; i++) {
    const status = statuses[pick(6)], due = pick(3) ? day(pick(60) - 20) : '', done = day(pick(24) - 16), more = { topic: 'Card ' + i, dueDate: due, ...(status === 'done' ? { doneAt: new Date(done + 'T12:00:00').getTime() } : {}), ...(pick(2) ? { eventId: 'e1' } : {}) };
    if (pick(3)) h.put(people[pick(4)], 'c' + i, status, more); else h.share('c' + i, status, people.filter(() => pick(2)), more);
    if (status === 'done') { if (done >= '2026-12-28' && done <= '2027-01-03') count.done++; } else if (status === 'waiting' || status === 'on-hold' || status !== 'canceled' && due && due < '2026-12-30') count.stuck++; else if (status === 'in-progress' || status === 'pending' && due && due <= '2027-01-10') count.next++;
  }
  h.open(); const seen = () => { const n = { done: 0, next: 0, stuck: 0 }; Object.values(h.shows()).forEach(g => Object.entries(g).forEach(([k, l]) => n[k] += l.length)); return n; };
  assert.ok(Math.min(...Object.values(count)) > 9, JSON.stringify(count)); assert.deepEqual(seen(), count); assert.equal(h.counts(), `${count.done} finished, ${count.next} next, ${count.stuck} stuck`); const all = h.all().map(x => x.match(/Card \d+/)[0]).sort(); assert.equal(new Set(all).size, all.length, 'none twice');
  h.choose('event'); assert.deepEqual(seen(), count); assert.deepEqual(h.all().map(x => x.match(/Card \d+/)[0]).sort(), all); assert.deepEqual(Object.keys(h.shows()), ['Open Day, Sat 16 Jan', 'Everything else']);
});

test('the lines go by their day, the people as the team does, and the events by their date', () => {
  const h = page({ events: [{ id: 'far', name: 'A far one', date: '2027-02-20' }, { id: 'near', name: 'Near', date: '2027-01-16' }, { id: 'open', name: 'Not dated', date: '' }] }), done = d => ({ doneAt: new Date(d + 'T12:00:00').getTime() });
  for (const [who, id, status, more] of [['boss', 'd30', 'done', done('2026-12-30')], ['boss', 'd28', 'done', done('2026-12-28')], ['boss', 'none', 'in-progress', {}], ['boss', 'n8', 'pending', { dueDate: '2027-01-08' }], ['boss', 'n31', 'pending', { dueDate: '2026-12-31', eventId: 'far' }],
    ['boss', 'hold', 'on-hold', {}], ['boss', 'late29', 'pending', { dueDate: '2026-12-29' }], ['boss', 'w21', 'waiting', { waitSince: '2026-12-21', dueDate: '2027-01-05' }], ['boss', 'w14', 'waiting', { waitSince: '2026-12-14', dueDate: '2027-01-28' }],
    ['junior', 'e', 'on-hold', { eventId: 'near' }], ['o', 'o', 'on-hold', { eventId: 'open' }], ['dew', 'd', 'on-hold', {}]]) h.put(who, id, status, more);
  h.share('n', 'on-hold', []).open(); const first = list => list.map(x => x.replace(/^(?:Task|Boss: Task) (\w+).*/, '$1'));
  assert.deepEqual(Object.keys(h.shows()), ['Boss', 'Dew', 'O', 'Eye', 'Nobody yet']); const { done: d, next, stuck } = h.shows().Boss; assert.deepEqual([first(d), first(next), first(stuck)], [['d28', 'd30'], ['n31', 'n8', 'none'], ['w14', 'w21', 'late29', 'hold']]);
  h.choose('event'); assert.deepEqual(Object.keys(h.shows()), ['Near, Sat 16 Jan', 'A far one, Sat 20 Feb', 'Not dated', 'Everything else']);
});

/* ---- The week ---- */
test('a week goes from Monday to Sunday, also over New Year, and so says its name', () => {
  const done = d => ({ status: 'done', doneAt: new Date(d + 'T23:30:00').getTime() });
  for (const [now, week, before, first] of [
    ['2026-12-28T00:10:00', '28 December 2026 to 3 January 2027', '21 to 27 December 2026', 'last'], ['2027-01-01T10:00:00', '28 December 2026 to 3 January 2027', '21 to 27 December 2026', 'this'], ['2027-01-03T23:50:00', '28 December 2026 to 3 January 2027', '21 to 27 December 2026', 'this'],
    ['2027-01-04T08:00:00', '4 to 10 January 2027', '28 December 2026 to 3 January 2027', 'last'], ['2026-12-01T10:00:00', '30 November to 6 December 2026', '23 to 29 November 2026', 'this'], ['2027-02-28T10:00:00', '22 to 28 February 2027', '15 to 21 February 2027', 'this'],
  ]) { const h = page({ now }).open(); assert.equal(h.title(), 'Marcom weekly report, ' + (first === 'last' ? before : week), now); assert.equal(h.chosen()[0], first === 'last' ? '1' : '0', 'on a Monday the week that is over'); h.choose(0); assert.equal(h.title(), 'Marcom weekly report, ' + week); h.choose(1); assert.equal(h.title(), 'Marcom weekly report, ' + before); }
  /* On the Monday after New Year: finished on the Sunday before belongs to the old week, and next is what is due in the new one. */
  const h = page({ now: '2027-01-04T08:00:00' }); for (const [id, more] of Object.entries({ sun: done('2027-01-03'), mon: done('2027-01-04'), old: done('2026-12-27'), next: { status: 'pending', dueDate: '2027-01-10' }, later: { status: 'pending', dueDate: '2027-01-11' } })) h.put('dew', id, more.status, more);
  assert.deepEqual(h.open().shows(), { Dew: { done: ['Task sun'], next: ['Task next (due Sun 10 Jan)'] } }); h.choose(0); assert.deepEqual(h.shows(), { Dew: { done: ['Task mon'], next: ['Task next (due Sun 10 Jan)', 'Task later (due Mon 11 Jan)'] } });
  /* It is open while a new week begins: the same one stays there, with what was left out of it, and is the last one from then on. */
  const n = page({ now: '2027-01-03T23:50:00' }).put('dew', 'a', 'done', done('2027-01-02')).put('dew', 'b', 'on-hold').open(); assert.equal(n.chosen()[0], '0'); n.press(n.line('Task b').querySelector('.rep-out')); n.clock.now = '2027-01-04T00:10:00'; n.answered();
  assert.deepEqual([n.title(), n.chosen()[0], n.shows()], ['Marcom weekly report, 28 December 2026 to 3 January 2027', '1', { Dew: { done: ['Task a'] } }]); n.press(n.report.querySelector('.rep-back')); assert.equal(n.all().length, 2); n.choose(0); assert.deepEqual([n.title(), n.all()], ['Marcom weekly report, 4 to 10 January 2027', ['Task b (on hold)']]);
});

/* ---- Its words ---- */
test('in Thai it has Thai words, Thai dates and the Buddhist year', () => {
  const thai = (status, more) => says(status, more, {}, 'th');
  for (const [status, more, is] of [
    ['pending', { dueDate: '2027-01-08' }, 'next|A (กำหนดส่ง 8 ม.ค.)'], ['pending', { dueDate: '2026-12-29' }, 'stuck|A (เลยกำหนดส่ง 29 ธ.ค.)'], ['in-progress', {}, 'next|A (กำลังดำเนินการ)'], ['in-progress', { dueDate: '2027-08-20' }, 'next|A (กำหนดส่ง 20 ส.ค. 2570)'], ['on-hold', { dueDate: '2026-12-29' }, 'stuck|A (พักงานไว้ชั่วคราว, เลยกำหนดส่ง 29 ธ.ค.)'],
    ['waiting', { waitFor: 'Khun Somchai', waitSince: '2026-12-14' }, 'stuck|A (รอ Khun Somchai 6 วันทำการ)'], ['waiting', { waitFor: 'คุณสมชาย', waitSince: '2026-12-22' }, 'stuck|A (รอคุณสมชาย ตั้งแต่ 22 ธ.ค.)'], ['waiting', { waitWho: 'director', approval: { state: 'asked', of: 'director' } }, 'stuck|A (รอการอนุมัติจากท่านผู้อำนวยการ)'], ['waiting', {}, 'stuck|A (อยู่ระหว่างรอ)'], ['waiting', { dzStatus: 'Waiting for Brief' }, 'stuck|A (รอบรีฟ)'],
  ]) assert.equal(thai(status, more), is, status + ' ' + JSON.stringify(more));
  const h = page({ saved: '{"lang":"th"}', events: [{ id: 'e', name: 'Open Day', date: '2027-01-16' }] }).share('s', 'pending', ['o', 'boss', 'junior'], { dueDate: '2026-12-31', eventId: 'e' }).share('n', 'on-hold', []).open();
  assert.equal(h.title(), 'สรุปงานประจำสัปดาห์ของทีม Marcom ระหว่างวันที่ 28 ธันวาคม 2569 ถึง 3 มกราคม 2570'); assert.equal(h.counts(), 'งานถัดไป 1 งาน, ติดขัด 1 งาน'); assert.equal(h.report.querySelector('.rep').lang, 'th');
  assert.deepEqual(h.shows(), { O: { next: ['Shared s (Open Day, กำหนดส่ง 31 ธ.ค.), ร่วมกับ Boss และ Eye'] }, 'ยังไม่มีผู้รับผิดชอบ': { stuck: ['Shared n (พักงานไว้ชั่วคราว)'] } }); h.choose('event'); assert.deepEqual(Object.keys(h.shows()), ['Open Day, 16 ม.ค.', 'งานอื่น ๆ']);
});

test('the event is said under the name of a person, by its name of today, unless the title says it already', () => {
  const events = [{ id: 'e', name: 'Open Day 2027', date: '2027-01-16' }, { id: 'x', name: 'Fair', date: '' }], h = page({ events });
  h.put('boss', 'a', 'pending', { topic: 'Posters', eventId: 'e', eventLabel: 'Open Day', dueDate: '2026-12-30' }).put('boss', 'b', 'pending', { topic: 'OPEN DAY 2027: Banner', eventId: 'e', dueDate: '2026-12-31' }).put('boss', 'c', 'in-progress', { topic: 'Stalls', eventName: ' fair ' }).put('boss', 'd', 'in-progress', { topic: 'Menu', eventLabel: 'Lunch' }).put('boss', 'e', 'in-progress', { topic: '' });
  h.open(); assert.deepEqual(h.all(), ['Posters (Open Day 2027, due Wed 30 Dec)', 'OPEN DAY 2027: Banner (due Thu 31 Dec)', 'Stalls (Fair, in progress)', 'Menu (Lunch, in progress)', 'Task (in progress)']);
  h.choose('event'); assert.deepEqual(h.shows(), { 'Open Day 2027, Sat 16 Jan': { next: ['Boss: Posters (due Wed 30 Dec)', 'Boss: OPEN DAY 2027: Banner (due Thu 31 Dec)'] }, Fair: { next: ['Boss: Stalls (in progress)'] }, Lunch: { next: ['Boss: Menu (in progress)'] }, 'Everything else': { next: ['Boss: Task (in progress)'] } });
  /* Two events have that name: the one that a card is linked to is known, for the label alone nobody knows which one is meant. */
  const two = page({ events: [{ id: 'old', name: 'Open Day', date: '2026-01-17' }, { id: 'new', name: 'Open day', date: '2027-01-16' }] }).put('boss', 'a', 'on-hold', { eventId: 'new', eventLabel: 'Open Day' }).put('boss', 'b', 'on-hold', { eventLabel: 'Open Day' }).open(); two.choose('event'); assert.deepEqual(two.shows(), { 'Open day, Sat 16 Jan': { stuck: ['Boss: Task a (on hold)'] }, 'Open Day': { stuck: ['Boss: Task b (on hold)'] } });
});

test('a line can be put into other words: they stay for this week and this language, an empty field brings the old ones back', () => {
  const h = page().put('boss', 'a', 'pending', { topic: 'Posters', dueDate: '2026-12-31' }).share('s', 'on-hold', ['boss', 'dew']).open(), write = (part, text, key) => { h.press(h.line(part).querySelector('.rep-words')); const field = h.report.querySelector('textarea'); assert.ok(h.document.activeElement === field); field.value = text; h.document.byMouse = !key; if (key) h.run(field, 'onkeydown', { key, preventDefault() {}, stopPropagation() {} }); else h.run(field, 'onblur'); return h.wait(300); };
  write('Posters', '  Posters are\nat the printer '); assert.deepEqual(h.all(), ['Posters are at the printer', 'Shared s (on hold), with Dew']); write('Shared s', 'Paused until January', 'Enter'); assert.deepEqual(h.all()[1], 'Paused until January, with Dew'); assert.ok(h.document.activeElement === h.line('Paused').querySelector('button'), 'the keyboard stays on the line');
  write('Posters are', 'Not this', 'Escape'); assert.equal(h.all()[0], 'Posters are at the printer'); assert.ok(h.isOpen());
  h.choose('event'); assert.deepEqual(h.all(), ['Boss: Posters are at the printer', 'Boss and Dew: Paused until January'], 'by event the same words'); h.choose('th'); assert.equal(h.all()[0], 'Boss: Posters (กำหนดส่ง 31 ธ.ค.)', 'not in the other language'); h.choose('en'); h.choose(1); assert.equal(h.all()[0], 'Boss: Posters (due Thu 31 Dec)', 'nor in the other week'); h.choose(0); h.choose('person');
  write('Posters are', ' '); assert.equal(h.all()[0], 'Posters (due Thu 31 Dec)'); write('Posters', 'Mine'); write('Mine', 'Posters (due Thu 31 Dec)'); h.find('a').dueDate = '2027-01-07'; h.answered(); assert.equal(h.all()[0], 'Posters (due Thu 7 Jan)', 'what is not changed goes on following the card');
  assert.deepEqual(h.writes, [], 'the card itself stays as it is'); assert.deepEqual(h.errors, []);
  h.find('s').assignees = ['dew', 'boss']; h.answered(); assert.deepEqual(h.shows().Dew, { stuck: ['Paused until January, with Boss'] }, 'they stay with a shared card, whoever is its first person');
});

test('what was changed on a line goes with its card to another list, and a card that is another one begins anew', () => {
  const h = page().put('boss', 'a', 'on-hold').put('boss', 'b', 'on-hold').put('dew', 'p_e_1', 'on-hold', { planRun: 'one' }).put('dew', 'x', 'on-hold').put('dew', 'y', 'on-hold', { firstId: 'x', migratedFrom: 'dew_tasks/x' }).open(), { boss, dew } = h.own, cross = part => h.press(h.line(part).querySelector('.rep-out'));
  const write = (part, text) => { h.press(h.line(part).querySelector('.rep-words')); h.report.querySelector('textarea').value = text; h.run(h.report.querySelector('textarea'), 'onblur'); h.wait(300); }; write('Task a', 'My words'); write('Task p_e_1', 'Of the first plan'); write('Task y', 'Of the copy'); cross('Task b');
  assert.deepEqual(h.shows(), { Boss: { stuck: ['My words'] }, Dew: { stuck: ['Of the first plan', 'Task x (on hold)', 'Of the copy'] } }, 'an original and its copy are two');
  /* Both go to O (carryCard gives them a new id), and one of them goes on to Eye; the original of the copy is kept, and the plan is made again. */
  Object.assign(boss[0], { id: 'n1', firstId: 'a' }); Object.assign(boss[1], { id: 'n2', firstId: 'b' }); h.own.o.push(...boss.splice(0)); Object.assign(dew[0], { planRun: 'two' }); Object.assign(dew[2], { migratedFrom: '', copyOf: 'dew_tasks/x' }); h.answered();
  assert.deepEqual([h.shows(), h.counts(), h.text(h.report.querySelector('.rep-back'))], [{ Dew: { stuck: ['Task p_e_1 (on hold)', 'Task x (on hold)', 'Of the copy'] }, O: { stuck: ['My words'] } }, '4 stuck', 'Bring back 1 line']); h.own.junior.push(Object.assign(h.own.o.shift(), { id: 'n3' })); h.answered(); assert.deepEqual(h.shows().Eye, { stuck: ['My words'] });
  /* The copy gets a row of its own in the Google Sheet (Refresh all takes its first id away), and then goes to another list, too: with a new first id. */
  Object.assign(dew[2], { firstId: null }); h.answered(); assert.deepEqual(h.shows().Dew.stuck, ['Task p_e_1 (on hold)', 'Task x (on hold)', 'Of the copy']); h.own.o.push(Object.assign(dew.pop(), { id: 'n4', firstId: 'y' })); h.answered(); assert.deepEqual(h.shows().O, { stuck: ['Of the copy'] });
  /* Of one card two copies were made, one after the other, and one of another card together with the first: they are three. */
  const two = page(), at = (seconds, of = 'x') => ({ migratedFrom: 'boss_tasks/' + of, migratedAt: { seconds } }); two.put('dew', 'c1', 'on-hold', at(1)).put('dew', 'c2', 'on-hold', at(2)).put('dew', 'c3', 'on-hold', at(1, 'y')).open(); two.press(two.line('Task c1').querySelector('.rep-words')); two.report.querySelector('textarea').value = 'The first'; two.run(two.report.querySelector('textarea'), 'onblur'); two.wait(300); assert.deepEqual(two.all(), ['The first', 'Task c2 (on hold)', 'Task c3 (on hold)']);
});

test('each line says which one it is, to the keyboard and to a screen reader, whatever its card is called', () => {
  const odd = 'o\'"<b>&\\', h = page().put('boss', odd, 'on-hold', { topic: 'Posters' }).put('boss', 'z', 'on-hold').share('s', 'on-hold', ['dew', 'o']).open(), words = part => h.line(part).querySelector('.rep-words'); h.choose('event');
  assert.deepEqual(h.report.querySelectorAll('.rep-words').map(b => b.getAttribute('aria-label')), ['Boss: Posters (on hold): change the words', 'Boss: Task z (on hold): change the words', 'Dew and O: Shared s (on hold): change the words']); assert.equal(new Set(h.field('report-page').querySelectorAll('button').map(b => b.getAttribute('onclick'))).size, 6);
  h.press(words('Posters')); h.report.querySelector('textarea').value = 'Printed'; h.document.byMouse = false; h.run(h.report.querySelector('textarea'), 'onkeydown', { key: 'Enter', preventDefault() {}, stopPropagation() {} }); h.wait(300); assert.ok(h.document.activeElement === words('Printed')); words('Task z').focus(); h.find('s').status = 'canceled'; h.answered(); assert.ok(h.document.activeElement === words('Task z'), 'also when the page is drawn again');
  h.press(h.line('Printed').querySelector('.rep-out')); assert.deepEqual([h.all(), h.errors], [['Boss: Task z (on hold)'], []]);
});

test('Enter and Escape are for the field alone, and nothing is asked when the report is closed', () => {
  const h = page().put('boss', 'a', 'on-hold').open(), field = () => h.report.querySelector('textarea'), write = () => { if (!field()) h.press(h.report.querySelector('.rep-words')); return field(); }; let heard = 0;
  const key = (key, more) => { h.run(field(), 'onkeydown', { key, preventDefault() {}, stopPropagation() { heard++; }, ...more }); return !!field(); };
  write().value = 'Half a word'; assert.ok(key('Enter', { isComposing: true }), 'in the middle of a word it belongs to the keyboard'); assert.ok(key('a')); assert.equal(heard, 0); assert.ok(!key('Enter')); write(); assert.ok(!key('Escape')); assert.equal(heard, 2, 'the dialog hears of neither'); assert.deepEqual(h.all(), ['Half a word']);
  /* What is typed or ticked in a dialog counts as unsaved (ui-dialogs.js), but not here. */
  h.dirty = 1; h.run(write(), 'oninput'); assert.equal(h.dirty, 0); h.dirty = 1; h.run(h.field('report-head'), 'onchange'); assert.equal(h.dirty, 0); h.dirty = 1; h.run(field(), 'onblur'); assert.equal(h.dirty, 0, 'a browser says once more that it was changed, just before it is left');
});

test('whatever is pressed next, the words that were being written are kept', () => {
  for (const [what, press] of Object.entries({ 'another choice': h => h.choose('event'), 'leave out': h => h.press(h.line('Task b').querySelector('.rep-out')), 'bring back': h => h.press(h.report.querySelector('.rep-back')), 'another line': h => h.press(h.line('Task b').querySelector('.rep-words')), close: h => { h.c.MarcomReport.close(); h.open(); } })) {
    const h = page(); for (const id of ['a', 'b', 'c']) h.put('boss', id, 'on-hold'); h.open(); h.press(h.line('Task c').querySelector('.rep-out')); h.press(h.line('Task a').querySelector('.rep-words')); h.report.querySelector('textarea').value = 'Other words'; press(h); assert.ok(h.line('Other words'), what); assert.ok(!h.line('Task a'), what); assert.deepEqual(h.errors, []);
  }
});

test('a line can be left out, and all that were left out come back together', () => {
  const h = page(); for (const id of ['a', 'b', 'c']) h.put('boss', id, 'on-hold'); h.open(); const out = part => h.line(part).querySelector('.rep-out'), back = () => h.report.querySelector('.rep-back'); assert.ok(!back()); assert.equal(out('Task b').getAttribute('aria-label'), 'Leave out: Task b');
  out('Task b').focus(); h.press(out('Task b')); assert.deepEqual([h.all(), h.counts(), h.text(back())], [['Task a (on hold)', 'Task c (on hold)'], '2 stuck', 'Bring back 1 line']); assert.ok(h.document.activeElement === out('Task c'), 'the keyboard goes on at the next one');
  out('Task c').focus(); h.press(out('Task c')); assert.ok(h.document.activeElement === back(), 'after the last one at what brings them back'); h.press(back()); h.press(out('Task b')); h.answered(); h.choose('event'); assert.equal(h.all().length, 2, 'it stays out'); h.choose(1); assert.equal(h.all().length, 3, 'in the other week it is there'); h.choose(0); h.press(out('Task a')); h.press(out('Task c')); assert.deepEqual([h.all(), h.counts(), h.text(back())], [[], 'Every line is left out.', 'Bring back 3 lines']); assert.ok(h.field('report-mail').disabled); h.press(back()); assert.equal(h.all().length, 3); assert.ok(!h.field('report-mail').disabled);
});

/* ---- What is copied ---- */
/* The clipboard of a browser; can: 'write' knows headings and points, 'text' only plain text, '' nothing; no: it is refused. */
function clipboard(h, can = 'write', no) {
  const got = []; h.c.Blob = class { constructor(parts, { type }) { Object.assign(this, { text: parts.join(''), type }); } }; h.c.legacyCopy = text => { const data = {}; h.hear('copy').forEach(fn => fn({ clipboardData: { setData(type, value) { data[type] = value; } }, preventDefault() {} })); got.push({ 'text/plain': text, ...data, by: 'hand' }); return no !== 'all'; };
  if (can) h.c.navigator.clipboard = { writeText: async text => { if (no) throw new Error('no'); got.push({ 'text/plain': text }); } }; if (can === 'write') { h.c.ClipboardItem = class { constructor(data) { this.data = data; } }; h.c.navigator.clipboard.write = async ([item]) => { if (no) throw new Error('no'); got.push(Object.fromEntries(Object.entries(item.data).map(([type, blob]) => { assert.equal(blob.type, type); return [type, blob.text]; }))); }; }
  return got;
}
const sample = options => page({ events: [{ id: 'e', name: 'Open Day', date: '2027-01-16' }], ...options }).put('boss', 'a', 'done', { topic: 'Venue', eventId: 'e', doneAt: new Date('2026-12-29T10:00:00').getTime(), dueDate: '2026-12-31' }).share('s', 'waiting', ['dew', 'o'], { topic: 'Banner', waitFor: 'Khun Somchai', waitSince: '2026-12-14', dueDate: '2027-01-08' }).put('dew', 'd', 'in-progress', { topic: 'Newsletter' }).open();

test('"Copy for e-mail": headings and points, and the same as plain text', async () => {
  const h = sample(), got = clipboard(h), button = h.field('report-mail'), was = button.innerHTML; h.press(button); await h.settle(); assert.equal(got.length, 1);
  assert.equal(got[0]['text/plain'], 'Marcom weekly report, 28 December 2026 to 3 January 2027\n1 finished, 1 next, 1 stuck\n\nBoss\nFinished\n- Venue (Open Day)\n\nDew\nNext\n- Newsletter (in progress)\nStuck\n- Banner (waiting for Khun Somchai, 6 working days), with O');
  assert.equal(got[0]['text/html'], '<p><b>Marcom weekly report, 28 December 2026 to 3 January 2027</b><br>1 finished, 1 next, 1 stuck</p><p><b>Boss</b></p><p>Finished</p><ul><li>Venue (Open Day)</li></ul><p><b>Dew</b></p><p>Next</p><ul><li>Newsletter (in progress)</li></ul><p>Stuck</p><ul><li>Banner (waiting for Khun Somchai, 6 working days), with O</li></ul>');
  assert.equal(h.text(button), 'Copied'); h.press(button); await h.settle(); got.pop(); h.wait(1800); assert.equal(button.innerHTML, was, 'also after it was pressed twice'); assert.deepEqual(h.writes, []);
  /* What is on the screen is what is copied: other words, a line left out, another order. */
  h.choose('event'); h.press(h.line('Newsletter').querySelector('.rep-out')); h.press(h.line('Banner').querySelector('.rep-words')); h.report.querySelector('textarea').value = 'Banner is late'; h.press(button); await h.settle(); assert.equal(got[1]['text/plain'].split('\n').slice(1).join('\n'), '1 finished, 1 stuck\n\nOpen Day, Sat 16 Jan\nFinished\n- Boss: Venue\n\nEverything else\nStuck\n- Dew and O: Banner is late');
});

test('"Copy for Google Sheets": a row for each line, with or without headings, and only as plain text', async () => {
  const h = sample(), got = clipboard(h), button = h.field('report-rows'), rows = async () => { h.press(button); await h.settle(); assert.deepEqual(Object.keys(got.at(-1)), ['text/plain']); return got.at(-1)['text/plain'].split('\n').map(r => r.split('\t')); }, heads = h.field('report-head'); assert.equal(heads.checked, true);
  assert.deepEqual(await rows(), [['Week', 'Person', 'Event', 'Task', 'Status', 'Due', 'Finished', 'Note'], ['2026-12-28', 'Boss', 'Open Day', 'Venue', 'Finished', '2026-12-31', '2026-12-29', ''], ['2026-12-28', 'Dew', '', 'Newsletter', 'Next', '', '', 'in progress'], ['2026-12-28', 'Dew', '', 'Banner', 'Stuck', '2027-01-08', '', 'with O, waiting for Khun Somchai, 6 working days']]);
  const due = page().put('boss', 'a', 'pending', { topic: 'Posters', dueDate: '2026-12-31', lastEditedAt: 1e12, doneOn: '2026-12-01' }).open(), copied = clipboard(due); due.press(due.field('report-rows')); await due.settle(); assert.equal(copied[0]['text/plain'].split('\n')[1], '2026-12-28\tBoss\t\tPosters\tNext\t2026-12-31\t\t', 'its day is said once');
  heads.checked = false; h.run(heads, 'onchange'); assert.equal((await rows())[0][1], 'Boss'); h.choose('th'); assert.deepEqual((await rows()).map(r => r[4]), ['เสร็จแล้ว', 'งานถัดไป', 'ติดขัด']); h.choose('en');
  h.press(h.line('Banner').querySelector('.rep-words')); h.report.querySelector('textarea').value = 'Banner comes in January'; assert.deepEqual((await rows())[2].slice(3), ['Banner comes in January', 'Stuck', '2027-01-08', '', 'with O'], 'with words of its own the reason is not said beside them');
  assert.deepEqual(JSON.parse(h.saved.mc_report), { by: 'person', lang: 'en', head: false }, 'the choice is kept on this device');
});

test('what is copied is what is true at that moment, and what is on the screen then', async () => {
  const h = page().put('boss', 'a', 'on-hold').put('boss', 'b', 'on-hold').put('dew', 'c', 'pending', { dueDate: '2026-12-30' }).open(), got = clipboard(h), copy = async kind => { h.press(h.field('report-' + kind)); await h.settle(); return got.at(-1)['text/plain'].split('\n').slice(kind === 'mail' ? 3 : 1); };
  h.press(h.line('Task b').querySelector('.rep-words')); h.report.querySelector('textarea').value = 'My words'; h.find('a').status = 'in-progress'; h.answered(); assert.match(h.report.textContent, /Task a \(on hold\)/, 'as long as somebody writes nothing moves');
  assert.deepEqual(await copy('mail'), ['Boss', 'Next', '- Task a (in progress)', 'Stuck', '- My words', '', 'Dew', 'Next', '- Task c (due Wed 30 Dec)']); assert.deepEqual(h.shows(), { Boss: { next: ['Task a (in progress)'], stuck: ['My words'] }, Dew: { next: ['Task c (due Wed 30 Dec)'] } });
  h.clock.now = '2026-12-31T00:10:00'; assert.deepEqual((await copy('rows')).at(-1).split('\t').slice(4), ['Stuck', '2026-12-30', '', "late, was due Wed 30 Dec"]); assert.deepEqual(h.shows().Dew, { stuck: ['Task c (late, was due Wed 30 Dec)'] });
  /* Nothing is left of it. */
  const n = got.length; h.own.dew.length = 0; h.find('a').status = h.find('b').status = 'canceled'; h.press(h.field('report-mail')); await h.settle(); assert.deepEqual([got.length, h.counts(), h.field('report-mail').disabled], [n, 'Nothing was finished in this week, and nothing is next or stuck.', true]);
  /* A line was opened to be written on, and nothing was written: it goes on following its card, also when the report stood open like that over night. */
  const q = page({ now: '2026-12-16T15:00:00' }); for (const id of ['a', 'b', 'c']) q.put('boss', id, 'waiting', { waitFor: 'the printer', waitSince: '2026-12-14' }); q.open(); const mine = q.report.querySelectorAll('.rep-words')[1]; q.press(mine); q.report.querySelector('textarea').value = 'Mine'; q.press(q.report.querySelectorAll('.rep-words')[1]); assert.equal(q.report.querySelector('textarea').value, 'Task c (waiting for the printer, 2 working days)');
  q.clock.now = '2026-12-17T08:00:00'; q.hear('visibilitychange').forEach(fn => fn({})); q.wait(300); const has = clipboard(q); q.press(q.field('report-mail')); await q.settle(); assert.deepEqual(q.all(), ['Task a (waiting for the printer, 3 working days)', 'Mine', 'Task c (waiting for the printer, 3 working days)']); assert.deepEqual(has[0]['text/plain'].split('\n').slice(-3), q.all().map(x => '- ' + x));
  q.press(q.line('Mine').querySelector('.rep-words')); q.run(q.report.querySelector('textarea'), 'onblur'); q.wait(300); assert.equal(q.all()[1], 'Mine', 'and words of its own stay as they are');
  /* It has stood open over night. */
  const m = page().put('dew', 'c', 'pending', { dueDate: '2026-12-30' }).open(); m.clock.now = '2026-12-31T08:00:00'; m.hear('visibilitychange').forEach(fn => fn({})); m.wait(300); assert.deepEqual(m.all(), ['Task c (late, was due Wed 30 Dec)']);
});

test('nothing that somebody has typed becomes a formula, a date, a second cell or a part of the page', async () => {
  const titles = ['=IMPORTXML("http://x","y")', '+66 2 123', '-5', '@all', "'quoted", '12/1', '2027', '3.5 %', '"Big" banner', 'Two\nlines\tand a tab', nasty, 'Café at 9:30'], h = page(); titles.forEach((topic, i) => h.put('boss', 'c' + i, 'on-hold', { topic, eventLabel: i ? '' : '=1+1' })); h.open(); const got = clipboard(h);
  h.press(h.field('report-rows')); await h.settle(); const rows = got[0]['text/plain'].split('\n').slice(1).map(r => r.split('\t')); assert.ok(rows.every(r => r.length === 8), 'eight cells in each row'); assert.equal(rows[0][2], "'=1+1");
  assert.deepEqual(rows.map(r => r[3]), ["'" + titles[0], "'+66 2 123", "'-5", "'@all", "''quoted", "'12/1", "'2027", "'3.5 %", '"""Big"" banner"', 'Two lines and a tab', nasty, 'Café at 9:30']);
  /* A date in words is one too, with an apostrophe before it: it has a figure and no other words than those of a date. */
  const date = ['July 20 1969', '20-Jul-69', 'Sunday, 20 July 1969, 3:15 PM', 'dec 2026', '1st May', '5e3', '$1,200.50', '฿500', '5 มกราคม 2570', '28 ก.พ. 70', '1 มิ.ย.', 'เมษายน 2570', '12 พฤศจิกายน', '3 กุมภาพันธ์', '1 พ.ค.', '2 มี.ค. 2570', '30 พ.ย.', 'true', 'FALSE', '"5"', '5 Sept', 'Weds 6/1', 'Tues 5/1', 'Thur 7/1', 'Thurs 7/1',
    ...'January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday'.split(' ').flatMap(name => [name + ' 5', '5 ' + name.slice(0, 3)])];
  const not = ['Open Day 2027', '20 posters', 'Menu for May 5', 'July', 'Marketing plan 2027', 'A4 x 200', 'Room 5B', 'True colours', 'พิมพ์โปสเตอร์ 20 ใบ', 'เมนูเดือนมกราคม 2570', 'คมนาคม 5', 'ประชุม 5 ม.ค.', 'The 5', 'mar'.repeat(24) + ' 5 x', 'Marketing 2027', 'Sunflowers 3', 'Decoration 2', 'Monitor 27', 'Saturn 5', 'Mayor 2027', 'Junior 4', 'Sepember 5'];
  const d = page(); [...date, ...not].forEach((topic, i) => d.put('boss', 'c' + i, 'on-hold', { topic })); d.open(); const list = clipboard(d), before = Date.now(); d.press(d.field('report-rows')); await d.settle(); assert.deepEqual(list[0]['text/plain'].split('\n').slice(1).map(r => r.split('\t')[3]), [...date.map(t => "'" + t), ...not.map(t => t.trim())]); assert.ok(Date.now() - before < 1500, 'and no title is too long for that');
  assert.equal(h.report.querySelectorAll('img').length, 0); assert.ok(h.all().some(x => x.includes('<img src="x"'))); h.press(h.field('report-mail')); await h.settle(); assert.ok(got[1]['text/plain'].includes(nasty) && !/<img/.test(got[1]['text/html']) && got[1]['text/html'].includes('&lt;img'));
  h.press(h.line('<img').querySelector('.rep-words')); assert.equal(h.report.querySelectorAll('img').length, 0); assert.equal(h.report.querySelector('textarea').value, nasty + ' (on hold)'); assert.deepEqual(h.errors, []);
  /* The name of an event, and that of a person (Settings). */
  const n = page({ events: [{ id: 'e', name: nasty, date: '2027-01-16' }] }).put('dew', 'a', 'on-hold', { eventId: 'e' }), name = n.c.memberName; n.c.memberName = w => w === 'dew' ? 'Dew\t' + nasty : name(w); n.open(); const put = clipboard(n), clean = () => { assert.equal(n.report.querySelectorAll('img').length, 0); const html = put.at(-1)['text/html']; assert.ok(!/<img/.test(html) && /&lt;img/.test(html)); };
  for (const by of ['person', 'event']) { n.choose(by); n.press(n.field('report-mail')); await n.settle(); clean(); assert.match(n.text(n.report.querySelector('h4')), /<img src="x"/); }
  n.press(n.field('report-rows')); await n.settle(); assert.deepEqual(put.at(-1)['text/plain'].split('\n')[1].split('\t').slice(1, 4), ['Dew ' + nasty, nasty, 'Task a']);
});

test('an older browser copies all the same, and where it is refused the button says so', async () => {
  for (const [can, no, by] of [['text', '', 'hand'], ['', '', 'hand'], ['write', 'once', 'hand'], ['write', '', undefined]]) { const h = sample(), got = clipboard(h, can, no); h.press(h.field('report-mail')); await h.settle(); assert.equal(got.length, 1, can + no); assert.equal(got[0].by, by); assert.match(got[0]['text/html'], /^<p><b>Marcom/); assert.match(got[0]['text/plain'], /^Marcom weekly/); assert.equal(h.text(h.field('report-mail')), 'Copied'); assert.equal(h.hear('copy').length, 0, 'it listens only for that moment'); }
  const h = sample(), got = clipboard(h, 'text'); h.press(h.field('report-rows')); await h.settle(); assert.deepEqual([got.length, got[0].by], [1, undefined]); clipboard(h, 'write', 'all'); h.press(h.field('report-mail')); await h.settle(); assert.equal(h.text(h.field('report-mail')), 'Try again'); assert.deepEqual(h.errors, []);
});

/* ---- When it is there, and for whom ---- */
test('the report is Boss\'s: only that Overview has the button, and nobody else opens it', () => {
  const on = who => { const h = overview({ who }); return h.one('#ov-team-report button'); }; const button = on({ role: 'admin' }); assert.equal(button.getAttribute('aria-label'), 'Weekly report'); assert.equal(button.getAttribute('onclick'), 'MarcomReport.open()'); for (const who of [{ role: 'member', workspace: 'dew' }, { role: 'member', workspace: 'junior' }, {}]) assert.ok(!on(who), JSON.stringify(who));
  const h = page({ role: 'dew' }).put('dew', 'a', 'on-hold').open(); assert.ok(!h.isOpen()); assert.equal(h.report.querySelectorAll('.rep').length, 0);
});

test('as long as a list is on its way nothing is said about the week, and what was refused is said', () => {
  const answers = {}, h = page({ answers }).put('boss', 'a', 'on-hold').open(), at = () => h.field('report-page').textContent, off = () => [h.field('report-mail').disabled, h.field('report-rows').disabled]; assert.ok(h.isOpen());
  for (const list of LISTS) { Object.assign(answers, here); delete answers[list]; h.answered(); assert.doesNotMatch(at(), /Task a|Nothing was finished/, list); assert.deepEqual(off(), [true, true], list); }
  Object.assign(answers, here); h.answered(); assert.match(at(), /Task a/); assert.deepEqual(off(), [false, false]);
  answers['dew tasks'] = false; h.answered(); assert.match(at(), /The report could not be loaded/); assert.doesNotMatch(at(), /Task a/); assert.deepEqual(off(), [true, true], 'half a report is not copied');
  Object.assign(answers, { 'dew tasks': true, 'closed days': false }); h.answered(); assert.match(at(), /The report could not be loaded/, 'without them the working days are not known');
  Object.assign(answers, { 'closed days': true, events: false }); h.answered(); assert.match(at(), /Task a/, 'without the events it says of a card what its label says');
  const none = page({ answers: { ...here } }).open(); assert.equal(none.counts(), 'Nothing was finished in this week, and nothing is next or stuck.'); assert.ok(none.field('report-mail').disabled);
});

test('while it is open it follows the boards, but not under the words that are being written', () => {
  const h = page().put('boss', 'a', 'on-hold').put('boss', 'b', 'on-hold').open(); h.find('a').status = 'in-progress'; h.answered(); assert.deepEqual(h.shows().Boss, { next: ['Task a (in progress)'], stuck: ['Task b (on hold)'] });
  h.press(h.line('Task b').querySelector('.rep-words')); const field = h.report.querySelector('textarea'); field.value = 'Half a sen'; h.find('a').status = 'canceled'; h.answered(); assert.ok(h.report.querySelector('textarea') === field); assert.match(h.report.textContent, /Task a/); h.run(field, 'onblur'); assert.match(h.report.textContent, /Task a/, 'a press on another line still meets it'); h.wait(300); assert.deepEqual(h.all(), ['Half a sen']);
  h.press(h.line('Half').querySelector('.rep-words')); h.report.querySelector('textarea').value = 'Closed meanwhile'; h.c.MarcomReport.close(); assert.ok(!h.isOpen()); const before = h.report.innerHTML; h.find('b').status = 'canceled'; h.answered(); assert.equal(h.report.innerHTML, before, 'closed it draws nothing'); h.find('b').status = 'on-hold'; h.open(); assert.deepEqual(h.all(), ['Closed meanwhile']);
});

test('the last choice is there again on this device, and a broken one stops nothing', () => {
  const h = page().put('boss', 'a', 'on-hold').open(); h.choose('event'); h.choose('th'); const again = page({ saved: h.saved.mc_report }).put('boss', 'a', 'on-hold').open(); assert.deepEqual(again.chosen(), ['0', 'event', 'th']); for (const saved of ['{', 'null', '[]']) assert.deepEqual(page({ saved }).open().chosen(), ['0', 'person', 'en'], saved);
  const shut = page(); shut.c.localStorage.setItem = () => { throw new Error('full'); }; shut.open().choose('event'); assert.deepEqual(shut.chosen(), ['0', 'event', 'en']);
});

/* ---- How it looks ---- */
test('calm on the page: no red, white letters nowhere but on the app\'s own buttons, and room for a finger on a phone', () => {
  const block = css.slice(css.indexOf('/* Step 145:')).replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(block.length > 500); assert.doesNotMatch(block, /--danger|--st-overdue|red|#[0-9a-f]{3,6}/i); assert.match(block, /\.rep-stuck>b\{color:var\(--st-waiting-ink/);
  const [, coarse, phone] = block.split(/@media\(max-width:600px\)/); assert.match(coarse, /\.rep-out\.icon-btn\{width:40px;min-width:40px;height:40px;\}/); assert.match(coarse, /\.rep-field\{[^}]*font-size:16px;/); assert.match(coarse, /\.rep-back\{min-height:40px;\}/); assert.match(phone, /\.rep-head\{[^}]*min-height:40px;/);
  assert.match(block, /@media\(hover:hover\)\{[^@]*\.rep-out\{opacity:0;\}[^@]*:is\(li:hover,li:focus-within\)>\.rep-out\{opacity:1;\}/, 'the cross is shown for the line under the mouse or the keyboard, and always on a phone');
  assert.match(html, /<script src="assets\/event-cards\.js"><\/script>\s*<script src="assets\/weekly-report\.js"><\/script>/); assert.ok(!words.includes(String.fromCharCode(8212))); assert.doesNotMatch(words, /innerHTML\s*\+=/);
});
