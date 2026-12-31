/* Step 137: what an approval is. The app's own boards, menus and form run here with the rules of approval.js on a
   small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, html, plain } from './board-page.mjs';

const today = '2026-12-17', link = 'https://drive.example/draft';
/* A page of whoever has signed in, with their tab open. The Google Sheet and the request are listened to. */
const page = (role = 'admin', open = role === 'admin' ? 'boss' : role) => {
  const h = boardPage({ role, open });
  h.sheet = []; h.mirror = [];
  h.c.sheetSyncEdit = (who, id, before, after) => h.sheet.push({ who, id, before: plain(before), after: plain(after) });
  h.c.rcMirrorStatus = (id, status) => h.mirror.push([id, status]);
  return h;
};
/* Somebody else is at the page now. */
const as = (h, role) => { h.c.__cur = { role: role === 'boss' ? 'admin' : 'member', workspace: role === 'boss' ? '' : role }; return h; };
const move = async (h, does, ...given) => { const done = await h.c.MarcomApproval[does](...given); h.answer(); return done; };
const said = h => h.toasts.map(t => t.text);
const open = (h, id = 'a') => h.c.MarcomApproval.isOpen(h.find(id));
const log = (h, id = 'a') => h.find(id).approval.log.map(l => l.did + ' ' + l.by + ' ' + l.round);
/* A card on Dew's board that asks Boss, as Dew left it. */
const asking = async (more = {}, who = 'dew', of = 'boss', role = who) => {
  const h = page(role); h.put(who, 'a', 'in-progress', { topic: 'Open Day brochure', ...(who === 'dew' ? { dzStatus: 'In Progress', dzRevisions: 1 } : {}), ...more }).draw();
  assert.ok(await move(h, 'ask', who, 'a', of, link, 'The cover only')); h.toasts.length = h.sheet.length = h.mirror.length = 0; return h;
};
const bare = card => { const { newFor, ...rest } = plain(card); return rest; };

/* ---- Ask ---- */
const boards = [['dew', 'boss', 'Boss', 'Review'], ['dew', 'director', 'The Director', 'Review'], ['o', 'boss', 'Boss', undefined], ['junior', 'director', 'The Director', undefined], ['boss', 'director', 'The Director', undefined]];
test('a question can be asked from every open status: the card waits for who is asked, a design stands at Review, and what came with it is kept', async () => {
  for (const [who, of, name, stage] of boards) for (const status of ['pending', 'in-progress', 'waiting', 'on-hold']) {
    const h = page(who === 'boss' ? 'admin' : who).put(who, 'a', status, { waitFor: 'The printer', waitWho: '', waitSince: '2026-12-10', requestId: 'r1' }).draw(), what = who + ' asks ' + of + ' from ' + status;
    assert.equal(await h.c.MarcomApproval.ask(who, 'a', of, ' ' + link + ' ', ' The cover only '), true, what);
    assert.equal(h.writes.length, 1); const [list, id, saved] = h.writes[0];
    assert.deepEqual([list, id, saved.status, saved.done, saved.waitFor, saved.waitWho, saved.waitSince, saved.dzStatus], [who + '_tasks', 'a', 'waiting', false, name, of, today, stage], what);
    const { last, was, log: lines, ...a } = saved.approval;
    assert.deepEqual(a, { state: 'asked', of, by: who, on: today, round: 1, link, say: 'The cover only' });
    assert.deepEqual(was, { status, dzStatus: '', waitFor: 'The printer', waitWho: '', waitSince: '2026-12-10' }); assert.deepEqual(last, {});
    assert.deepEqual(lines, [{ did: 'asked', by: who, on: today, round: 1, of, key: lines[0].key, link, say: 'The cover only' }]); assert.match(lines[0].key, /^[a-z0-9]+$/, 'a mark of its own');
    h.answer(); assert.ok(open(h)); assert.equal(h.sheet.length, 1); assert.equal(h.sheet[0].before.status, status); assert.equal(h.sheet[0].after.status, 'waiting');
    assert.deepEqual(h.mirror, [['r1', 'waiting']]); assert.deepEqual(said(h), ['Asked ' + (of === 'boss' ? 'Boss' : 'the Director') + ' to approve: Task a']); assert.deepEqual(h.errors, []);
  }
});

test('nobody asks for a finished or canceled card, asks twice, or asks themselves', async () => {
  for (const status of ['done', 'canceled']) {
    const h = page('dew').put('dew', 'a', status).draw(); assert.equal(await move(h, 'ask', 'dew', 'a', 'boss'), false);
    assert.equal(h.find('a').status, status); assert.ok(!h.find('a').approval);
  }
  const twice = await asking(); assert.equal(await move(twice, 'ask', 'dew', 'a', 'director'), false);
  assert.equal(twice.find('a').waitWho, 'boss'); assert.deepEqual(said(twice), ['Nothing was changed: Dew has asked Boss in the meantime.']);
  const self = page().put('boss', 'a', 'pending').draw(); assert.equal(await move(self, 'ask', 'boss', 'a', 'boss'), false); assert.equal(self.find('a').status, 'pending');
  assert.equal(await self.c.MarcomApproval.ask('boss', 'nowhere', 'director'), false, 'a card that is not there');
});

test('a shared card is asked for once and stands on every board; it has a stage only when it is a design', async () => {
  const h = page('o').share('s', 'pending', ['o', 'junior']).share('d', 'pending', ['o', 'dew'], { dzStatus: 'Brief Received' }).draw();
  await move(h, 'ask', 'o', 's', 'boss'); await move(h, 'ask', 'o', 'd', 'boss');
  assert.ok(open(h, 's') && open(h, 'd')); assert.ok(!('dzStatus' in h.find('s'))); assert.equal(h.find('d').dzStatus, 'Review');
  for (const [id, who] of [['s', 'o'], ['s', 'junior'], ['d', 'dew']]) assert.equal(h.column(id, who), 'waiting');
  assert.equal(h.sheet[0].before.__src, 'event', 'the sheet is told whose card it is');
  as(h, 'boss'); await move(h, 'approve', 'dew', 'd'); assert.equal(h.find('d').dzStatus, 'Approved'); assert.equal(h.column('d', 'o'), 'in-progress');
  const none = page().share('n', 'pending', []).draw(); assert.ok(await move(none, 'ask', 'boss', 'n', 'director'), 'also a card without an owner');
});

/* ---- The answer ---- */
test('approved, the card goes on: In Progress, its stage Approved; who said yes, and when, stays on it', async () => {
  const h = await asking({ requestId: 'r1' }); as(h, 'boss'); h.clock.now = '2026-12-18T09:00:00';
  assert.equal(await h.c.MarcomApproval.approve('dew', 'a'), true);
  assert.equal(h.writes.length, 1); const saved = h.writes[0][2]; assert.deepEqual(Object.keys(saved).sort(), ['approval', 'done', 'dzStatus', 'status'], 'the revisions are not counted');
  assert.deepEqual([saved.status, saved.done, saved.dzStatus], ['in-progress', false, 'Approved']);
  const { log: lines, ...a } = saved.approval; assert.deepEqual(a, { state: 'approved', of: 'boss', by: 'dew', on: today, round: 1, link, say: 'The cover only', at: '2026-12-18', name: '', note: '' });
  assert.deepEqual(lines.at(-1), { did: 'approved', by: 'boss', on: '2026-12-18', round: 1, name: '', note: '' });
  h.answer(); assert.ok(!open(h)); assert.equal(h.column('a', 'dew'), 'in-progress'); assert.deepEqual(said(h), ['Approved: Open Day brochure']);
  assert.deepEqual(h.mirror, [['r1', 'in-progress']]); assert.equal(h.sheet.length, 1); assert.equal(h.sheet[0].after.dzStatus, 'Approved');
});

test('changes need a few words; a design then stands at Revision Required with one revision more', async () => {
  for (const [count, next] of [[undefined, 1], [0, 1], [2, 3], ['2', 3], [-1, 1]]) {
    const h = as(await asking({ dzRevisions: count }), 'boss');
    for (const nothing of ['', '  \n ', undefined]) assert.equal(await h.c.MarcomApproval.change('dew', 'a', nothing), false);
    assert.equal(h.writes.length, 0, 'without words nothing is saved');
    assert.equal(await move(h, 'change', 'dew', 'a', ' Please make the logo larger. '), true);
    const card = h.find('a'); assert.deepEqual([card.status, card.dzStatus, card.dzRevisions, card.approval.state, card.approval.note], ['in-progress', 'Revision Required', next, 'changes', 'Please make the logo larger.']);
    assert.deepEqual(said(h), ['Changes asked for: Open Day brochure']);
  }
  const plainCard = as(await asking({}, 'o'), 'boss'); await move(plainCard, 'change', 'o', 'a', 'Brighter, please');
  assert.equal(plainCard.find('a').approval.state, 'changes'); assert.ok(!('dzStatus' in plainCard.find('a')) && !('dzRevisions' in plainCard.find('a')), 'a card without stages gets none');
  const long = as(await asking(), 'boss'); await move(long, 'change', 'dew', 'a', 'ก😀'.repeat(900)); assert.equal(Array.from(long.find('a').approval.note).length, 600); assert.ok(!/\ud83d$/.test(long.find('a').approval.note));
});

test('only who was asked can answer, and only while the card asks', async () => {
  const director = as(await asking({}, 'dew', 'director'), 'boss'); assert.equal(await move(director, 'approve', 'dew', 'a'), false); assert.ok(open(director), 'Boss does not answer for the Director');
  const own = await asking(); assert.equal(await move(own, 'approve', 'dew', 'a'), false); assert.ok(open(own), 'nobody approves their own work');
  const none = page().put('dew', 'a', 'waiting', { waitWho: 'boss', waitFor: 'Boss' }).draw(); assert.equal(await move(none, 'approve', 'dew', 'a'), false);
  assert.deepEqual(said(none), ['Nothing was changed: the card does not ask for approval any more.']); assert.ok(!none.find('a').approval);
});

test('the rounds are counted by their answers, and every move is kept', async () => {
  const h = await asking(); as(h, 'boss'); await move(h, 'change', 'dew', 'a', 'Larger logo');
  as(h, 'dew'); await move(h, 'ask', 'dew', 'a', 'boss', link + '2'); assert.equal(h.find('a').approval.round, 2); assert.equal(h.find('a').approval.last.note, 'Larger logo'); assert.ok(!('log' in h.find('a').approval.last), 'the lines are kept once');
  await move(h, 'back', 'dew', 'a'); await move(h, 'ask', 'dew', 'a', 'director'); assert.equal(h.find('a').approval.round, 2, 'a question without an answer is no round');
  assert.deepEqual(log(h), ['asked dew 1', 'changes boss 1', 'asked dew 2', 'back dew 2', 'asked dew 2']);
  assert.equal(h.find('a').approval.log[1].note, 'Larger logo', 'the words of every round');
  h.find('a').approval.log = Array.from({ length: 40 }, (_, i) => ({ did: 'asked', by: 'dew', on: today, round: i, of: 'boss' })); await move(h, 'back', 'dew', 'a');
  assert.equal(h.find('a').approval.log.length, 40, 'but not without end'); assert.equal(h.find('a').approval.log.at(-1).did, 'back');
});

test('a question that an old window of the app left behind does not count', async () => {
  const h = await asking(); h.change('a', { status: 'pending', waitWho: '' }).draw(); assert.ok(!open(h)); assert.equal(await move(h, 'ask', 'dew', 'a', 'director'), true);
  const { round, was, last } = h.find('a').approval; assert.deepEqual([round, was.status, plain(last)], [1, 'pending', {}]); assert.deepEqual(log(h), ['asked dew 1', 'asked dew 1']);
});

/* ---- Take back ---- */
test('taken back, the card is again what it was before the question', async () => {
  for (const status of ['pending', 'in-progress', 'waiting', 'on-hold']) for (const who of ['dew', 'o']) {
    const before = { waitFor: 'The printer', waitWho: '', waitSince: '2026-12-10', done: false, ...(who === 'dew' ? { dzStatus: 'Brief Received', dzRevisions: 2 } : {}) };
    const h = page(who).put(who, 'a', status, before).draw(), was = bare(h.find('a'));
    await move(h, 'ask', who, 'a', 'boss', link); h.toasts.length = 0; assert.equal(await move(h, 'back', who, 'a'), true);
    const { approval, ...card } = bare(h.find('a')); assert.deepEqual(card, was, who + ' from ' + status);
    assert.equal(approval.state, ''); assert.deepEqual(log(h), ['asked ' + who + ' 1', 'back ' + who + ' 1']); assert.deepEqual(said(h), ['Taken back: Task a']); assert.ok(!open(h));
  }
  const late = as(await asking(), 'boss'); await move(late, 'approve', 'dew', 'a'); const there = plain(late.find('a')); as(late, 'dew'); assert.equal(await move(late, 'back', 'dew', 'a'), false);
  assert.deepEqual(plain(late.find('a')), there); assert.equal(said(late).at(-1), 'Nothing was changed: Boss has approved it already.');
  const again = await asking(); as(again, 'boss'); await move(again, 'change', 'dew', 'a', 'Larger logo'); const wanted = plain(again.find('a'));
  as(again, 'dew'); await move(again, 'ask', 'dew', 'a', 'boss'); await move(again, 'back', 'dew', 'a');
  const { log: a, ...now } = plain(again.find('a').approval), { log: b, ...then } = wanted.approval; assert.deepEqual(now, then, 'the changes wanted before stand there again'); assert.equal(again.find('a').dzStatus, 'Revision Required');
});

/* ---- Undo ---- */
test('every move can be undone, and leaves nothing behind', async () => {
  const start = () => page('dew').put('dew', 'a', 'in-progress', { topic: 'Open Day brochure', dzStatus: 'In Progress' }).draw();
  const ask = start(), plainBefore = plain(ask.find('a')); await move(ask, 'ask', 'dew', 'a', 'boss');
  ask.toasts[0].undo(); await ask.settle(); ask.answer(); const undone = plain(ask.find('a'));
  assert.deepEqual(Object.fromEntries(Object.entries(undone).filter(([, value]) => value !== null)), plainBefore); assert.equal(said(ask).at(-1), 'Put back as it was'); assert.ok(!ask.toasts.at(-1).undo); assert.deepEqual(ask.sheet[1].after, plainBefore, 'and the sheet is told of the card as it was');
  for (const [does, more, role] of [['approve', [], 'boss'], ['change', ['Larger logo'], 'boss'], ['back', [], 'dew']]) {
    const h = as(await asking(), role), before = plain(h.find('a')); await move(h, does, 'dew', 'a', ...more); assert.notDeepEqual(plain(h.find('a')), before);
    h.toasts[0].undo(); await h.settle(); h.answer(); assert.deepEqual(plain(h.find('a')), before, does); assert.ok(open(h)); assert.equal(h.sheet.length, 2);
    assert.deepEqual([h.sheet[1].before.status, h.sheet[1].after.status], [h.sheet[0].after.status, h.sheet[0].before.status], 'and the sheet follows');
  }
});

test('an Undo that comes after somebody has gone on changes nothing', async () => {
  for (const [what, change] of [['ticked', { status: 'done', done: true }], ['answered again', { status: 'in-progress', approval: { state: 'changes', of: 'director', round: 2, log: [1, 2, 3, 4] } }], ['asked again', { status: 'waiting', approval: { state: 'asked', of: 'director', round: 2, log: [1, 2, 3] } }], ['gone', null]]) {
    const h = as(await asking(), 'boss'); await move(h, 'approve', 'dew', 'a'); h.ahead.a = change; h.toasts[0].undo(); await h.settle();
    assert.equal(h.writes.length, 0, what); assert.equal(said(h).at(-1), 'Nothing was changed: ' + (change ? 'somebody has gone on with the card.' : 'the card was deleted.'));
  }
});

/* ---- Two people, a slow line, a refusal ---- */
test('two people answer at the same moment: the first answer counts, the second one is told', async () => {
  const late = [[{ status: 'in-progress', approval: { state: 'approved', of: 'director', round: 1 } }, 'the Director has approved it already.'], [{ status: 'in-progress', approval: { state: 'changes', of: 'boss', round: 1 } }, 'Boss has asked for changes already.'],
    [{ status: 'in-progress', approval: { state: '', round: 0 } }, 'the card does not ask for approval any more.'], [{ status: 'done' }, 'the card does not ask for approval any more.'], [null, 'the card was deleted.']];
  for (const [change, words] of late) {
    const h = as(await asking(), 'boss'); h.ahead.a = change;
    assert.equal(await h.c.MarcomApproval.approve('dew', 'a'), false); assert.equal(h.writes.length, 0); assert.deepEqual(said(h), ['Nothing was changed: ' + words]); assert.deepEqual([h.sheet, h.mirror], [[], []]); assert.deepEqual(h.errors, []);
  }
});

test('what somebody else changed on the card a moment ago is not lost by an answer', async () => {
  const h = as(await asking(), 'boss'); h.ahead.a = { dzRevisions: 4, requestId: 'r9' }; await h.c.MarcomApproval.change('dew', 'a', 'Larger logo');
  assert.equal(h.writes[0][2].dzRevisions, 5, 'counted on from what is there'); assert.deepEqual(h.mirror, [['r9', 'in-progress']]);
});

test('a move is work on the card: it is signed, and the label New goes for the person who does it', async () => {
  const h = page('dew').put('dew', 'a', 'pending', { newFor: ['dew', 'o'] }).draw(); h.c.stampEdit = () => ({ lastEditedByName: 'Dew' });
  await h.c.MarcomApproval.ask('dew', 'a', 'boss'); assert.equal(h.writes[0][2].lastEditedByName, 'Dew'); assert.deepEqual(h.writes[0][2].newFor, ['o']);
  h.answer(); as(h, 'boss'); await h.c.MarcomApproval.approve('dew', 'a'); assert.ok(!('newFor' in h.writes[0][2]), 'but not by an answer');
});

test('pressed twice, a move is made once', async () => {
  const h = as(await asking(), 'boss'), all = await Promise.all([h.c.MarcomApproval.approve('dew', 'a'), h.c.MarcomApproval.approve('dew', 'a'), h.c.MarcomApproval.change('dew', 'a', 'No')]);
  assert.deepEqual(plain(all), [true, false, false]); assert.equal(h.writes.length, 1); assert.deepEqual(said(h), ['Approved: Open Day brochure']);
  h.answer(); as(h, 'dew'); assert.ok(await move(h, 'ask', 'dew', 'a', 'director'), 'and the next one is free again');
});

test('a move that is refused is said, changes nothing, and can be tried again', async () => {
  for (const [does, more, role, what] of [['approve', [], 'boss', 'your approval'], ['change', ['Larger'], 'boss', 'your answer'], ['back', [], 'dew', 'the change']]) {
    const h = as(await asking(), role), before = plain(h.find('a')); h.refuse = 'unavailable';
    assert.equal(await move(h, does, 'dew', 'a', ...more), false); assert.deepEqual(plain(h.find('a')), before); assert.deepEqual(said(h), ['Could not save ' + what + ': no']); assert.deepEqual([h.sheet, h.mirror], [[], []]);
    h.refuse = false; assert.equal(await move(h, does, 'dew', 'a', ...more), true);
  }
  const ask = page('dew').put('dew', 'a', 'pending').draw(); ask.refuse = 'permission-denied'; assert.equal(await move(ask, 'ask', 'dew', 'a', 'boss'), false); assert.match(said(ask)[0], /^Could not save the question: your account/);
});

/* ---- By hand ---- */
test('ticked while it asks, the card keeps its question for when the tick is taken back', async () => {
  const h = await asking(); h.c.toggleTaskDone('dew', 'a'); h.answer(); assert.equal(h.find('a').status, 'done'); assert.ok(!open(h), 'a finished card asks nobody'); assert.equal(h.find('a').approval.state, 'asked');
  h.wait(1500); h.c.toggleTaskDone('dew', 'a'); h.answer(); assert.ok(open(h)); assert.equal(h.find('a').waitSince, today);
  h.c.setTaskStatus('dew', 'a', 'done'); assert.ok(!('approval' in h.writes[0][2]), 'also with the menu'); h.answer(); h.c.toggleTaskDone('dew', 'a'); h.answer(); assert.ok(open(h));
});

test('moved on by hand, with the menu or by dragging, the question ends and the stage goes back with it', async () => {
  const back = [['pending', 'Brief Received'], ['in-progress', 'In Progress'], ['on-hold', 'In Progress'], ['canceled', 'In Progress']];
  for (const [status, stage] of back) for (const how of ['menu', 'drag']) {
    const h = await asking(); if (how === 'menu') h.c.setTaskStatus('dew', 'a', status); else h.drop('dew', 'a', status);
    await h.settle(); assert.equal(h.writes.length, 1); h.answer(); const card = h.find('a');
    assert.deepEqual([card.status, card.dzStatus, card.approval.state], [status, stage, ''], how + ' to ' + status); assert.deepEqual(log(h), ['asked dew 1', 'left dew 1']); assert.ok(!open(h));
  }
  const again = await asking(); as(again, 'boss'); await move(again, 'change', 'dew', 'a', 'Larger logo'); as(again, 'dew'); await move(again, 'ask', 'dew', 'a', 'boss');
  again.c.setTaskStatus('dew', 'a', 'in-progress'); await again.settle(); again.answer(); assert.deepEqual([again.find('a').dzStatus, again.find('a').approval.state, again.find('a').approval.note], ['Revision Required', 'changes', 'Larger logo']);
  const o = await asking({}, 'o'); o.c.setTaskStatus('o', 'a', 'in-progress'); await o.settle(); o.answer(); assert.equal(o.find('a').status, 'in-progress'); assert.ok(!('dzStatus' in o.find('a')));
});

test('an old question never comes to life again when the card waits for the same person once more', async () => {
  for (const by of ['canceled', 'done']) {
    const h = await asking(); h.c.setTaskStatus('dew', 'a', by); await h.settle(); h.answer(); h.wait(1500); h.c.kbFoldSet('dew', by, false); h.draw(); h.c.setTaskStatus('dew', 'a', 'waiting'); await h.settle(); h.answer(); assert.ok(!open(h));
    h.c.MarcomWait.answer('Boss'); h.answer(); assert.equal(h.find('a').waitWho, 'boss'); assert.equal(h.find('a').approval.state, '', 'after ' + by); assert.ok(!open(h));
  }
});

test('the stage menu: Boss answers with it as before, anything else ends the question', async () => {
  const yes = as(await asking(), 'boss'); yes.c.setDesignStatus('dew', 'a', 'Approved'); await yes.settle(); assert.equal(yes.writes.length, 1); yes.answer();
  assert.deepEqual([yes.find('a').status, yes.find('a').dzStatus, yes.find('a').approval.state, yes.find('a').dzRevisions], ['in-progress', 'Approved', 'approved', 1]); assert.deepEqual(log(yes), ['asked dew 1', 'approved boss 1']);
  const no = as(await asking(), 'boss'); no.c.setDesignStatus('dew', 'a', 'Revision Required'); await no.settle(); no.answer();
  assert.deepEqual([no.find('a').status, no.find('a').dzStatus, no.find('a').approval.state, no.find('a').approval.note, no.find('a').dzRevisions], ['in-progress', 'Revision Required', 'changes', '', 2]);
  for (const [role, of] of [['dew', 'boss'], ['boss', 'director']]) {
    const h = as(await asking({}, 'dew', of), role); h.c.setDesignStatus('dew', 'a', 'Approved'); await h.settle(); h.answer(); assert.deepEqual([h.find('a').dzStatus, h.find('a').approval.state], ['Approved', ''], role + ' cannot answer for ' + of);
  }
  const brief = await asking(); brief.c.setDesignStatus('dew', 'a', 'Waiting for Brief'); await brief.settle(); brief.answer(); const card = brief.find('a');
  assert.deepEqual([card.status, card.dzStatus, card.approval.state, card.waitFor, card.waitWho, card.waitSince], ['waiting', 'Waiting for Brief', '', '', '', today]);
  assert.ok(brief.card('a', 'dew').querySelector('.tc-ask'), 'and the card asks whom it waits for now');
  const done = await asking(); done.c.setDesignStatus('dew', 'a', 'Delivered'); done.answer(); assert.equal(done.find('a').status, 'done'); assert.ok(!open(done));
});

test('a card without an approval is saved as before', () => {
  const h = page('dew').put('dew', 'a', 'in-progress', { dzStatus: 'Review' }).put('dew', 'b', 'waiting', { waitFor: 'Boss', waitWho: 'boss' }).draw();
  h.c.setTaskStatus('dew', 'a', 'on-hold'); h.c.setDesignStatus('dew', 'a', 'Approved'); h.c.setTaskStatus('dew', 'b', 'in-progress'); h.c.toggleTaskDone('dew', 'b'); h.c.openEdit('dew', 'b'); h.c.saveTask();
  assert.equal(h.writes.length, 5); for (const [, , change] of h.writes) assert.ok(!('approval' in change)); assert.deepEqual(h.writes[0][2], { status: 'on-hold', done: false });
});

/* ---- In the form ---- */
const edit = (h, who = 'dew') => { h.c.openEdit(who, 'a'); return h; };
const saved = async h => { h.c.saveTask(); await h.settle(); const [, , data] = h.writes.at(-1); h.answer(); return data; };
test('the form keeps a card that asks as it is', async () => {
  const h = edit(await asking()); assert.equal(h.field('m-dz-status').value, 'Review'); assert.ok(h.field('m-wait-group').hidden);
  h.field('m-topic').value = 'New name'; const data = await saved(h); assert.ok(!('approval' in data)); assert.deepEqual([data.status, data.dzStatus, data.waitWho, data.waitFor, data.waitSince], ['waiting', 'Review', 'boss', 'Boss', today]); assert.ok(open(h)); assert.equal(h.find('a').topic, 'New name');
  edit(h); h.field('m-dz-revisions').value = '7'; await saved(h); assert.equal(h.find('a').dzRevisions, 7); assert.ok(open(h));
  const o = edit(await asking({}, 'o'), 'o'); assert.equal(o.field('m-status').value, 'waiting'); const other = await saved(o); assert.ok(!('approval' in other)); assert.ok(open(o));
  const old = page('dew').put('dew', 'a', 'waiting', { dzStatus: 'Review' }).draw(); edit(old); assert.equal(old.field('m-dz-status').value, 'Waiting for Brief', 'a card that asks nobody opens as before');
});

test('changed in the form, the status or the stage means the same as on the card', async () => {
  const h = edit(await asking()); h.pick('m-dz-status', 'In Progress'); await saved(h); assert.deepEqual([h.find('a').status, h.find('a').dzStatus, h.find('a').approval.state], ['in-progress', 'In Progress', '']);
  const hold = edit(await asking()); hold.pick('m-dz-status', '__on-hold'); await saved(hold); assert.deepEqual([hold.find('a').status, hold.find('a').dzStatus, hold.find('a').approval.state], ['on-hold', 'In Progress', '']);
  const yes = edit(as(await asking(), 'boss')); yes.pick('m-dz-status', 'Approved'); await saved(yes); assert.deepEqual([yes.find('a').approval.state, yes.find('a').dzRevisions], ['approved', 1]);
  for (const [typed, count] of [[1, 2], [2, 2], [6, 6]]) {
    const no = edit(as(await asking(), 'boss')); no.pick('m-dz-status', 'Revision Required'); no.field('m-dz-revisions').value = String(typed); await saved(no);
    assert.deepEqual([no.find('a').approval.state, no.find('a').dzRevisions], ['changes', count], typed + ' typed');
  }
  const other = edit(await asking({}, 'o'), 'o'); other.field('m-wait').value = 'The printer'; await saved(other); assert.deepEqual([other.find('a').status, other.find('a').waitFor, other.find('a').approval.state], ['waiting', 'The printer', '']);
  const done = edit(await asking({}, 'o'), 'o'); done.pick('m-status', 'done'); assert.ok(!('approval' in await saved(done))); assert.ok(!open(done));
});

test('an answer that comes while the form is open stands, unless the status is changed there', async () => {
  for (const [who, does, more, stage, revisions] of [['dew', 'approve', [], 'Approved', 1], ['dew', 'change', ['Larger logo'], 'Revision Required', 2], ['o', 'approve', [], undefined, undefined]]) {
    const h = edit(await asking({}, who), who); as(h, 'boss'); await move(h, does, who, 'a', ...more); as(h, who);
    h.field('m-topic').value = 'New name'; await saved(h); const card = h.find('a');
    assert.deepEqual([card.topic, card.status, card.dzStatus, card.dzRevisions, card.approval.state], ['New name', 'in-progress', stage, revisions, does === 'approve' ? 'approved' : 'changes'], who + ' ' + does);
  }
  const count = edit(await asking()); as(count, 'boss'); await move(count, 'change', 'dew', 'a', 'Larger logo'); as(count, 'dew'); count.field('m-dz-revisions').value = '5'; await saved(count); assert.deepEqual([count.find('a').dzRevisions, count.find('a').dzStatus], [5, 'Revision Required']);
  const h = edit(await asking()); as(h, 'boss'); await move(h, 'approve', 'dew', 'a'); as(h, 'dew'); h.pick('m-dz-status', '__on-hold'); await saved(h); assert.deepEqual([h.find('a').status, h.find('a').approval.state], ['on-hold', 'approved']);
});

test('a card that was answered long ago is edited like any other', async () => {
  const h = as(await asking({ dzRevisions: 5 }), 'boss'); await move(h, 'approve', 'dew', 'a'); edit(h); h.field('m-dz-revisions').value = '3'; const data = await saved(h);
  assert.ok(!('approval' in data)); assert.equal(h.find('a').dzRevisions, 3, 'a number put right by hand'); assert.equal(h.find('a').approval.state, 'approved');
  const o = as(await asking({}, 'o'), 'boss'); await move(o, 'approve', 'o', 'a'); o.change('a', { status: 'waiting', waitFor: 'The printer', waitWho: '', waitSince: today }).draw();
  edit(o, 'o'); o.field('m-wait').value = 'The courier'; await saved(o); assert.deepEqual([o.find('a').status, o.find('a').waitFor, o.find('a').approval.state], ['waiting', 'The courier', 'approved']);
});

test('a question that somebody else asks while the form is open goes on', async () => {
  const h = page('dew').share('a', 'in-progress', ['dew', 'o'], { dzStatus: 'In Progress' }).draw(); edit(h); h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['dew', 'o'];
  as(h, 'o'); await move(h, 'ask', 'o', 'a', 'boss'); as(h, 'dew'); h.field('m-topic').value = 'New name'; await saved(h);
  assert.ok(open(h)); assert.deepEqual([h.find('a').topic, h.find('a').dzStatus], ['New name', 'Review']);
});

test('a copy of a card that asks is the card before the question; made a shared card, it goes on asking', async () => {
  const h = await asking(); h.c.duplicateTask('dew', 'a'); assert.equal(h.field('m-dz-status').value, 'In Progress'); assert.equal(h.field('m-wait').value, ''); h.c.saveTask(); const [, , copy] = h.writes.at(-1); assert.ok(!('approval' in copy)); assert.equal(copy.status, 'in-progress');
  const o = await asking({}, 'o'); o.c.duplicateTask('o', 'a'); assert.equal(o.field('m-status').value, 'in-progress');
  const shared = edit(await asking()); shared.field('m-evt-on').checked = true; shared.c.evtPeopleGet = () => ['dew', 'o']; shared.c.saveTask(); await shared.settle(); const [list, , merged] = shared.writes[0];
  assert.equal(list, 'event_tasks'); assert.equal(merged.approval.state, 'asked'); assert.deepEqual([merged.status, merged.waitWho], ['waiting', 'boss']);
});

test('somebody who has left the team still stands on an old card, and the board is drawn', async () => {
  const c = vm.createContext({}); vm.runInContext(between('const MEMBERS={', 'let teamRef=') + between('function memberName(', '\nfunction tabLabel('), c);
  assert.deepEqual(['boss', 'dew', 'junior', 'best', '', undefined].map(c.memberName), ['Boss', 'Dew', 'Eye', 'Best', '', '']);
  const h = as(await asking(), 'boss'); await move(h, 'approve', 'dew', 'a'); h.c.memberName = c.memberName;
  const old = plain(h.find('a').approval); old.by = 'best'; old.log[0].by = 'best'; h.change('a', { approval: old }).draw();
  assert.match(h.text(h.card('a')), /Approved by Boss, .*Best asked Boss, round 1.*Boss approved, round 1/); assert.deepEqual(h.errors, []);
});

test('the rules are loaded with the page, after the tool they build on', () => {
  assert.ok(html.indexOf('assets/waiting.js') > 0 && html.indexOf('assets/waiting.js') < html.indexOf('assets/approval.js'));
});
