/* Step 170: the approval after a second look. An answer goes to the question that was on the screen and to no other; what is
   set by hand does not write over an answer that this page has not heard of; the Director's answer follows its card to another
   list and says what the note says at that moment. The app's own boards run here (board-page.mjs, director-app.mjs), with the
   real functions of the Team Board. Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { boardPage, plain } from './board-page.mjs';
import { app, changes, link, noteFor, settle } from './director-app.mjs';
import { boardActions, renderTeamBoard, sendBoardAction } from './team-board-fixture.mjs';

const today = '2026-12-17', other = 'https://drive.example/second', { questionOf } = boardActions, near = text => text.replace(/\u00a0/g, ' ');
const page = (role = 'admin', open = role === 'admin' ? 'boss' : role) => {
  const h = boardPage({ role, open }); h.sheet = []; h.mirror = [];
  h.c.sheetSyncEdit = (who, id, before, after) => h.sheet.push({ before: plain(before), after: plain(after) }); h.c.rcMirrorStatus = (id, status) => h.mirror.push([id, status]);
  return h;
};
const as = (h, role) => { h.c.__cur = { role: role === 'boss' ? 'admin' : 'member', workspace: role === 'boss' ? '' : role }; return h; };
const move = async (h, does, ...given) => { const done = await h.c.MarcomApproval[does](...given); h.answer(); return done; };
const said = h => h.toasts.map(t => t.text), nothing = 'Nothing was changed: ', again = nothing + 'Dew has asked again in the meantime. Please look at the new draft first.';
const isOpen = (h, id = 'a') => h.c.MarcomApproval.isOpen(h.find(id));
const wipe = h => { h.toasts.length = h.sheet.length = h.mirror.length = 0; return h; };
/* A card on Dew's board that asks, as Dew left it; whose turn it is now. */
const asking = async (turn = 'boss', more = {}, of = 'boss', who = 'dew') => {
  const h = page(who); h.put(who, 'a', 'in-progress', { topic: 'Open Day brochure', requestId: 'r1', ...(who === 'dew' ? { dzStatus: 'In Progress', dzRevisions: 1 } : {}), ...more }).draw();
  assert.ok(await move(h, 'ask', who, 'a', of, link, 'The cover only')); return as(wipe(h), turn).draw();
};
/* The same card once Dew has taken the question back and asked again: another draft, and other words. */
const askedAgain = async h => {
  const next = page('dew').put('dew', 'a', 'waiting', plain(h.find('a'))).draw(); await move(next, 'back', 'dew', 'a'); await move(next, 'ask', 'dew', 'a', h.find('a').approval.of, other, 'Now with the back page');
  return plain(next.find('a'));
};
const answered = async (h, does, ...more) => { const next = page('dew').put('dew', 'a', 'waiting', plain(h.find('a'))).draw(); await move(as(next, 'boss'), does, 'dew', 'a', ...more); return plain(next.find('a')); };
const markOf = (h, id = 'a', who) => h.card(id, who).querySelector('.ap-acts').dataset.question;
const press = (box, words) => { const found = box.querySelectorAll('button').filter(b => b.textContent === words); assert.equal(found.length, 1, words); return found[0]; };
const line = (h, id = 'a', who) => h.card(id, who).querySelector('.tc-appr');
/* The card goes to another list, as carryCard does it: it gets another id, and the one it was made with stays on it. */
const carry = (h, who, id = 'a', made = 'b') => {
  const card = h.find(id), list = [...Object.values(h.own), h.c.eventTasks].find(l => l.includes(card)), { __src, ...rest } = plain(card); list.splice(list.indexOf(card), 1);
  if (who === 'shared') h.share(made, card.status, ['dew', 'o'], { ...rest, id: made, firstId: card.firstId || id }); else h.put(who, made, card.status, { ...rest, id: made, firstId: card.firstId || id });
  return h.draw();
};

/* ---- Which question ---- */
test('every question has a mark of its own, which the page and the Team Board read alike; an old one without a key keeps its mark', async () => {
  const h = await asking('dew', {}, 'director'), first = questionOf(plain(h.find('a'))), next = await askedAgain(h); assert.notEqual(first, questionOf(next)); assert.match(first, /^1\.1\.[a-z0-9]{4,}$/); assert.match(questionOf(next), /^1\.3\.[a-z0-9]{4,}$/);
  /* Where the oldest lines are left out, only the key tells them apart. */
  const long = await asking('dew'), a = long.find('a').approval; a.log = [...Array.from({ length: 39 }, () => ({ did: 'back', by: 'dew', on: today, round: 1 })), a.log[0]];
  const mark = q => [q.approval.round, q.approval.log.length, q.approval.log.at(-1).key]; const [one, two] = [mark(plain(long.find('a'))), mark(await askedAgain(long))]; assert.deepEqual(one.slice(0, 2), [1, 40]); assert.deepEqual(two.slice(0, 2), [1, 40]); assert.notEqual(one[2], two[2]);
  const old = await asking(); delete old.find('a').approval.log[0].key; old.draw(); assert.equal(markOf(old, 'a', 'dew'), '1.1'); old.press(press(old.card('a', 'dew'), 'Approve')); await old.settle(); assert.equal(old.answer().find('a').approval.state, 'approved');
  assert.equal(questionOf({ status: 'waiting', waitWho: 'director', approval: { state: 'asked', of: 'director' } }), '1.0');
});

test('a press on Approve answers the question that was on the screen, and not one that came after it', async () => {
  const h = await asking(), next = await askedAgain(h), yes = press(h.card('a', 'dew'), 'Approve'); h.ahead.a = next;
  h.press(yes); await h.settle(); assert.deepEqual([h.writes, said(h), h.sheet], [[], [again], []]); assert.equal(yes.getAttribute('aria-busy'), null);
  /* The page has heard of it, and this button still stands there from before. */
  delete h.ahead.a; h.change('a', next); h.press(yes); await h.settle(); assert.deepEqual([h.writes, said(h)], [[], [again, again]]);
  h.draw(); assert.notEqual(yes.closest('.ap-acts').dataset.question, markOf(h, 'a', 'dew')); h.press(press(h.card('a', 'dew'), 'Approve')); await h.settle(); assert.equal(h.answer().find('a').approval.state, 'approved'); assert.equal(h.find('a').approval.link, other);
});

test('the question about the changes shows the words and the draft it is about; asked again meanwhile, it shows the new ones, and what was typed stays', async () => {
  const h = await asking(), next = await askedAgain(h), about = () => [h.text(h.field('change-about').querySelector('.ap-say')), h.field('change-about').querySelector('.ap-link').getAttribute('href')], send = press(h.field('change-modal'), 'Send'), shown = () => h.field('change-modal').classList.contains('open');
  h.press(press(h.card('a', 'dew'), 'Ask for changes')); assert.deepEqual(about(), ['The cover only', link]); assert.ok(shown()); h.type(h.field('change-note'), 'A larger logo'); h.ahead.a = next;
  h.press(send); await h.settle(); assert.deepEqual([h.writes, said(h), shown(), h.field('change-note').value], [[], [again], true, 'A larger logo']); assert.deepEqual(about(), ['Now with the back page', other]);
  h.press(send); await h.settle(); assert.equal(h.writes.length, 1, 'the next press answers what stands there now'); assert.deepEqual([h.writes[0][2].approval.state, h.writes[0][2].approval.note, h.writes[0][2].approval.link], ['changes', 'A larger logo', other]); assert.ok(!shown());
  /* An earlier press on the card of the older question. */
  const late = await asking(), no = press(late.card('a', 'dew'), 'Ask for changes'); late.change('a', await askedAgain(late)); late.press(no); late.type(late.field('change-note'), 'Blue'); late.press(press(late.field('change-modal'), 'Send')); await late.settle(); assert.deepEqual([late.writes, said(late)], [[], [again]]);
});

test('the card has gone while the changes were typed: it is said, and the words stay; gone to another list, the answer follows it', async () => {
  const h = await asking(), send = press(h.field('change-modal'), 'Send'); h.press(press(h.card('a', 'dew'), 'Ask for changes')); h.type(h.field('change-note'), 'A larger logo'); h.own.dew.length = 0; h.draw();
  h.press(send); await h.settle(); assert.deepEqual([h.writes, said(h)], [[], [nothing.slice(0, -2) + ': this card is not there any more. Somebody has deleted or moved it.']]); assert.ok(h.field('change-modal').classList.contains('open')); assert.equal(h.field('change-note').value, 'A larger logo');
  const moved = await asking(); moved.press(press(moved.card('a', 'dew'), 'Ask for changes')); moved.type(moved.field('change-note'), 'A larger logo'); carry(moved, 'shared'); moved.press(press(moved.field('change-modal'), 'Send')); await moved.settle();
  assert.deepEqual([moved.writes[0][0], moved.writes[0][1], moved.writes[0][2].approval.note], ['event_tasks', 'b', 'A larger logo']); assert.deepEqual(said(moved), ['Changes asked for: Open Day brochure']);
  /* Deleted in this very moment. */
  const gone = await asking(); gone.ahead.a = null; assert.equal(await gone.c.MarcomApproval.approve('dew', 'a'), false); assert.deepEqual(said(gone), [nothing + 'the card was deleted.']);
});

test('a shared card that nobody has been given yet is answered like any other', async () => {
  const h = page('admin'); h.share('a', 'waiting', [], { topic: 'Banner', waitWho: 'boss', waitFor: 'Boss', waitSince: today, approval: { state: 'asked', of: 'boss', by: 'dew', on: today, round: 1, link, say: '', last: {}, log: [{ did: 'asked', by: 'dew', on: today, round: 1, of: 'boss', key: 'k1' }] } });
  assert.ok(await h.c.MarcomApproval.approve('', 'a', '1.1.k1')); assert.deepEqual([h.writes[0][0], h.writes[0][2].approval.state], ['event_tasks', 'approved']); assert.deepEqual(said(h), ['Approved: Banner']);
});

/* ---- By hand ---- */
const sets = {
  menu: (h, status) => h.pickOn('.tc-quick-sel', status), drag: (h, status) => h.drop('dew', 'a', status),
  stage: (h, status) => h.pickOn('.tcard-sel-dz', { 'in-progress': 'In Progress', 'on-hold': 'In Progress', canceled: 'In Progress', pending: 'Brief Received' }[status])
};
const menus = h => Object.assign(h, { pickOn(sel, value) { const menu = h.card('a', 'dew').querySelector(sel); menu.value = value; h.run(menu, 'onchange'); return h; } });
test('a status set by hand does not write over an answer that this page has not heard of: nothing is changed, it is said, and the menu shows what it is', async () => {
  for (const [does, more, words] of [['approve', [], 'Boss has approved it already.'], ['change', ['A larger logo'], 'Boss has asked for changes already.']]) for (const [how, set] of Object.entries(sets)) for (const status of ['pending', 'on-hold']) {
    const h = menus(await asking('dew')), what = how + ' to ' + status; h.ahead.a = await answered(h, does, ...more); set(h, status); await h.settle();
    assert.deepEqual([h.writes, said(h), h.sheet, h.mirror], [[], [nothing + words], [], []], what); assert.deepEqual(h.errors, [], what);
    const card = h.card('a', 'dew'); assert.deepEqual([card.querySelector('.tc-quick-sel').value, card.querySelector('.tcard-sel-dz').value], ['waiting', 'Review'], what);
  }
  /* Boss answers with the stage, and Dew has asked again meanwhile. */
  const h = menus(await asking()); h.ahead.a = await askedAgain(h); h.pickOn('.tcard-sel-dz', 'Approved'); await h.settle(); assert.deepEqual([h.writes, said(h)], [[], [again]]); assert.equal(h.card('a', 'dew').querySelector('.tcard-sel-dz').value, 'Review');
  /* Somebody has finished the card in this moment: an answer does not open it again. Moved on by whoever works on it, it is. */
  const over = menus(await asking()); over.ahead.a = { status: 'done', done: true }; over.pickOn('.tcard-sel-dz', 'Approved'); await over.settle(); assert.deepEqual([over.writes, said(over)], [[], [nothing + 'the card does not ask for approval any more.']]);
  const on = menus(await asking('dew')); on.ahead.a = { status: 'done', done: true }; on.pickOn('.tc-quick-sel', 'in-progress'); await on.settle(); assert.deepEqual([on.writes[0][2].status, on.writes[0][2].approval.state], ['in-progress', '']);
});

test('moved on by hand it is said what that means, with an Undo; what else has changed on the card stays', async () => {
  for (const [turn, stage, words] of [['boss', 'Approved', 'Approved: '], ['boss', 'Revision Required', 'Changes asked for: '], ['dew', 'In Progress', 'Went on without an answer: '], ['dew', 'Approved', 'Went on without an answer: ']]) {
    const h = menus(await asking(turn)), before = plain(h.find('a')), what = turn + ' ' + stage; h.ahead.a = { notes: 'By O' }; h.pickOn('.tcard-sel-dz', stage); await h.settle();
    assert.deepEqual(said(h), [words + 'Open Day brochure'], what); assert.ok(!('notes' in h.writes[0][2])); h.answer(); assert.ok(!isOpen(h), what); assert.deepEqual([h.sheet.length, h.mirror], [1, [['r1', 'in-progress']]], what); assert.equal(h.sheet[0].before.notes, 'By O', 'the Google Sheet hears of the card as it was there');
    h.toasts[0].undo(); await h.settle(); h.answer(); assert.deepEqual(plain(h.find('a')), before, what); assert.ok(isOpen(h), what); assert.deepEqual([said(h).at(-1), h.mirror.at(-1)], ['Put back as it was', ['r1', 'waiting']], what);
  }
});

test('the number of revisions is counted from the card as it stands, not from what this page knows of it', async () => {
  const h = menus(await asking()); h.ahead.a = { dzRevisions: 4 }; h.pickOn('.tcard-sel-dz', 'Revision Required'); await h.settle(); assert.equal(h.writes[0][2].dzRevisions, 5);
  const on = menus(await asking('dew')); on.ahead.a = { dzRevisions: 4 }; on.pickOn('.tcard-sel-dz', 'In Progress'); await on.settle(); assert.ok(!('dzRevisions' in on.writes[0][2]));
});

test('while the last change of a card is still on its way, another one waits, and that is said', async () => {
  const h = menus(await asking()), going = h.c.MarcomApproval.approve('dew', 'a'); h.pickOn('.tc-quick-sel', 'on-hold'); await Promise.resolve();
  assert.deepEqual(said(h), ['The last change of this card is still on its way. Please try again in a moment.']); assert.ok(await going); await h.settle(); assert.equal(h.writes.length, 1); assert.equal(h.card('a', 'dew').querySelector('.tc-quick-sel').value, 'waiting');
  h.refuse = 'unavailable'; const lost = menus(await asking('dew')); lost.refuse = 'unavailable'; lost.pickOn('.tc-quick-sel', 'on-hold'); await lost.settle(); assert.match(said(lost)[0], /^Could not save the status/); assert.equal(lost.card('a', 'dew').querySelector('.tc-quick-sel').value, 'waiting');
});

test('a tick is saved at once as before, and leaves the question for when it is taken back', async () => {
  const h = await asking('dew'); h.c.toggleTaskDone('dew', 'a'); assert.equal(h.writes.length, 1); assert.ok(!('approval' in h.writes[0][2])); h.answer(); h.toasts[0].undo(); assert.equal(h.writes.length, 1); assert.ok(!('approval' in h.writes[0][2])); h.answer(); assert.ok(isOpen(h));
});

test('Undo puts an answer back only while nothing that it would put back has changed since', async () => {
  const cases = { 'the stage': [{ dzStatus: 'Final Files' }, 1], 'the revisions': [{ dzRevisions: 7 }, 1], 'the status': [{ status: 'on-hold' }, 1], 'the approval': [{ approval: { state: 'changes', of: 'boss', round: 1, log: [] } }, 1], 'something else': [{ notes: 'By O', dueDate: '2027-01-08' }, 0] };
  for (const [what, [change, stays]] of Object.entries(cases)) {
    const h = await asking(); await h.c.MarcomApproval.change('dew', 'a', 'A larger logo'); h.answer(); h.ahead.a = change; h.toasts[0].undo(); await h.settle();
    assert.equal(h.writes.length, 1 - stays, what); assert.equal(said(h).at(-1), stays ? nothing + 'somebody has gone on with the card.' : 'Put back as it was', what);
    if (!stays) { h.change('a', change).answer(); assert.ok(isOpen(h)); assert.equal(h.find('a').notes, 'By O'); }
  }
});

/* ---- In the form ---- */
const form = (h, who = 'dew') => { h.c.openEdit(who, 'a'); return h; };
const save = async h => { h.c.saveTask(); await h.settle(); return h.writes.at(-1); };
const fields = ['status', 'done', 'dzStatus', 'dzRevisions', 'waitFor', 'waitWho', 'waitSince', 'approval'];
test('saved from the form, a card keeps an answer that this page has not heard of', async () => {
  for (const [does, more, stage, revisions] of [['approve', [], 'Approved', 1], ['change', ['A larger logo'], 'Revision Required', 2]]) {
    const h = form(await asking('dew')); h.ahead.a = { ...await answered(h, does, ...more), notes: 'By O' }; h.field('m-topic').value = 'New name'; const [, , data] = await save(h);
    assert.equal(data.topic, 'New name'); for (const name of fields) assert.ok(!(name in data), does + ': ' + name); assert.deepEqual(said(h), []);
    assert.equal(h.sheet.length, 1); assert.deepEqual([h.sheet[0].before.status, h.sheet[0].after.status, h.sheet[0].after.dzStatus, h.sheet[0].after.dzRevisions, h.sheet[0].after.topic], ['in-progress', 'in-progress', stage, revisions, 'New name'], 'and the Google Sheet hears of it as it is'); assert.deepEqual(h.mirror, []);
  }
  /* A number of revisions typed by hand is meant. */
  const h = form(await asking('dew')); h.ahead.a = await answered(h, 'change', 'A larger logo'); h.field('m-dz-revisions').value = '5'; const [, , data] = await save(h); assert.deepEqual(fields.filter(name => name in data), ['dzRevisions']); assert.equal(data.dzRevisions, 5);
});

test('a status set in the form is saved, and the answer stands beside it', async () => {
  const h = form(await asking('dew')); h.ahead.a = await answered(h, 'approve'); h.pick('m-dz-status', '__on-hold'); const [, , data] = await save(h); assert.deepEqual([data.status, 'approval' in data, 'dzStatus' in data], ['on-hold', false, false]); assert.deepEqual([h.sheet[0].after.approval.state, h.sheet[0].after.dzStatus], ['approved', 'Approved']);
  const stage = form(await asking('dew')); stage.ahead.a = await answered(stage, 'approve'); stage.pick('m-dz-status', 'In Progress'); assert.deepEqual(((await save(stage))[2]).dzStatus, 'In Progress');
  const o = form(await asking('o', {}, 'boss', 'o'), 'o'); const next = page('o').put('o', 'a', 'waiting', plain(o.find('a'))).draw(); await move(as(next, 'boss'), 'approve', 'o', 'a'); o.ahead.a = plain(next.find('a')); o.pick('m-status', 'on-hold'); const [, , plainOne] = await save(o); assert.deepEqual([plainOne.status, 'approval' in plainOne], ['on-hold', false]);
});

test('an answer given in the form goes to the question the form was opened with; another one is looked at first', async () => {
  const h = form(await asking()); h.ahead.a = await askedAgain(h); h.pick('m-dz-status', 'Approved'); h.c.saveTask(); await h.settle(); assert.deepEqual([h.writes, h.sheet], [[], []]);
  assert.deepEqual(said(h), ['Your changes are not saved yet: Dew has asked again in the meantime. Please look at the new draft first.']); assert.equal(h.toasts[0].actionLabel, 'Open again'); assert.deepEqual(h.errors, []);
  const yes = form(await asking()); yes.pick('m-dz-status', 'Approved'); const [, , data] = await save(yes); assert.equal(data.approval.state, 'approved');
  const over = form(await asking()); over.ahead.a = { status: 'done', done: true }; over.pick('m-dz-status', 'Approved'); over.c.saveTask(); await over.settle(); assert.deepEqual([over.writes, said(over)], [[], ['Your changes are not saved yet: the card does not ask for approval any more.']], 'finished in this moment, it is not opened again by an answer');
  /* Dew leaves the question in the form, and it has been answered: that stays, and so does what Dew has set. */
  const left = form(await asking('dew')); left.ahead.a = await answered(left, 'change', 'A larger logo'); left.pick('m-dz-status', 'In Progress'); const [, , on] = await save(left); assert.deepEqual([on.dzStatus, 'approval' in on], ['In Progress', false]);
});

test('a card that asks and has been deleted meanwhile is said to be gone; one that asks nobody is saved at once as before', async () => {
  const h = form(await asking('dew')); h.ahead.a = null; h.field('m-topic').value = 'New name'; h.c.saveTask(); await h.settle(); assert.deepEqual([h.writes, said(h)], [[], ['Somebody has deleted this card in the meantime, so your changes are not saved.']]);
  const none = page('dew').put('dew', 'a', 'in-progress', { dzStatus: 'In Progress' }).draw(); form(none); none.c.saveTask(); assert.equal(none.writes.length, 1, 'at once'); assert.ok(!('approval' in none.writes[0][2]));
  const over = await asking(); await move(over, 'approve', 'dew', 'a'); form(as(over, 'dew')); over.c.saveTask(); assert.equal(over.writes.length, 1, 'one that has its answer too');
});

test('made a shared card in the form, it takes along an answer that this page has not heard of', async () => {
  const h = form(await asking('dew')); h.ahead.a = await answered(h, 'approve'); h.field('m-topic').value = 'New name'; h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['dew', 'o']; h.c.saveTask(); await h.settle();
  const [list, , made] = h.writes[0]; assert.equal(list, 'event_tasks'); assert.deepEqual([made.topic, made.status, made.dzStatus, made.approval.state, made.firstId], ['New name', 'in-progress', 'Approved', 'approved', 'a']);
});

/* ---- What was said so far ---- */
test('every round has its words and its draft in what was said so far; those of the question that stands above are not said twice', async () => {
  const h = await asking(); await move(h, 'change', 'dew', 'a', 'A larger logo'); await move(as(h, 'dew'), 'ask', 'dew', 'a', 'director', other, 'Now with a larger logo'); const list = () => line(h).querySelectorAll('.ap-said li').map(li => near(li.textContent));
  assert.deepEqual(list(), ['17 Dec: Dew asked Boss, round 1: The cover onlyDraft of round 1', '17 Dec: Boss asked for changes, round 1: A larger logo', '17 Dec: Dew asked the Director, round 2']);
  assert.deepEqual(line(h).querySelectorAll('.ap-link').map(a => [a.textContent, a.getAttribute('href'), a.getAttribute('rel')]), [['Open the draft', other, 'noopener'], ['Draft of round 1', link, 'noopener']]);
  /* Taken back, the round before stands above again, and the one that was taken back is told below. */
  await move(h, 'back', 'dew', 'a'); assert.deepEqual(list(), ['17 Dec: Dew asked Boss, round 1', '17 Dec: Boss asked for changes, round 1: A larger logo', '17 Dec: Dew asked the Director, round 2: Now with a larger logoDraft of round 2', '17 Dec: Dew took it back, round 2']);
  /* What was typed is text, and only an address of the web is a link; a line from before has neither words nor draft. */
  const a = h.find('a').approval; Object.assign(a.log[2], { say: '<img src=x onerror=alert(1)>', link: 'javascript:alert(1)' }); delete a.log[0].say; h.draw(); assert.ok(!line(h).querySelector('img')); assert.equal(line(h).querySelectorAll('.ap-link').length, 1); assert.match(list()[2], /round 2: <img src=x onerror=alert\(1\)>$/);
  const asked = await asking('dew'); assert.ok(!('link' in (await (async () => { const none = page('dew').put('dew', 'a', 'in-progress').draw(); await move(none, 'ask', 'dew', 'a', 'boss'); return none.find('a').approval.log[0]; })()))); assert.equal(asked.find('a').approval.log[0].link, link);
});

/* ---- The Director's answers, from the real function to the card ---- */
/* The app of this person, with a card that asks the Director. */
const theirs = async (role, more = {}, who = 'dew') => {
  const h = app(role), from = page(who); from.put(who, 'a', 'in-progress', { topic: 'Open Day brochure', dueDate: '2026-12-20', ...(who === 'dew' ? { dzStatus: 'In Progress' } : {}), ...more }).draw(); await move(from, 'ask', who, 'a', 'director', link, 'The cover only');
  h.put(who, 'a', 'waiting', plain(from.find('a'))).draw(); h.hearNotes(); return h;
};
const notes = h => Object.entries(h.docs).filter(([path]) => path.startsWith('director_notes/')).map(([path, note]) => ({ __id: path.split('/')[1], ...note }));
/* The Director answers there. at: when. */
const director = async (h, body = {}, { id = 'a', coll, at = '2026-12-17T02:00:00.000Z' } = {}) => {
  const { id: key, ...card } = plain(h.find(id)); coll ||= card.__src ? 'event_tasks' : 'dew_tasks';
  const reply = await sendBoardAction({ collections: { [coll]: [{ __id: id, ...card }] }, notes: notes(h), body: { coll, docId: id, action: 'approve', from: 'Khun Miki', question: questionOf(card), ...body } });
  for (const { __id, ...note } of reply.written.director_notes || []) h.docs['director_notes/' + (__id || 'n' + notes(h).length)] = { ...note, createdAtIso: at };
  return reply;
};
const heard = async h => { h.hear('marcom-answer').forEach(fn => fn()); h.wait(300); return settle(h); };
/* How often the database is asked for a card and its note together. */
const counting = h => { const run = h.c.db.runTransaction; h.looks = 0; h.c.db.runTransaction = (...given) => { h.looks++; return run(...given); }; return h; };
const items = h => plain(h.c.dirqItems()), boxes = (h, id = 'a', who) => h.card(id, who).querySelectorAll('.dirq-i').map(h.text);
const bell = h => plain(h.c.MarcomApproval.bellItems(h.c.myBoardKey())).map(x => x.t);

test('from the question in the app to the answer on the Team Board and back: the card has it, and the note is closed', async () => {
  for (const body of [{}, { action: 'changes', note: 'A larger logo' }]) {
    const h = await theirs('dew'); assert.equal((await director(h, body)).statusCode, 200); await settle(h.hearNotes()); h.answer(); assert.equal(h.find('a').approval.state, body.action ? 'changes' : 'approved'); assert.deepEqual([notes(h)[0].status, items(h), h.errors], ['done', [], []]);
  }
});

test('the card gets what the answer says at the moment of saving, not what it said when the app heard of it', async () => {
  const h = await theirs('dew'); h.refuse = 'unavailable'; await director(h); await settle(h.hearNotes()); assert.equal(h.find('a').approval.state, 'asked');
  /* Dealt with by hand, and answered anew the other way round. */
  const [{ __id, ...first }] = notes(h); h.docs['director_notes/' + __id].status = 'done'; assert.equal((await director(h, { action: 'changes', note: 'The old logo' }, { at: '2026-12-17T03:00:00.000Z' })).statusCode, 200); assert.equal(notes(h).length, 1, 'the same note');
  h.refuse = false; h.wait(60000); await settle(h); h.answer(); assert.deepEqual([h.find('a').approval.state, h.find('a').approval.note, h.said()], ['changes', 'The old logo', ['The Director asks for changes: Open Day brochure']]);
  /* An answer given anew is tried again, also when the one before had come too late. */
  const late = await theirs('dew'), ask = plain(late.find('a')); await director(late); late.change('a', { status: 'done', done: true }).draw(); await settle(late.hearNotes()); assert.match(items(late)[0].t, /did not ask any more/);
  late.docs['director_notes/' + notes(late)[0].__id].status = 'done'; late.hearNotes(); late.change('a', { status: ask.status, done: false }).draw(); await director(late, { action: 'changes', note: 'Blue' }, { at: '2026-12-17T04:00:00.000Z' }); await settle(late.hearNotes()); assert.equal(late.answer().find('a').approval.note, 'Blue'); assert.equal(first.status, 'new');
});

test('the day of the answer is the day at the school when it was given; the bell counts from the day it reached the card', async () => {
  const late = await theirs('dew'); await director(late, {}, { at: '2026-12-10T18:30:00.000Z' }); await settle(late.hearNotes()); late.answer(); const a = late.find('a').approval;
  assert.deepEqual([a.at, a.came, a.log.at(-1).on], ['2026-12-11', today, '2026-12-11']); assert.match(near(late.text(line(late))), /Approved by the Director, 11 Dec/); assert.deepEqual(bell(late), ['Approved: Open Day brochure']);
  for (const [day, there] of [['2026-12-18', 1], ['2026-12-19', 1], ['2026-12-21', 0]]) { late.clock.now = day + 'T10:00:00'; assert.equal(bell(late).length, there, day); }
  const same = await theirs('dew'); await director(same, {}, { at: '2026-12-16T17:00:00.000Z' }); await settle(same.hearNotes()); const b = same.answer().find('a').approval; assert.equal(b.at, today, 'midnight in Bangkok'); assert.ok(!('came' in b));
  for (const [moment, day] of [['2026-12-16T16:59:59.999Z', '2026-12-16'], ['', ''], [undefined, ''], ['yesterday', '']]) assert.equal(same.c.MarcomDays.dayOf(moment), day);
  const none = await theirs('dew'); await director(none, {}, { at: '' }); await settle(none.hearNotes()); assert.equal(none.answer().find('a').approval.at, today, 'without its moment it is today');
});

test('an answer follows its card to another list; on the board of somebody else only the app of Boss may put it there', async () => {
  for (const role of ['dew', 'admin']) { const h = await theirs(role); await director(h); carry(h, 'shared'); await settle(h.hearNotes()); assert.deepEqual(h.writes.map(w => w.slice(0, 2)), [['event_tasks', 'b'], ['director_notes', notes(h)[0].__id]], role); assert.equal(h.answer().find('b').approval.state, 'approved'); assert.deepEqual([h.sheet[0].id, h.sheet[0].list], ['b', 'event_tasks']); }
  const dew = await theirs('dew'); await director(dew); carry(dew, 'o'); await settle(dew.hearNotes()); assert.deepEqual([dew.writes, items(dew), dew.said(), dew.errors], [[], [], [], []]); dew.wait(600000); assert.equal(dew.writes.length, 0);
  const boss = await theirs('admin'); await director(boss); carry(boss, 'o'); await settle(boss.hearNotes()); assert.equal(boss.answer().find('b').approval.state, 'approved');
  /* Where a copy of it stands in another list too, it goes to the card that was asked about. */
  const both = await theirs('admin'); await director(both); both.share('b', 'waiting', ['dew', 'o'], { ...plain(both.find('a')), id: 'b', firstId: 'a' }); for (const list of [both.c.eventTasks, both.own.dew]) assert.equal(list.length, 1); await settle(both.hearNotes()); assert.deepEqual(both.writes[0].slice(0, 2), ['dew_tasks', 'a']);
  const apart = await theirs('admin'), own = plain(apart.find('a')); apart.own.dew.length = 0; apart.share('a', 'waiting', ['dew', 'o'], own); await director(apart); assert.equal(notes(apart)[0].taskKey, 'event_tasks/a'); apart.put('o', 'z', 'waiting', { ...own, id: 'z', firstId: 'a' }); await settle(apart.hearNotes()); assert.deepEqual(apart.writes[0].slice(0, 2), ['event_tasks', 'a']);
  /* It goes there in the very moment: the first look finds nothing, the second one finds the card. */
  const now = await theirs('dew'); await director(now); now.ahead.a = null; const run = now.c.db.runTransaction; now.c.db.runTransaction = async fn => { now.c.db.runTransaction = run; try { return await run(fn); } finally { delete now.ahead.a; carry(now, 'shared'); } }; await settle(now.hearNotes()); await settle(now); assert.equal(now.answer().find('b').approval.state, 'approved'); assert.deepEqual(now.errors, []);
});

test('the lists are still on their way: nothing is said about a card that is not here yet, and the answer waits for it', async () => {
  const h = await theirs('dew'), card = plain(h.find('a')); await director(h); h.own.dew.length = 0; h.c.tasksAnswered = () => false; await settle(h.hearNotes()); assert.deepEqual([items(h), h.said(), h.errors, h.writes], [[], [], [], []]);
  await heard(h); assert.deepEqual([items(h), h.writes], [[], []], 'another list has come, and it is not there either');
  h.put('dew', 'b', 'waiting', { ...card, id: 'b', firstId: 'a' }); await heard(h); h.c.tasksAnswered = () => true; assert.equal(h.answer().find('b').approval.state, 'approved');
  /* All lists are here, and the card is in none of them. */
  const gone = await theirs('dew'); await director(gone); gone.own.dew.length = 0; gone.c.tasksAnswered = () => false; await settle(gone.hearNotes()); gone.c.tasksAnswered = () => true; await heard(gone); assert.deepEqual(items(gone).map(x => x.t), ['Approved (the card is not there any more)']);
  /* A list that was refused may have it: that is no reason to say that it is gone. */
  const lost = await theirs('dew'); await director(lost); lost.own.dew.length = 0; lost.c.tasksRefused = () => true; await settle(lost.hearNotes()); assert.deepEqual(items(lost).map(x => x.t), ['Approved (not on the card yet)']);
});

test('a tick is taken back, and the card asks that question again: the answer that came in between is put there', async () => {
  const h = await theirs('dew'), was = plain(h.find('a')); await director(h); h.change('a', { status: 'done', done: true }).draw(); await settle(h.hearNotes()); assert.deepEqual(items(h).map(x => x.t), ['Approved (the card did not ask any more)']);
  counting(h); await heard(h); await settle(h.hearNotes()); assert.deepEqual([h.writes.length, h.looks], [0, 0], 'it is not tried on a card that is finished'); h.change('a', { status: was.status, done: false }).draw(); await heard(h); assert.equal(h.answer().find('a').approval.state, 'approved'); h.hearNotes(); assert.deepEqual(items(h), []);
});

test('an answer that could not be saved can be tried again by hand, and is not closed by mistake', async () => {
  const h = await theirs('dew'); h.refuse = 'unavailable'; await director(h); await settle(h.hearNotes()); const box = () => h.card('a').querySelector('.dirq-i'), button = () => box().querySelector('button');
  assert.match(h.text(box()), /^Approved \(not on the card yet\)/); assert.equal(h.text(button()), 'Try again'); assert.doesNotMatch(h.text(box()), /Mark as handled/);
  counting(h); await heard(h); assert.equal(h.looks, 0, 'every list that answers would ask again'); h.press(button()); await settle(h); assert.equal(h.looks > 0, true); assert.deepEqual(h.said(), ['It is not on the card yet. The app tries again by itself every minute. Please check the connection.']); assert.equal(h.text(button()), 'Try again');
  h.refuse = false; h.press(button()); await settle(h); assert.equal(h.answer().find('a').approval.state, 'approved'); h.wait(600000); await settle(h); assert.equal(h.writes.length, 0, 'once');
});

/* ---- Requests of the Director: on the card, wherever it is, and on the bell ---- */
const ask = (more = {}) => ({ status: 'new', sentence: 'Please prioritise this task', note: 'Before Friday', from: 'Khun Miki', taskKey: 'dew_tasks/a', taskColl: 'dew_tasks', taskId: 'a', firstId: 'a', taskTopic: 'Poster', owners: ['dew'], createdAtIso: '2026-12-16T19:00:00.000Z', ...more });
const withNote = (role, more, card = {}) => { const h = app(role, { n1: ask(more) }).put('dew', 'a', 'pending', { topic: 'Poster', ...card }).draw(); return h.hearNotes(); };
test('a request follows its card to another list, however often it goes; the bell leads to the card itself', async () => {
  const h = withNote('admin'); assert.equal(boxes(h, 'a', 'dew').length, 1); assert.deepEqual([items(h)[0].go, items(h)[0].id, 'html' in items(h)[0]], ['dew', 'a', false]); assert.match(boxes(h, 'a', 'dew')[0], /Khun Miki \u00b7 17 Dec/, 'the day at the school');
  carry(h, 'shared'); assert.equal(boxes(h, 'b', 'o').length, 1); assert.deepEqual([items(h)[0].go, items(h)[0].id], ['dew', 'b']); carry(h, 'o', 'b', 'c'); assert.equal(boxes(h, 'c', 'o').length, 1); assert.deepEqual([items(h)[0].go, items(h)[0].id], ['o', 'c']);
  /* Raised where the card stood in between. */
  const mid = withNote('admin', { taskKey: 'event_tasks/b', taskColl: 'event_tasks', taskId: 'b', firstId: 'a' }, { id: 'c', firstId: 'a' }); assert.equal(boxes(mid, 'c', 'dew').length, 1); assert.equal(items(mid)[0].id, 'c');
  /* One from before, without that id: it is known by the place it was raised at, and so is its card once that has gone elsewhere. */
  const first = withNote('admin', { firstId: undefined }); carry(first, 'o'); assert.deepEqual([items(first)[0].go, items(first)[0].id, boxes(first, 'b', 'o').length], ['o', 'b', 1]);
  const old = withNote('admin', { taskKey: 'event_tasks/b', firstId: undefined }); old.own.dew.length = 0; old.share('b', 'pending', ['o'], { firstId: 'x' }).draw(); assert.deepEqual([items(old)[0].go, items(old)[0].id], ['o', 'b']); assert.equal(boxes(withNote('admin', { taskKey: 'dew_tasks/z', firstId: 'z' }), 'a', 'dew').length, 0, 'not that of another card');
  const asked = await asking('dew'); assert.ok(!asked.c.MarcomApproval.isAbout({ taskKey: 'dew_tasks/z', firstId: 'z' }, plain(asked.find('a')), 'dew_tasks/a'), 'a request has no question, so it says nothing that a card has a question too'); await move(asked, 'back', 'dew', 'a'); assert.ok(!asked.c.MarcomApproval.isAbout({ taskKey: 'dew_tasks/z' }, plain(asked.find('a')), 'dew_tasks/a'));
});

test('a request whose card stands on no board is read and closed on the bell', async () => {
  for (const [what, change, words] of [['deleted', null, ' (the card is not there any more)'], ['finished long ago', { status: 'done', done: true, doneOn: '2026-12-01' }, ' (the card is finished)']]) {
    const h = withNote('dew'); if (change) h.change('a', change); else h.own.dew.length = 0; const [item] = items(h); assert.equal(item.t, 'Please prioritise this task' + words, what);
    const box = h.document.createElement('div'); box.innerHTML = item.html; assert.equal(h.text(box.querySelector('.dirq-note')), 'Before Friday'); h.press(box.querySelector('.dirq-ok')); await h.settle(); assert.equal(h.docs['director_notes/n1'].status, 'new'); h.answer(); assert.deepEqual([h.docs['director_notes/n1'].status, h.docs['director_notes/n1'].handledBy], ['done', 'dew@example.test'], what);
  }
  const waits = withNote('dew'); waits.own.dew.length = 0; waits.c.tasksAnswered = () => false; assert.deepEqual([items(waits)[0].t, 'html' in items(waits)[0]], ['Please prioritise this task', false], 'while the lists are on their way nobody can say so');
  assert.ok(!('html' in items(withNote('dew', {}, { status: 'done', done: true, doneOn: '2026-12-16' }))[0]), 'on the Done shelf it can be seen');
});

/* ---- The Team Board ---- */
const drawn = async (collections, given = []) => { const body = (await renderTeamBoard({ collections, notes: given, now: '2026-12-17T03:00:00Z' })).body; return { body, asks: body.match(/<article class="ask[\s\S]*?<\/article>/g) || [], tasks: Object.values(JSON.parse(body.match(/<script id="board-data" type="application\/json">([\s\S]*?)<\/script>/)[1])) }; };
const onBoard = (more = {}, approval = {}) => ({ __id: 'a', topic: 'Banner', status: 'waiting', waitWho: 'director', waitFor: 'The Director', waitSince: '2026-12-10', ...more, approval: { state: 'asked', of: 'director', by: 'dew', on: '2026-12-10', round: 1, link, say: '', last: {}, log: [{ did: 'asked', by: 'dew', on: '2026-12-10', round: 1, of: 'director', key: 'k1' }], ...approval } });
test('a shared card that nobody has been given yet can be answered on the Team Board while it asks the Director', async () => {
  const { body, asks, tasks } = await drawn({ event_tasks: [onBoard({ assignees: [] }), { __id: 'n', topic: 'For nobody', status: 'pending', assignees: [] }] }); assert.equal(asks.length, 1); assert.match(asks[0], /Banner/); assert.deepEqual(tasks.map(t => [t.topic, t.who, t.members]), [['Banner', 'The team', []]]);
  assert.match(body, /data-group="shared"/); assert.match(body, /Assigned to more than one person, or to nobody yet/); assert.match(body, /data-count="1">1<\/div><div class="l">Ongoing tasks/);
  assert.match((await drawn({ event_tasks: [onBoard({ assignees: ['dew', 'o'] })] })).body, /<div class="rl">Assigned to more than one person<\/div>/);
  const reply = await sendBoardAction({ collections: { event_tasks: [onBoard({ assignees: [] })] }, body: { coll: 'event_tasks', docId: 'a', action: 'approve', from: 'Khun Miki', question: '1.1.k1' } }); assert.equal(reply.statusCode, 200); assert.deepEqual(plain(reply.written.director_notes[0].owners), []); assert.match(reply.written.chat_messages[0].text, /\(for the team\)$/);
});

test('sent and on its way, an answer is seen beside its card also when that has gone to another list, and counts once', async () => {
  const collections = { dew_tasks: [onBoard()] }, body = { coll: 'dew_tasks', docId: 'a', action: 'approve', from: 'Khun Miki', question: '1.1.k1' }, first = await sendBoardAction({ collections, body }); const [note] = first.written.director_notes; assert.deepEqual([note.__id, note.firstId], ['answer_a_1.1.k1', 'a']);
  const there = { event_tasks: [onBoard({ __id: 'b', firstId: 'a', assignees: ['dew', 'o'] })] }, sent = await drawn(there, [note]); assert.match(sent.asks[0], /class="ask sent"/); assert.deepEqual(sent.tasks[0].approval.sent.sentence, 'Approved');
  const twice = await sendBoardAction({ collections: there, notes: [note], body: { ...body, coll: 'event_tasks', docId: 'b' } }); assert.equal(twice.statusCode, 409); assert.match(twice.body.error, /sent already/); assert.deepEqual(twice.written, {});
  /* A request goes along as well, and one from before is still known by its place. */
  const wish = { status: 'new', sentence: 'Please prioritise this task', taskKey: 'dew_tasks/a', firstId: 'a' }, moved = { __id: 'b', firstId: 'a', topic: 'Poster', status: 'pending', assignees: ['dew'] }; assert.match((await drawn({ event_tasks: [moved] }, [wish])).body, /1 request sent/);
  assert.match((await drawn({ event_tasks: [moved] }, [{ ...wish, taskKey: 'event_tasks/b', firstId: undefined }])).body, /1 request sent/); assert.doesNotMatch((await drawn({ event_tasks: [moved] }, [{ ...wish, taskKey: 'dew_tasks/z', firstId: 'z' }])).body, /request sent/);
  assert.ok(sent.tasks.every(t => !JSON.stringify(t).includes('"first"')), 'what the page is told of a request is what it was');
});
