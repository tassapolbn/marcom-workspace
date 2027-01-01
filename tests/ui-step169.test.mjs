/* Step 169: what a second look at the checklists and the ready-made lists has found (steps 134 to 136). The app's own boards, form
   and scripts run on a small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, plain } from './board-page.mjs';

const today = '2026-12-17', dew = { done: true, by: 'dew', on: today };
const step = (text, place, by, on = today) => ({ text, place, done: !!by, ...(by ? { by, on } : {}) });
const many = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['m' + i, step('Step number ' + (i + 1), i + 1)]));
const two = () => ({ a: step('Brief', 1, 'boss'), b: step('Print', 2, 'boss') });
/* A card that Boss and Dew share, with its steps open on the tab of Boss. */
const shared = (checks = two(), more) => { const h = boardPage().share('s', 'in-progress', ['boss', 'dew'], { checks, ...more }).draw(); return h.press(box(h).querySelector('.tc-checks-head')); };
const box = h => h.card('s').querySelector('.tc-checks'), rows = h => box(h).querySelectorAll('.tc-step'), adder = h => box(h).querySelector('.tc-step-add input'), all = h => box(h).querySelector('.tc-checks-all button');
const look = h => rows(h).map(row => (row.getAttribute('aria-checked') === 'true' ? '[x] ' : '[ ] ') + h.text(row));
const enter = (h, text) => { h.type(adder(h), text); return h.run(adder(h).closest('form'), 'onsubmit'); };
const paste = (h, el, text) => { h.run(el, 'onpaste', { target: el, clipboardData: { getData: () => text }, preventDefault() {} }); return h; };
const key = (h, el, name, more) => h.run(el, 'onkeydown', { key: name, target: el, preventDefault() {}, stopPropagation() {}, ...more });
/* What a teammate does while Boss types on the card: the board waits. */
const meanwhile = (h, change) => { h.type(adder(h), ''); return h.change('s', change).draw(); };
const texts = change => Object.values(change).filter(s => s && s.text).map(s => s.text);

/* ---- 1. A press does what it shows ---- */
test('"Mark as done" and the round tick only finish: a teammate who was quicker is not undone', () => {
  for (const press of [h => all(h), h => h.card('s').querySelector('.task-check')]) for (const status of ['done', 'canceled']) {
    const h = meanwhile(shared(), { status, done: status === 'done' }), at = press(h); assert.ok(at && !h.card('s').querySelector('.task-check').classList.contains('checked'), 'the board has not heard of it yet'); adder(h).blur(); h.press(at).wait(300);
    if (status === 'canceled' && !at.closest('.tc-checks')) { assert.equal(h.writes[0][2].status, 'done', 'the round tick of a canceled card finishes it, as before'); continue; }
    assert.deepEqual(h.writes, []); assert.equal(h.column('s'), status); assert.deepEqual(h.toasts.map(t => t.text), [status === 'done' ? 'Somebody else has finished this card already.' : 'Somebody else has canceled this card in the meantime.']);
  }
  const open = boardPage().share('s', 'done', ['boss', 'dew'], { done: true, statusBefore: 'pending', doneOn: today, checks: two() }).draw(); open.c.kbFoldSet('boss', 'done', false); open.draw(); open.press(box(open).querySelector('.tc-checks-head')); const tick = open.card('s').querySelector('.task-check'); meanwhile(open, { status: 'pending', done: false }); open.press(tick); assert.deepEqual(open.writes, []); assert.match(open.toasts.at(-1).text, /opened this card again/);
  const h = shared(); h.press(all(h)); assert.equal(h.writes[0][2].status, 'done', 'and without anybody it finishes'); h.answer().wait(300); h.press(h.card('s').querySelector('.task-check')); assert.equal(h.writes[0][2].status, 'in-progress', 'the round tick takes it back');
});

test('a step is ticked or not as its box has shown it', () => {
  const h = meanwhile(shared({ a: step('Brief', 1), b: step('Print', 2) }), { 'checks.a.done': true, 'checks.a.by': 'dew', 'checks.a.on': today }); assert.equal(look(h)[0], '[ ] Brief');
  h.press(rows(h)[0]); assert.deepEqual(h.writes, [], 'Dew has ticked it already'); assert.equal(look(h)[0], '[x] Brief Dew, today'); h.press(rows(h)[0]); assert.deepEqual(h.writes, [['event_tasks', 's', { 'checks.a.done': false, 'checks.a.by': '', 'checks.a.on': '' }]], 'now it shows a tick, so the press takes it away');
  const off = meanwhile(shared(), { 'checks.b': null }); off.press(rows(off)[1]); assert.deepEqual(off.writes, []); assert.deepEqual(look(off), ['[x] Brief Boss, today'], 'a step that is off by now goes from the page');
});

/* ---- 2. Nothing that was typed is lost ---- */
test('a step for a card that is gone is said with its words, and they stay in the field', () => {
  const h = shared(); h.type(adder(h), 'Send the link'); h.c.eventTasks.length = 0; const field = adder(h); h.run(field.closest('form'), 'onsubmit'); assert.deepEqual(h.writes, []); assert.equal(field.value, 'Send the link');
  assert.equal(h.toasts.at(-1).text, 'This card is not there any more, so \u201cSend the link\u201d was not added.'); paste(h, field, '\none\ntwo'); assert.match(h.toasts.at(-1).text, /so these 3 steps were not added/); assert.equal(field.value, 'Send the link');
});

test('a step that was refused while the next one is typed can be added once more', async () => {
  const h = shared(); h.refuse = 'unavailable'; enter(h, 'Send the link'); h.type(adder(h), 'Hang it'); await h.settle(); let said = h.toasts.at(-1); assert.match(said.text, /^Could not save the new step \u201cSend the link\u201d: /); assert.equal(said.actionLabel, 'Try again'); assert.equal(adder(h).value, 'Hang it'); assert.equal(rows(h).length, 2);
  said.action(); await h.settle(); assert.notEqual(h.toasts.at(-1), said, 'refused again, said again'); said = h.toasts.at(-1); h.refuse = false; said.action(); assert.deepEqual(texts(h.writes[0][2]), ['Send the link']); assert.equal(rows(h).length, 3); assert.equal(adder(h).value, 'Hang it');
  h.answer(); h.refuse = 'unavailable'; adder(h).value = ''; enter(h, 'Third'); await h.settle(); assert.equal(adder(h).value, 'Third', 'nothing typed yet: there it is again'); assert.ok(!h.toasts.at(-1).action);
  h.type(adder(h), 'Fourth'); const left = adder(h); left.blur(); h.run(left, 'onblur'); await h.settle(); assert.equal(h.toasts.at(-1).actionLabel, 'Try again', 'whoever has gone on to something else is asked'); h.c.eventTasks.length = 0; h.toasts.at(-1).action(); assert.match(h.toasts.at(-1).text, /not there any more, so \u201cFourth\u201d/);
});

test('several lines that were refused come back as several, also the one that makes the card full', async () => {
  const h = shared(many(57)); h.refuse = 'unavailable'; h.type(adder(h), ''); paste(h, adder(h), 'one, two\nthree\nfour'); assert.ok(!adder(h), 'sixty: no field'); await h.settle(); assert.equal(rows(h).length, 57); assert.ok(!adder(h).value, 'the field is there again');
  assert.match(h.toasts.at(-1).text, /^Could not save the 3 new steps: /); h.refuse = false; h.toasts.at(-1).action(); assert.deepEqual(texts(h.writes[0][2]), ['one, two', 'three', 'four']);
  const few = shared(); few.refuse = 'unavailable'; few.type(adder(few), ''); paste(few, adder(few), 'one\ntwo'); await few.settle(); assert.ok(!adder(few).value, 'not as one step in the field, although somebody is still there'); assert.equal(few.toasts.at(-1).actionLabel, 'Try again');
});

/* ---- 3. What does not fit is said before anything is changed ---- */
test('a step for which a teammate has taken the last place stays in the field', () => {
  const h = meanwhile(shared(many(59)), { 'checks.z': step('From Dew', 60) }), field = adder(h); enter(h, 'Mine'); assert.deepEqual(h.writes, []); assert.equal(field.value, 'Mine'); assert.equal(h.toasts.at(-1).text, 'A card holds 60 steps at most, so \u201cMine\u201d was not added.');
});

test('a line that is too long is said with its first words, on the card and in the form, and nothing is changed', () => {
  const long = 'ก'.repeat(150) + ' and more words', h = shared(); h.type(adder(h), 'After'); adder(h).setSelectionRange(0, 0); paste(h, adder(h), 'one\n' + long + '\ntwo '); assert.deepEqual(h.writes, []); assert.equal(adder(h).value, 'After'); assert.match(h.toasts.at(-1).text, /^A step has 160 letters at most, so nothing was added\. This line is longer: \u201cก{40}\.\.\.\u201d$/);
  h.c.openEdit('boss', 's'); const field = h.field('ck-rows').children[1].querySelector('.ck-text'); field.setSelectionRange(5, 5); paste(h, field, '\n' + long); assert.equal(h.field('ck-rows').children.length, 2); assert.equal(field.value, 'Print'); assert.equal(h.toasts.length, 2);
  field.setSelectionRange(0, 0); paste(h, field, 'x\n' + 'y'.repeat(155)); assert.equal(h.toasts.length, 2, 'exactly 160 with its own words'); assert.equal(h.field('ck-rows').children.length, 3);
});

/* ---- 4. In the form ---- */
const list = h => h.field('ck-rows').children, field = (h, i) => list(h)[i].querySelector('.ck-text'), form = h => list(h).map(row => (row.querySelector('.ck-tick').getAttribute('aria-checked') === 'true' ? '[x] ' : '[ ] ') + row.querySelector('.ck-text').value);
const edit = (checks = two()) => { const h = boardPage().put('boss', 's', 'in-progress', { checks }).draw(); h.c.openEdit('boss', 's'); return h; };
const at = (h, i, from, to = from) => { field(h, i).focus(); field(h, i).setSelectionRange(from, to); return field(h, i); };
const saved = async h => { h.writes.length = 0; h.c.saveTask(); await h.settle(); return Object.fromEntries(Object.entries(h.writes.at(-1)[2]).filter(([name]) => /^checks/.test(name))); };

test('Enter before the first letter of a step puts an empty one above it: the step keeps its tick and its name', async () => {
  const h = edit(); key(h, at(h, 1, 0), 'Enter'); assert.deepEqual(form(h), ['[x] Brief', '[ ] ', '[x] Print']); assert.ok(h.document.activeElement === field(h, 2)); assert.equal(field(h, 2).selectionStart, 0, 'the caret goes with the words'); assert.equal(list(h)[2].dataset.step, 'b');
  key(h, at(h, 2, 0), 'Enter'); assert.equal(list(h).length, 3); assert.ok(h.document.activeElement === field(h, 1), 'there is an empty one already'); h.type(field(h, 1), 'Thai proof'); const out = await saved(h), [name] = Object.keys(out).filter(n => !/checks\.[ab]\b/.test(n));
  assert.deepEqual(out, { [name]: { text: 'Thai proof', place: 2, done: false }, 'checks.b.place': 3 }); const none = edit(); key(none, at(none, 1, 0), 'Enter'); assert.deepEqual(await saved(none), {}, 'an empty row that nobody fills changes nothing');
});

test('the same with a paste, with the Enter of a phone, and in the middle as before', () => {
  const h = edit(); paste(h, at(h, 1, 0), 'one\ntwo\n'); assert.deepEqual(form(h), ['[x] Brief', '[ ] one', '[ ] two', '[x] Print']); assert.equal(list(h)[3].dataset.step, 'b');
  const phone = edit(); phone.type(field(phone, 1), '\nPrint'); assert.deepEqual(form(phone), ['[x] Brief', '[ ] ', '[x] Print']); assert.equal(list(phone)[2].dataset.step, 'b');
  const middle = edit(); key(middle, at(middle, 1, 2), 'Enter'); assert.deepEqual(form(middle), ['[x] Brief', '[x] Pr', '[ ] int']); const over = edit(); paste(over, at(over, 1, 0, 5), 'one\ntwo'); assert.deepEqual(form(over), ['[x] Brief', '[x] one', '[ ] two'], 'written over all of it');
  const full = edit(many(60)); full.type(field(full, 0), 'a\nb'); assert.equal(list(full).length, 60); assert.equal(field(full, 0).value, 'a\nb', 'no room: not a letter is lost');
});

test('Undo of a removed step never makes a sixty-first; an empty row gives way to it', () => {
  const h = edit(many(60)); h.press(list(h)[5].querySelector('.ck-del')); const undo = h.toasts.at(-1).undo; h.press(h.field('ck-more')); undo(); assert.equal(list(h).length, 60); assert.equal(form(h)[5], '[ ] Step number 6');
  h.press(list(h)[5].querySelector('.ck-del')); const again = h.toasts.at(-1).undo; h.press(h.field('ck-more')); h.type(field(h, 59), 'One more'); again(); assert.equal(list(h).length, 60); assert.equal(h.toasts.at(-1).text, 'A card holds 60 steps at most, so \u201cStep number 6\u201d was not put back.'); assert.equal(form(h)[59], '[ ] One more');
});

test('a step that a teammate has taken off comes back only with new words, and then all of it', async () => {
  const tick = h => h.press(list(h)[1].querySelector('.ck-tick')), words = h => h.type(field(h, 1), 'Print it twice');
  for (const [change, want] of [[() => {}, {}], [tick, {}], [words, { 'checks.b': { text: 'Print it twice', place: 2, done: true, by: 'boss', on: today } }]]) for (const gone of [null, { done: false, by: '', on: '' }]) { const h = edit(); change(h); h.change('s', { 'checks.b': gone }); assert.deepEqual(await saved(h), want); }
  const both = edit(); h2(both); assert.deepEqual(await saved(both), {}); function h2(h) { h.press(list(h)[1].querySelector('.ck-del')); h.change('s', { 'checks.b': null }); }
});

test('an older form does not take off a step to which a teammate has given other words', async () => {
  const h = edit(); h.press(list(h)[1].querySelector('.ck-del')); h.change('s', { 'checks.b.text': 'Print it on Monday' }); assert.deepEqual(await saved(h), {}); const ticked = edit(); ticked.press(list(ticked)[1].querySelector('.ck-del')); ticked.change('s', { 'checks.b.on': '2026-12-16' }); assert.deepEqual(await saved(ticked), { 'checks.b': null }, 'another tick is no other step');
});

test('an Escape that only ends a Thai or Chinese word leaves what is typed on the card', () => {
  const h = shared(); h.type(adder(h), 'ส่งลิงก์'); for (const more of [{ isComposing: true }, { keyCode: 229 }]) { key(h, adder(h), 'Escape', more); assert.equal(adder(h).value, 'ส่งลิงก์'); } key(h, adder(h), 'Escape'); assert.equal(adder(h).value, '');
});

/* ---- 5. Ready-made lists: two people at one list ---- */
const LISTS = 'sop_templates/lists', DESIGN = ['Brief', 'Draft', 'Print'], kept = h => plain(h.docs[LISTS]).lists;
const lists = more => boardPage({ templates: true, docs: { [LISTS]: { lists: { design: { name: 'Design', place: 1, steps: DESIGN }, event: { name: 'Event', place: 2, steps: ['Venue'] } } } }, ...more });
const pick = (h, name) => h.press(h.field('sop-boss-lists').querySelectorAll('button').find(b => h.text(b).startsWith(name)));
const write = (h, name, steps) => h.type(h.field('list-name'), name).type(h.field('list-steps'), steps.join('\n'));
const store = async h => { h.press(h.field('list-save')); await h.settle(); return h; };
const say = async (h, yes) => { h.press(yes ? h.field('uxp-ok') : h.field('uxp-modal-foot').querySelector('.btn-ghost')); await h.settle(); return h; };
const asks = h => !!h.document.querySelector('#uxp-modal.open'), byEye = (h, change) => h.doc(LISTS, change);

test('one changes the name and the other the steps of the same list: both stay, and nobody is asked', async () => {
  const h = lists(); pick(h, 'Design'); write(h, 'Artwork', DESIGN); byEye(h, { 'lists.design.steps': [...DESIGN, 'Archive'] }); await store(h); assert.ok(!asks(h)); h.answer(); assert.deepEqual(kept(h).design, { name: 'Artwork', place: 1, steps: [...DESIGN, 'Archive'] });
  const back = lists(); pick(back, 'Design'); write(back, 'Design', ['Brief']); byEye(back, { 'lists.design.name': 'Artwork' }); await store(back); back.answer(); assert.deepEqual(kept(back).design, { name: 'Artwork', place: 1, steps: ['Brief'] });
  const twins = lists(); pick(twins, 'Design'); write(twins, 'Design', ['Brief']); byEye(twins, { 'lists.design.steps': ['Brief'] }); await store(twins); assert.ok(!asks(twins), 'both have done the same');
});

test('both change the steps: it is asked whose are to stay, and what is not taken can still be opened', async () => {
  const start = async () => { const h = lists(); pick(h, 'Design'); write(h, 'Design', ['Brief', 'Mine']); byEye(h, { 'lists.design.steps': ['Brief', 'Theirs'], 'lists.design.name': 'Artwork' }); await store(h); assert.ok(asks(h)); assert.deepEqual(h.writes, []); return h; };
  const mine = await start(); assert.equal(mine.text(mine.field('uxp-modal-body')), 'While you had this checklist open, somebody else has saved it as "Artwork", with these steps: Brief, Theirs.'); await say(mine, true); mine.answer(); assert.deepEqual(kept(mine).design, { name: 'Artwork', place: 1, steps: ['Brief', 'Mine'] }, 'the name was only changed by the other one');
  const theirs = await start(); await say(theirs, false); assert.deepEqual(theirs.writes, []); const said = theirs.toasts.at(-1); assert.equal(said.text, 'Your changes to "Artwork" were not saved.'); assert.equal(said.actionLabel, 'Open again'); theirs.dirty = 0; said.action();
  assert.deepEqual([theirs.field('list-name').value, theirs.field('list-steps').value], ['Artwork', 'Brief\nMine']); await store(theirs); assert.ok(!asks(theirs), 'now the steps of the other one were seen'); theirs.answer(); assert.deepEqual(kept(theirs).design.steps, ['Brief', 'Mine']);
  /* A third version comes while the question is open. */
  const third = await start(); byEye(third, { 'lists.design.steps': ['Something else'] }); await say(third, true); assert.ok(asks(third)); assert.match(third.text(third.field('uxp-modal-body')), /Something else/);
});

test('a list that was deleted while it was open comes back with what stands in the dialog', async () => {
  const h = lists(); pick(h, 'Design'); write(h, 'Design', ['Brief']); byEye(h, { 'lists.design': null }); await store(h); assert.ok(!asks(h)); h.answer(); assert.deepEqual(kept(h).design, { name: 'Design', place: 1, steps: ['Brief'] });
});

test('a list is deleted as it stands in the database, and Undo brings exactly that back; one that is gone is said', async () => {
  const h = lists(); pick(h, 'Design'); h.press(h.field('list-del')); byEye(h, { 'lists.design.steps': ['Newer'] }); await say(h, true); h.answer(); assert.ok(!kept(h).design); h.toasts.at(-1).undo(); await h.settle(); h.answer(); assert.deepEqual(kept(h).design, { name: 'Design', place: 1, steps: ['Newer'] });
  const gone = lists(); pick(gone, 'Design'); gone.press(gone.field('list-del')); byEye(gone, { 'lists.design': null }); await say(gone, true); assert.deepEqual(gone.writes, []); assert.equal(gone.toasts.at(-1).text, 'Somebody else has deleted this checklist already.'); assert.ok(!gone.toasts.at(-1).undo);
  const again = lists(); pick(again, 'Design'); again.press(again.field('list-del')); await say(again, true); again.answer(); const { undo } = again.toasts.at(-1); byEye(again, { 'lists.design': { name: 'By Eye', place: 1, steps: ['x'] } }); undo(); await again.settle(); assert.deepEqual(again.writes, [], 'Undo never writes over what is there');
});

test('the very first savings of two people are both there', async () => {
  const none = () => lists({ docs: { [LISTS]: null } }), h = none(); pick(h, 'Design'); write(h, 'Design', ['Brief']); const { doc } = h; h.docs[LISTS] = { lists: { design: { name: 'Design', place: 1, steps: ['Old'] }, photo: { name: 'Photo', place: 2, steps: ['By Eye'] } } }; /* Eye's has arrived, and this page has not heard yet */
  await store(h); assert.ok(asks(h), 'their design is another one than the one that was opened'); await say(h, true); h.answer(); assert.deepEqual(kept(h), { design: { name: 'Design', place: 1, steps: ['Brief'] }, photo: { name: 'Photo', place: 2, steps: ['By Eye'] } }); assert.ok(doc);
  const fresh = none(); fresh.press(fresh.field('sop-boss-lists').querySelector('.sop-list-new')); write(fresh, 'Mine', ['x']); fresh.docs[LISTS] = { lists: { photo: { name: 'Photo', place: 7, steps: ['By Eye'] } } }; await store(fresh); fresh.answer(); const made = Object.values(kept(fresh)).find(l => l.name === 'Mine'); assert.equal(made.place, 8, 'last, also after what came just now'); assert.ok(kept(fresh).photo);
});

test('when only the answer of the database is lost, nobody is asked about the own change, and Undo still brings the list back', async () => {
  const h = lists(); pick(h, 'Design'); write(h, 'Design', ['Brief']); h.lose(); await store(h); await h.settle(); assert.ok(!asks(h)); assert.deepEqual(h.writes, [], 'not written a second time'); assert.deepEqual(kept(h).design.steps, ['Brief']);
  pick(h, 'Event'); h.press(h.field('list-del')); h.lose(); await say(h, true); await h.settle(); assert.equal(h.toasts.at(-1).text, 'Checklist deleted'); assert.ok(!kept(h).event); h.toasts.at(-1).undo(); await h.settle(); h.answer(); assert.deepEqual(kept(h).event.steps, ['Venue']);
});

test('"Open again" never replaces another list that is being changed', async () => {
  const h = lists(); h.refuse = 'unavailable'; pick(h, 'Design'); write(h, 'Design', ['Brief', 'Mine']); await store(h); const said = h.toasts.at(-1); assert.equal(said.actionLabel, 'Open again'); let answer; h.c.MarcomDialogs.requestClose = (id, title, close, stay) => { assert.equal(id, 'list-modal'); if (answer) close(); else stay(); };
  pick(h, 'Event'); write(h, 'Event', ['Half typed']); said.action(); assert.equal(h.field('list-steps').value, 'Half typed'); const still = h.toasts.at(-1); assert.equal(still.text, '"Design" is not saved yet.'); answer = true; still.action(); assert.equal(h.field('list-steps').value, 'Brief\nMine');
});

/* ---- 6. A template whose list could not be loaded ---- */
test('a template says so when its list could not be loaded, and the form opens all the same', () => {
  const h = lists({ docs: { [LISTS]: null, 'sop_templates/main': { terms: [{ id: 't1', name: 'Term 1', events: [{ id: 'e1', name: 'Sports Day', tasks: [{ id: 'k1', title: 'Poster', list: 'design' }, { id: 'k2', title: 'Tent' }] }] }] } } }), go = i => { h.toasts.length = 0; h.press(h.field('sop-boss-right').querySelectorAll('.sop-task')[i].querySelector('button')); };
  h.c.answers = { sop: true, 'ready-made lists': false }; go(0); assert.equal(h.field('m-topic').value, 'Sports Day: Poster'); assert.deepEqual(h.toasts.map(t => t.text), ['The checklists could not be loaded, so this card comes without its steps.']); go(1); assert.deepEqual(h.toasts, [], 'one that brings no list says nothing');
  h.c.answers = { sop: true }; h.field('m-topic').value = ''; go(0); assert.equal(h.field('m-topic').value, ''); assert.match(h.toasts[0].text, /still loading/);
});

/* ---- 7. The search of the app ---- */
test('the search finds a shared card that nobody has been given yet, once, and leads to it on the Event Board', () => {
  const cards = [{ __src: 'event', id: 'free', topic: 'Tent', assignees: [], checks: { a: step('Ask the supplier', 1) } }, { __src: 'event', id: 'given', topic: 'Tent poles', assignees: ['dew'] }], c = vm.createContext({ MORDER: ['boss', 'dew'], eventTasks: cards, taskAssignees: t => t.assignees, topicOf: t => t.topic, nm: w => w.toUpperCase(), fdt: d => d, tOf: w => cards.filter(t => t.assignees[0] === w), eOf: () => [], nOf: () => [], lkOf: () => [], MarcomChecks: { words: t => Object.values(t.checks).map(s => s.text).join('\n') } }); c.window = c;
  vm.runInContext(between('  function marcomFind(q){', '  /* ---------- master render'), c); assert.deepEqual(plain(c.marcomFind('tent')).map(r => [r.w, r.id, r.sub]), [['dew', 'given', 'DEW'], ['', 'free', 'Nobody yet']]); assert.deepEqual(plain(c.marcomFind('supplier')).map(r => r.id), ['free']);
  const did = [], p = vm.createContext({ cmdkItems: [], closeCmdk: () => did.push('close'), showTask: (w, id, more) => did.push([w, id, plain(more)]), evbShowTask: id => did.push(id) }); for (const r of plain(c.marcomFind('tent'))) vm.runInContext('(function(r){' + between("        cmdkItems.push({key:[r.kind,r.w,r.id].join(),run:r.kind==='task'", '\n') + '})', p)(r); p.cmdkItems.forEach(item => item.run()); assert.deepEqual(did, ['close', ['dew', 'given', { open: true }], 'close', 'free']);
});
