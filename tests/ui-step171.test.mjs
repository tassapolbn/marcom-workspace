/* Step 171: what the closing looks at the first three tools have found, "Waiting for whom", the checklists and the approval. Most
   of it is about two people who work on the same thing in the same moment. The app's own boards, form and scripts run on a small
   page (board-page.mjs, director-app.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, plain } from './board-page.mjs';
import { app, settle } from './director-app.mjs';

const today = '2026-12-17', BOSS = 'admin@example.test', DEW = 'dew@example.test';
const said = h => h.toasts.map(t => t.text);
const heard = async h => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); await h.settle(); };
const box = (h, id = 's') => h.card(id).querySelector('.tc-ask'), line = (h, id = 's') => (h.text(h.card(id).querySelector('.tc-wait')) || '').replace(/\u00a0/g, ' ');

/* ---- 1. An approval is asked for while the same card is changed on a page that has not heard of it yet ---- */
const question = (of = 'boss', by = 'dew') => ({ approval: { state: 'asked', of, by, on: '2026-12-16', round: 1, log: [{ did: 'asked', by, on: '2026-12-16', round: 1, of, key: 'k1' }], was: { status: 'in-progress', dzStatus: '' } },
  status: 'waiting', waitFor: of === 'boss' ? 'Boss' : 'The Director', waitWho: of, waitSince: '2026-12-16', lastEditedBy: DEW });
/* Every change says who made it, as in the app. */
const page = (role = 'admin', open = role === 'admin' ? 'boss' : role) => { const h = boardPage({ role, open }); h.sheet = []; h.c.stampEdit = () => ({ lastEditedBy: h.c.meEmail() }); h.c.sheetSyncEdit = (who, id, before, after) => h.sheet.push([before.status, after.status]); return h; };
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

test('a name that was typed and another status chosen in that moment: both are said', async () => {
  const h = card(), [mine] = await meet(h, x => { x.press(x.card('s').querySelector('.tc-wait-line')); x.type(box(x).querySelector('input'), 'Khun Ploy'); x.c.setTaskStatus('boss', 's', 'on-hold'); }); assert.deepEqual([mine[2].status, mine[2].waitFor], ['on-hold', 'Khun Ploy'], 'it went along');
  await heard(h); assert.equal(h.writes[0][2].status, 'waiting'); assert.deepEqual(said(h), ['An approval has been asked for on \u201cOpen Day brochure\u201d in the meantime. The card waits for that answer, so it did not go to \u201cOn Hold\u201d, and \u201cKhun Ploy\u201d was not saved.']);
  /* One of us, by the name that we use. */
  const us = card(); await meet(us, x => { x.press(x.card('s').querySelector('.tc-wait-line')); x.type(box(x).querySelector('input'), 'eye'); x.c.setTaskStatus('boss', 's', 'on-hold'); }); await heard(us); assert.match(said(us).join(), /, and \u201cEye\u201d was not saved\.$/);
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

/* Dew has asked and taken it back while the form was open: the card is as it was. */
const LOG = [...question().approval.log, { did: 'back', by: 'dew', on: '2026-12-16', round: 1 }], tookBack = { approval: { ...question().approval, state: '', log: LOG }, lastEditedBy: DEW };
const waits = { waitFor: 'The printer', waitWho: '', waitSince: '2026-12-15' };
test('a name or a day typed in the form is saved when the question is not there any more, and said when it stands', async () => {
  const typed = async (does, asked, more = waits) => { const { h, saved } = await late(does, { status: 'waiting', asked, more }); return [saved.waitFor, saved.waitSince, said(h)]; };
  const ploy = h => h.type(h.field('m-wait'), 'Khun Ploy'), day = h => h.pick('m-wait-since', '2026-12-10');
  assert.deepEqual(await typed(ploy, tookBack), ['Khun Ploy', today, []]); assert.deepEqual(await typed(day, tookBack), ['The printer', '2026-12-10', []]); assert.deepEqual(await typed(h => h.type(h.field('m-wait'), ''), tookBack), ['', '2026-12-15', []], 'a name that was taken out');
  assert.deepEqual(await typed(() => {}, { ...tookBack, waitFor: 'The framer' }), ['The framer', '2026-12-15', []], 'what nobody has touched here is as it stands on the card');
  const not = words => ['Boss', '2026-12-16', words ? [SO + ', so \u201c' + words + '\u201d was not saved.'] : []], both = name => h => { h.type(h.field('m-wait'), name); day(h); };
  assert.deepEqual(await typed(day, question()), not('since 10 Dec')); assert.deepEqual(await typed(both('Khun Ploy'), question()), not('Khun Ploy since 10 Dec')); assert.deepEqual(await typed(both(''), question()), not('since 10 Dec'), 'the name was taken out'); assert.deepEqual(await typed(h => h.pick('m-wait-since', ''), question()), not(''), 'no day has no words');
  assert.deepEqual(await typed(both('Khun Ploy'), tookBack), ['Khun Ploy', '2026-12-10', []]); assert.deepEqual(await typed(both(''), tookBack), ['', '2026-12-10', []]);
  /* Asked and approved meanwhile: who types a name there has the card wait for that one. An answered question had its day, and that is over. */
  const yes = { approval: { ...question().approval, state: 'approved', at: today, log: [...question().approval.log, { did: 'approved', by: 'boss', on: today, round: 1 }] }, status: 'in-progress' };
  const on = await late(ploy, { status: 'waiting', asked: yes, more: waits }); assert.deepEqual([on.saved.status, on.saved.waitFor, 'approval' in on.saved, said(on.h)], ['waiting', 'Khun Ploy', false, []]);
  const over = await late(day, { status: 'waiting', asked: yes, more: question() }); assert.deepEqual([over.saved.status, over.saved.waitSince], ['in-progress', '2026-12-16']);
  /* A new round of the same question was not seen either. Without one the day that was set is saved. */
  const same = await late(day, { status: 'waiting', asked: {}, more: question() }); assert.deepEqual([same.saved.waitSince, same.saved.status, open(same.h)], ['2026-12-10', 'waiting', true]);
});

/* A board stands still while one of its menus is open or a card is in the hand. Then a question may be on the card that is not on
   the screen: the first one, or another one than that which is seen there. */
const draft = (round, key, more) => ({ ...question(), ...more, approval: { ...question().approval, round, log: [...(round > 1 ? LOG : []), { did: 'asked', by: 'dew', on: today, round, of: 'boss', key }] } });
const menu = (h, who, dz) => h.card('s', who).querySelector(dz ? '.tcard-sel-dz' : '.tcard-sel'), choose = async (h, at, value) => { at.value = value; at.dispatchEvent(new h.c.Event('change')); await h.settle(); return h; };
const ON = (where, name) => SO + '. The card waits for that answer, so it did not go to \u201c' + where + '\u201d' + (name ? ', and \u201c' + name + '\u201d was not saved.' : '.');
test('a menu that stood open while another draft was sent does not answer that one; the next press does', async () => {
  for (const [stage, state, did = state] of [['Approved', 'approved'], ['Revision Required', 'changes'], ['In Progress', '', 'left']]) {
    const h = page('admin', 'dew').put('dew', 's', 'waiting', { topic: 'Open Day brochure', ...draft(1, 'k1', { dzStatus: 'Review' }) }).draw(), at = menu(h, 'dew', true); at.focus(); h.change('s', draft(2, 'k2', { dzStatus: 'Review' })).draw(); assert.ok(at.isConnected, 'the board stands still');
    await choose(h, at, stage); assert.deepEqual([h.writes, said(h)], [[], [ON(stage)]], stage); assert.ok(open(h)); assert.equal(at.value, 'Review', 'and the menu says so again');
    at.blur(); h.wait(200); assert.equal(h.card('s', 'dew').querySelector('.tc-appr').dataset.question, '2.3.k2'); await choose(h, menu(h, 'dew', true), stage); h.answer(); const { approval } = h.find('s'), last = approval.log.at(-1); assert.deepEqual([approval.state, last.did, last.round], [state, did, 2], stage); assert.equal(said(h).filter(t => /in the meantime/.test(t)).length, 1, 'once');
  }
});

test('nor does a menu, a card in the hand or the sheet of a phone end a question that has just come, but for Done and Canceled', async () => {
  const ways = {
    menu: async (h, status) => { const at = menu(h); at.focus(); h.change('s', question()).draw(); assert.ok(at.isConnected); await choose(h, at, status); },
    hand: async (h, status) => { const at = h.card('s'); h.c.taskDragStart({ currentTarget: at, dataTransfer: { setData() {} } }, 'boss', 's'); h.change('s', question()).draw(); assert.ok(at.isConnected); h.c.taskColDrop({ preventDefault() {}, currentTarget: null }, 'boss', status); h.c.taskDragEnd({ currentTarget: at }); await h.settle(); },
    /* The sheet keeps the menu of the card as it was when it opened; the board under it goes on. */
    sheet: async (h, status) => { const at = h.card('s').querySelector('.tc-quick-sel'); h.change('s', question()).draw(); assert.ok(!at.isConnected); await choose(h, at, status); } };
  for (const [way, does] of Object.entries(ways)) for (const [status, where] of [['on-hold', 'On Hold'], ['pending', 'Pending'], ['waiting'], ['done'], ['canceled']]) {
    const h = card('admin', 'in-progress'); await does(h, status); if (way === 'hand' && status === 'waiting') assert.ok(open(h)); assert.deepEqual(said(h).filter(t => /approval/.test(t)), where ? [ON(where)] : [], way + ' ' + status); if (where) assert.deepEqual(h.writes, []); h.answer(); assert.equal(h.find('s').status, where ? 'waiting' : status, way);
    assert.equal(h.find('s').approval.state, status === 'canceled' ? '' : 'asked', way + ' ' + status);
  }
  /* What is seen is meant. */
  const known = card('admin', 'waiting', question()); await choose(known, menu(known), 'on-hold'); known.answer(); assert.deepEqual([known.find('s').status, known.find('s').approval.state, said(known)], ['on-hold', '', ['Went on without an answer: Open Day brochure']]);
  const other = card('admin', 'in-progress', { approval: { ...question().approval, state: 'approved', at: today } }); await choose(other, menu(other), 'on-hold'); other.answer(); assert.deepEqual([other.find('s').status, said(other)], ['on-hold', []], 'a card that asks nothing');
});

test('a name that stood typed on that card is said as well, and its field closes', async () => {
  const h = card(); h.press(h.card('s').querySelector('.tc-wait-line')); h.type(box(h).querySelector('input'), 'Khun Ploy'); const at = menu(h); at.focus(); h.change('s', question()).draw(); await choose(h, at, 'on-hold'); assert.deepEqual([h.writes, said(h)], [[], [ON('On Hold', 'Khun Ploy')]]); h.wait(200); assert.ok(!box(h)); assert.ok(open(h));
  /* Said once, and not again with the next press, which counts. */
  await choose(h, menu(h), 'on-hold'); assert.deepEqual(said(h).slice(1), ['Went on without an answer: Open Day brochure']);
});

/* ---- 1b. The words of a question from the first version, which stand on the approval only ---- */
test('what was said with a question from before this version stays to be read after the next round', async () => {
  const link = 'https://drive.example/draft', old = { did: 'asked', by: 'dew', on: '2026-12-16', round: 1, of: 'boss' }, first = { ...question(), approval: { ...question().approval, link, say: 'The cover only', log: [old] } };
  const mark = h => h.card('s').querySelector('.tc-appr').dataset.question, moves = { changes: h => h.c.MarcomApproval.change('boss', 's', 'A larger logo', mark(h)), approved: h => h.c.MarcomApproval.approve('boss', 's', mark(h)), back: h => h.c.MarcomApproval.back('boss', 's'), left: h => h.c.setTaskStatus('boss', 's', 'on-hold') };
  for (const [what, does] of Object.entries(moves)) {
    const h = card('admin', 'waiting', first); assert.equal(mark(h), '1.1', 'its mark is the same as ever'); await does(h); await h.settle(); h.answer(); const { log } = h.find('s').approval; assert.deepEqual(plain(log[0]), { ...old, link, say: 'The cover only' }, what); assert.deepEqual([log.length, log[1].did], [2, what]);
    /* Dew asks again, with other words. */
    h.c.__cur = { role: 'member', workspace: 'dew', email: DEW }; h.change('s', { status: 'in-progress' }).draw(); await h.c.MarcomApproval.ask('dew', 's', 'boss', 'https://drive.example/second', 'Now with the back page'); h.answer(); const words = h.text(h.card('s').querySelector('.ap-said')); assert.match(words, /round 1: The cover only ?Draft of round 1/, what); assert.ok(h.card('s').querySelector('.ap-said').querySelectorAll('a').some(a => a.getAttribute('href') === link));
  }
  /* Answered before this version came, and asked anew with it; and a round that was asked twice: the words are those of the last time. */
  const done = page('dew').share('s', 'in-progress', ['boss', 'dew'], { topic: 'Open Day brochure', approval: { ...first.approval, state: 'changes', at: '2026-12-16', note: 'A larger logo', log: [old, { did: 'changes', by: 'boss', on: '2026-12-16', round: 1, note: 'A larger logo' }] } }).draw();
  await done.c.MarcomApproval.ask('dew', 's', 'boss', '', ''); done.answer(); assert.deepEqual(plain(done.find('s').approval.log.map(l => [l.did, l.say, l.link])), [['asked', 'The cover only', link], ['changes', undefined, undefined], ['asked', undefined, undefined]].map(l => plain(l)));
  const twice = card('admin', 'waiting', { ...first, approval: { ...first.approval, log: [old, { did: 'back', by: 'dew', on: '2026-12-16', round: 1 }, old] } }); await moves.approved(twice); twice.answer(); assert.deepEqual(plain(twice.find('s').approval.log.map(l => l.say || '')), ['', '', 'The cover only', '']);
  const now = card('admin', 'waiting', question()); await moves.changes(now); now.answer(); assert.deepEqual(plain(now.find('s').approval.log[0]), question().approval.log[0], 'one from now has its own already');
});

/* ---- 1c. A request of the Director about a card that nobody has been given yet ---- */
test('such a request is read and closed on the bell, and one press leads to the card', async () => {
  const note = { status: 'new', sentence: 'Please prioritise this task', note: 'Before Friday', from: 'Khun Miki', taskKey: 'event_tasks/s', taskColl: 'event_tasks', taskId: 's', taskTopic: 'Banner', owners: [], createdAtIso: '2026-12-16T19:00:00.000Z' };
  const h = app('admin', { n1: note }).share('s', 'pending', []).draw(), went = []; h.c.uxpBellGo = (...to) => went.push(to); h.hearNotes(); const [item] = plain(h.c.dirqItems()); assert.equal(item.t, 'Please prioritise this task (nobody has this card yet)');
  const row = h.document.createElement('div'); row.innerHTML = item.html; assert.equal(h.text(row.querySelector('.dirq-note')), 'Before Friday'); const [closes, leads] = row.querySelectorAll('button'); assert.deepEqual([closes, leads].map(h.text), ['Mark as handled', 'Show the card']); h.press(leads); assert.deepEqual(went, [['', 's']]); h.press(closes); await settle(h); h.answer(); assert.equal(h.docs['director_notes/n1'].status, 'done');
  /* Once somebody has it, the bell leads to their board; finished long ago, it says that. */
  h.docs['director_notes/n1'].status = 'new'; h.hearNotes(); h.change('s', { assignees: ['o'] }); const [there] = plain(h.c.dirqItems()); assert.deepEqual([there.t, there.go, there.id, 'html' in there], ['Please prioritise this task', 'o', 's', false]);
  const buttons = () => { const at = h.document.createElement('div'), [it] = h.c.dirqItems(); at.innerHTML = it.html; return [it.t.replace(/^.*\((.*)\)$/, '$1'), ...at.querySelectorAll('button').map(h.text)]; };
  h.change('s', { assignees: [], status: 'done', done: true, doneOn: '2026-12-01' }); assert.deepEqual(buttons(), ['the card is finished', 'Mark as handled', 'Show the card']); h.c.eventTasks.length = 0; assert.deepEqual(buttons(), ['the card is not there any more', 'Mark as handled'], 'there is nothing to show');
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

const TWICE = (theirs, mine) => 'Somebody else has changed a step to \u201c' + theirs + '\u201d in the meantime, so your words for it are not saved: \u201c' + mine + '\u201d.';
const twice = () => { const h = edit(); h.type(field(h, 1), 'Print twice'); h.ahead.x = { checks: { ...three(), b: step('Print 200 copies', 2) } }; return h; };
test('when two have given the same step other words, those on the card stay; the others are said, and can still be saved', async () => {
  const h = twice(); h.press(list(h)[1].querySelector('.ck-tick')); h.field('m-notes').value = 'typed'; const out = await store(h); assert.deepEqual(checks(out), { 'checks.b.done': true, 'checks.b.by': 'boss', 'checks.b.on': today }, 'all else of it is saved'); assert.equal(out.notes, 'typed'); assert.deepEqual(said(h), [TWICE('Print 200 copies', 'Print twice')]);
  h.answer(); h.change('x', h.ahead.x); h.ahead = {}; assert.equal(h.toasts[0].actionLabel, 'Save mine'); h.refuse = 'unavailable'; h.toasts[0].action(); await h.settle(); assert.match(said(h)[1], /^Could not save the step \u201cPrint twice\u201d/); assert.equal(h.toasts[1].actionLabel, 'Try again'); h.refuse = false; h.toasts[1].action(); await h.settle(); assert.deepEqual(h.writes, [['boss_tasks', 'x', { 'checks.b.text': 'Print twice' }]]);
  const gone = twice(); await store(gone); gone.answer(); gone.change('x', { checks: { a: three().a } }); gone.ahead = {}; gone.toasts[0].action(); await gone.settle(); assert.deepEqual([gone.writes, said(gone).at(-1)], [[], 'This step is not there any more.']); for (const away of [() => { gone.ahead.x = null; }, () => { gone.own.boss.length = 0; }]) { away(); gone.toasts[0].action(); await gone.settle(); } assert.deepEqual([gone.writes, said(gone).length, said(gone).at(-1)], [[], 4, 'This step is not there any more.'], 'nor is its card');
  /* Other words once more before that press, or while its answer is lost: those are said, and nothing is written over them. */
  const more = twice(); await store(more); more.answer(); const b = text => ({ checks: { ...three(), b: step(text, 2) } }); more.ahead.x = b('Print 250 copies'); more.toasts[0].action(); await more.settle(); assert.deepEqual([more.writes, said(more).at(-1)], [[], TWICE('Print 250 copies', 'Print twice')]);
  more.lose(x => { x.answer(); x.ahead.x = b('Print 300 copies'); }); more.toasts.at(-1).action(); await settle(more); assert.deepEqual([more.writes, said(more).at(-1)], [[], TWICE('Print 300 copies', 'Print twice')]); more.ahead.x = b('Print twice'); const so = said(more).length; more.toasts.at(-1).action(); await more.settle(); assert.deepEqual([more.writes, said(more).length], [[], so], 'somebody has typed the same');
  const same = edit(); same.type(field(same, 1), 'Print twice'); same.ahead.x = { checks: { ...three(), b: step('Print twice', 2, 'dew') } }; await store(same); assert.deepEqual(said(same), [], 'the same words are no quarrel');
});

test('a saving whose answer was lost does not take back what a teammate has made of it since', async () => {
  const then = change => h => { h.answer(); h.change('x', change); };
  const h = edit(); h.type(field(h, 1), 'Print twice'); h.lose(then({ 'checks.b.text': 'Print 200 copies' })); h.c.saveTask(); await settle(h); h.answer(); assert.equal(h.find('x').checks.b.text, 'Print 200 copies'); assert.deepEqual(said(h), [TWICE('Print 200 copies', 'Print twice')]);
  /* A new step has its name from here, so it is known again. */
  const added = edit(); added.press(added.field('ck-more')); added.type(field(added, 3), 'Laminate'); const { step: id } = list(added)[3].dataset; added.lose(then({ ['checks.' + id + '.text']: 'Laminate both sides', ['checks.' + id + '.done']: true, ['checks.' + id + '.by']: 'dew' })); added.c.saveTask(); await settle(added); added.answer();
  const { text, done, by } = added.find('x').checks[id]; assert.deepEqual([text, done, by], ['Laminate both sides', true, 'dew']); assert.deepEqual(said(added), [TWICE('Laminate both sides', 'Laminate')]);
  const ticked = edit(); ticked.press(ticked.field('ck-more')); ticked.type(field(ticked, 3), 'Laminate'); const key = list(ticked)[3].dataset.step; ticked.lose(then({ ['checks.' + key + '.done']: true })); ticked.c.saveTask(); await settle(ticked); ticked.answer(); assert.equal(ticked.find('x').checks[key].done, true); assert.deepEqual(said(ticked), []);
});

test('a card that goes to another list with its steps keeps to the same', async () => {
  const h = twice(); h.type(field(h, 2), 'Hang up in the hall'); h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['boss', 'dew']; h.c.saveTask(); await settle(h); const made = h.writes.find(w => w[0] === 'event_tasks'); assert.deepEqual(Object.values(made[2].checks).map(s => s.text), ['Brief', 'Print 200 copies', 'Hang up in the hall']); assert.deepEqual(said(h), ['Moved to the shared Event Board', TWICE('Print 200 copies', 'Print twice')]);
  h.c.eventTasks.push({ __src: 'event', id: made[1], ...made[2] }); h.writes.length = 0; h.toasts[1].action(); await h.settle(); assert.deepEqual(h.writes.map(w => w.slice(0, 2)), [['event_tasks', made[1]]]);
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

test('a deleted list does not come back beside another one that has its name by now; with a new name it is the same list as before', async () => {
  const h = templates(); pick(h, 'Event'); h.c.uiConfirm = () => Promise.resolve(true); h.press(h.field('list-del')); await settle(h); h.answer(); h.writes.length = 0; assert.equal(said(h).at(-1), 'Checklist deleted'); h.docs[LISTS] = { lists: { design: { name: 'EVENT', place: 1, steps: ['Brief'] } } }; h.toasts.at(-1).undo(); await settle(h);
  assert.deepEqual([h.writes, said(h).at(-1), h.errors], [[], '"Event" is not back yet: There is already a checklist with this name.', []]); assert.equal(h.toasts.at(-1).actionLabel, 'Open again'); h.toasts.at(-1).action(); h.wait(0); assert.deepEqual([isOpen(h), ...inside(h)], [true, 'Event', 'Venue']); assert.equal(h.field('list-del').hidden, true);
  write(h, 'Event, big', 'Venue'); await save(h); assert.deepEqual(h.writes, [['sop_templates', 'lists', { 'lists.event': { name: 'Event, big', place: 2, steps: ['Venue'] } }]], 'so the templates that bring it along still do');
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
