/* Step 135: ready-made lists. The Templates page, the form, the app's questions and ready-lists.js run here on a small
   page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { boardPage, css, html, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 135: ready-made')).split(/\/\* Step 13[6-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const same = (a, b, what) => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & \'co\'';
const DESIGN = ['Brief', 'First draft', 'Thai proof', 'Approval', 'Final files', 'Print or post'], PHOTO = ['Shot list', 'Equipment', 'Shoot', 'Select and edit', 'Upload', 'Send the link'], EVENT = ['Venue', 'Suppliers', 'Signs', 'Run sheet', 'Photographer', 'Thank-you post'];
const LISTS = 'sop_templates/lists', MAIN = 'sop_templates/main';
const three = () => ({ design: { name: 'Design', place: 1, steps: DESIGN }, photo: { name: 'Photo and video', place: 2, steps: PHOTO }, event: { name: 'Event', place: 3, steps: EVENT } });

/* The Templates page; kept: lists that were saved before. */
const page = (options, kept) => boardPage({ templates: true, docs: { [LISTS]: kept ? { lists: kept } : null }, ...options });
const bar = (h, who = 'boss') => h.field('sop-' + who + '-lists');
const names = (h, who) => bar(h, who).querySelectorAll('button').map(h.text);
const pick = (h, name, who) => h.press(bar(h, who).querySelectorAll('button').find(b => h.text(b).startsWith(name)));
const isOpen = h => h.field('list-modal').classList.contains('open');
const inside = h => [h.field('list-name').value, h.field('list-steps').value];
const write = (h, name, steps) => h.type(h.field('list-name'), name).type(h.field('list-steps'), steps);
const save = h => h.press(h.field('list-save'));
const kept = h => plain(h.docs[LISTS]).lists;
/* The app's own question: its words, and the answer. */
const question = h => h.text(h.field('uxp-modal-body'));
const say = async (h, yes) => { h.press(yes ? h.field('uxp-ok') : h.field('uxp-modal-foot').querySelector('.btn-ghost')); await h.settle(); return h; };

/* ---- What lists there are ---- */
test('to begin with there are the three lists of the plan, in their order', () => {
  const h = page(); assert.deepEqual(plain(h.c.MarcomLists.all()).map(l => [l.id, l.name, l.steps]), [['design', 'Design', DESIGN], ['photo', 'Photo and video', PHOTO], ['event', 'Event', EVENT]]);
  assert.deepEqual(names(h), ['Design 6', 'Photo and video 6', 'Event 6', 'New checklist']); assert.deepEqual(names(h, 'junior'), names(h)); assert.deepEqual(h.writes, [], 'nothing is saved for that'); assert.deepEqual(h.errors, []);
});
test('until the database has answered there is no list, neither to change nor to use; a refusal is said', () => {
  const h = page(), look = answered => { h.c.answers = { sop: true, ...answered }; h.c.__sopDraw(); h.c.MarcomChecks.offer(); return h.text(bar(h)); };
  assert.ok(!/Design|New/.test(look({}))); assert.equal(plain(h.c.MarcomLists.all()).length, 0); h.c.openAdd('boss'); h.press(h.field('m-checks-add')); assert.equal(h.field('ck-lists').hidden, true);
  assert.match(look({ 'ready-made lists': false }), /could not be loaded/i); assert.equal(h.field('ck-lists').hidden, true); assert.match(look({ 'ready-made lists': true }), /Design 6.*New checklist/); assert.equal(h.field('ck-lists').hidden, false, 'they come into a form that is open already');
});
test('what does not look like a list is left out; the others stand in their order, and by name in the same place', () => {
  const h = page({}, { b: { name: 'B', place: 2, steps: ['x'] }, a: { name: '  A  long ', place: 2, steps: ['  one ', '', 'two'] }, z: { name: 'Z', place: 1, steps: [] }, q: { name: ' ', steps: ['x'] }, r: null, s: { name: 'S' }, "t')": { name: 'T', steps: ['x'] }, n: { name: 'No place', steps: ['x'] } });
  assert.deepEqual(plain(h.c.MarcomLists.all()).map(l => [l.id, l.name, l.steps]), [['n', 'No place', ['x']], ['z', 'Z', []], ['a', 'A long', ['one', 'two']], ['b', 'B', ['x']]]);
  assert.deepEqual(plain(page({}, {}).c.MarcomLists.all()), [], 'and when all are deleted, there are none');
  assert.deepEqual(plain(page({ docs: { [LISTS]: {} } }).c.MarcomLists.all()), []);
});

/* ---- To change them ---- */
test('a list is opened and changed; the first change saves all three, a later one only that list', () => {
  const h = page(); pick(h, 'Design'); assert.ok(isOpen(h)); assert.equal(h.text(h.field('list-title')), 'Change this checklist'); assert.deepEqual(inside(h), ['Design', DESIGN.join('\n')]); assert.equal(h.field('list-count').textContent, '6'); assert.equal(h.field('list-del').hidden, false);
  write(h, '  Design   work ', DESIGN.concat('Archive').join('\n')); assert.equal(h.field('list-count').textContent, '7'); save(h); assert.ok(!isOpen(h));
  const now = { name: 'Design work', place: 1, steps: [...DESIGN, 'Archive'] }; assert.deepEqual(h.writes, [['sop_templates', 'lists', { lists: { ...three(), design: now } }, 'merge']]); h.answer(); assert.deepEqual(names(h), ['Design work 7', 'Photo and video 6', 'Event 6', 'New checklist']);
  pick(h, 'Event'); write(h, 'Event', 'Venue'); save(h); assert.deepEqual(h.writes, [['sop_templates', 'lists', { 'lists.event': { name: 'Event', place: 3, steps: ['Venue'] } }]]); h.answer(); assert.deepEqual(names(h), ['Design work 7', 'Photo and video 6', 'Event 1', 'New checklist']); assert.deepEqual(kept(h), { ...three(), design: now, event: { name: 'Event', place: 3, steps: ['Venue'] } });
});
test('a new list comes last, in Thai as well, and the keyboard waits in its name', () => {
  const h = page({}, three()); pick(h, 'New'); assert.equal(h.text(h.field('list-title')), 'New checklist'); assert.equal(h.text(h.field('list-hint')), 'One step in each line.'); assert.deepEqual(inside(h), ['', '']); assert.equal(h.field('list-del').hidden, true); same(h.document.activeElement, h.field('list-name')); assert.equal(h.field('list-count').textContent, '');
  write(h, 'งานวันพ่อ', 'จองห้องประชุม\nส่งจดหมายเชิญ'); save(h); const [[, , change]] = h.writes, [name] = Object.keys(change); assert.match(name, /^lists\.l\w{4,}$/); assert.deepEqual(change[name], { name: 'งานวันพ่อ', place: 4, steps: ['จองห้องประชุม', 'ส่งจดหมายเชิญ'] });
  h.answer(); assert.deepEqual(names(h).slice(-2), ['งานวันพ่อ 2', 'New checklist']); pick(h, 'Design'); assert.deepEqual(inside(h)[0], 'Design', 'the next one opens with its own words'); assert.equal(h.field('list-del').hidden, false);
  const first = page({}, {}); pick(first, 'New'); write(first, 'One', 'a'); save(first); assert.equal(Object.values(first.writes[0][2])[0].place, 1);
});
test('a list from a letter: each line is a step, without its dots, boxes and numbers', () => {
  const h = page(); pick(h, 'New'); write(h, 'Letter', '- Gate\n\n  • Hall\n1. Pool\n[x] Library\n๒. ห้องศิลปะ\n3D print\n'); assert.equal(h.field('list-count').textContent, '6'); save(h);
  assert.deepEqual(Object.values(h.writes[0][2].lists).at(-1).steps, ['Gate', 'Hall', 'Pool', 'Library', 'ห้องศิลปะ', '3D print']);
});
test('what is missing or too much is said, and the dialog stays open with every word', () => {
  const h = page(), many = n => Array.from({ length: n }, (_, i) => 'Step ' + (i + 1)).join('\n'), refused = (name, steps, field, words) => {
    pick(h, 'New'); write(h, name, steps); h.toasts.length = 0; save(h); assert.ok(isOpen(h), name); assert.deepEqual(inside(h), [name, steps]); same(h.document.activeElement, h.field(field), words); assert.match(h.toasts[0].text, words); assert.deepEqual(h.writes, []);
  };
  refused('  ', 'a', 'list-name', /give the checklist a name/); refused('Open Day', ' \n- ', 'list-steps', /at least one step/); refused(' event', 'a', 'list-name', /already a checklist with this name/); refused('Open Day', many(61), 'list-steps', /60 steps at most\. These are 61/);
  refused('Open Day', 'a\n' + 'ก'.repeat(161) + '\nb', 'list-steps', new RegExp('160 letters at most: "ก{40}\\.\\.\\."$'));
  pick(h, 'New'); write(h, 'Open Day', many(59) + '\n' + 'ก'.repeat(160)); save(h); assert.ok(!isOpen(h)); assert.equal(Object.values(h.writes[0][2].lists).at(-1).steps.length, 60); h.writes.length = 0;
  pick(h, 'Event'); write(h, 'EVENT', 'Venue'); save(h); assert.equal(h.writes.length, 1, 'its own name is not in the way');
});
test('two people change two lists at the same moment, and both changes stay', () => {
  const h = page({}, three()); pick(h, 'Design'); write(h, 'Design', 'Brief'); h.doc(LISTS, { 'lists.event.steps': ['Venue', 'Food'], 'lists.new1': { name: 'By Eye', place: 4, steps: ['x'] } }); assert.deepEqual(inside(h), ['Design', 'Brief'], 'what is typed is not touched');
  save(h); h.answer(); assert.deepEqual(names(h), ['Design 1', 'Photo and video 6', 'Event 2', 'By Eye 1', 'New checklist']);
  const first = page(); pick(first, 'Design'); write(first, 'Design', 'Brief'); first.doc(LISTS, { lists: { ...three(), new1: { name: 'By Eye', place: 4, steps: ['x'] } } }, 'set'); save(first); first.answer(); assert.deepEqual(names(first), ['Design 1', 'Photo and video 6', 'Event 6', 'By Eye 1', 'New checklist'], 'also when both of them make the very first change');
});
test('closing asks when something was typed, and only then', () => {
  const h = page(); pick(h, 'Design'); h.press(h.field('list-cancel')); assert.ok(!isOpen(h)); assert.deepEqual(h.asked, []);
  pick(h, 'Design'); h.dirty = 1; h.press(h.field('list-modal').querySelector('.modal-close')); assert.ok(isOpen(h)); assert.deepEqual(h.asked, ['Discard your changes?']); h.press(h.field('list-modal')); assert.equal(h.asked.length, 2, 'a press beside it as well'); h.press(h.field('list-steps')); assert.equal(h.asked.length, 2, 'not one inside');
});
test('who does not look after the templates reads the lists and changes nothing', () => {
  for (const role of ['designer', 'dew']) {
    const h = page({ role, open: 'junior' }); assert.deepEqual(names(h, 'junior'), ['Design 6', 'Photo and video 6', 'Event 6']); pick(h, 'Design', 'junior'); assert.equal(h.text(h.field('list-title')), 'Checklist'); assert.deepEqual(['list-name', 'list-steps'].map(id => h.field(id).readOnly), [true, true]);
    assert.deepEqual(['list-del', 'list-save'].map(id => h.field(id).hidden), [true, true]); assert.equal(h.text(h.field('list-cancel')), 'Close'); assert.equal(h.text(h.field('list-hint')), 'Boss and Eye look after the checklists.');
  }
  for (const role of ['admin', 'boss', 'junior']) { const h = page({ role }); assert.ok(names(h).includes('New checklist'), role); pick(h, 'Design'); assert.deepEqual(['list-name', 'list-steps'].map(id => h.field(id).readOnly), [false, false]); assert.deepEqual(['list-del', 'list-save'].map(id => h.field(id).hidden), [false, false]); assert.match(h.text(h.field('list-hint')), /^One step in each line\. Cards that already have these steps stay/); }
  assert.match(read('firestore.rules').replace(/ +/g, ' '), /match \/sop_templates\/\{doc\} \{\s*allow read: if authorized\(\);\s*allow write: if isAdmin\(\) \|\| roleVal\(\) == 'junior';/, 'the same two in the database');
});
test('a list that is not saved comes back with every word: "Open again"', async () => {
  const h = page({}, three()); h.refuse = 'permission-denied'; pick(h, 'Design'); write(h, 'Design', 'Brief\n- Sketch'); save(h); await h.settle(); assert.ok(!isOpen(h)); const said = h.toasts.at(-1); assert.match(said.text, /^Could not save the checklist: /); assert.equal(said.actionLabel, 'Open again');
  h.dirty = 0; said.action(); h.wait(0); assert.ok(isOpen(h)); assert.deepEqual(inside(h), ['Design', 'Brief\n- Sketch']); assert.equal(h.dirty, 1, 'closing asks first'); assert.equal(h.text(h.field('list-title')), 'Change this checklist'); h.refuse = false; save(h); assert.deepEqual(h.writes, [['sop_templates', 'lists', { 'lists.design': { name: 'Design', place: 1, steps: ['Brief', 'Sketch'] } }]]); h.answer();
  h.refuse = 'unavailable'; pick(h, 'New'); write(h, 'Open Day', 'Tour'); save(h); await h.settle(); h.toasts.at(-1).action(); assert.equal(h.text(h.field('list-title')), 'New checklist'); assert.deepEqual(inside(h), ['Open Day', 'Tour']);
  pick(h, 'Event'); write(h, 'Event', 'Venue'); save(h); await h.settle(); h.doc(LISTS, { 'lists.event': null }); h.toasts.at(-1).action(); assert.equal(h.text(h.field('list-title')), 'New checklist', 'somebody deleted it in the meantime'); assert.deepEqual(inside(h), ['Event', 'Venue']); assert.equal(h.field('list-del').hidden, true);
  h.refuse = false; save(h); assert.match(Object.keys(h.writes[0][2])[0], /^lists\.l\w+$/);
});

/* ---- To delete one ---- */
test('a list is deleted after a question, and Undo puts it back as it was', async () => {
  const h = page({}, three()); pick(h, 'Photo'); h.press(h.field('list-del')); assert.equal(question(h), '"Photo and video" will be deleted. Cards that already have its steps stay as they are.'); await say(h, false); assert.ok(isOpen(h)); assert.deepEqual(h.writes, []);
  h.press(h.field('list-del')); await say(h, true); assert.ok(!isOpen(h)); assert.deepEqual(h.writes, [['sop_templates', 'lists', { 'lists.photo': null }]]); h.answer(); assert.deepEqual(names(h), ['Design 6', 'Event 6', 'New checklist']);
  const said = h.toasts.at(-1); assert.equal(said.text, 'Checklist deleted'); said.undo(); assert.deepEqual(h.writes, [['sop_templates', 'lists', { 'lists.photo': three().photo }]]); h.answer(); assert.deepEqual(names(h), ['Design 6', 'Photo and video 6', 'Event 6', 'New checklist']);
  const first = page(); pick(first, 'Photo'); first.press(first.field('list-del')); await say(first, true); const { photo, ...rest } = three(); assert.deepEqual(first.writes, [['sop_templates', 'lists', { lists: rest }, 'merge']], 'also as the very first change'); first.answer(); assert.deepEqual(names(first), ['Design 6', 'Event 6', 'New checklist']);
});
test('a deletion that is refused is said, and one that is not brought back as well', async () => {
  const h = page({}, three()); h.refuse = 'permission-denied'; pick(h, 'Photo'); h.press(h.field('list-del')); await say(h, true); assert.match(h.toasts.at(-1).text, /^Could not save the change: /); assert.ok(names(h).includes('Photo and video 6'));
  h.toasts.find(t => t.undo).undo(); await h.settle(); assert.match(h.toasts.at(-1).text, /^Could not save the checklist: /);
});

/* ---- In the form ---- */
const rows = h => h.field('ck-rows').children, texts = h => rows(h).map(row => row.querySelector('.ck-text').value);
const offer = h => h.field('ck-lists').hidden ? null : h.field('ck-lists').querySelectorAll('button').map(h.text);
const use = (h, name) => h.press(h.field('ck-lists').querySelectorAll('button').find(b => h.text(b) === name));
const type = (h, i, text) => h.type(rows(h)[i].querySelector('.ck-text'), text);
const drafted = (options, lists) => { const h = page(options, lists); h.c.openAdd('boss'); return h.press(h.field('m-checks-add')); };
const store = h => { if (!h.field('m-topic').value) h.field('m-topic').value = 'A job'; h.c.saveTask(); return h.writes.at(-1); };

test('beside the first row the lists are offered; one press puts all the steps of one in', () => {
  const h = drafted(); assert.deepEqual(offer(h), ['Design', 'Photo and video', 'Event']); assert.equal(h.text(h.field('ck-lists')).slice(0, 13), 'Or use a list'); assert.equal(h.field('ck-use').hidden, true); assert.equal(h.field('ck-lists').querySelector('button').getAttribute('title'), DESIGN.join(', ')); h.dirty = 0;
  use(h, 'Photo and video'); assert.deepEqual(texts(h), PHOTO, 'the empty row is gone'); assert.equal(h.field('ck-count').textContent, '0 of 6'); assert.ok(h.dirty > 0); same(h.document.activeElement, h.field('ck-more')); assert.equal(h.toasts.at(-1).text, 'Added "Photo and video", 6 steps'); assert.equal(offer(h), null); assert.equal(h.field('ck-use').hidden, false);
  const [, , data] = store(h); assert.deepEqual(Object.values(data.checks), PHOTO.map((text, i) => ({ text, place: i + 1, done: false }))); assert.ok(Object.keys(data.checks).every(id => /^s\w+$/.test(id)));
});
test('while the checklist opens the form moves up, until the lists under the first row are seen too', () => {
  const opens = (pictures, then) => { const h = page(); let left = pictures; h.c.openAdd('boss'); h.wait(900); h.field('m-checks-wrap').getAnimations = () => left-- > 0 ? [{}] : []; h.seen.length = 0; h.press(h.field('m-checks-add')); if (then) then(h); h.wait(2000); return h.seen; };
  const seen = opens(14); assert.equal(seen.length, 15, 'with each picture, and once more at the end'); assert.ok(seen.every(name => /ck-text/.test(name))); assert.equal(opens(0).length, 1, 'once where nothing moves');
  assert.ok(opens(14, h => { h.c.closeModal(); h.c.openAdd('boss'); }).length < 3, 'not in a form that is another one by now'); assert.match(block, /:has\(#ck-lists:not\(\[hidden\]\)\) \.ck-text\{scroll-margin-bottom:12\dpx;\}/);
});
test('"Use a list" shows the lists again and puts them away; a second list comes after the first, nothing twice', () => {
  const h = drafted({}, { ...three(), extra: { name: 'More', place: 4, steps: ['thai  PROOF', 'Frame', 'Hang'] } }); use(h, 'Design'); assert.equal(h.field('ck-use').getAttribute('aria-expanded'), 'false'); h.press(h.field('ck-use')); assert.deepEqual(offer(h), ['Design', 'Photo and video', 'Event', 'More']); assert.ok(!/Or use/.test(h.text(h.field('ck-lists')))); assert.equal(h.field('ck-use').getAttribute('aria-expanded'), 'true');
  h.press(h.field('ck-use')); assert.equal(offer(h), null); h.press(h.field('ck-use')); use(h, 'More'); assert.deepEqual(texts(h), [...DESIGN, 'Frame', 'Hang']); assert.equal(h.toasts.at(-1).text, 'Added "More", 2 steps'); assert.equal(offer(h), null);
  h.press(h.field('ck-use')); h.dirty = 0; use(h, 'More'); assert.deepEqual(texts(h), [...DESIGN, 'Frame', 'Hang']); assert.equal(h.toasts.at(-1).text, 'All the steps of "More" are there already.'); assert.equal(h.dirty, 0);
  h.press(rows(h)[7].querySelector('.ck-del')); use(h, 'More'); assert.equal(h.toasts.at(-1).text, 'Added "More", 1 step');
});
test('what is typed already stays, and its ticks; only empty rows go', () => {
  const h = drafted(); type(h, 0, 'Ask the teachers'); assert.deepEqual(offer(h), ['Design', 'Photo and video', 'Event'], 'one step is not many yet'); h.press(rows(h)[0].querySelector('.ck-tick')); h.press(h.field('ck-more')); assert.equal(offer(h), null); h.press(h.field('ck-use')); use(h, 'Event');
  assert.deepEqual(texts(h), ['Ask the teachers', ...EVENT]); assert.equal(h.field('ck-count').textContent, '1 of 7');
});
test('Undo takes the steps of the list out again, and nothing else', () => {
  const h = drafted(); type(h, 0, 'Mine'); use(h, 'Event'); type(h, 2, 'Suppliers and food'); const { undo } = h.toasts.at(-1); h.dirty = 0; undo(); assert.deepEqual(texts(h), ['Mine']); assert.ok(h.dirty > 0); assert.deepEqual(offer(h), ['Design', 'Photo and video', 'Event']);
  type(h, 0, ''); use(h, 'Design'); h.toasts.at(-1).undo(); assert.deepEqual(texts(h), [''], 'one empty row waits as before'); use(h, 'Design'); const late = h.toasts.at(-1).undo; h.c.closeModal(); late(); assert.match(h.toasts.at(-1).text, /^The form is closed by now/);
  h.c.openAdd('boss'); late(); assert.equal(rows(h).length, 0); assert.match(h.toasts.at(-1).text, /^The form is closed by now/, 'nor in another form');
  h.press(h.field('m-checks-add')); use(h, 'Design'); h.press(h.field('ck-more')); type(h, 6, 'Written since'); h.press(rows(h)[0].querySelector('.ck-del')); h.toasts.at(-2).undo(); assert.deepEqual(texts(h), ['Written since'], 'what came after it stays');
});
test('a list that a teammate adds comes into a form that is open', () => {
  const h = drafted({}, three()); h.doc(LISTS, { 'lists.new1': { name: 'By Eye', place: 4, steps: ['x'] } }); assert.deepEqual(offer(h), ['Design', 'Photo and video', 'Event', 'By Eye']); use(h, 'By Eye'); assert.deepEqual(texts(h), ['x']);
});
test('a card holds 60 steps: of a list only what has room comes in, and the app says so', () => {
  const steps = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['m' + i, { text: 'Step ' + i, place: i + 1, done: false }])), h = page().put('boss', 'x', 'pending', { checks: steps(57) }).put('boss', 'y', 'pending', { checks: steps(60) }).draw();
  h.c.openEdit('boss', 'x'); h.press(h.field('ck-use')); use(h, 'Design'); assert.deepEqual(texts(h).slice(57), DESIGN.slice(0, 3)); assert.deepEqual(h.toasts.map(t => t.text), ['A card holds 60 steps at most.', 'Added "Design", 3 steps']); assert.equal(h.field('ck-more').hidden, true); same(h.document.activeElement, h.field('ck-use'), 'the keyboard has a place all the same');
  h.c.closeModal(); h.toasts.length = 0; h.c.openEdit('boss', 'y'); h.press(h.field('ck-use')); use(h, 'Design'); assert.equal(rows(h).length, 60); assert.deepEqual(h.toasts.map(t => t.text), ['A card holds 60 steps at most.']);
});
test('a list that is changed or deleted later leaves the cards alone', () => {
  const h = drafted(); use(h, 'Design'); store(h); const [[, , data]] = h.writes.splice(0); h.put('boss', 'x', 'pending', { checks: data.checks }).draw(); const card = () => h.c.MarcomChecks.words(h.find('x')); assert.equal(card(), DESIGN.join('\n'));
  pick(h, 'Design'); write(h, 'Artwork', 'Only this'); save(h); h.answer(); assert.equal(card(), DESIGN.join('\n')); h.doc(LISTS, { 'lists.design': null }); assert.equal(card(), DESIGN.join('\n')); h.c.openEdit('boss', 'x'); assert.deepEqual(texts(h), DESIGN); assert.ok(!JSON.stringify(data).includes('"design"'), 'the card does not know where they came from');
});
test('each form begins with its lists put away', () => {
  const h = page().put('boss', 'x', 'pending', { checks: { a: { text: 'One', place: 1 }, b: { text: 'Two', place: 2 } } }).draw(); h.c.openEdit('boss', 'x'); h.press(h.field('ck-use')); assert.ok(offer(h)); h.c.closeModal(); h.c.openEdit('boss', 'x'); assert.equal(offer(h), null); assert.equal(h.field('ck-use').getAttribute('aria-expanded'), 'false');
});
test('without any list the form is as it was before', () => {
  const h = drafted({}, {}); assert.equal(offer(h), null); assert.equal(h.field('ck-use').hidden, true); type(h, 0, 'One'); h.press(h.field('ck-more')); assert.equal(h.field('ck-use').hidden, true); h.c.MarcomLists = undefined; h.press(rows(h)[1].querySelector('.ck-del')); h.press(h.field('ck-more')); assert.deepEqual(h.errors, []); assert.equal(rows(h).length, 2, 'also where the script has not come');
});
test('the steps of a list go into the draft of a new card', () => {
  const h = drafted(); vm.runInContext(read('assets/task-draft.js'), h.c); h.document.body.addEventListener('change', h.c.__heard = () => {}); const heard = []; h.document.body.addEventListener('change', event => heard.push(event.type)); use(h, 'Design'); assert.deepEqual(heard, ['change']);
});
test('the new rows come in one after the other, and at once for whom movement is too much', () => {
  const h = drafted(); Object.assign(h.c, { getComputedStyle: () => ({}), MutationObserver: class { observe() {} } }); vm.runInContext(read('assets/ui-motion.js'), h.c); type(h, 0, 'Mine'); use(h, 'Design'); const moves = rows(h).map(row => row.animations.map(a => [a.options.duration, a.options.delay]));
  assert.deepEqual(moves, [[], ...DESIGN.map((_, i) => [[240, i * 30]])]); h.c.MarcomMotion.reduced = () => true; h.press(h.field('ck-use')); use(h, 'Event'); assert.ok(rows(h).every(row => !row.animations.length));
});

/* ---- A template brings a list along ---- */
const terms = (...tasks) => ({ terms: [{ id: 't1', name: 'Term 1', events: [{ id: 'e1', name: 'Sports Day', tasks }] }] });
const template = (tasks, lists, options) => page({ docs: { [LISTS]: lists ? { lists } : null, [MAIN]: terms(...tasks) }, ...options });
const lines = h => h.field('sop-boss-right').querySelectorAll('.sop-task-title').map(h.text);
const button = (h, title, i = 0) => h.field('sop-boss-right').querySelectorAll('.sop-task')[i].querySelectorAll('button').find(b => (b.getAttribute('title') || h.text(b)) === title);

test('a template task is asked for its title and its checklist, and shows the list it brings', async () => {
  const h = template([{ id: 'k1', title: 'Poster' }]); assert.deepEqual(lines(h), ['Poster']); h.press(button(h, 'Edit')); h.wait(30); same(h.document.activeElement, h.field('uxp-in')); assert.equal(h.field('uxp-in').value, 'Poster');
  assert.deepEqual(h.field('uxp-pick').options.map(o => [o.getAttribute('value'), h.text(o)]), [['', 'None'], ['design', 'Design'], ['photo', 'Photo and video'], ['event', 'Event']]); assert.equal(h.field('uxp-pick').value, ''); h.field('uxp-in').value = ' Poster and flyer '; h.field('uxp-pick').value = 'design'; await say(h, true);
  assert.deepEqual(h.writes, [['sop_templates', 'main', terms({ id: 'k1', title: 'Poster and flyer', list: 'design' }), 'set']]); h.answer(); assert.deepEqual(lines(h), ['Poster and flyer Design']);
  h.press(button(h, 'Edit')); assert.equal(h.field('uxp-pick').value, 'design'); await say(h, false); assert.deepEqual(h.writes, []); h.press(button(h, 'Edit')); h.field('uxp-pick').value = ''; await say(h, true); assert.deepEqual(h.writes[0][2], terms({ id: 'k1', title: 'Poster and flyer' }), 'and none again'); h.answer();
  h.press(h.field('sop-boss-right').querySelectorAll('button').find(b => h.text(b) === 'Template task')); assert.equal(h.field('uxp-in').value, ''); h.field('uxp-in').value = 'Photos'; h.field('uxp-pick').value = 'photo'; await say(h, true); const added = h.writes[0][2].terms[0].events[0].tasks[1]; assert.deepEqual([added.title, added.list], ['Photos', 'photo']);
  h.answer(); h.press(button(h, 'Edit')); h.field('uxp-in').value = '  '; await say(h, true); assert.deepEqual(h.writes, [], 'no title, no change');
});
test('"Add Task" opens the form with the steps in it, as if they had always been there', () => {
  const h = template([{ id: 'k1', title: 'Poster', list: 'design' }, { id: 'k2', title: 'Tent' }]); assert.deepEqual(lines(h), ['Poster Design', 'Tent']); h.press(button(h, 'Add Task')); assert.equal(h.field('m-topic').value, 'Sports Day: Poster'); assert.deepEqual(texts(h), DESIGN); assert.deepEqual([h.dirty, h.toasts.length], [0, 0], 'nothing was typed, so closing asks nothing');
  assert.equal(h.field('m-evt-label').value, 'Sports Day'); h.c.saveTask(); const [where, , data] = h.writes[0]; assert.equal(where, 'event_tasks'); assert.deepEqual(Object.values(data.checks).map(s => s.text), DESIGN); assert.ok(!('list' in data)); h.writes.length = 0;
  h.press(button(h, 'Add Task', 1)); assert.equal(h.field('m-topic').value, 'Sports Day: Tent'); assert.equal(rows(h).length, 0, 'a template without a list is as before'); h.c.saveTask(); assert.ok(!('checks' in h.writes[0][2])); assert.deepEqual(h.errors, []);
});
test('"Add All Tasks" opens one form after the other, each with its own list', () => {
  const h = template([{ id: 'k1', title: 'Poster', list: 'design' }, { id: 'k2', title: 'Tent' }, { id: 'k3', title: 'Photos', list: 'photo' }]); h.press(h.field('sop-boss-right').querySelectorAll('button').find(b => h.text(b) === 'Add All Tasks')); const seen = [];
  for (let i = 0; i < 3; i++) { seen.push([h.field('modal-title').textContent, h.field('m-topic').value, texts(h)]); h.c.__sopOpenNext(); }
  assert.deepEqual(plain(seen), [['Add Task (1 of 3)', 'Sports Day: Poster', DESIGN], ['Add Task (2 of 3)', 'Sports Day: Tent', []], ['Add Task (3 of 3)', 'Sports Day: Photos', PHOTO]]); assert.equal(h.c.__sopBatch, null);
});
test('a list that is deleted is gone from the templates too, without a word in the way', async () => {
  const h = template([{ id: 'k1', title: 'Poster', list: 'design' }, { id: 'k2', title: 'Flyer', list: 'design' }, { id: 'k3', title: 'Photos', list: 'photo' }], three()); pick(h, 'Design'); h.press(h.field('list-del')); assert.match(question(h), / 2 template tasks bring it along and will come without a checklist\.$/); await say(h, true); h.answer();
  assert.deepEqual(lines(h), ['Poster', 'Flyer', 'Photos Photo and video']); h.toasts.length = 0; h.press(button(h, 'Add Task')); assert.equal(rows(h).length, 0); assert.deepEqual([h.toasts.length, h.errors.length], [0, 0]);
  h.press(button(h, 'Edit')); assert.equal(h.field('uxp-pick').value, ''); await say(h, true); assert.equal(h.writes[0][2].terms[0].events[0].tasks[0].list, undefined); h.writes.length = 0; pick(h, 'Photo'); h.press(h.field('list-del')); assert.match(question(h), / One template task brings it along and will come without a checklist\.$/); await say(h, false);
  const undone = template([{ id: 'k1', title: 'Poster', list: 'design' }], three()); pick(undone, 'Design'); undone.press(undone.field('list-del')); await say(undone, true); undone.answer(); assert.deepEqual(lines(undone), ['Poster']); undone.toasts.at(-1).undo(); undone.answer(); assert.deepEqual(lines(undone), ['Poster Design'], 'Undo brings it back to its templates');
});
test('the keyboard stays on its button when the lists or the templates are drawn again', () => {
  const h = template([{ id: 'k1', title: 'Poster' }, { id: 'k2', title: 'Tent' }], three()); h.document.byMouse = false;
  const stays = (from, change) => { const does = from.getAttribute('onclick'); from.focus(); change(); const now = h.document.activeElement; assert.ok(!from.isConnected, 'it was drawn again'); assert.equal(now.getAttribute && now.getAttribute('onclick'), does); };
  stays(bar(h).querySelectorAll('button')[1], () => h.doc(LISTS, { 'lists.design.name': 'Artwork' })); stays(button(h, 'Edit', 1), () => h.doc(MAIN, terms({ id: 'k1', title: 'Flyer' }, { id: 'k2', title: 'Tent' }), 'set'));
  stays(h.field('sop-boss-left').querySelectorAll('button').find(b => b.getAttribute('title') === 'Rename'), () => h.doc(MAIN, terms({ id: 'k1', title: 'Flyer' }), 'set'));
});
test('while the lists are not known a template keeps the one it has', async () => {
  const h = template([{ id: 'k1', title: 'Poster', list: 'design' }]); h.c.answers = { sop: true }; h.c.__sopDraw(); assert.deepEqual(lines(h), ['Poster']); h.press(button(h, 'Edit')); assert.equal(h.field('uxp-pick'), null); h.field('uxp-in').value = 'Banner'; await say(h, true); assert.deepEqual(h.writes[0][2], terms({ id: 'k1', title: 'Banner', list: 'design' }));
});
test('a template that is not saved is said, whatever was changed', async () => {
  const h = template([{ id: 'k1', title: 'Poster' }, { id: 'k2', title: 'Tent' }]); h.refuse = 'permission-denied'; h.press(button(h, 'Move down')); await h.settle(); assert.match(h.toasts.at(-1).text, /^Could not save the templates: /); assert.equal(h.toasts.length, 1);
  h.refuse = 'unavailable'; h.press(button(h, 'Edit')); h.field('uxp-in').value = 'Banner'; await say(h, true); await h.settle(); assert.equal(h.toasts.length, 2);
});

/* ---- The question with a menu ---- */
test('the app\'s question with one field answers with its text as before; with a menu, with both', async () => {
  const h = page(), ask = async (options, act) => { let out = 'nothing yet'; h.c.uiPrompt(options).then(value => { out = value; }); h.wait(30); act(); await h.settle(); return out === null ? null : plain(out); }, enter = () => h.field('uxp-in').dispatchEvent(new h.c.Event('keydown', { key: 'Enter', preventDefault() {} })), ok = () => h.press(h.field('uxp-ok')), choice = { label: 'Kind', value: 'b', options: [['', 'None'], ['b', nasty]] };
  assert.equal(await ask({ value: 'One' }, ok), 'One'); assert.equal(h.field('uxp-pick'), null); assert.equal(await ask({ value: 'One' }, enter), 'One'); assert.equal(await ask({ value: 'One' }, () => h.press(h.field('uxp-modal-foot').querySelector('.btn-ghost'))), null);
  assert.deepEqual(await ask({ value: 'One', choice }, ok), { text: 'One', choice: 'b' }); assert.equal(h.text(h.field('uxp-pick').options[1]), nasty); assert.equal(h.field('uxp-modal-body').querySelectorAll('img').length, 0); assert.deepEqual(await ask({ value: 'Two', choice }, () => { h.field('uxp-pick').value = ''; enter(); }), { text: 'Two', choice: '' });
  assert.equal(await ask({ label: 'Title', value: 'One', choice }, () => h.press(h.field('uxp-modal').querySelector('.uxp-x'))), null); assert.deepEqual(h.field('uxp-modal-body').querySelectorAll('label').map(l => l.getAttribute('for')), ['uxp-in', 'uxp-pick'], 'both have a name');
});
test('the Tab key goes round through the menu as well', () => {
  assert.match(html, /querySelectorAll\('#uxp-modal \.uxp-x, #uxp-modal input, #uxp-modal textarea, #uxp-modal select, #uxp-modal \.uxp-modal-foot button'\)/);
});

/* ---- Words of people, looks ---- */
test('what people type is always shown as plain text', async () => {
  const h = template([{ id: 'k1', title: nasty, list: 'x1' }], { x1: { name: nasty, place: 1, steps: [nasty] } }); assert.deepEqual(names(h)[0], nasty + ' 1'); assert.deepEqual(lines(h), [nasty + ' ' + nasty]); h.press(button(h, 'Edit')); assert.equal(h.text(h.field('uxp-pick').options[1]), nasty); await say(h, false);
  h.press(button(h, 'Add Task')); assert.deepEqual(texts(h), [nasty]); const offered = h.field('ck-lists').querySelector('button'); assert.equal(h.text(offered), nasty); assert.equal(offered.getAttribute('title'), nasty); pick(h, nasty.slice(0, 5)); assert.deepEqual(inside(h), [nasty, nasty]); h.press(h.field('list-del')); assert.ok(question(h).startsWith('"' + nasty + '" will be deleted.'));
  assert.equal(h.document.body.querySelectorAll('img').length, 0);
});
test('the dialog has a name for each field, and its buttons send nothing', () => {
  const h = page(), box = h.field('list-modal'); for (const id of ['list-name', 'list-steps']) assert.ok(box.querySelectorAll('label').some(l => l.getAttribute('for') === id), id); assert.equal(h.field('list-name').getAttribute('maxlength'), '60'); assert.ok(box.querySelectorAll('.modal-footer button').every(b => b.getAttribute('type') === 'button'));
  assert.equal(h.field('ck-use').getAttribute('aria-controls'), 'ck-lists'); assert.equal(h.field('ck-lists').getAttribute('aria-label'), 'Ready-made lists'); assert.equal(bar(h).getAttribute('aria-labelledby'), 'sop-boss-lists-name'); assert.equal(h.text(h.field('sop-boss-lists-name')), 'Checklists'); assert.ok(html.indexOf('assets/ready-lists.js') > html.indexOf('assets/checklist.js'));
});
test('looks: hidden is hidden, letters an iPhone does not zoom into, one line to push along on a phone', () => {
  assert.match(block, /:is\(#ck-use,#ck-lists,#list-save\)\[hidden\]\{display:none;\}/); const phone = block.slice(block.indexOf('@media(max-width:600px),(pointer:coarse)')); assert.match(phone, /#list-steps\{min-height:\d+px;font-size:16px;\}/); assert.match(phone, /@media\(max-width:600px\)\{[\s\S]*\.sop-lists\{flex-wrap:nowrap;[^}]*overflow-x:auto;/); assert.match(phone, /\.sop-task-title,\.sop-task-actions\{flex:1 0 100%;\}/, 'the words of a template are not squeezed beside its buttons');
  assert.doesNotMatch(block, /#[0-9a-f]{3,6}\b(?![^{]*\{)/i, 'only the colours of the app'); assert.doesNotMatch(block, /:hover/);
});
