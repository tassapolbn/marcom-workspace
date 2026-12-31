/* Step 132: who a card waits for, and since when. The app's own boards, form and scripts run here on a small
   page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { boardPage, css, html, people, plain } from './board-page.mjs';

const block = css.slice(css.indexOf('/* Step 132:')).split(/\/\* Step 13[3-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
/* Elements are compared here: a message with a whole page in it would take minutes to write. */
const same = (a, b, what = 'another element') => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & "co"';
const ask = card => card.querySelector('.tc-ask'), line = (h, card) => h.text(card.querySelector('.tc-wait-line'));
const namesOn = card => ask(card).querySelectorAll('.tc-ask-name').map(el => el.textContent);
const press = (h, card, name) => h.press(ask(card).querySelectorAll('.tc-ask-name').find(el => el.textContent === name));
const start = options => boardPage(options).put('boss', 'a', 'in-progress').put('boss', 'b', 'pending').draw();
/* "a" has been moved to Waiting with its menu; its question is open. */
const asking = options => { const h = start(options); h.c.setTaskStatus('boss', 'a', 'waiting'); return h.answer(); };

/* ---- The working days ---- */
const counts = [
  ['2026-12-17', '2026-12-17', 0, 'the day it begins'], ['2026-12-17', '2026-12-18', 1, 'the next day'], ['2026-12-17', '2026-12-22', 3, 'over a weekend'],
  ['2026-12-18', '2026-12-20', 0, 'a Friday to its Sunday'], ['2026-12-22', '2027-01-04', 1, 'over New Year'], ['2027-04-06', '2027-04-16', 1, 'over Songkran'],
  ['2026-12-04', '2026-12-08', 1, 'over a single closed Monday'], ['2027-04-07', '2027-04-19', 2, 'begun on a closed day'], ['2028-02-28', '2028-03-01', 2, 'a leap year'],
  ['2026-12-18', '2026-12-17', 0, 'a day still to come'], ['', '2026-12-17', 0, 'no day'], ['soon', '2026-12-17', 0, 'not a day'],
];
test('the day a wait begins does not count, every working day after it does; weekends and closed days never do', () => {
  const { c } = boardPage(), zone = process.env.TZ;
  try {
    for (const place of ['Asia/Bangkok', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
      process.env.TZ = place;
      for (const [from, to, days, what] of counts) assert.equal(c.MarcomDays.between(from, to), days, what + ', ' + place);
    }
  } finally { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; }
  const long = c.MarcomDays.between('0026-12-17', '2026-12-17');
  assert.ok(long > 700 && long < 800, 'a year typed wrongly is not counted day by day');
});

test('the list that Boss saved takes the place of the one for 2026 to 2027, and the cards are drawn again only when it is another', () => {
  const h = boardPage().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince: '2026-12-10' }).draw();
  assert.equal(line(h, h.card('w')), 'Waiting for the printer5 working days, since 10 Dec');
  let drawn = 0; const draw = h.c.evRedrawCards; h.c.evRedrawCards = w => { drawn++; draw(w); };
  h.closed(['2026-12-14', '2026-12-15']);
  assert.equal(line(h, h.card('w')), 'Waiting for the printer3 working days, since 10 Dec'); assert.equal(drawn, 1);
  h.closed(['2026-12-15', '2026-12-14']); assert.equal(drawn, 1, 'the same days');
  assert.ok(!h.c.MarcomDays.off('2026-12-25')); h.closed(null); assert.ok(h.c.MarcomDays.off('2026-12-25'), 'nothing saved');
  assert.equal(h.c.MarcomDays.list().length, 19);
});

/* ---- Into Waiting ---- */
test('moved with its menu, a card stays where it is and asks; answered, it says so for the moment of a tick and then goes to Waiting', () => {
  const h = start(); h.c.setTaskStatus('boss', 'a', 'waiting');
  assert.deepEqual(h.writes, [['boss_tasks', 'a', { status: 'waiting', done: false, waitFor: '', waitWho: '', waitSince: '2026-12-17' }]]);
  h.answer();
  assert.equal(h.column('a'), 'in-progress'); assert.ok(ask(h.card('a'))); assert.ok(!h.card('a').querySelector('.tc-wait'));
  assert.deepEqual(h.seen, ['tc-ask'], 'the question comes into view once'); h.draw(); assert.equal(h.seen.length, 1);
  press(h, h.card('a'), 'Dew');
  assert.deepEqual(h.writes, [['boss_tasks', 'a', { waitFor: 'Dew', waitWho: 'dew', waitSince: '2026-12-17' }]]);
  h.answer(); assert.equal(h.column('a'), 'in-progress'); assert.equal(line(h, h.card('a')), 'Waiting for Dewsince today');
  h.wait(1399); assert.equal(h.column('a'), 'in-progress'); h.wait(1); assert.equal(h.column('a'), 'waiting');
  assert.equal(line(h, h.card('a')), 'Waiting for Dewsince today'); assert.deepEqual(h.errors, []);
});

test('let go in Waiting, a card stands there at once with its question; let go there while it still asks in its old column, it goes too', () => {
  const h = start().drop('boss', 'a', 'waiting').answer();
  assert.equal(h.column('a'), 'waiting'); assert.ok(ask(h.card('a')));
  h.c.setTaskStatus('boss', 'b', 'waiting'); h.answer(); assert.equal(h.column('b'), 'pending');
  h.drop('boss', 'b', 'waiting'); assert.equal(h.column('b'), 'waiting'); assert.ok(ask(h.card('b'))); assert.deepEqual(h.writes, []);
});

test('Dew\'s "Waiting for Brief" asks as well; no other stage does', () => {
  const h = boardPage({ open: 'dew' }).put('dew', 'd', 'pending', { dzStatus: 'Brief Received' }).draw();
  h.c.setDesignStatus('dew', 'd', 'Review'); assert.ok(!('waitSince' in h.writes[0][2])); h.answer(); assert.ok(!ask(h.card('d')));
  h.c.setDesignStatus('dew', 'd', 'Waiting for Brief');
  assert.equal(h.writes[0][2].waitSince, '2026-12-17'); h.answer(); assert.ok(ask(h.card('d'))); assert.equal(h.column('d'), 'in-progress');
});

test('a card that waits already begins no new wait; one that nobody sees begins its wait and asks nothing', () => {
  const h = start().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince: '2026-12-10' }).draw();
  h.c.setTaskStatus('boss', 'w', 'waiting'); assert.ok(!('waitSince' in h.writes[0][2])); h.answer(); assert.ok(!ask(h.card('w')));
  h.put('o', 'x', 'pending').draw(); h.c.setTaskStatus('o', 'x', 'waiting');
  assert.equal(h.writes[0][2].waitSince, '2026-12-17'); h.answer(); assert.ok(!ask(h.card('x', 'o'))); assert.equal(h.column('x', 'o'), 'waiting');
});

test('a wait that is over and begins again counts from its own day', () => {
  const h = start().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince: '2026-12-10' }).draw();
  h.c.setTaskStatus('boss', 'w', 'in-progress'); h.answer(); assert.equal(line(h, h.card('w')), null, 'it says nothing while it does not wait');
  h.c.setTaskStatus('boss', 'w', 'waiting'); h.answer(); h.c.MarcomWait.close();
  assert.equal(line(h, h.card('w')), 'Waiting. For whom?since today');
});

/* ---- The question can be left alone ---- */
test('"Not now", Escape and going on elsewhere close the question; the card waits from today without a name', () => {
  for (const [what, leave, held] of [['Not now', h => h.press(ask(h.card('a')).querySelector('.tc-ask-later')), true],
    ['Escape', h => h.run(ask(h.card('a')), 'onkeydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} }), true],
    ['elsewhere', h => h.press(h.card('b').querySelector('.task-topic')), false]]) {
    const h = asking(); h.c.taskCardClick = () => {}; leave(h);
    assert.ok(!ask(h.card('a')), what); assert.deepEqual(h.writes, [], what);
    assert.equal(h.column('a'), held ? 'in-progress' : 'waiting', what); h.wait(1500); assert.equal(h.column('a'), 'waiting', what);
    assert.equal(line(h, h.card('a')), 'Waiting. For whom?since today', what);
  }
  const h = asking(); h.run(ask(h.card('a')), 'onkeydown', { key: 'a' }); assert.ok(ask(h.card('a')), 'any other key is only typed');
});

test('what is pressed elsewhere does its own work first; a press in the card itself leaves the question open', () => {
  const h = asking(), said = []; h.c.taskCardClick = (e, who, id) => said.push([id, !!ask(h.card('a'))]);
  h.press(h.card('b').querySelector('.task-topic')); assert.deepEqual(said, [['b', true]]); assert.ok(!ask(h.card('a')));
  const k = asking(); k.c.taskCardClick = () => {}; k.press(k.card('a').querySelector('.task-topic')); assert.ok(ask(k.card('a')));
});

test('a name typed is kept: by Save, by Enter and by going on elsewhere; an empty field only gets the cursor', () => {
  for (const [what, done] of [['Save', h => h.run(ask(h.card('a')).querySelector('form'), 'onsubmit')], ['elsewhere', h => h.press(h.document.body)]]) {
    const h = asking(); h.type(ask(h.card('a')).querySelector('input'), '  Khun   Somchai '); done(h);
    assert.deepEqual(h.writes, [['boss_tasks', 'a', { waitFor: 'Khun Somchai', waitWho: '', waitSince: '2026-12-17' }]], what);
  }
  const h = asking(), field = ask(h.card('a')).querySelector('input'); h.run(ask(h.card('a')).querySelector('form'), 'onsubmit');
  same(h.document.activeElement, field); assert.ok(ask(h.card('a'))); assert.deepEqual(h.writes, []);
});

test('what is half typed is there again when the board is drawn anew; a board in use is not drawn', () => {
  const h = asking(), field = ask(h.card('a')).querySelector('input');
  h.type(field, 'Khun S'); h.find('a').topic = 'Changed by a colleague'; h.draw();
  same(ask(h.card('a')).querySelector('input'), field, 'nothing moves under the hand');
  field.blur(); h.wait(200);
  assert.ok(ask(h.card('a')).querySelector('input') !== field); assert.equal(ask(h.card('a')).querySelector('input').value, 'Khun S');
  assert.equal(h.text(h.card('a').querySelector('.task-topic')), 'Changed by a colleague');
});

test('there is one question at a time; a name typed in the first is kept', () => {
  const h = asking(); h.type(ask(h.card('a')).querySelector('input'), 'The bank'); h.document.activeElement.blur();
  h.c.setTaskStatus('boss', 'b', 'waiting');
  assert.deepEqual(h.writes.map(w => [w[1], w[2].waitFor]), [['a', 'The bank'], ['b', '']]); h.answer();
  assert.ok(!ask(h.card('a'))); assert.ok(ask(h.card('b'))); assert.equal(h.document.querySelectorAll('.tc-ask').length, 1);
});

/* ---- Who ---- */
test('the names: the last answer, who asked for the job, the suppliers of its event, the names used most; then the Director and the others, never the board\'s own person', () => {
  const h = boardPage().put('boss', 'a', 'pending', { eventId: 'fair', assignedBy: 'khun miki' });
  h.events = [{ id: 'fair', name: 'Fair', suppliers: [{ name: 'Tents and more' }, { name: 'Khun Miki' }, { name: '' }] }];
  h.put('o', '1', 'done', { waitFor: 'The bank' }).put('o', '2', 'waiting', { waitFor: 'The printer' }).put('dew', '3', 'done', { waitFor: 'The printer' })
    .put('dew', '4', 'done', { waitFor: 'Boss', waitWho: 'boss' }).put('o', '5', 'done', { waitFor: 'One more' }).draw();
  h.c.setTaskStatus('boss', 'a', 'waiting'); h.answer();
  assert.deepEqual(namesOn(h.card('a')), ['khun miki', 'Tents and more', 'The printer', 'The bank', 'The Director', 'Dew', 'O', 'Eye']);
  assert.deepEqual(h.field('wait-names').querySelectorAll('option').map(o => o.getAttribute('value')), ['The printer', 'Boss', 'The bank', 'One more'], 'the field offers every name used before');
  const o = boardPage({ open: 'o' }).put('o', 'x', 'pending', { eventLabel: ' FAIR ' }); o.events = h.events; o.draw(); o.c.setTaskStatus('o', 'x', 'waiting'); o.answer();
  assert.deepEqual(namesOn(o.card('x', 'o')), ['Tents and more', 'Khun Miki', 'The Director', 'Boss', 'Dew', 'Eye'], 'the event by its name, as on a shared card');
});

test('a teammate or the Director is known by the name, however it was typed, and by the new name if it changes', () => {
  for (const [typed, waitFor, waitWho] of [['EYE', 'Eye', 'junior'], ['director', 'The Director', 'director'], ['the  Director', 'The Director', 'director'], ['Eyeline Ltd', 'Eyeline Ltd', '']]) {
    const h = asking(); h.type(ask(h.card('a')).querySelector('input'), typed); h.run(ask(h.card('a')).querySelector('form'), 'onsubmit');
    assert.deepEqual([h.writes[0][2].waitFor, h.writes[0][2].waitWho], [waitFor, waitWho], typed);
  }
  const h = boardPage().put('boss', 'w', 'waiting', { waitFor: 'Eye', waitWho: 'junior', waitSince: '2026-12-16' }); h.c.memberName = w => w === 'junior' ? 'Ploy' : w; h.draw();
  assert.equal(line(h, h.card('w')), 'Waiting for Ploy1 working day, since 16 Dec');
});

test('another name is another wait and counts from today; the same name goes on, and so does a wait that had no name yet', () => {
  for (const [before, name, since] of [['The printer', 'Dew', '2026-12-17'], ['The printer', 'the printer', '2026-12-10'], ['', 'Dew', '2026-12-10']]) {
    const h = boardPage().put('boss', 'w', 'waiting', { waitFor: before, waitSince: '2026-12-10' }).draw(); h.press(h.card('w').querySelector('.tc-wait-line'));
    assert.deepEqual(ask(h.card('w')).querySelectorAll('.tc-ask-name').filter(el => el.getAttribute('aria-pressed') === 'true').map(el => el.textContent), before ? [before] : []);
    h.c.MarcomWait.answer(name); assert.equal(h.writes[0][2].waitSince, since, name); h.answer(); h.wait(2000); assert.equal(h.column('w'), 'waiting');
  }
  const old = boardPage().put('boss', 'w', 'waiting').draw(); assert.equal(line(old, old.card('w')), 'Waiting. For whom?', 'a card that waited before this step says no day');
  old.press(old.card('w').querySelector('.tc-wait-line')); press(old, old.card('w'), 'O'); assert.equal(old.writes[0][2].waitSince, '2026-12-17');
});

test('names stand as they were typed, wherever they are shown', () => {
  const h = boardPage().put('boss', 'w', 'waiting', { waitFor: nasty, waitSince: '2026-12-17' }).draw();
  assert.equal(line(h, h.card('w')), 'Waiting for ' + nasty + 'since today'); h.press(h.card('w').querySelector('.tc-wait-line'));
  assert.equal(namesOn(h.card('w'))[0], nasty); h.c.openEdit('boss', 'w'); assert.equal(h.field('m-wait').value, nasty);
  assert.ok(h.field('m-wait-picks').querySelectorAll('button').some(b => b.textContent === nasty)); assert.equal(h.document.querySelectorAll('img').length, 0);
});

/* ---- Since when ---- */
test('from the third working day the line is marked, in amber and never in red', () => {
  for (const [waitSince, says, marked] of [['2026-12-17', 'since today', false], ['2026-12-16', '1 working day, since 16 Dec', false], ['2026-12-15', '2 working days, since 15 Dec', false],
    ['2026-12-14', '3 working days, since 14 Dec', true], ['2026-05-20', '149 working days, since 20 May', true], ['2026-12-20', 'since today', false]]) {
    const h = boardPage().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince }).draw(), wait = h.card('w').querySelector('.tc-wait');
    assert.equal(h.text(wait.querySelector('small')), says); assert.equal(wait.classList.contains('tc-wait-long'), marked, waitSince);
  }
  assert.match(block, /\.tc-wait-long[^{]*\{[^}]*--amber-light/); assert.doesNotMatch(block, /--(danger|red|st-overdue)/);
});

/* ---- The card's other ways ---- */
test('a card ticked by mistake keeps its line for the moment and waits on as before when the tick is taken back', () => {
  const h = boardPage().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince: '2026-12-10' }).draw(), says = 'Waiting for the printer5 working days, since 10 Dec';
  h.press(h.card('w').querySelector('.task-check')); h.answer(); assert.equal(h.column('w'), 'waiting'); assert.equal(line(h, h.card('w')), says);
  h.toasts[0].undo(); h.answer(); h.wait(1500); assert.equal(h.column('w'), 'waiting'); assert.equal(line(h, h.card('w')), says);
  h.press(h.card('w').querySelector('.task-check')); h.answer(); h.wait(1500); assert.equal(h.column('w'), 'done'); assert.equal(line(h, h.card('w')), null);
});

test('ticked while it asks, a card leaves from where it stands; taken back, it waits', () => {
  const h = asking(); h.press(h.card('a').querySelector('.task-check')); h.answer();
  assert.equal(h.column('a'), 'in-progress'); assert.ok(!ask(h.card('a'))); h.wait(1500); assert.equal(h.column('a'), 'done');
  h.press(h.card('a').querySelector('.task-check')); h.answer(); h.wait(1500); assert.equal(h.column('a'), 'waiting'); assert.equal(line(h, h.card('a')), 'Waiting. For whom?since today');
});

test('a shared card asks on the board where it was moved and says the answer on every board', () => {
  const h = boardPage().share('s', 'pending', ['boss', 'dew']).draw(); h.c.setTaskStatus('boss', 's', 'waiting');
  assert.equal(h.writes[0][0], 'event_tasks'); h.answer(); assert.ok(ask(h.card('s'))); assert.ok(!ask(h.card('s', 'dew'))); assert.equal(h.column('s', 'dew'), 'waiting');
  press(h, h.card('s'), 'The Director'); assert.equal(h.writes[0][0], 'event_tasks'); h.answer(); h.wait(1500);
  for (const who of ['boss', 'dew']) assert.equal(line(h, h.card('s', who)), 'Waiting for the Directorsince today');
});

test('a refused answer is said and nothing is lost: the question is there again with the name', async () => {
  const h = asking(); h.c.taskCardClick = () => {}; h.refuse = 'permission-denied'; h.type(ask(h.card('a')).querySelector('input'), 'Khun Somchai');
  h.run(ask(h.card('a')).querySelector('form'), 'onsubmit'); assert.ok(!ask(h.card('a'))); await h.settle(); h.wait(1500);
  assert.match(h.toasts[0].text, /^Could not save who is waited for: your account/); assert.equal(ask(h.card('a')).querySelector('input').value, 'Khun Somchai');
  h.refuse = false; h.run(ask(h.card('a')).querySelector('form'), 'onsubmit'); assert.equal(h.writes[0][2].waitFor, 'Khun Somchai');
});

test('with the keyboard the first name has the focus, and after the answer the line has it', () => {
  const h = start(); h.document.byMouse = false; h.card('a').querySelector('.task-check').focus(); h.c.setTaskStatus('boss', 'a', 'waiting'); h.answer();
  const first = ask(h.card('a')).querySelector('.tc-ask-name'); same(h.document.activeElement, first); h.press(first);
  same(h.document.activeElement, h.card('a').querySelector('.tc-wait-line')); h.answer(); h.wait(1500); same(h.document.activeElement, h.card('a').querySelector('.tc-wait-line'));
  const m = start(); m.document.body.focus(); m.c.setTaskStatus('boss', 'a', 'waiting'); m.answer(); same(m.document.activeElement, m.document.body, 'a finger or the mouse gets no ring');
});

test('the search finds who a card waits for, while it waits', () => {
  const { c } = boardPage(), card = { topic: 'Banner', waitFor: 'Khun Somchai' };
  assert.ok(c.kbSearchPass({ ...card, status: 'waiting' }, 'somchai banner')); assert.ok(!c.kbSearchPass({ ...card, status: 'done' }, 'somchai'));
});

/* ---- In the form ---- */
const form = h => ({ shown: !h.field('m-wait-group').hidden, name: h.field('m-wait').value, since: h.field('m-wait-since').value });
const save = h => { h.c.saveTask(); return h.writes.at(-1)[2]; };
const fields = ({ waitFor, waitWho, waitSince }) => ({ waitFor, waitWho, waitSince });

test('the form asks only while its status says Waiting, straight under the status; a new wait begins today', () => {
  const h = start(); h.c.openEdit('boss', 'a'); assert.ok(!form(h).shown); assert.deepEqual(fields(save(h)), { waitFor: undefined, waitWho: undefined, waitSince: undefined });
  h.c.openEdit('boss', 'a'); h.pick('m-status', 'waiting'); assert.deepEqual(form(h), { shown: true, name: '', since: '2026-12-17' });
  same(h.field('m-wait-group'), h.field('m-status').closest('.form-row').nextElementSibling);
  h.press(h.field('m-wait-picks').querySelectorAll('button').find(b => b.textContent === 'Dew')); assert.equal(h.field('m-wait').value, 'Dew'); assert.equal(h.dirty, 1);
  h.press(h.field('m-wait-picks').querySelectorAll('button').find(b => b.textContent === 'Dew')); assert.equal(h.field('m-wait').value, '', 'pressed again, it is taken away');
  h.type(h.field('m-wait'), ' eye '); assert.equal(h.field('m-wait-picks').querySelectorAll('button').find(b => b.textContent === 'Eye').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(fields(save(h)), { waitFor: 'Eye', waitWho: 'junior', waitSince: '2026-12-17' });
  h.answer(); assert.equal(h.column('a'), 'waiting'); assert.ok(!ask(h.card('a')), 'asked in the form, it does not ask again');
});

test('the form can put the first day right, never to a day still to come; an old wait that nobody touches stays as it is', () => {
  const h = boardPage().put('boss', 'w', 'waiting', { waitFor: 'The printer', waitSince: '2026-12-10' }).put('boss', 'old', 'waiting').draw();
  h.c.openEdit('boss', 'w'); assert.deepEqual(form(h), { shown: true, name: 'The printer', since: '2026-12-10' }); assert.equal(h.field('m-wait-since').max, '2026-12-17');
  h.field('m-wait-since').value = '2026-12-08'; assert.equal(save(h).waitSince, '2026-12-08');
  h.c.openEdit('boss', 'w'); h.field('m-wait-since').value = '2027-12-08'; assert.equal(save(h).waitSince, '2026-12-17');
  h.c.openEdit('boss', 'old'); assert.deepEqual(form(h), { shown: true, name: '', since: '' }); assert.ok(!('waitSince' in save(h)));
  h.c.openEdit('boss', 'old'); h.type(h.field('m-wait'), 'The bank'); assert.deepEqual(fields(save(h)), { waitFor: 'The bank', waitWho: '', waitSince: '2026-12-17' });
});

test('Dew\'s design request has the question under its own status; a copy waits for the same from today', () => {
  const h = boardPage({ open: 'dew' }).put('dew', 'd', 'waiting', { dzStatus: 'Waiting for Brief', dzRequestor: 'Khun Miki', waitFor: 'Khun Miki', waitSince: '2026-12-10', description: 'Text' }).draw();
  h.c.openEdit('dew', 'd'); assert.ok(form(h).shown); same(h.field('m-wait-group'), h.field('m-dz-status').closest('.form-group').nextElementSibling);
  h.pick('m-dz-status', 'Review'); assert.ok(!form(h).shown); h.c.setTaskType('standard'); assert.ok(form(h).shown, 'the other status counts now');
  h.c.duplicateTask('dew', 'd'); assert.deepEqual(form(h), { shown: true, name: 'Khun Miki', since: '2026-12-17' });
  h.c.openAdd('dew'); assert.deepEqual(form(h), { shown: false, name: '', since: '' });
});

test('a name typed on the card is not lost when the card is opened', () => {
  const h = asking(); h.type(ask(h.card('a')).querySelector('input'), 'Khun Ploy'); h.c.openEdit('boss', 'a');
  assert.equal(h.field('m-wait').value, 'Khun Ploy'); assert.equal(h.writes[0][2].waitFor, 'Khun Ploy');
});

/* ---- The closed days in Settings ---- */
const rows = h => h.field('cd-rows').children.map(row => h.text(row));
const settings = options => { const h = boardPage(options); h.c.openSettings(); return h; };

test('Boss sees the closed days that are still to come, a holiday in one line; nobody else sees them', () => {
  const h = settings(); assert.ok(h.settings, 'the settings themselves open first');
  assert.deepEqual(rows(h), ['23 Dec to 1 Jan 20278 days', '19 Feb 20271 day', '7 Apr 2027 to 15 Apr 20277 days', '4 Jun 20271 day']);
  same(h.field('closed-days').nextElementSibling, h.field('users-panel')); h.c.openSettings(); assert.equal(h.document.querySelectorAll('#closed-days').length, 1);
  for (const role of people.slice(1)) same(settings({ role }).field('closed-days'), null, role);
  assert.match(settings({ closed: ['2026-10-16'] }).field('cd-rows').textContent, /have passed\. Please add those of the new school year/);
});

test('days are added without their weekends and removed as one holiday, each with a way back', async () => {
  const h = settings({ closed: ['2027-02-19'] }), add = (from, to = '') => { h.field('cd-from').value = from; h.field('cd-to').value = to; h.c.MarcomDays.addDays(); return h.writes.pop(); };
  assert.deepEqual(add('2027-02-18', '2027-02-23'), ['dept_settings', 'closed_days', { days: { puts: ['2027-02-18', '2027-02-22', '2027-02-23'] } }]);
  await h.settle(); assert.equal(h.toasts[0].text, '3 closed days added'); assert.equal(h.field('cd-from').value, '');
  h.closed(['2027-02-18', '2027-02-19', '2027-02-22', '2027-02-23']); assert.deepEqual(rows(h), ['18 Feb 2027 to 23 Feb 20274 days']);
  h.toasts[0].undo(); assert.deepEqual(h.writes.pop()[2], { days: { takes: ['2027-02-18', '2027-02-22', '2027-02-23'] } });
  h.press(h.field('cd-rows').querySelector('button')); assert.deepEqual(h.writes.pop()[2], { days: { takes: ['2027-02-18', '2027-02-19', '2027-02-22', '2027-02-23'] } }); await h.settle();
  assert.equal(h.toasts.at(-1).text, 'Removed: 18 Feb 2027 to 23 Feb 2027');
});

test('what is wrong with the days is said and nothing is saved; nor while the list is not here', () => {
  const h = settings();
  for (const [from, to, says] of [['', '', /choose the first day/], ['2027-05-10', '2027-05-03', /last day is before the first/], ['2027-05-10', '2028-05-10', /more than 100 days/], ['2027-05-08', '2027-05-09', /already closed/], ['2027-01-01', '', /already closed/]]) {
    h.field('cd-from').value = from; h.field('cd-to').value = to; h.c.MarcomDays.addDays(); assert.match(h.field('cd-msg').textContent, says);
  }
  h.c.answers = {}; h.field('cd-from').value = '2027-05-10'; h.field('cd-to').value = ''; h.c.MarcomDays.addDays(); h.c.MarcomDays.remove('2027-02-19');
  assert.deepEqual(h.writes, []); assert.match(h.toasts[0].text, /^The closed days are still loading/);
});

/* ---- The looks ---- */
test('fingers have room, the field on a phone does not zoom the page, and hover is for the mouse', () => {
  const phone = block.slice(block.indexOf('@media(max-width')); assert.match(phone, /\.tc-wait-line\{min-height:44px/); assert.match(phone, /\.tc-ask-name\{min-height:40px/); assert.match(phone, /font-size:16px/);
  const outside = block.replace(/@media\(hover:hover\)\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, ''); assert.doesNotMatch(outside, /:hover/);
  assert.ok(html.indexOf('assets/work-days.js') < html.indexOf('assets/waiting.js'), 'the days are there before they are counted');
});
