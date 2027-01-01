/* Step 134: the small steps of a job, on its card and in the form. The app's own boards, the form, its draft and
   checklist.js run here on a small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 134: the small')).split(/\/\* Step 13[5-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const same = (a, b, what) => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & "co"';
const step = (text, place, by, on) => ({ text, place, done: !!by, ...(by ? { by, on } : {}) });
const five = () => ({ a: step('Brief', 1, 'dew', '2026-12-15'), b: step('First draft', 2, 'dew', '2026-12-17'), c: step('Thai proof', 3), d: step('Approval', 4), e: step('Final files', 5) });
const many = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['m' + i, step('Step number ' + (i + 1), i + 1)]));

/* A card of Boss with a checklist, and the same with its steps open. */
const page = (checks = five(), more, options) => boardPage(options).put('boss', 'x', 'in-progress', { checks, ...more }).draw();
const box = (h, id = 'x', who) => h.card(id, who).querySelector('.tc-checks');
const head = (h, id, who) => box(h, id, who).querySelector('.tc-checks-head');
const rows = (h, id, who) => box(h, id, who).querySelectorAll('.tc-step');
const mark = el => (el.getAttribute('aria-checked') === 'true' ? '[x] ' : '[ ] ');
const look = (h, id, who) => rows(h, id, who).map(row => mark(row) + h.text(row));
const bar = (h, id, who) => box(h, id, who).querySelector('.tc-checks-fill').getAttribute('style');
const fold = (h, id, who) => h.press(head(h, id, who));
const opened = (...given) => fold(page(...given));
const adder = (h, id, who) => box(h, id, who).querySelector('.tc-step-add input');
/* What the browser tells the page about a key, and about something that is pasted. */
const key = (h, el, name, more) => { const event = { key: name, target: el, preventDefault() { event.prevented = true; }, stopPropagation() { event.stopped = true; }, ...more }; h.run(el, 'onkeydown', event); return event; };
const paste = (h, el, text) => { const event = { target: el, clipboardData: { getData: () => text }, preventDefault() { event.prevented = true; } }; h.run(el, 'onpaste', event); return event; };
const enter = (h, el, text) => { h.type(el, text); h.run(el.closest('form'), 'onsubmit'); return h; };

/* ---- Reading ---- */
test('a card without steps is the very card it was', () => {
  const h = boardPage(), card = more => h.c.taskCardHTML({ id: 'x', topic: 'A', status: 'pending', ...more }, 'boss'), before = card();
  for (const checks of [undefined, null, {}, { a: { done: true, by: 'dew' } }, { a: null, b: { text: '  ' } }]) assert.equal(card({ checks }), before);
  h.c.MarcomChecks = undefined; assert.equal(card({ checks: five() }), before, 'and so it is where the script has not come');
});
test('steps stand in their order; one that was taken off while somebody ticked it is none; a strange name is not read', () => {
  const h = opened({ z: step('Second', 2), a: step('First', 1), m: { text: 'No place yet' }, k: step('Also second', 2), t: { done: true, by: 'dew', on: '2026-12-15' }, n: null, "b')": step('Strange', 0), s: step('  Many   spaces\n here ', 9) });
  assert.deepEqual(look(h), ['[ ] First', '[ ] Also second', '[ ] Second', '[ ] Many spaces here', '[ ] No place yet']);
});
test('who ticked it and when: by the name of today, a short date, the year when it is another one', () => {
  const h = page({ a: step('A', 1, 'dew', '2026-12-15'), b: step('B', 2, 'junior', '2026-12-17'), c: step('C', 3, 'boss', '2025-12-15'), d: step('D', 4, 'Khun Miki', '2026-12-16'), e: { text: 'E', place: 5, done: true } });
  h.c.memberName = who => who === 'junior' ? 'Eye Junior' : { boss: 'Boss', dew: 'Dew' }[who]; fold(h);
  assert.deepEqual(look(h), ['[x] A Dew, 15 Dec', '[x] B Eye Junior, today', '[x] C Boss, 15 Dec 2025', '[x] D Khun Miki, 16 Dec', '[x] E']);
});
test('what people type is always shown as plain text', () => {
  const h = opened({ a: step(nasty, 1, nasty, '2026-12-16') });
  assert.equal(h.text(rows(h)[0]), nasty + ' ' + nasty + ', 16 Dec'); assert.equal(h.card('x').querySelectorAll('img').length, 0);
  h.c.openEdit('boss', 'x'); assert.equal(field(h, 0).value, nasty); assert.equal(h.field('ck-rows').querySelectorAll('img').length, 0);
});

/* ---- On the card ---- */
test('the card says how many are done, with a bar; a press opens the steps, the next one closes them', () => {
  const h = page(); assert.equal(h.text(head(h)), '2 of 5'); assert.equal(bar(h), '--done:0.4'); assert.equal(rows(h).length, 0);
  assert.deepEqual([head(h).getAttribute('aria-label'), head(h).getAttribute('aria-expanded')], ['Checklist, 2 of 5 done', 'false']);
  fold(h); assert.deepEqual(look(h), ['[x] Brief Dew, 15 Dec', '[x] First draft Dew, today', '[ ] Thai proof', '[ ] Approval', '[ ] Final files']); assert.equal(head(h).getAttribute('aria-expanded'), 'true');
  h.find('x').topic = 'Renamed'; h.draw(); assert.equal(rows(h).length, 5, 'they stay open when the board is drawn again');
  fold(h); assert.equal(head(h).getAttribute('aria-expanded'), 'false'); assert.ok(!box(h).classList.contains('open')); h.find('x').topic = 'Again'; h.draw(); assert.equal(rows(h).length, 0);
  fold(h); assert.equal(rows(h).length, 5); assert.deepEqual(h.writes, [], 'looking at them saves nothing'); assert.deepEqual(h.errors, []);
});
test('the same job on two boards is opened on each by itself', () => {
  const h = page().put('dew', 'x', 'pending', { checks: five() }).draw(); fold(h);
  h.find('x').topic = 'One'; h.own.dew[0].topic = 'Two'; h.draw(); assert.equal(rows(h).length, 5); assert.equal(rows(h, 'x', 'dew').length, 0);
  assert.deepEqual(['boss', 'dew'].map(who => box(h, 'x', who).querySelector('.tc-checks-fill').dataset.bar), ['boss_x', 'dew_x']);
});
test('a tick is saved for that step alone, answers at once and leaves the card where it is', () => {
  const h = opened(), card = h.card('x'), row = rows(h)[2]; row.focus(); h.press(row);
  assert.equal(look(h)[2], '[x] Thai proof Boss, today'); assert.equal(h.text(head(h)), '3 of 5'); assert.equal(bar(h), '--done:0.6'); same(rows(h)[2], row, 'before the database has answered, on the same button');
  assert.deepEqual(h.writes, [['boss_tasks', 'x', { 'checks.c.done': true, 'checks.c.by': 'boss', 'checks.c.on': '2026-12-17' }]]);
  h.answer(); same(h.card('x'), card, 'nothing is drawn anew'); same(h.document.activeElement, row); assert.equal(look(h)[2], '[x] Thai proof Boss, today');
  h.press(row); assert.deepEqual(h.writes, [['boss_tasks', 'x', { 'checks.c.done': false, 'checks.c.by': '', 'checks.c.on': '' }]]);
  h.answer(); assert.equal(look(h)[2], '[ ] Thai proof'); assert.equal(h.text(head(h)), '2 of 5'); assert.equal(h.find('x').status, 'in-progress'); assert.ok(!h.field('modal').classList.contains('open'), 'the card does not open');
  h.find('x').topic = 'Renamed'; h.draw(); const next = h.card('x'); assert.ok(next !== card); h.press(rows(h)[3]); h.answer(); same(h.card('x'), next, 'also when it was drawn with its steps open');
});
test('two presses, or two new steps, before the database has answered: the second goes on from the first', () => {
  const h = opened(); h.press(rows(h)[2]).press(rows(h)[3]); assert.equal(h.text(head(h)), '4 of 5'); h.press(rows(h)[2]); assert.deepEqual(look(h).slice(2), ['[ ] Thai proof', '[x] Approval Boss, today', '[ ] Final files']);
  enter(h, adder(h), 'One'); enter(h, adder(h), 'Two'); assert.deepEqual(look(h).slice(5), ['[ ] One', '[ ] Two']); assert.deepEqual(h.writes.slice(3).map(([, , change]) => Object.values(change)[0].place), [6, 7]);
  adder(h).blur(); h.answer(); assert.deepEqual(look(h).slice(2), ['[ ] Thai proof', '[x] Approval Boss, today', '[ ] Final files', '[ ] One', '[ ] Two']);
});
test('a member ticks with the own name; a new card counts as seen; the change says who made it', () => {
  const h = boardPage({ role: 'dew', open: 'dew' }).put('dew', 'x', 'pending', { checks: five(), newFor: ['dew'] }).draw(); h.c.stampEdit = () => ({ lastEditedBy: 'dew@example.test' });
  fold(h, 'x', 'dew'); h.press(rows(h, 'x', 'dew')[3]);
  assert.deepEqual(h.writes, [['dew_tasks', 'x', { 'checks.d.done': true, 'checks.d.by': 'dew', 'checks.d.on': '2026-12-17', newFor: [], lastEditedBy: 'dew@example.test' }]]);
});
test('two people tick on a shared card at the same moment, and both ticks stay', () => {
  const h = boardPage().share('s', 'pending', ['boss', 'dew'], { checks: five() }).draw(); fold(h, 's'); fold(h, 's', 'dew');
  h.press(rows(h, 's')[2]);
  h.change('s', { 'checks.d.done': true, 'checks.d.by': 'dew', 'checks.d.on': '2026-12-17' }).draw(); /* Dew's reaches everybody first */
  h.answer(); assert.deepEqual(h.errors, []);
  for (const who of ['boss', 'dew']) assert.deepEqual(look(h, 's', who).slice(2), ['[x] Thai proof Boss, today', '[x] Approval Dew, today', '[ ] Final files']);
});
test('a tick that is refused goes back, with the name it had, and the app says so', async () => {
  const h = opened(); h.refuse = 'permission-denied';
  h.press(rows(h)[2]); assert.equal(h.text(head(h)), '3 of 5'); await h.settle();
  assert.equal(look(h)[2], '[ ] Thai proof'); assert.equal(h.text(head(h)), '2 of 5'); assert.match(h.toasts.at(-1).text, /^Could not save the tick: /);
  h.press(rows(h)[0]); assert.equal(look(h)[0], '[ ] Brief'); await h.settle(); assert.equal(look(h)[0], '[x] Brief Dew, 15 Dec'); assert.equal(bar(h), '--done:0.4');
});
test('when all are ticked the app offers "Mark as done", and never does it by itself', () => {
  const offer = (h, id) => box(h, id).querySelector('.tc-checks-all'), h = opened({ a: step('Shoot', 1, 'o', '2026-12-16'), b: step('Upload', 2) }); assert.ok(!offer(h));
  h.press(rows(h)[1]).answer(); assert.equal(h.text(offer(h)), 'All steps are ticked.Mark as done'); assert.ok(box(h).classList.contains('tc-checks-full')); assert.equal(h.find('x').status, 'in-progress');
  h.press(rows(h)[1]).answer(); assert.ok(!offer(h)); assert.ok(!box(h).classList.contains('tc-checks-full')); h.press(rows(h)[1]).answer();
  h.press(offer(h).querySelector('button')); same(h.document.activeElement, h.card('x').querySelector('.task-check'), 'the same key takes it back');
  assert.deepEqual(h.writes, [['boss_tasks', 'x', { status: 'done', done: true, statusBefore: 'in-progress', doneOn: '2026-12-17', doneAt: new Date('2026-12-17T10:00:00').toISOString() }]]); assert.match(h.toasts.at(-1).text, /^Done: /); assert.ok(h.toasts.at(-1).undo);
  const all = { a: step('Shoot', 1, 'o', '2026-12-16') }; for (const [status, there] of [['pending', true], ['waiting', true], ['on-hold', true], ['done', false], ['canceled', false]]) assert.equal(!!offer(boardPage().put('boss', 'x', status, { checks: all }).draw()), there, status);
});

/* ---- One more step, on the card ---- */
test('a step is added on the card with Enter, and the field waits for the next', () => {
  const h = opened(), field = adder(h), card = h.card('x'); enter(h, field, '  Send   the link ');
  const [[list, id, change]] = h.writes, [name] = Object.keys(change); assert.deepEqual([list, id, change], ['boss_tasks', 'x', { [name]: { text: 'Send the link', place: 6, done: false } }]); assert.match(name, /^checks\.s\w{4,}$/);
  assert.equal(field.value, ''); same(h.document.activeElement, field); assert.equal(look(h).at(-1), '[ ] Send the link'); assert.equal(h.text(head(h)), '2 of 6');
  h.answer(); enter(h, field, 'ส่งลิงก์ให้ผู้ปกครอง'); enter(h, field, '   '); assert.equal(h.writes.length, 1, 'nothing is typed'); h.answer().wait(200); assert.equal(rows(h).length, 7);
  field.blur(); h.wait(200); same(h.card('x'), card, 'the next drawing changes nothing'); assert.deepEqual(look(h).slice(-2), ['[ ] Send the link', '[ ] ส่งลิงก์ให้ผู้ปกครอง']); assert.deepEqual(Object.values(h.find('x').checks).map(s => s.place), [1, 2, 3, 4, 5, 6, 7]);
});
test('going on to something else adds it too, another window in front does not; Escape clears it', () => {
  const h = opened(), field = adder(h); h.type(field, 'Half a word'); h.run(field, 'onblur'); assert.deepEqual(h.writes, [], 'the field still has the keyboard: another window is in front'); assert.equal(field.value, 'Half a word');
  field.blur(); h.run(field, 'onblur'); assert.equal(h.writes.length, 1); assert.equal(field.value, ''); h.run(field, 'onblur'); assert.equal(h.writes.length, 1);
  h.type(field, 'No, not this'); assert.ok(key(h, field, 'Escape').stopped); assert.equal(field.value, ''); same(h.document.activeElement, h.document.body); h.run(field, 'onblur'); assert.equal(h.writes.length, 1);
  assert.ok(!key(h, field, 'a').stopped);
});
const pasted = 'Shoot list:\r\n\r\n- Gate\n  • Hall\n1. Pool\n2) Library\n[ ] Field\n- [x] Music room\n๓. ห้องศิลปะ\n3D print\n';
const lines = ['Shoot list:', 'Gate', 'Hall', 'Pool', 'Library', 'Field', 'Music room', 'ห้องศิลปะ', '3D print'];
test('a list from a letter becomes one step for each line, without its dots, boxes and numbers', () => {
  const h = opened(), field = adder(h); h.type(field, ''); assert.ok(paste(h, field, pasted).prevented);
  assert.equal(h.writes.length, 1); assert.deepEqual(Object.values(h.writes[0][2]).map(s => s.text), lines); assert.deepEqual(Object.values(h.writes[0][2]).map(s => s.place), [6, 7, 8, 9, 10, 11, 12, 13, 14]); assert.deepEqual(look(h).slice(5), lines.map(line => '[ ] ' + line));
  h.type(field, 'Before after'); field.setSelectionRange(7, 7); paste(h, field, 'one\ntwo '); assert.deepEqual(Object.values(h.writes[1][2]).map(s => s.text), ['Before one', 'two after']); assert.equal(field.value, '');
  assert.ok(!paste(h, field, 'One line only').prevented, 'one line goes into the field as always'); assert.equal(h.writes.length, 2);
});
test('a new step that is refused leaves the list, and its words stand in the field again', async () => {
  const h = opened(), field = adder(h); h.refuse = 'permission-denied'; enter(h, field, 'Send the link'); assert.equal(rows(h).length, 6); await h.settle();
  assert.equal(rows(h).length, 5); assert.equal(adder(h).value, 'Send the link'); assert.match(h.toasts.at(-1).text, /^Could not save the new step: /);
  enter(h, field, 'Again'); h.type(field, 'the next one'); await h.settle(); assert.equal(field.value, 'the next one', 'not over what is typed by now');
});
test('a card holds 60 steps; of a longer list nothing is added, and the app says so', () => {
  const h = opened(many(58)), field = adder(h); assert.equal(rows(h).length, 58); h.type(field, 'mine'); field.setSelectionRange(0, 0); paste(h, field, 'one\ntwo\nthree '); assert.deepEqual(h.writes, []); assert.equal(rows(h).length, 58); assert.equal(field.value, 'mine', 'and nothing that was typed is lost');
  assert.equal(h.toasts.at(-1).text, 'A card holds 60 steps at most, and there is room for only 2 of these 3, so nothing was added.'); field.setSelectionRange(0, 4); paste(h, field, 'one\ntwo');
  assert.equal(rows(h).length, 60); assert.ok(!adder(h), 'no field any more'); assert.ok(adder(opened(many(59))));
});
test('thirty steps, in Thai and English, open and tick like five', () => {
  const h = opened(many(30)); assert.equal(h.text(head(h)), '0 of 30'); h.press(rows(h)[29]); assert.equal(h.text(head(h)), '1 of 30'); assert.equal(bar(h), '--done:0.033'); assert.deepEqual(Object.keys(h.writes[0][2]), ['checks.m29.done', 'checks.m29.by', 'checks.m29.on']);
});
test('while a step is typed the board waits; a teammate\'s change is there afterwards, and with the next step too', () => {
  const h = opened(), field = adder(h); h.type(field, 'Send'); h.change('x', { 'checks.c.done': true, 'checks.c.by': 'dew', 'checks.c.on': '2026-12-17' }).draw().wait(400);
  assert.equal(look(h)[2], '[ ] Thai proof'); assert.equal(field.value, 'Send'); enter(h, field, 'Send it'); assert.equal(look(h)[2], '[x] Thai proof Dew, today'); assert.equal(h.text(head(h)), '3 of 6');
});
test('with the keyboard: a teammate\'s change on the same card does not take it away', () => {
  const h = opened(); h.document.byMouse = false; rows(h)[3].focus(); const was = h.document.activeElement;
  h.change('x', { 'checks.c.done': true, 'checks.c.by': 'dew', 'checks.c.on': '2026-12-17' }).draw(); assert.ok(!was.isConnected); same(h.document.activeElement, rows(h)[3]); assert.deepEqual(plain(h.document.activeElement.lastFocus), { preventScroll: true });
  head(h).focus(); h.find('x').status = 'on-hold'; h.draw(); same(h.document.activeElement, h.document.body, 'it does not follow into another column');
});
test('the card cannot be dragged while the mouse marks letters in the field', () => {
  const h = opened(), form = adder(h).closest('form'), card = h.card('x'); for (const [name, free] of [['onpointerdown', false], ['onpointerup', true], ['onpointerdown', false], ['onpointerleave', true]]) { h.run(form, name); assert.equal(card.draggable, free, name); }
});

/* ---- In the form ---- */
const list = h => h.field('ck-rows').children;
function field(h, i) { return list(h)[i].querySelector('.ck-text'); }
const form = h => list(h).map(row => mark(row.querySelector('.ck-tick')) + row.querySelector('.ck-text').value);
const hidden = (h, id) => h.field(id).classList.contains('tf-hidden');
const drafted = h => { h.c.openAdd('boss'); h.press(h.field('m-checks-add')); return h; };
const write = (h, ...texts) => { texts.forEach((text, i) => { if (i) key(h, h.document.activeElement, 'Enter'); h.type(h.document.activeElement, text); }); return h; };
const save = h => { if (!h.field('m-topic').value) h.field('m-topic').value = 'A job'; h.c.saveTask(); return h.writes.at(-1); };
/* The steps that were changed go out in one go with the card, which is read once more in that moment. */
const saved = async h => { save(h); await h.settle(); const change = h.writes.at(-1)[2]; return Object.fromEntries(Object.entries(change).filter(([name]) => /^checks/.test(name))); };

test('a new card: one press for the first step, Enter for the next, and all of it is saved with the card', () => {
  const h = boardPage(); h.c.openAdd('boss'); assert.deepEqual([hidden(h, 'm-checks-add'), hidden(h, 'm-checks-wrap')], [false, true]);
  h.press(h.field('m-checks-add')); assert.deepEqual([hidden(h, 'm-checks-add'), hidden(h, 'm-checks-wrap')], [true, false]); same(h.document.activeElement, field(h, 0));
  write(h, 'Venue', 'ป้ายและแบนเนอร์', '  Run   sheet ', ''); assert.deepEqual(form(h), ['[ ] Venue', '[ ] ป้ายและแบนเนอร์', '[ ]   Run   sheet ', '[ ] ']); assert.equal(h.field('ck-count').textContent, '0 of 3');
  h.press(list(h)[1].querySelector('.ck-tick')); assert.equal(h.field('ck-count').textContent, '1 of 3'); assert.ok(h.dirty > 0);
  const [where, , data, how] = save(h); assert.deepEqual([where, how], ['boss_tasks', 'set']); assert.deepEqual(Object.values(data.checks), [{ text: 'Venue', place: 1, done: false }, { text: 'ป้ายและแบนเนอร์', place: 2, done: true, by: 'boss', on: '2026-12-17' }, { text: 'Run sheet', place: 3, done: false }]);
  assert.ok(Object.keys(data.checks).every(id => /^s\w+$/.test(id))); assert.ok(!Object.keys(data).some(name => name.includes('.')), 'a new card is written in one piece');
});
test('a card without a checklist is saved as before', async () => {
  let h = boardPage(); h.c.openAdd('boss'); assert.ok(!('checks' in save(h)[2])); h = drafted(boardPage()); assert.ok(!('checks' in save(h)[2]), 'nothing was typed');
  h = boardPage().put('boss', 'x', 'pending').draw(); h.c.openEdit('boss', 'x'); assert.deepEqual([hidden(h, 'm-checks-add'), hidden(h, 'm-checks-wrap')], [false, true]); assert.deepEqual(await saved(h), {});
});
test('the next card opens without the steps of the one before', () => {
  const h = page(); h.c.openEdit('boss', 'x'); assert.equal(list(h).length, 5); h.c.closeModal(); h.c.openAdd('boss'); assert.equal(list(h).length, 0); assert.ok(hidden(h, 'm-checks-wrap')); assert.ok(!('checks' in save(h)[2]));
});
test('Enter in the middle of a step makes two of it; an empty step takes no Enter; Backspace takes an empty one away', () => {
  const h = write(drafted(boardPage()), 'Venue and signs'); field(h, 0).setSelectionRange(5, 9); assert.ok(key(h, field(h, 0), 'Enter').prevented); assert.deepEqual(form(h), ['[ ] Venue', '[ ]  signs']);
  same(h.document.activeElement, field(h, 1)); assert.equal(h.document.activeElement.selectionStart, 0, 'the caret stands before what went down');
  h.type(field(h, 1), ''); key(h, field(h, 1), 'Enter'); assert.equal(list(h).length, 2); assert.ok(key(h, field(h, 1), 'Backspace').prevented); assert.deepEqual(form(h), ['[ ] Venue']); same(h.document.activeElement, field(h, 0)); assert.equal(field(h, 0).selectionStart, 5);
  assert.ok(!key(h, field(h, 0), 'Backspace').prevented, 'letters go as always'); h.type(field(h, 0), ''); assert.ok(!key(h, field(h, 0), 'Backspace').prevented, 'the last one stays'); assert.equal(list(h).length, 1);
  write(h, 'One', ''); field(h, 0).focus(); field(h, 0).setSelectionRange(3, 3); key(h, field(h, 0), 'Enter'); assert.equal(list(h).length, 2, 'the empty one below is taken first'); same(h.document.activeElement, field(h, 1));
});
test('an Enter that ends a Thai or Chinese word is not one; a phone whose Enter is only a new line works too', () => {
  const h = write(drafted(boardPage()), 'งาน'); for (const more of [{ isComposing: true }, { keyCode: 229 }]) assert.ok(!key(h, field(h, 0), 'Enter', more).prevented); assert.equal(list(h).length, 1);
  h.type(field(h, 0), 'One\n'); assert.deepEqual(form(h), ['[ ] One', '[ ] ']); same(h.document.activeElement, field(h, 1));
});
test('the arrow keys go from step to step, and with Alt they move the step', () => {
  const h = write(drafted(boardPage()), 'One', 'Two', 'Three'), at = (i, from, to = from) => { field(h, i).focus(); field(h, i).setSelectionRange(from, to); return field(h, i); };
  assert.ok(key(h, at(2, 0), 'ArrowUp').prevented); same(h.document.activeElement, field(h, 1)); assert.ok(!key(h, at(2, 2), 'ArrowUp').prevented, 'inside the words it moves the caret'); assert.ok(!key(h, at(2, 0, 3), 'ArrowUp').prevented);
  assert.ok(key(h, at(0, 3), 'ArrowDown').prevented); same(h.document.activeElement, field(h, 1)); assert.ok(!key(h, at(0, 0), 'ArrowUp').prevented); assert.ok(!key(h, at(2, 5), 'ArrowDown').prevented); assert.ok(!key(h, at(1, 3), 'ArrowRight').prevented);
  const third = at(2, 1); assert.ok(key(h, third, 'ArrowUp', { altKey: true }).prevented); assert.deepEqual(form(h), ['[ ] One', '[ ] Three', '[ ] Two']); same(h.document.activeElement, third); assert.equal(h.field('ck-said').textContent, 'Now step 2 of 3');
});
test('the grip moves a step with the arrow keys, keeps the keyboard and says where the step is now', () => {
  const h = write(drafted(boardPage()), 'One', 'Two', 'Three'), grip = list(h)[0].querySelector('.ck-grip'); grip.focus(); h.dirty = 0;
  assert.ok(key(h, grip, 'ArrowDown').prevented); assert.ok(key(h, grip, 'ArrowDown').prevented); assert.deepEqual(form(h), ['[ ] Two', '[ ] Three', '[ ] One']); same(h.document.activeElement, grip); assert.equal(h.field('ck-said').textContent, 'Now step 3 of 3'); assert.ok(h.dirty > 0);
  assert.ok(key(h, grip, 'ArrowDown').prevented); assert.deepEqual(form(h), ['[ ] Two', '[ ] Three', '[ ] One'], 'it is the last one'); key(h, grip, 'ArrowUp'); assert.deepEqual(form(h), ['[ ] Two', '[ ] One', '[ ] Three']); assert.ok(!key(h, grip, 'Tab').prevented);
  assert.deepEqual(list(h).map(row => row.getAttribute('aria-label')), ['Step 1 of 3', 'Step 2 of 3', 'Step 3 of 3']); assert.deepEqual(Object.values(save(h)[2].checks).map(s => s.text), ['Two', 'One', 'Three']);
});
test('a list is pasted into the form, at the caret', () => {
  let h = drafted(boardPage()); field(h, 0).setSelectionRange(0, 0); assert.ok(paste(h, field(h, 0), pasted).prevented); assert.deepEqual(form(h), lines.map(line => '[ ] ' + line)); same(h.document.activeElement, field(h, 8));
  h = write(drafted(boardPage()), 'One', 'Two'); field(h, 0).setSelectionRange(3, 3); paste(h, field(h, 0), ' a\nb'); assert.deepEqual(form(h), ['[ ] One a', '[ ] b', '[ ] Two']); assert.ok(!paste(h, field(h, 0), 'one line').prevented);
});
test('the form holds 60 steps at most, and says so', () => {
  const h = page(many(59)); h.c.openEdit('boss', 'x'); assert.equal(h.field('ck-more').hidden, false); field(h, 58).focus(); field(h, 58).setSelectionRange(3, 3); paste(h, field(h, 58), 'x\ny\nz'); assert.equal(list(h).length, 59); assert.equal(h.toasts.at(-1).text, 'A card holds 60 steps at most, and there is room for only 2 of these 3, so nothing was added.'); paste(h, field(h, 58), 'x\ny'); assert.equal(list(h).length, 60); assert.equal(h.field('ck-more').hidden, true);
  h.toasts.length = 0; field(h, 0).focus(); field(h, 0).setSelectionRange(3, 3); assert.ok(key(h, field(h, 0), 'Enter').prevented); assert.equal(list(h).length, 60); assert.equal(h.toasts.length, 1); h.type(field(h, 0), 'a\nb'); assert.equal(list(h).length, 60);
  /* Two people who add at one time can go over it: then all are shown, and no more come in. */
  const over = page(many(63)); over.c.openEdit('boss', 'x'); assert.equal(list(over).length, 63); field(over, 0).focus(); field(over, 0).setSelectionRange(0, 0); paste(over, field(over, 0), 'x\ny\nz\nv\nw'); assert.equal(list(over).length, 63); assert.match(over.toasts.at(-1).text, /60 steps/);
});
test('"Add a step" goes on below, and does not leave empty ones behind', () => {
  const h = page(); h.c.openEdit('boss', 'x'); h.press(h.field('ck-more')); assert.equal(list(h).length, 6); same(h.document.activeElement, field(h, 5)); h.press(h.field('ck-more')); assert.equal(list(h).length, 6); assert.equal(h.field('ck-count').textContent, '2 of 5');
});
test('a step that is removed can be put back; after the last one the form offers a checklist again', async () => {
  const h = page(); h.c.openEdit('boss', 'x'); const remove = i => h.press(list(h)[i].querySelector('.ck-del')); h.dirty = 0;
  remove(1); assert.deepEqual(form(h), ['[x] Brief', '[ ] Thai proof', '[ ] Approval', '[ ] Final files']); same(h.document.activeElement, list(h)[1].querySelector('.ck-del')); assert.ok(h.dirty > 0);
  assert.equal(h.toasts.at(-1).text, 'Step removed'); h.toasts.at(-1).undo(); assert.deepEqual(form(h), ['[x] Brief', '[x] First draft', '[ ] Thai proof', '[ ] Approval', '[ ] Final files']); assert.deepEqual(await saved(h), {}, 'as if nothing had been'); h.writes.length = 0;
  h.c.openEdit('boss', 'x'); for (let i = 5; i--;) remove(0); assert.ok(hidden(h, 'm-checks-wrap')); same(h.document.activeElement, h.field('m-checks-add')); const undo = h.toasts.at(-1).undo;
  assert.deepEqual(await saved(h), Object.fromEntries('abcde'.split('').map(id => ['checks.' + id, null]))); undo(); assert.match(h.toasts.at(-1).text, /^The form is closed/); assert.equal(list(h).length, 0);
  h.c.openEdit('boss', 'x'); undo(); assert.equal(list(h).length, 5, 'nor does it come into another form'); h.toasts.length = 0; h.press(h.field('ck-more')); h.press(list(h)[5].querySelector('.ck-del')); assert.equal(h.toasts.length, 0, 'an empty one needs no word');
});

/* ---- Save: only what was changed here ---- */
const edited = async (change, meanwhile) => { const h = page(); h.c.openEdit('boss', 'x'); change(h); if (meanwhile) h.change('x', meanwhile).draw(); const out = await saved(h); h.answer(); return [out, h]; };
test('a card that is changed: only what was changed here is written, step by step', async () => {
  assert.deepEqual((await edited(() => {}))[0], {}); assert.deepEqual((await edited(h => h.type(field(h, 2), 'Thai proof, twice')))[0], { 'checks.c.text': 'Thai proof, twice' });
  assert.deepEqual((await edited(h => h.press(list(h)[2].querySelector('.ck-tick'))))[0], { 'checks.c.done': true, 'checks.c.by': 'boss', 'checks.c.on': '2026-12-17' });
  assert.deepEqual((await edited(h => h.press(list(h)[0].querySelector('.ck-tick'))))[0], { 'checks.a.done': false, 'checks.a.by': '', 'checks.a.on': '' });
  assert.deepEqual((await edited(h => { const tick = list(h)[0].querySelector('.ck-tick'); h.press(tick); h.press(tick); }))[0], {}, 'a slip of the finger, taken back, keeps the name');
  assert.deepEqual((await edited(h => key(h, list(h)[0].querySelector('.ck-grip'), 'ArrowDown')))[0], { 'checks.b.place': 1, 'checks.a.place': 2 });
  assert.deepEqual((await edited(h => h.press(list(h)[1].querySelector('.ck-del'))))[0], { 'checks.b': null }); assert.deepEqual((await edited(h => h.type(field(h, 1), ' ')))[0], { 'checks.b': null }, 'a step whose words are gone');
  const [out] = await edited(h => { h.press(h.field('ck-more')); h.type(field(h, 5), 'Send it'); }); assert.deepEqual(Object.values(out), [{ text: 'Send it', place: 6, done: false }]); assert.match(Object.keys(out)[0], /^checks\.s\w+$/);
});
test('what a teammate ticked, added, changed or took off while the form was open stays', async () => {
  const [out, h] = await edited(h => { h.type(field(h, 2), 'Thai proof, twice'); key(h, list(h)[4].querySelector('.ck-grip'), 'ArrowUp'); }, { 'checks.c.done': true, 'checks.c.by': 'dew', 'checks.c.on': '2026-12-17', 'checks.f': step('Added by Dew', 6), 'checks.a': null });
  assert.deepEqual(out, { 'checks.c.text': 'Thai proof, twice', 'checks.e.place': 4, 'checks.d.place': 5 }); fold(h); assert.deepEqual(look(h), ['[x] First draft Dew, today', '[x] Thai proof, twice Dew, today', '[ ] Final files', '[ ] Approval', '[ ] Added by Dew']);
});
test('a card that is shared, or not any more, takes the whole list along, with a teammate\'s newest tick', async () => {
  const h = page(); h.c.openEdit('boss', 'x'); h.field('m-evt-on').checked = true; h.type(field(h, 3), 'Approval by Boss'); h.press(list(h)[4].querySelector('.ck-del')); h.press(h.field('ck-more')); h.type(field(h, 4), 'Send it');
  h.change('x', { 'checks.c.done': true, 'checks.c.by': 'dew', 'checks.c.on': '2026-12-17' }); h.field('m-topic').value = 'A job'; h.c.saveTask(); await h.settle();
  const [where, , data, how] = h.writes[0]; assert.deepEqual([where, how], ['event_tasks', 'set']); const { a, b, c, d, e, ...rest } = data.checks;
  assert.deepEqual({ a, b, c, d }, { a: five().a, b: five().b, c: step('Thai proof', 3, 'dew', '2026-12-17'), d: step('Approval by Boss', 4) });
  assert.equal(e, undefined); assert.deepEqual(Object.values(rest), [{ text: 'Send it', place: 5, done: false }]); assert.ok(!Object.keys(data).some(name => name.includes('.')));
});
test('a copy has the same steps, none of them ticked and none of them the old one', () => {
  const h = page(); h.c.duplicateTask('boss', 'x'); assert.deepEqual(form(h), ['[ ] Brief', '[ ] First draft', '[ ] Thai proof', '[ ] Approval', '[ ] Final files']);
  const [, id, data, how] = save(h); assert.equal(how, 'set'); assert.notEqual(id, 'x'); assert.deepEqual(Object.values(data.checks), ['Brief', 'First draft', 'Thai proof', 'Approval', 'Final files'].map((text, i) => ({ text, place: i + 1, done: false }))); assert.ok(!Object.keys(data.checks).some(name => five()[name]));
});

/* ---- Another order by hand. Rows are 36 high, 6 apart. ---- */
test('the grip drags a step: the others make way when half of them is passed, and it stays in the hand', () => {
  const h = write(drafted(boardPage()), 'One', 'Two', 'Three', 'Four'), box = h.field('ck-rows'), at = row => box.children.indexOf(row) * 42, captured = [];
  const proto = Object.getPrototypeOf(box); Object.defineProperties(proto, { offsetTop: { configurable: true, get() { return at(this); } }, offsetHeight: { configurable: true, get() { return this === box ? box.children.length * 42 : 36; } } });
  proto.getBoundingClientRect = function () { return { top: this === box ? 100 : this.closest('.ck-row') ? 100 + at(this.closest('.ck-row')) : this.matches('.modal-header') ? 0 : 1000, bottom: this.matches('.modal-header') ? 40 : 1040, width: 300, height: 36, left: 0, right: 300 }; }; proto.setPointerCapture = id => captured.push(id);
  const grip = list(h)[0].querySelector('.ck-grip'), row = list(h)[0], texts = () => form(h).map(text => text.slice(4)).join(' '), move = y => grip.onpointermove({ clientY: y }), down = (more = {}) => h.run(grip, 'onpointerdown', { button: 0, pointerId: 7, clientY: 118, target: grip, ...more });
  h.dirty = 0; down({ button: 2 }); assert.ok(!grip.onpointermove, 'the right button is for something else'); down(); grip.onpointerup({}); assert.equal(h.dirty, 0, 'a press alone changes nothing'); captured.length = 0; down(); assert.deepEqual(captured, [7]); assert.ok(row.classList.contains('ck-held'));
  move(141); assert.equal(texts(), 'One Two Three Four'); assert.equal(row.style.transform, 'translateY(23px)'); move(142); assert.equal(texts(), 'Two One Three Four'); assert.equal(row.style.transform, 'translateY(-18px)', 'it stays under the finger'); move(141); assert.equal(texts(), 'Two One Three Four', 'and does not flicker at the edge');
  move(999); assert.equal(texts(), 'Two Three Four One'); assert.equal(row.style.transform, 'translateY(12px)', 'no further than the list'); move(-999); assert.equal(texts(), 'One Two Three Four'); assert.equal(row.style.transform, 'translateY(-6px)'); assert.equal(h.dirty, 0);
  move(184); assert.equal(texts(), 'Two Three One Four'); grip.onpointerup({}); assert.equal(h.dirty, 1); assert.ok(!row.classList.contains('ck-held')); assert.equal(row.style.transform, ''); assert.ok(!grip.onpointermove); assert.deepEqual(Object.values(save(h)[2].checks).map(s => s.text), ['Two', 'Three', 'One', 'Four']);
  h.writes.length = 0; h.dirty = 0; h.c.openAdd('boss'); assert.equal(list(h).length, 0);
});
test('a finger on the grip moves the step and not the sheet it lies on', () => {
  const h = write(drafted(boardPage()), 'One', 'Two'), event = { stopPropagation() { event.stopped = true; } }; h.run(list(h)[0].querySelector('.ck-grip'), 'ontouchstart', event); assert.ok(event.stopped); assert.match(block, /\.ck-row \.ck-grip\{[^}]*touch-action:none/);
});

/* ---- Search, draft, movement, looks ---- */
test('the search of a board and the search of the app find a job by the words of its steps', () => {
  const h = page(); for (const [text, found] of [['thai proof', true], ['final TASK', true], ['nowhere', false]]) assert.equal(h.c.kbSearchPass(h.find('x'), text), found, text);
  const c = vm.createContext({ MORDER: ['boss'], eventTasks: [], topicOf: t => t.topic, nm: () => 'Boss', fdt: d => d, tOf: () => [h.find('x'), { id: 'y', topic: 'Old card' }], eOf: () => [], nOf: () => [], lkOf: () => [], MarcomChecks: h.c.MarcomChecks }); c.window = c;
  vm.runInContext(between('  function marcomFind(q){', '  /* ---------- master render'), c); for (const [text, ids] of [['thai proof', 'x'], ['old card', 'y'], ['nowhere', '']]) assert.equal(plain(c.marcomFind(text)).map(r => r.id).join(), ids, text);
});
test('a draft keeps the steps of a new card, also when nothing else is typed', () => {
  const h = boardPage(), body = h.document.body; h.document.addEventListener = (type, fn) => body.addEventListener(type, fn); vm.runInContext(read('task-draft.js'), h.c);
  write(drafted(h), 'Venue', 'Signs', ''); h.wait(400); h.press(list(h)[1].querySelector('.ck-tick')); h.wait(400); const draft = h.c.MarcomDraft.read('boss'); assert.deepEqual(plain(draft.checks).map(({ text, done, by }) => [text, done, by]), [['Venue', false, ''], ['Signs', true, 'boss']]);
  h.c.closeModal(); h.c.openAdd('boss'); assert.equal(list(h).length, 0); h.c.MarcomDraft.restore(draft); assert.deepEqual(form(h), ['[ ] Venue', '[x] Signs']); assert.ok(!hidden(h, 'm-checks-wrap')); assert.deepEqual(Object.values(save(h)[2].checks), [{ text: 'Venue', place: 1, done: false }, { text: 'Signs', place: 2, done: true, by: 'boss', on: '2026-12-17' }]);
  assert.equal(h.c.MarcomDraft.read('boss'), null, 'and it is gone when the card is saved');
  h.c.openAdd('boss'); h.c.MarcomDraft.restore({ ...draft, checks: undefined }); assert.equal(list(h).length, 0, 'a draft from before'); h.type(h.field('m-topic'), 'A job'); h.wait(400); assert.ok(!('checks' in h.c.MarcomDraft.read('boss')));
});
test('when a teammate ticks, the bar fills on from where it was', () => {
  const h = page(), { c } = h; Object.assign(c, { getComputedStyle: el => ({ transform: el.getAttribute('style') }), MutationObserver: class { observe() {} } }); vm.runInContext(read('ui-motion.js'), c);
  h.change('x', { 'checks.c.done': true, 'checks.c.by': 'dew', 'checks.c.on': '2026-12-17' }).draw(); const [fill] = box(h).querySelector('.tc-checks-fill').animations;
  assert.deepEqual(fill.frames, [{ transform: '--done:0.4', offset: 0 }]); assert.equal(fill.options.duration, 600); h.find('x').topic = 'Renamed'; h.draw(); assert.equal(box(h).querySelector('.tc-checks-fill').animations.length, 0, 'not when nothing was ticked');
});
test('the form can be read out, and nothing in it is taken for a field of the card', () => {
  const h = page(); h.c.openEdit('boss', 'x'); const row = list(h)[0]; assert.deepEqual(['.ck-grip', '.ck-tick', '.ck-text', '.ck-del'].map(part => row.querySelector(part).getAttribute('aria-label')), ['Move this step', 'Done', 'Step', 'Remove this step']);
  assert.equal(h.field('ck-said').getAttribute('role'), 'status'); assert.ok(h.field('ck-rows').querySelectorAll('*').every(el => !el.id)); assert.ok(row.querySelectorAll('button').every(button => button.getAttribute('type') === 'button'));
});
test('looks: white marks on a green that carries them, room for a finger, hover only with a mouse, a ring only for the keyboard', () => {
  const light = hex => { const [r, g, b] = hex.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const green = block.match(/\[aria-checked="true"\]>\.tc-step-box\{border-color:(#\w{6});background:\1;color:#fff;\}/)[1]; assert.ok(1.05 / (light(green) + .05) >= 4.5);
  const phone = block.slice(block.indexOf('@media(max-width:600px),(pointer:coarse)')); for (const [part, least] of [['.tc-checks-head', 44], ['.tc-step', 44], ['.tc-checks-all button', 40]]) assert.ok(Number(phone.match(new RegExp('\\' + part.replace(/ /g, ' ') + '\\{min-height:(\\d+)px'))[1]) >= least, part);
  assert.match(phone, /\.ck-row :is\(\.ck-grip,\.ck-tick,\.ck-del\)\{height:44px;\}/); assert.equal((phone.match(/font-size:16px/g) || []).length, 2, 'an iPhone does not zoom in');
  for (const [, rule] of block.replace(/@media\(hover:hover\)\{(?:[^{}]*\{[^{}]*\}\s*)*\}/g, '').matchAll(/([^{}]+)\{/g)) assert.doesNotMatch(rule, /:hover/);
  assert.match(block, /#modal #ck-more\[hidden\]\{display:none;\}/); assert.match(html, /\.task-card:has\(:focus-visible\)\{box-shadow:0 0 0 2px/); assert.doesNotMatch(html, /\.task-card:focus-within\{box-shadow/);
  assert.ok(html.indexOf('assets/checklist.js') > html.indexOf('assets/waiting.js'));
});
