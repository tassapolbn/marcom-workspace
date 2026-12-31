/* Step 168: what a second look at "Waiting for whom" has found (steps 132, 133 and 136). The app's own boards, form and
   scripts run on a small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, plain } from './board-page.mjs';
import { miniDom } from './mini-dom.mjs';

const today = '2026-12-17', same = (a, b, what = 'another element') => assert.ok(a === b, what);
const ask = card => card.querySelector('.tc-ask'), line = (h, id, who) => h.text(h.card(id, who).querySelector('.tc-wait-line'));
const field = (h, id = 'a', who) => ask(h.card(id, who)).querySelector('input');
const save = (h, id = 'a', who) => h.run(ask(h.card(id, who)).querySelector('form'), 'onsubmit');
const wait = (name, since = '2026-12-10', who = '') => ({ waitFor: name, waitWho: who, waitSince: since });
const asked = (of, by) => ({ status: 'waiting', ...wait(of === 'boss' ? 'Boss' : 'The Director', today, of), approval: { state: 'asked', of, by, on: today, round: 1, log: [{ did: 'asked', by, of, on: today, round: 1 }] } });
const last = h => h.writes.at(-1)[2];

/* ---- 1. A row leads to its card ---- */
/* The page of one person with its parts, its filter and its search, as the app has them. */
const tab = (more = {}) => {
  const h = boardPage(more.page), filters = {}, list = h.field('boss-list'); h.did = [];
  h.document.querySelector('#panel-boss').insertBefore(Object.assign(h.document.createElement('div'), { className: 'sub-nav' }), list); h.document.querySelector('.sub-nav').innerHTML = '<button class="sub-tab st-tasks act">All Tasks</button><button class="sub-tab st-events">Events</button>';
  Object.assign(h.c, { filterOf: w => filters[w] || 'all', switchTab(w) { h.did.push('tab ' + w); }, renderMember(w) { h.draw(w); Object.assign(h.c.__boardArgs[w + '-list'], { filter: h.c.filterOf(w) }); h.c.drawBoard(w + '-list'); },
    setFilter(w, f) { h.did.push('filter ' + f); filters[w] = f; h.c.renderMember(w); },
    switchSub(w, what, button) { h.did.push(what); h.document.querySelectorAll('.sub-tab').forEach(b => b.classList.toggle('act', b === button)); list.classList.toggle('away', what !== 'tasks'); },
    openEdit(w, id) { h.did.push('open ' + id); } });
  vm.runInContext(between('function showTask(', '\ndocument.addEventListener'), h.c);
  h.put('boss', 'x', 'in-progress', { topic: 'Banner' }).put('boss', 'd', 'done', { topic: 'Poster', done: true, doneOn: '2026-12-16' }).put('boss', 'old', 'done', { topic: 'Leaflet', done: true, doneOn: '2026-11-02' }).draw();
  h.go = (id, options) => { h.did.length = 0; h.seen.length = 0; h.c.showTask('boss', id, options); return h.wait(1500); };
  h.found = () => h.document.querySelectorAll('.tc-found').map(card => card.dataset.id);
  h.sees = id => !!h.document.querySelectorAll('.task-card').find(card => card.dataset.id === id && card.getClientRects().length);
  return h;
};
const shows = (h, id, options) => { h.did.length = 0; h.seen.length = 0; h.c.showTask('boss', id, options); h.wait(1500); return h.seen.length === 1 && h.sees(id); };

test('a card that can be seen is shown at once, and nothing else is changed for it', () => {
  const h = tab(); h.c.kbSearchSet('boss', 'banner'); h.wait(200); assert.ok(shows(h, 'x')); assert.deepEqual(h.did, []); assert.equal(h.c.kbSearchGet('boss'), 'banner', 'a search that finds it stays');
});

test('a search that was left on the board gives way when it hides the card', () => {
  const h = tab(); h.c.kbSearchSet('boss', 'poster'); h.wait(200); assert.ok(!h.sees('x')); assert.ok(shows(h, 'x')); assert.equal(h.c.kbSearchGet('boss'), ''); assert.deepEqual(h.did, []);
});

test('another part of the tab gives way to the tasks, and a filter that hides the card to all of them', () => {
  const h = tab(); h.c.switchSub('boss', 'events', h.document.querySelector('.st-events')); assert.ok(!h.sees('x')); assert.ok(shows(h, 'x')); assert.deepEqual(h.did, ['tasks']);
  h.c.setFilter('boss', 'pending'); assert.ok(!h.sees('x')); assert.ok(shows(h, 'x')); assert.deepEqual(h.did, ['filter all']);
  h.c.setFilter('boss', 'in-progress'); assert.ok(shows(h, 'x')); assert.deepEqual(h.did, [], 'a filter that shows it stays');
  h.c.kbSearchSet('boss', 'banner'); h.c.setFilter('boss', 'pending'); assert.ok(shows(h, 'x')); assert.equal(h.c.kbSearchGet('boss'), 'banner', 'and so does a search that finds it');
});

test('a folded shelf opens for the card in it; all of it together, and then the card opens', () => {
  const h = tab(); assert.ok(h.c.kbFoldGet('boss', 'done')); assert.ok(!h.sees('d')); assert.ok(shows(h, 'd')); assert.ok(!h.c.kbFoldGet('boss', 'done')); assert.ok(h.c.kbFoldGet('boss', 'canceled'), 'the other one stays folded');
  const all = tab(); all.c.switchSub('boss', 'events', all.document.querySelector('.st-events')); all.c.setFilter('boss', 'pending'); all.c.kbSearchSet('boss', 'banner'); all.wait(200);
  assert.ok(shows(all, 'd', { open: true })); assert.deepEqual(all.did, ['tasks', 'filter all', 'open d']); assert.equal(all.c.kbSearchGet('boss'), '');
});

test('one that has left the shelf opens at once; one that comes later is still found, and one that is gone changes nothing', () => {
  const h = tab(); h.c.showTask('boss', 'old', { open: true }); assert.deepEqual(h.did, ['open old']);
  const later = tab(); later.c.setFilter('boss', 'pending'); later.did.length = 0; later.c.showTask('boss', 'new', {}); later.wait(200); assert.deepEqual(later.did, [], 'nobody knows yet where it stands'); later.put('boss', 'new', 'in-progress').draw(); later.c.renderMember('boss'); later.wait(400);
  assert.deepEqual(later.did, ['filter all']); assert.ok(later.sees('new')); assert.equal(later.seen.length, 1);
  const gone = tab(); gone.c.kbSearchSet('boss', 'poster'); gone.wait(200); gone.c.showTask('boss', 'nobody', {}); gone.wait(3000); assert.equal(gone.c.kbSearchGet('boss'), 'poster'); assert.deepEqual(gone.seen, []);
});

/* ---- 2. A question that came first ---- */
test('a name typed while somebody asks for an approval does not take that question away, and is said once more', () => {
  for (const go of [h => save(h, 's'), h => { h.document.activeElement.blur(); h.press(h.document.body); }, h => h.c.openEdit('boss', 's')]) {
    const h = boardPage().share('s', 'waiting', ['boss', 'dew'], wait('The printer')).draw(); h.press(h.card('s').querySelector('.tc-wait-line')); h.type(field(h, 's'), 'Khun Ploy');
    h.change('s', asked('director', 'dew')).draw(); assert.ok(ask(h.card('s')), 'the board stands still while somebody types'); go(h); h.wait(300);
    assert.deepEqual(h.writes.filter(w => w[2].waitFor), []); assert.match(h.toasts.at(-1).text, /approval has been asked for.*\u201cKhun Ploy\u201d was not saved/); h.document.activeElement.blur(); h.wait(300);
    assert.ok(!ask(h.card('s'))); assert.match(line(h, 's'), /^Waiting for the Director\u2019s approval/); assert.ok(h.c.MarcomApproval.isOpen(h.find('s')));
  }
});

/* ---- 3. In the form ---- */
const form = h => [h.field('m-wait').value, h.field('m-wait-since').value], saved = h => { h.c.saveTask(); const { waitFor, waitWho, waitSince } = last(h); return [waitFor, waitWho, waitSince]; };
const waiting = (more = wait('The printer')) => boardPage().put('boss', 'w', 'waiting', more).draw();
const edit = h => { h.c.openEdit('boss', 'w'); return h; };

test('another name in the form begins a new wait, and the old one has its day back', () => {
  const h = edit(waiting()); assert.deepEqual(form(h), ['The printer', '2026-12-10']); h.type(h.field('m-wait'), 'Khun Ploy'); assert.deepEqual(form(h), ['Khun Ploy', today]);
  h.type(h.field('m-wait'), 'the  PRINTER'); assert.equal(form(h)[1], '2026-12-10', 'the same one, however it is written'); h.type(h.field('m-wait'), ''); assert.equal(form(h)[1], '2026-12-10');
  h.press(h.field('m-wait-picks').querySelectorAll('button').find(b => b.textContent === 'Eye')); assert.deepEqual(form(h), ['Eye', today]); assert.deepEqual(saved(h), ['Eye', 'junior', today]);
  const nobody = edit(waiting({ waitSince: '2026-12-10' })); nobody.type(nobody.field('m-wait'), 'Khun Ploy'); assert.deepEqual(saved(nobody), ['Khun Ploy', '', '2026-12-10'], 'as on the card: a wait that had no name yet goes on');
  const mate = edit(waiting(wait('Eye', '2026-12-10', 'junior'))); mate.type(mate.field('m-wait'), 'eye'); assert.deepEqual(saved(mate), ['Eye', 'junior', '2026-12-10']);
});

test('a day that was set by hand stays, whatever is done with the name', () => {
  for (const day of ['2026-12-08', '']) {
    const h = edit(waiting()); h.pick('m-wait-since', day); h.type(h.field('m-wait'), 'Khun Ploy'); assert.deepEqual(form(h), ['Khun Ploy', day]); assert.deepEqual(saved(h), ['Khun Ploy', '', day || today]);
  }
});

test('an emptied name and day are saved as empty; an old wait that nobody touched is left alone', () => {
  const h = edit(waiting()); h.type(h.field('m-wait'), ''); h.pick('m-wait-since', ''); assert.deepEqual(saved(h), ['', '', '']); h.answer(); assert.equal(line(h, 'w'), 'Waiting. For whom?');
  const name = edit(waiting()); name.type(name.field('m-wait'), ''); assert.deepEqual(saved(name), ['', '', '2026-12-10']);
  const old = edit(waiting({})); assert.deepEqual(saved(old), [undefined, undefined, undefined]);
  /* a teammate has said it in the meantime */
  const mate = edit(waiting({})); mate.change('w', wait('The bank', '2026-12-16')); assert.deepEqual(saved(mate), [undefined, undefined, undefined]);
});

test('a name typed on the card goes into the form with its own first day', () => {
  const h = waiting(); h.press(h.card('w').querySelector('.tc-wait-line')); h.type(field(h, 'w'), 'Khun Ploy'); edit(h);
  assert.deepEqual([last(h).waitFor, last(h).waitSince], ['Khun Ploy', today]); assert.deepEqual(form(h), ['Khun Ploy', today]); assert.deepEqual(saved(h), ['Khun Ploy', '', today]);
});

test('in a new card and in a copy the day is today, and nothing is left of the form before', () => {
  const h = edit(waiting()); h.type(h.field('m-wait'), 'Khun Ploy'); h.c.openAdd('boss'); assert.deepEqual(form(h), ['', '']); h.pick('m-status', 'waiting'); assert.deepEqual(form(h), ['', today]); h.type(h.field('m-wait'), 'The bank'); assert.deepEqual(form(h), ['The bank', today]);
  h.c.duplicateTask('boss', 'w'); h.c.MarcomWait.formSync(); assert.deepEqual(form(h), ['The printer', today]); h.type(h.field('m-wait'), 'Dew'); assert.deepEqual(form(h), ['Dew', today]);
});

/* ---- 4. Half typed names ---- */
const typing = (h = boardPage().put('boss', 'a', 'waiting', wait('')).put('boss', 'b', 'pending').draw()) => { h.press(h.card('a').querySelector('.tc-wait-line')); h.type(field(h), 'Khun Ploy'); h.document.activeElement.blur(); return h; };

test('a name half typed goes along when the card is ticked or moved on, and is waited for again after Undo', () => {
  const h = typing(); h.press(h.card('a').querySelector('.task-check')); assert.equal(h.writes.length, 1); assert.deepEqual([last(h).status, last(h).waitFor, last(h).waitSince], ['done', 'Khun Ploy', '2026-12-10']);
  h.answer(); h.wait(2000); assert.equal(h.column('a'), 'done'); h.toasts.at(-1).undo(); h.answer(); h.wait(2000); assert.equal(h.column('a'), 'waiting'); assert.match(line(h, 'a'), /^Waiting for Khun Ploy/); assert.ok(!ask(h.card('a')));
  const drag = typing(); drag.drop('boss', 'a', 'on-hold'); assert.equal(last(drag).waitFor, 'Khun Ploy');
  const none = typing(); none.type(field(none), ' '); none.press(none.card('a').querySelector('.task-check')); assert.ok(!('waitFor' in last(none)));
  const other = typing(); other.change('b', { status: 'waiting' }); other.c.setTaskStatus('boss', 'b', 'done'); assert.deepEqual(other.writes.map(w => w[1]), ['b']); assert.ok(!('waitFor' in last(other)), 'only the card that is moved');
});

test('a name that could not be saved can be shown again, also when another question is open by then', async () => {
  const h = typing(); h.refuse = 'unavailable'; save(h); h.refuse = false; h.c.MarcomWait.begin('boss', h.find('b'), 'waiting'); await h.settle(); const said = h.toasts.at(-1);
  assert.match(said.text, /^Could not save who is waited for/); h.change('b', { status: 'waiting' }).draw(); assert.ok(ask(h.card('b'))); assert.ok(!ask(h.card('a')));
  said.action(); h.wait(10); assert.ok(ask(h.card('a'))); assert.equal(field(h).value, 'Khun Ploy'); assert.ok(!ask(h.card('b')), 'one question at a time');
  const only = typing(); only.refuse = 'unavailable'; save(only); await only.settle(); assert.ok(!only.toasts.at(-1).action); assert.equal(field(only).value, 'Khun Ploy', 'alone, it is there again by itself');
});

/* ---- 5. Closed days ---- */
const days = (closed, more) => { const h = boardPage({ closed, ...more }); h.c.openSettings(); return h; };
const add = (h, from, to = '') => { h.field('cd-from').value = from; h.field('cd-to').value = to; h.c.MarcomDays.addDays(); return h; };
const kept = h => plain(h.docs['dept_settings/closed_days'] && h.docs['dept_settings/closed_days'].days);

test('Undo of closed days takes back only its own, whatever has come since', async () => {
  const h = days(['2027-02-19']); add(h, '2027-05-03', '2027-05-04').answer(); await h.settle(); add(h, '2027-05-10').answer(); await h.settle(); h.press(h.field('cd-rows').querySelector('button')); h.answer(); await h.settle();
  assert.deepEqual(kept(h), ['2027-05-03', '2027-05-04', '2027-05-10']); h.toasts[0].undo(); h.answer(); assert.deepEqual(kept(h), ['2027-05-10']); h.toasts[2].undo(); h.answer(); assert.deepEqual(kept(h).sort(), ['2027-02-19', '2027-05-10']);
  add(h, '2027-05-17'); add(h, '2027-05-18').answer(); assert.deepEqual(kept(h).slice(-2), ['2027-05-17', '2027-05-18'], 'also what this page has not heard of yet');
});

test('the first change of all saves the whole list, also when it takes days away', async () => {
  const h = days(null), school = plain(h.c.MarcomDays.list()); add(h, '2027-05-03').answer(); await h.settle(); assert.deepEqual(kept(h), [...school, '2027-05-03'].sort()); h.toasts[0].undo(); h.answer(); assert.deepEqual(kept(h).sort(), school);
  const away = days(null); away.c.MarcomDays.remove('2027-02-19'); away.answer(); assert.deepEqual(kept(away), school.filter(day => day !== '2027-02-19'));
  const none = days([]); add(none, '2027-05-03').answer(); assert.deepEqual(kept(none), ['2027-05-03'], 'an empty list is one that was saved');
});

test('a day that is not complete is said and nothing is saved; days that were refused stand in their fields again', async () => {
  const h = days([]), half = id => { h.field(id).validity = { badInput: true }; }; half('cd-from'); add(h, ''); assert.equal(h.field('cd-msg').textContent, 'The first day is not complete.'); h.field('cd-from').validity = { badInput: false };
  half('cd-to'); add(h, '2027-05-03'); assert.match(h.field('cd-msg').textContent, /^The last day is not complete/); assert.deepEqual(h.writes, []); assert.equal(h.field('cd-from').value, '2027-05-03', 'what stands there stays');
  h.field('cd-to').validity = { badInput: false }; h.refuse = 'permission-denied'; add(h, '2027-05-03', '2027-05-04'); assert.equal(h.field('cd-from').value, ''); await h.settle();
  assert.deepEqual([h.field('cd-from').value, h.field('cd-to').value], ['2027-05-03', '2027-05-04']); assert.match(h.toasts.at(-1).text, /^Could not save the closed days/);
  add(h, '2027-05-05'); h.field('cd-from').value = '2027-06-01'; await h.settle(); assert.equal(h.field('cd-from').value, '2027-06-01', 'something new is never written over');
});

/* ---- 6. A copy of a design ---- */
test('a copy of a design has the stage of its status, so it waits when the design waits', () => {
  const stage = card => { const h = boardPage({ open: 'dew' }).put('dew', 'd', card.status, { dzType: 'Poster', ...card }).draw(); h.c.duplicateTask('dew', 'd'); return h; };
  const h = stage({ status: 'waiting', dzStatus: 'In Progress', ...wait('Khun Miki') }); assert.equal(h.field('m-dz-status').value, 'Waiting for Brief'); assert.ok(!h.field('m-wait-group').hidden); assert.equal(h.field('m-wait').value, 'Khun Miki');
  h.c.saveTask(); const made = h.writes.at(-1)[2]; assert.deepEqual([made.status, made.dzStatus, made.waitFor, made.waitSince], ['waiting', 'Waiting for Brief', 'Khun Miki', today]);
  for (const [status, dzStatus, says] of [['in-progress', 'Review', 'Review'], ['in-progress', 'Brief Received', 'In Progress'], ['pending', 'In Progress', 'Brief Received'], ['on-hold', 'Review', 'Review'], ['pending', '', 'Brief Received']]) assert.equal(stage({ status, dzStatus }).field('m-dz-status').value, says, status + ' ' + dzStatus);
});

/* ---- 7. A board that can only be read ---- */
test('on a board that can only be read the keyboard changes nothing; on the others, and beside it, it works', () => {
  const { document } = miniDom({ layout: () => null }), heard = [], c = { document, __cur: { role: 'member', workspace: 'dew' }, curTab: () => 'o', memberName: w => w, escHtml: x => x, setInterval: () => 1, clearInterval() {} };
  document.body.innerHTML = ['dew', 'o'].map(w => '<div id="panel-' + w + '" class="tab-panel"><button class="top">Event</button><div class="main-col"><button>Tick</button><input></div><div class="side-col"><select></select></div></div>').join('');
  Object.assign(document, { addEventListener: (type, fn, capture) => heard.push([type, fn, capture]) }); c.window = c; vm.runInNewContext(between('<script id="rov-script">', '</script>').replace(/^[^\n]*/, ''), c);
  const send = (type, el, key) => { const event = { type, key, target: el, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } }; heard.filter(([t]) => t === type).forEach(([, fn]) => fn(event)); return !!event.prevented && !!event.stopped; };
  assert.ok(document.getElementById('panel-o').classList.contains('rov-locked')); assert.ok(!document.getElementById('panel-dew').classList.contains('rov-locked'));
  for (const type of ['keydown', 'keyup']) for (const key of ['Enter', ' ']) assert.deepEqual(['#panel-o .main-col button', '#panel-dew .main-col button', '#panel-o .top'].map(at => send(type, document.querySelector(at), key)), [true, false, false], type + key);
  assert.ok(!send('keydown', document.querySelector('#panel-o .main-col button'), 'Tab'), 'it is not caught there'); assert.ok(heard.filter(([type]) => /^key/.test(type)).every(([, , capture]) => capture), 'before anybody else hears of it');
  for (const [at, out] of [['#panel-o input', true], ['#panel-o select', true], ['#panel-dew input', false]]) { const el = document.querySelector(at); el.focus(); send('focusin', el); assert.equal(document.activeElement !== el, out, at); }
});

/* ---- 8. A press between two drawings ---- */
const mouse = (h, type) => h.hear(type).forEach(fn => fn({ type, target: h.document.body }));
const steps = { a: { text: 'Brief', place: 1, done: false } };

test('a step typed on a card is saved at the press that leaves it, and seen after the click', () => {
  const h = boardPage().put('boss', 'x', 'in-progress', { checks: steps }).draw(); h.press(h.card('x').querySelector('.tc-checks-head')); const adder = h.card('x').querySelector('.tc-step-add input'), rows = () => h.card('x').querySelectorAll('.tc-step').length;
  h.type(adder, 'Print'); mouse(h, 'mousedown'); adder.blur(); h.run(adder, 'onblur'); assert.equal(h.writes.length, 1); assert.equal(adder.value, ''); assert.equal(rows(), 1, 'nothing moves under the finger');
  h.answer(); h.wait(400); assert.equal(rows(), 1, 'the answer of the database does not move it either'); mouse(h, 'mouseup'); assert.equal(rows(), 1, 'the click comes after the finger has gone'); mouse(h, 'click'); h.wait(0); assert.equal(rows(), 2); h.wait(200); assert.equal(rows(), 2);
  h.type(h.card('x').querySelector('.tc-step-add input'), 'Hang up'); h.run(h.card('x').querySelector('.tc-step-add'), 'onsubmit'); assert.equal(rows(), 3, 'with Enter it is there at once');
});

test('a board waits for the end of a press, and what the click does is seen at once', () => {
  const h = boardPage().put('boss', 'x', 'pending').put('boss', 'y', 'pending').draw(); h.change('y', { topic: 'Changed' }); const topic = () => h.text(h.card('y').querySelector('.task-topic')), draw = () => { h.draw(); };
  mouse(h, 'mousedown'); draw(); h.wait(600); assert.equal(topic(), 'Task y'); mouse(h, 'mouseup'); mouse(h, 'click'); h.wait(200); assert.equal(topic(), 'Changed');
  h.change('y', { topic: 'Once more' }); mouse(h, 'mousedown'); mouse(h, 'mouseup'); mouse(h, 'click'); draw(); assert.equal(topic(), 'Once more');
});

test('a press of which no end is heard holds nothing back for longer than a second', () => {
  const h = boardPage().draw(), did = []; mouse(h, 'mousedown'); h.c.MarcomUI.afterPress(() => did.push(1)); h.wait(900); assert.deepEqual(did, []); h.wait(200); assert.deepEqual(did, [1]);
  mouse(h, 'mousedown'); h.c.MarcomUI.afterPress(() => did.push(2)); mouse(h, 'dragend'); h.wait(0); h.wait(2000); assert.deepEqual(did, [1, 2], 'once'); h.c.MarcomUI.afterPress(() => did.push(3)); assert.deepEqual(did, [1, 2, 3]);
});

/* ---- 9. Khun, and the keyboard ---- */
test('no Khun before an office, nor before one of us who has a title', () => {
  const dear = (name, who) => { const h = waiting(wait(name, '2026-12-10', who)); if (who) h.c.memberName = w => w === who ? name : w; h.c.MarcomWait.remind('boss', 'w'); return h.field('remind-text').value.split('\n')[0]; };
  for (const name of ['Admissions', 'IT Support', 'Security', 'Print Centre', 'School Services', 'Dr Lee']) assert.equal(dear(name), 'Dear ' + name + ','); assert.equal(dear('Dr Lee', 'dew'), 'Dear Dr Lee,');
  for (const [name, who] of [['Ploy'], ['Dew', 'dew'], ['Unity'], ['Administrator Somchai']]) assert.equal(dear(name, who), 'Dear Khun ' + name + ',');
});

test('the keyboard stays on its name when the board is drawn again', () => {
  const h = boardPage().put('boss', 'a', 'waiting', wait('')).draw(); h.press(h.card('a').querySelector('.tc-wait-line')); const names = () => ask(h.card('a')).querySelectorAll('.tc-ask-name'), third = names()[2];
  h.document.byMouse = false; third.focus(); h.change('a', { topic: 'Changed' }).draw(); assert.ok(names()[2] !== third, 'made anew'); same(h.document.activeElement, names()[2]);
});
