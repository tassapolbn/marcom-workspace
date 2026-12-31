/* Step 171: what the closing look at the first two tools has found, "Waiting for whom" and the checklists. Most of it is about two
   people who work on the same thing in the same moment. The app's own boards, form and scripts run on a small page
   (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, plain } from './board-page.mjs';

const today = '2026-12-17', BOSS = 'admin@example.test', DEW = 'dew@example.test';
const said = h => h.toasts.map(t => t.text);
const heard = async h => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); await h.settle(); };
const box = (h, id = 's') => h.card(id).querySelector('.tc-ask'), line = (h, id = 's') => (h.text(h.card(id).querySelector('.tc-wait')) || '').replace(/\u00a0/g, ' ');

/* ---- 1. An approval is asked for while the same card is changed on a page that has not heard of it yet ---- */
const question = (of = 'boss', by = 'dew') => ({ approval: { state: 'asked', of, by, on: '2026-12-16', round: 1, log: [{ did: 'asked', by, on: '2026-12-16', round: 1, of, key: 'k1' }], was: { status: 'in-progress', dzStatus: '' } },
  status: 'waiting', waitFor: of === 'boss' ? 'Boss' : 'The Director', waitWho: of, waitSince: '2026-12-16', lastEditedBy: DEW });
/* Every change says who made it, as in the app. */
const page = (role = 'admin') => { const h = boardPage({ role, open: role === 'admin' ? 'boss' : role }); h.sheet = []; h.c.stampEdit = () => ({ lastEditedBy: h.c.meEmail() }); h.c.sheetSyncEdit = (who, id, before, after) => h.sheet.push([before.status, after.status]); return h; };
const card = (role, status = 'waiting', more) => page(role).share('s', status, ['boss', 'dew'], { topic: 'Open Day brochure', ...more }).draw();
/* Dew's question is in the database first, and then comes what this page has done without knowing of it. */
const meet = async (h, does, asked = question()) => { await does(h); await h.settle(); const mine = h.writes.splice(0); h.change('s', asked); for (const [, id, change] of mine) h.change(id, change); h.draw(); h.toasts.length = h.sheet.length = 0; return mine; };
const name = h => { h.press(h.card('s').querySelector('.tc-wait-line')); h.type(box(h).querySelector('input'), 'Khun Ploy'); h.run(box(h).querySelector('form'), 'onsubmit'); };
const back = { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-16' }, open = h => h.c.MarcomApproval.isOpen(h.find('s'));

test('a name that was saved in that moment gives way to the question, and is said', async () => {
  const h = card(); const [mine] = await meet(h, name); assert.equal(mine[2].waitFor, 'Khun Ploy', 'it was saved as ever, at once'); assert.ok(!open(h), 'and has taken the place of the question');
  await heard(h); assert.deepEqual(h.writes, [['event_tasks', 's', { ...back, status: 'waiting', done: false, lastEditedBy: BOSS }]]); assert.deepEqual(said(h), ['An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime, so \u201cKhun Ploy\u201d was not saved.']);
  h.answer(); assert.ok(open(h)); assert.deepEqual(plain(h.c.MarcomWait.waits('boss').map(x => x.card.id)), ['s'], 'it stands in "To approve" again'); await heard(h); assert.deepEqual([h.writes, said(h).length], [[], 1], 'once');
  h.change('s', { status: 'on-hold', lastEditedBy: BOSS }); await heard(h); assert.equal(h.writes.length, 1, 'and again, should it happen once more');
});

test('another status, a stage and the form of that moment give way as well: the card waits for its answer', async () => {
  const ways = { menu: [h => h.c.setTaskStatus('boss', 's', 'on-hold'), 'On Hold'], drop: [h => h.drop('boss', 's', 'in-progress'), 'In Progress'], form: [h => { h.c.openEdit('boss', 's'); h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['boss', 'dew']; h.field('m-notes').value = 'typed'; h.pick('m-status', 'pending'); h.c.saveTask(); }, 'Pending'] };
  for (const [way, [does, where]] of Object.entries(ways)) {
    const h = card(); await meet(h, does); assert.ok(!open(h), way); await heard(h); assert.equal(h.writes.length, 1, way); assert.deepEqual([h.writes[0][2].status, h.writes[0][2].waitWho], ['waiting', 'boss']);
    assert.deepEqual(said(h), ['An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime. The card waits for that answer, so it did not go to \u201c' + where + '\u201d.']); assert.equal(h.sheet.at(-1)[1], 'waiting', 'the Google Sheet hears of it'); h.answer(); assert.ok(open(h), way); if (way === 'form') assert.equal(h.find('s').notes, 'typed', 'nothing else of the form is lost');
  }
  const design = page('dew').put('dew', 's', 'in-progress', { topic: 'Poster', dzStatus: 'In Progress' }).draw(); await meet(design, h => h.c.setDesignStatus('dew', 's', 'Waiting for Brief'), { ...question('director', 'boss'), dzStatus: 'Review' }); await heard(design);
  assert.deepEqual([design.writes[0][0], design.writes[0][2].dzStatus, design.writes[0][2].waitWho], ['dew_tasks', 'Review', 'director']); assert.deepEqual(said(design), [], 'it was put into Waiting, and there it is: now for the Director');
});

test('a card that was ticked in that moment stays done; opened again, it asks on', async () => {
  const typed = h => { h.press(h.card('s').querySelector('.tc-wait-line')); h.type(box(h).querySelector('input'), 'Khun Ploy'); h.document.activeElement.blur(); h.press(h.card('s').querySelector('.task-check')); };
  const h = card(); const [mine] = await meet(h, typed); assert.deepEqual([mine[2].status, mine[2].waitFor], ['done', 'Khun Ploy']); await heard(h);
  assert.deepEqual(h.writes, [['event_tasks', 's', { ...back, lastEditedBy: BOSS }]]); assert.deepEqual(said(h), ['An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime, so \u201cKhun Ploy\u201d was not saved.']); assert.deepEqual(h.sheet, [], 'its status is as it was');
  h.answer(); h.wait(2000); assert.equal(h.column('s'), 'done'); h.c.toggleTaskDone('boss', 's', true); h.answer(); assert.ok(open(h));
  const plainTick = card(); await meet(plainTick, x => x.press(x.card('s').querySelector('.task-check'))); await heard(plainTick); assert.deepEqual([plainTick.writes, said(plainTick)], [[], []], 'without a name nothing was taken away');
});

test('what somebody has done knowing of the question stays; so does a canceled card, and what somebody else has done', async () => {
  const known = card('admin', 'waiting', question()); known.c.setTaskStatus('boss', 's', 'on-hold'); await known.settle(); known.answer(); await heard(known); assert.equal(known.find('s').status, 'on-hold'); assert.deepEqual(known.writes, []);
  const over = card(); await meet(over, h => h.c.setTaskStatus('boss', 's', 'canceled')); await heard(over); assert.deepEqual([over.writes, over.find('s').status], [[], 'canceled']);
  /* Their own page does it. */
  const theirs = card('admin', 'on-hold', { ...question(), status: 'on-hold' }); await heard(theirs); assert.deepEqual(theirs.writes, []);
  const dew = card('dew', 'on-hold', { ...question('boss', 'dew'), status: 'on-hold' }); await heard(dew); assert.equal(dew.writes.length, 1); assert.match(said(dew).join(), /did not go to \u201cOn Hold\u201d\.$/, 'who has asked is told as well: on another device they did not know');
});

test('what the database holds by then counts, and it is done once; when it is refused, the next answer of the lists tries again', async () => {
  for (const ahead of [{ ...back, status: 'waiting' }, { approval: { state: '' } }, null]) { const h = card(); await meet(h, name); h.ahead.s = ahead; await heard(h); assert.deepEqual([h.writes, said(h), h.errors], [[], [], []]); }
  const h = card(); await meet(h, name); h.refuse = 'unavailable'; await heard(h); assert.deepEqual([h.writes, said(h)], [[], []]); assert.match(h.errors.join(), /question was not put back/); h.refuse = false; await heard(h); assert.equal(h.writes.length, 1);
  const twice = card(); await meet(twice, name); const { db } = twice.c, run = db.runTransaction; let runs = 0; db.runTransaction = fn => { runs++; return run(fn); }; twice.hear('marcom-answer').forEach(fn => fn()); twice.wait(300); twice.hear('marcom-answer').forEach(fn => fn()); twice.wait(300); assert.equal(runs, 1); await twice.settle(); assert.equal(twice.writes.length, 1);
});

test('a name still in its field when the card is ticked is said too, once the page knows of the question', async () => {
  const h = card(); h.press(h.card('s').querySelector('.tc-wait-line')); h.type(box(h).querySelector('input'), 'Khun Ploy'); h.change('s', question()).draw(); assert.ok(box(h), 'the board stands still'); h.press(h.card('s').querySelector('.task-check')); await h.settle();
  const [[, , change]] = h.writes; assert.deepEqual([change.status, 'waitFor' in change], ['done', false]); assert.equal(said(h)[0], 'An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime, so \u201cKhun Ploy\u201d was not saved.');
  const none = card('admin', 'waiting', question()); none.press(none.card('s').querySelector('.task-check')); assert.deepEqual(said(none).filter(t => /not saved/.test(t)), []);
});

/* The form is open, the page hears of the question, and only then the form is saved. */
const SO = 'An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime';
const late = async (does, { status = 'in-progress', asked = question(), dz, more } = {}) => {
  const h = dz ? page('dew').put('dew', 's', status, { topic: 'Open Day brochure', dzStatus: dz }).draw() : card('admin', status, more), who = dz ? 'dew' : 'boss';
  h.c.openEdit(who, 's'); if (!dz) { h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['boss', 'dew']; }
  does(h); h.field('m-notes').value = 'typed'; h.change('s', asked).draw(); h.c.saveTask(); await h.settle(); const [[, , saved]] = h.writes; h.answer(); return { h, saved };
};
test('a question that came while the form was open stands, whatever was chosen there, and what is not kept is said', async () => {
  for (const [does, words, status, more] of [
    [h => h.pick('m-status', 'on-hold'), '. The card waits for that answer, so it did not go to \u201cOn Hold\u201d.'],
    [h => { h.pick('m-status', 'waiting'); h.type(h.field('m-wait'), 'Khun Ploy'); }, ', so \u201cKhun Ploy\u201d was not saved.'],
    [h => h.type(h.field('m-wait'), 'Khun Ploy'), ', so \u201cKhun Ploy\u201d was not saved.', 'waiting'],
    [h => h.pick('m-status', 'waiting'), ''], [() => {}, ''], [() => {}, '', 'waiting'], [() => {}, '', 'waiting', { waitFor: 'The printer', waitWho: '', waitSince: '2026-12-15' }]]) {
    const { h, saved } = await late(does, { status, more }), what = String(does) + status;
    assert.ok(!('approval' in saved), what); assert.deepEqual([saved.notes, saved.status, saved.done], ['typed', 'waiting', false], what); assert.ok(open(h), what); assert.deepEqual(said(h), words ? [SO + words] : [], what);
    assert.deepEqual([h.find('s').waitFor, h.find('s').waitSince], ['Boss', '2026-12-16'], what); await heard(h); assert.deepEqual(h.writes, [], 'nothing has to be put back');
  }
  /* A design has its stage. Boss has not seen the draft either, so "Approved" is no answer to the question. */
  const asks = { ...question('director', 'boss'), dzStatus: 'Review' };
  for (const [stage, where] of [['Revision Required', 'Revision Required'], ['Approved', 'Approved'], ['__on-hold', 'On Hold'], ['Waiting for Brief', '']]) {
    const { h, saved } = await late(x => x.pick('m-dz-status', stage), { dz: 'In Progress', asked: asks });
    assert.deepEqual([saved.status, saved.dzStatus, saved.notes, 'approval' in saved], ['waiting', 'Review', 'typed', false], stage); assert.ok(open(h), stage); assert.deepEqual(said(h), where ? [SO + '. The card waits for that answer, so it did not go to \u201c' + where + '\u201d.'] : [], stage);
  }
  const boss = page().put('dew', 's', 'in-progress', { topic: 'Open Day brochure', dzStatus: 'In Progress' }).draw(); boss.c.openEdit('dew', 's'); boss.pick('m-dz-status', 'Approved'); boss.change('s', { ...question(), dzStatus: 'Review' }).draw(); boss.c.saveTask(); await boss.settle(); boss.answer(); assert.ok(open(boss)); assert.match(said(boss).join(), /did not go to \u201cApproved\u201d\.$/);
});

test('finished or canceled in the form it is that, also when a question has come; and one that was there from the start is ended by the form', async () => {
  const done = await late(h => h.pick('m-status', 'done')); assert.deepEqual([done.saved.status, 'approval' in done.saved, said(done.h)], ['done', false, []]); done.h.wait(2000); done.h.c.toggleTaskDone('boss', 's', true); done.h.answer(); assert.ok(open(done.h), 'opened again, it asks on');
  const off = await late(h => h.pick('m-status', 'canceled')); assert.deepEqual([off.saved.status, off.saved.approval.state, said(off.h)], ['canceled', '', []]);
  const h = card('admin', 'waiting', question()); h.c.openEdit('boss', 's'); h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['boss', 'dew']; h.pick('m-status', 'on-hold'); h.c.saveTask(); await h.settle(); h.answer(); assert.deepEqual([h.find('s').status, h.find('s').approval.state], ['on-hold', '']); assert.deepEqual(said(h), []);
});

/* ---- 2. The first closed days ---- */
test('two windows that both make the very first change of the closed days: the days of both are there', async () => {
  const path = 'dept_settings/closed_days', h = boardPage(); h.c.openSettings(); const school = plain(h.c.MarcomDays.list());
  h.docs[path] = { days: [...school, '2027-05-03'].sort(), more: 1 }; h.field('cd-from').value = '2027-05-10'; h.c.MarcomDays.addDays(); await h.settle(); h.answer(); assert.deepEqual(plain(h.docs[path]), { days: [...school, '2027-05-03', '2027-05-10'].sort(), more: 1 });
  h.docs[path].days.push('2027-05-20'); h.c.MarcomDays.remove('2027-02-19'); await h.settle(); assert.deepEqual(h.writes[0][2].days, [...school.filter(d => d !== '2027-02-19'), '2027-05-03', '2027-05-10', '2027-05-20'].sort(), 'and nothing is lost that this page has not heard of');
});

/* ---- 3. A board that can only be read ---- */
test('in Today of a board that can only be read a row leads to its card; on the others it opens the form', () => {
  const rows = (cur, w, tasks) => {
    const h = boardPage(); for (const { status, ...more } of tasks) h.put(w, more.id, status, more);
    Object.assign(h.c, { tdy: h.c.todayStr, tmr: () => '2026-12-18', esc: h.c.escHtml, nm: h.c.memberName, fdt: h.c.fmtDate, isOwn: () => false, evs: () => [], roleFocus: () => null, taskNewCount: () => 0, __cur: cur });
    vm.runInContext(between('  function myDayTasks(', '  function renderMyDay('), h.c); return [...h.c.myDayHTML(w).matchAll(/class="myday-row[^"]*" onclick="(\w+)\('(\w+)','(\w+)'\)"/g)].map(m => m.slice(1).join(' '));
  };
  const due = [{ id: 'a', topic: 'A', status: 'pending', dueDate: '2026-12-10' }, { id: 'b', topic: 'B', status: 'pending', dueDate: today }], next = [{ id: 'n', topic: 'N', status: 'pending', dueDate: '2026-12-30' }], dew = { role: 'member', workspace: 'dew' }, boss = { role: 'admin' };
  for (const [cur, w, does] of [[dew, 'o', 'showTask'], [dew, 'dew', 'openEdit'], [boss, 'o', 'openEdit'], [undefined, 'o', 'openEdit']]) { assert.deepEqual(rows(cur, w, due), [does + ' ' + w + ' a', does + ' ' + w + ' b']); assert.deepEqual(rows(cur, w, next), [does + ' ' + w + ' n']); }
});

/* ---- 4. The copy of a design ---- */
test('the copy of a design that is finished or canceled is a new job, and one on hold stays on hold', () => {
  const copy = (status, dzStatus) => { const h = boardPage({ open: 'dew' }).put('dew', 'd', status, { dzType: 'Poster', dzStatus, waitFor: 'Khun Miki', waitSince: '2026-12-10' }).draw(); h.c.duplicateTask('dew', 'd'); const stage = h.field('m-dz-status').value; h.c.saveTask(); const made = h.writes.at(-1)[2]; return [stage, made.status, made.dzStatus, made.waitFor]; };
  for (const status of ['done', 'canceled']) for (const stage of ['Waiting for Brief', 'Delivered', 'Review', '']) assert.deepEqual(copy(status, stage), ['Brief Received', 'pending', 'Brief Received', undefined], status + ' ' + stage);
  assert.deepEqual(copy('on-hold', 'Waiting for Brief').slice(0, 2), ['__on-hold', 'on-hold']); assert.deepEqual(copy('waiting', 'Waiting for Brief'), ['Waiting for Brief', 'waiting', 'Waiting for Brief', 'Khun Miki']);
});

/* ---- 5. Who gets no "Khun" ---- */
test('no Khun before an office that stands alone, nor before a principal or a sister', () => {
  const dear = who => { const h = boardPage().put('boss', 'w', 'waiting', { waitFor: who, waitSince: '2026-12-10' }).draw(); h.c.MarcomWait.remind('boss', 'w'); return h.field('remind-text').value.split('\n')[0]; };
  for (const who of ['Office', 'School', 'Studio', 'Support', 'Principal Lee', 'Director Somchai', 'Sister Agnes', 'Father John']) assert.equal(dear(who), 'Dear ' + who + ',');
  for (const who of ['Print', 'Team', 'Officer', 'Sisterine', 'Shopa']) assert.equal(dear(who), 'Dear Khun ' + who + ',', 'a nickname');
});

/* ---- 6. The steps in the form, when somebody else goes on with them ---- */
const step = (text, place, by) => ({ text, place, done: !!by, ...(by ? { by, on: today } : {}) }), three = () => ({ a: step('Brief', 1, 'boss'), b: step('Print', 2), c: step('Hang up', 3) });
const list = h => h.field('ck-rows').children, field = (h, i) => list(h)[i].querySelector('.ck-text');
const edit = (more = {}) => { const h = boardPage().put('boss', 'x', 'in-progress', { checks: three(), ...more }).draw(); h.c.openEdit('boss', 'x'); return h; };
const checks = change => Object.fromEntries(Object.entries(change).filter(([key]) => /^checks/.test(key)));
const store = async h => { h.c.saveTask(); await h.settle(); assert.equal(h.writes.length, 1, 'the card and its steps go in one'); return h.writes[0][2]; };

test('an open form does not take off a step that a teammate has just given other words, though this page has not heard of it', async () => {
  const h = edit(); h.press(list(h)[1].querySelector('.ck-del')); h.field('m-notes').value = 'typed'; h.ahead.x = { checks: { ...three(), b: step('Print 200 copies', 2) } }; const out = await store(h); assert.deepEqual(checks(out), {}); assert.equal(out.notes, 'typed');
  const gone = edit(); gone.press(list(gone)[1].querySelector('.ck-tick')); gone.ahead.x = { checks: { a: three().a, c: three().c } }; assert.deepEqual(checks(await store(gone)), {}, 'nor does a tick bring back one that was taken off');
  const words = edit(); words.type(field(words, 1), 'Print twice'); words.ahead.x = { checks: { ...three(), b: { ...three().b, done: true, by: 'dew', on: today } } }; assert.deepEqual(checks(await store(words)), { 'checks.b.text': 'Print twice' }, 'and Dew\'s tick stays');
});

test('a form whose steps nobody touched is saved as ever, at once; a card that has gone is said, with the steps to open again', async () => {
  const h = edit(); h.field('m-notes').value = 'typed'; h.c.saveTask(); assert.equal(h.writes.length, 1); assert.deepEqual(checks(h.writes[0][2]), {}); const slip = edit(), tick = list(slip)[1].querySelector('.ck-tick'); slip.press(tick); slip.press(tick); slip.c.saveTask(); assert.equal(slip.writes.length, 1, 'a slip that was taken back is no change');
  const none = edit(); none.type(field(none, 1), 'Print twice'); none.c.closeModal = () => {}; none.ahead.x = null; none.c.saveTask(); await none.settle(); assert.deepEqual(none.writes, []); assert.match(said(none).at(-1), /deleted this card in the meantime/);
});

test('with a question on the card both are looked at in the same moment', async () => {
  const h = edit({ status: 'waiting', ...question('director', 'boss'), checks: three() }); h.type(field(h, 1), 'Print twice'); const out = await store(h); assert.deepEqual(checks(out), { 'checks.b.text': 'Print twice' }); assert.equal(out.status, 'waiting'); assert.ok(!('approval' in out));
  const late = edit({ status: 'waiting', ...question('director', 'boss'), checks: three() }); late.type(field(late, 1), 'Print twice'); late.ahead.x = { approval: { state: 'approved', of: 'director', by: 'boss', round: 1, at: today }, status: 'in-progress' };
  const kept = await store(late); assert.deepEqual([checks(kept), 'status' in kept, 'waitWho' in kept], [{ 'checks.b.text': 'Print twice' }, false, false], 'an answer that came meanwhile stays');
});

/* ---- 7. One long line that is pasted ---- */
const paste = (h, el, text) => { let stopped = false; h.run(el, 'onpaste', { target: el, clipboardData: { getData: () => text }, preventDefault() { stopped = true; } }); return stopped; };
test('one line that would go over 160 letters is said and not cut off; what fits is left to the browser', () => {
  const h = edit(), long = 'x'.repeat(156), full = 'A step has 160 letters at most, so nothing was added. This line is longer: \u201cPrint' + 'x'.repeat(35) + '...\u201d'; field(h, 1).setSelectionRange(5, 5);
  assert.ok(paste(h, field(h, 1), long)); assert.equal(field(h, 1).value, 'Print'); assert.deepEqual(said(h), [full]); assert.ok(!paste(h, field(h, 1), long.slice(1)), 'exactly 160: the browser puts it in'); assert.equal(said(h).length, 1);
  /* Only the blanks are too many: it goes in without them, where the cursor is. */
  field(h, 1).setSelectionRange(0, 0); assert.ok(paste(h, field(h, 1), 'Order' + ' '.repeat(160))); assert.equal(field(h, 1).value, 'Order Print'); assert.equal(field(h, 1).selectionStart, 6); assert.equal(said(h).length, 1); assert.deepEqual(plain(h.c.MarcomChecks.inForm().map(s => s.text)), ['Brief', 'Order Print', 'Hang up'], 'and it is what will be saved');
  const on = boardPage().put('boss', 'x', 'in-progress', { checks: three() }).draw(); on.press(on.card('x').querySelector('.tc-checks-head')); const adder = on.card('x').querySelector('.tc-step-add input'); on.type(adder, 'Print'); assert.ok(paste(on, adder, long)); assert.deepEqual([adder.value, said(on), on.writes], ['Print', [full], []]); assert.ok(!paste(on, adder, 'twice'));
});

/* ---- 8. The ready-made lists ---- */
const LISTS = 'sop_templates/lists', kept = () => ({ design: { name: 'Design', place: 1, steps: ['Brief', 'Print,hang'] }, event: { name: 'Event', place: 2, steps: ['Venue'] } });
const templates = () => boardPage({ templates: true, docs: { [LISTS]: { lists: kept() } } }), isOpen = h => h.field('list-modal').classList.contains('open');
const pick = (h, name) => h.press(h.field('sop-boss-lists').querySelectorAll('button').find(b => h.text(b).startsWith(name)));
const write = (h, name, steps) => h.type(h.field('list-name'), name).type(h.field('list-steps'), steps), save = h => h.press(h.field('list-save')).settle(), inside = h => [h.field('list-name').value, h.field('list-steps').value];
const theirs = (h, more) => { h.docs[LISTS] = { lists: { ...kept(), ...more } }; }; /* saved by somebody else; this page has not heard of it */
const TAKEN = '"Shoot" is not saved yet: There is already a checklist with this name.';

test('two lists never get the same name, also when the other one was made a moment ago', async () => {
  for (const from of ['New', 'Event']) {
    const h = templates(); pick(h, from); write(h, 'Shoot', 'Mine'); theirs(h, { s: { name: 'SHOOT', place: 3, steps: ['Theirs'] } }); await save(h); assert.deepEqual([h.writes, said(h)], [[], [TAKEN]]);
    assert.equal(h.toasts[0].actionLabel, 'Open again'); h.toasts[0].action(); h.wait(0); assert.ok(isOpen(h)); assert.deepEqual(inside(h), ['Shoot', 'Mine']); write(h, 'Shoot 2', 'Mine'); await save(h); const change = Object.entries(h.writes[0][2]); assert.equal(change.length, 1); assert.equal(change[0][1].name, 'Shoot 2'); if (from === 'Event') assert.equal(change[0][0], 'lists.event');
  }
  const same = templates(); pick(same, 'Event'); write(same, 'Event', 'Hall'); theirs(same, { s: { name: 'event', place: 3, steps: ['Theirs'] } }); await save(same); assert.deepEqual([said(same), same.writes[0][2]['lists.event'].steps], [[], ['Hall']], 'one that keeps its name is not held up by it');
  const renamed = templates(); pick(renamed, 'Event'); write(renamed, 'Event', 'Hall'); theirs(renamed, { event: { name: 'Events', place: 2, steps: ['Venue'] }, s: { name: 'Event', place: 3, steps: ['x'] } }); await save(renamed); assert.equal(renamed.writes[0][2]['lists.event'].name, 'Events', 'nor one that somebody has given another name');
});

test('what is opened again is still compared with the list that its author had seen', async () => {
  const h = templates(); pick(h, 'Event'); write(h, 'Event', 'Mine'); h.refuse = 'unavailable'; await save(h); h.refuse = false; h.doc(LISTS, { 'lists.event.steps': ['Venue', 'Theirs'] }); h.toasts.at(-1).action(); h.wait(0); assert.deepEqual(inside(h), ['Event', 'Mine']); await save(h);
  assert.deepEqual(h.writes, []); assert.match(h.text(h.field('uxp-modal-body')), /somebody else has saved it as "Event", with these steps: Venue, Theirs\./);
  /* "Keep theirs" has been answered, so that one has been seen: opened again after that, it is saved. */
  h.press(h.field('uxp-modal-foot').querySelector('.btn-ghost')); await h.settle(); h.dirty = 0; h.toasts.at(-1).action(); h.wait(0); assert.deepEqual(inside(h), ['Event', 'Mine']); await save(h); assert.deepEqual(h.writes[0][2]['lists.event'].steps, ['Mine']);
  /* One that nobody has touched since is saved without a question. */
  const calm = templates(); pick(calm, 'Event'); write(calm, 'Event', 'Mine'); calm.refuse = 'unavailable'; await save(calm); calm.refuse = false; calm.toasts.at(-1).action(); calm.wait(0); await save(calm); assert.deepEqual(calm.writes[0][2]['lists.event'].steps, ['Mine']);
});

test('a comma that becomes a new line is a change', async () => {
  const h = templates(); pick(h, 'Design'); write(h, 'Design', 'Brief\nPrint\nhang'); await save(h); assert.deepEqual(h.writes[0][2]['lists.design'].steps, ['Brief', 'Print', 'hang']);
});
