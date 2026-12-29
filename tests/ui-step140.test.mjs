/* Step 140: a task of a template says on which day before or after the event it is due, who does it, how urgent it is and
   which checklist it brings, and two people change the templates at the same moment. The Templates page and event-plan.js
   run here on a small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 140: a task of a template')).split(/\/\* Step 14[1-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const same = (a, b, what) => assert.ok(a === b, what);
const nasty = '<img src="x" onerror="alert(1)"> & \'co\'';
const MAIN = 'sop_templates/main';

/* The page with the templates given. The database takes each change at once, as it does; the page hears of it when the
   test says so (hear). other: somebody else has changed something, and this page has not heard yet. */
const t = (id, more) => ({ id, title: 'Task ' + id, ...more });
const two = (...tasks) => [{ id: 't1', name: 'Term 1', events: [{ id: 'e1', name: 'Sports Day', tasks }, { id: 'e2', name: 'Fair', tasks: [t('f1')] }] }, { id: 't2', name: 'Term 2', events: [] }];
function page(terms = two(t('a'), t('b'), t('c')), options) {
  const h = boardPage({ templates: true, docs: { [MAIN]: terms && { terms } }, ...options }), write = h.write;
  h.write = change => { const done = write(change); if (change[1] === 'main' && !h.refuse) h.docs[MAIN] = plain(change[2]); return done; };
  return h;
}
const other = (h, change) => { const { terms } = h.docs[MAIN] = plain(h.docs[MAIN]); change(terms[0].events[0], terms); return h; };
const hear = h => { h.writes.length = 0; return h.doc(MAIN, h.docs[MAIN], 'set'); };
const kept = h => plain(h.docs[MAIN]).terms, first = h => kept(h)[0].events[0].tasks;

const right = h => h.field('sop-boss-right'), left = h => h.field('sop-boss-left');
const rows = h => right(h).querySelectorAll('.sop-task'), titles = h => rows(h).map(r => r.querySelector('.sop-task-title').childNodes[0].textContent);
const marks = h => rows(h).map(r => { const line = r.querySelector('.sop-marks'); return line && line.querySelectorAll('.sop-mark').map(h.text); });
const named = (box, title, i = 0) => box.querySelectorAll('button').filter(b => (b.getAttribute('title') || b.textContent.replace(/\s+/g, ' ').trim()) === title)[i];
const press = (h, title, i) => h.press(named(right(h), title, i)), pressLeft = (h, title, i) => h.press(named(left(h), title, i));
const events = h => left(h).querySelectorAll('.sop-event-name').map(h.text), termNames = h => left(h).querySelectorAll('.sop-term-name').map(h.text);

const isOpen = h => h.field('ep-modal').classList.contains('open');
const boxes = h => h.field('ep-people').querySelectorAll('input');
const inside = h => ({ title: h.field('ep-name').value, when: h.field('ep-when').value, n: h.field('ep-n').hidden ? null : h.field('ep-n').value, who: boxes(h).filter(b => b.checked).map(b => b.value), prio: h.field('ep-prio').value, list: h.field('ep-list').value });
const tick = (h, ...who) => { for (const box of boxes(h)) { const on = who.includes(box.value); if (box.checked !== on) { box.checked = on; h.run(box, 'onchange'); } } return h; };
const choose = (h, id, value) => { h.field(id).value = value; return h.run(h.field(id), 'onchange'); };
const save = h => { h.press(named(h.field('ep-modal'), 'Save')); return h.settle(); };
/* The app's own question. */
const answer = async (h, words) => { h.wait(30); if (words !== undefined) h.field('uxp-in').value = words; h.press(h.field('uxp-ok')); await h.settle(); return h; };
const last = h => h.toasts.at(-1);

/* ---- Its words ---- */
test('a day is said as people say it', () => {
  const { dayText } = page().c.MarcomPlan;
  for (const [day, words] of [[0, 'On the day'], [-1, '1 day before'], [1, '1 day after'], [-6, '6 days before'], [-7, '1 week before'], [7, '1 week after'], [-21, '3 weeks before'], [10, '10 days after'], [-30, '30 days before'], [364, '52 weeks after']]) assert.equal(dayText(day), words);
});
test('under its title a task shows what it brings along, and only what is said; an old one is as it was', () => {
  const h = page(two(t('a', { day: -42, who: ['boss'], priority: 'high' }), t('b', { list: 'design', day: 2 }), t('c'), t('d', { who: ['junior', 'o'], day: 0 }), t('e', { priority: 'low', who: ['gone'] }), t('f', { priority: 'medium', who: [], day: null, list: 'lost' }), t('g', { day: '3' })));
  assert.deepEqual(marks(h), [['6 weeks before', 'Boss', 'High priority'], ['2 days after', 'Design'], null, ['On the day', 'O, Eye'], ['Low priority'], null, null]); assert.deepEqual(h.errors, []);
  assert.deepEqual(rows(h)[0].querySelectorAll('.sop-mark i').map(i => i.getAttribute('aria-hidden')), ['true', 'true', 'true']); assert.equal(rows(h)[2].querySelector('.sop-task-title').children.length, 0);
});

/* ---- The dialog ---- */
test('a new task begins empty, with the cursor in its title; only what is said is saved', async () => {
  const h = page(); press(h, 'Template task'); assert.ok(isOpen(h)); assert.equal(h.text(h.field('ep-title')), 'New template task'); assert.deepEqual(inside(h), { title: '', when: '', n: null, who: [], prio: 'medium', list: '' }); same(h.document.activeElement, h.field('ep-name'));
  assert.equal(h.text(h.field('ep-hint')), ''); assert.deepEqual(boxes(h).map(b => h.text(b.parentNode)), ['Boss', 'Dew', 'O', 'Eye']); h.type(h.field('ep-name'), '  Book   the pitch '); await save(h); assert.ok(!isOpen(h));
  const { id, ...rest } = first(h)[3]; assert.deepEqual(rest, { title: 'Book the pitch' }); assert.match(id, /^k\w{6,}$/); assert.equal(h.writes.length, 1); assert.deepEqual(h.writes[0].slice(0, 2), ['sop_templates', 'main']); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c', 'Book the pitch']);
  press(h, 'Template task'); assert.equal(inside(h).title, '', 'the next one is empty again');
});
test('all of it at once, and all of it again in the dialog', async () => {
  const h = page(); press(h, 'Template task'); h.type(h.field('ep-name'), 'Poster'); choose(h, 'ep-when', 'w-'); h.field('ep-n').value = '3'; tick(h, 'junior', 'dew'); h.field('ep-prio').value = 'high'; h.field('ep-list').value = 'design'; await save(h);
  const { id, ...rest } = first(h)[3]; assert.deepEqual(rest, { title: 'Poster', day: -21, who: ['dew', 'junior'], priority: 'high', list: 'design' }); hear(h); assert.deepEqual(marks(h)[3], ['3 weeks before', 'Dew, Eye', 'High priority', 'Design']);
  press(h, 'Edit', 3); assert.equal(h.text(h.field('ep-title')), 'Edit template task'); assert.deepEqual(inside(h), { title: 'Poster', when: 'w-', n: '3', who: ['dew', 'junior'], prio: 'high', list: 'design' }); assert.deepEqual(boxes(h).map(b => b.parentNode.classList.contains('on')), [false, true, false, true]);
  tick(h); assert.ok(boxes(h).every(b => !b.parentNode.classList.contains('on'))); choose(h, 'ep-when', ''); h.field('ep-prio').value = 'medium'; h.field('ep-list').value = ''; await save(h); assert.deepEqual(first(h)[3], { id, title: 'Poster' }, 'what is not said any more leaves it');
});
test('every way of saying the day, there and back', async () => {
  for (const [pick, n, day, back = [pick, n]] of [['w-', '3', -21], ['w+', '1', 7], ['d-', '10', -10], ['d+', '2', 2], ['d-', '14', -14, ['w-', '2']], ['d-', '365', -365], ['w-', '52', -364], ['0', null, 0], ['', null, undefined]]) {
    const h = page(two(t('a', { day: 5 }))); press(h, 'Edit'); assert.deepEqual([inside(h).when, inside(h).n], ['d+', '5']); choose(h, 'ep-when', pick); if (n) h.field('ep-n').value = n; await save(h); assert.equal(first(h)[0].day, day, pick + n); assert.equal('day' in first(h)[0], day !== undefined);
    hear(h); press(h, 'Edit'); assert.deepEqual([inside(h).when, inside(h).n], back);
  }
});
test('the words beside the number go with it: 1 week, 2 weeks; below it stands where a weekend goes', () => {
  const h = page(), menu = () => h.field('ep-when').options.map(h.text), n = value => h.type(h.field('ep-n'), value), plural = ['No day yet', 'weeks before the event', 'days before the event', 'on the day of the event', 'days after the event', 'weeks after the event'];
  press(h, 'Template task'); assert.deepEqual(menu(), plural); choose(h, 'ep-when', 'w-'); assert.equal(inside(h).n, '1'); assert.deepEqual(menu(), ['No day yet', 'week before the event', 'day before the event', 'on the day of the event', 'day after the event', 'week after the event']); assert.equal(h.text(h.field('ep-hint')), 'On a weekend or a closed day it moves to the working day before.');
  n('2'); assert.deepEqual(menu(), plural); n('11'); assert.deepEqual(menu(), plural); choose(h, 'ep-when', 'd+'); assert.equal(inside(h).n, '11', 'the number stays'); assert.equal(h.text(h.field('ep-hint')), 'On a weekend or a closed day it moves to the working day after.');
  n('1'); choose(h, 'ep-when', '0'); assert.deepEqual([inside(h).n, h.text(h.field('ep-hint'))], [null, ''], 'on the day of the event there is nothing to move'); assert.deepEqual(menu(), plural);
});
test('a number that cannot be is said, and nothing typed is lost', async () => {
  const h = page(); press(h, 'Template task'); h.type(h.field('ep-name'), 'Poster');
  for (const [pick, n, words] of [['d-', '', 'days, from 1 to 365'], ['d-', '0', 'days'], ['d+', '-2', 'days'], ['w-', '1.5', 'weeks, from 1 to 52'], ['d-', '366', 'days'], ['w+', '53', 'weeks'], ['w-', 'x', 'weeks']]) {
    choose(h, 'ep-when', pick); h.field('ep-n').value = n; h.document.activeElement.blur?.(); await save(h); assert.ok(isOpen(h), pick + n); assert.ok(last(h).text.startsWith('Please write how many ' + words), last(h).text); same(h.document.activeElement, h.field('ep-n')); assert.equal(inside(h).title, 'Poster');
  }
  assert.deepEqual(h.writes, []); choose(h, 'ep-when', '0'); await save(h); assert.equal(first(h)[3].day, 0, 'a number that is not asked for is not in the way');
  press(h, 'Edit'); h.type(h.field('ep-name'), '  '); await save(h); assert.ok(isOpen(h)); assert.equal(last(h).text, 'Please give the task a title.'); same(h.document.activeElement, h.field('ep-name'));
});
test('Enter in a field saves, elsewhere it does what it always does', async () => {
  const h = page(), key = (el, name) => { const event = { key: name, target: h.field(el), stopped: false, preventDefault() { this.stopped = true; } }; h.run(h.field('ep-modal').querySelector('.modal-body'), 'onkeydown', event); return event.stopped; };
  press(h, 'Template task'); h.type(h.field('ep-name'), 'Poster'); assert.equal(key('ep-name', 'a'), false); assert.equal(key('ep-when', 'Enter'), false); assert.equal(key('ep-prio', 'Enter'), false); assert.ok(isOpen(h)); assert.equal(key('ep-name', 'Enter'), true); await h.settle(); assert.ok(!isOpen(h)); assert.equal(first(h).length, 4);
  press(h, 'Edit'); choose(h, 'ep-when', 'd-'); assert.equal(key('ep-n', 'Enter'), true); assert.ok(!isOpen(h));
});
test('closing asks when something was typed, and only then', () => {
  const h = page(); press(h, 'Edit'); assert.ok(h.document.activeElement !== h.field('ep-name'), 'on a phone the keyboard stays away'); h.press(named(h.field('ep-modal'), 'Cancel')); assert.ok(!isOpen(h)); assert.deepEqual(h.asked, []); press(h, 'Edit'); h.dirty = 1; h.press(h.field('ep-modal').querySelector('.modal-close')); h.press(h.field('ep-modal')); assert.ok(isOpen(h)); assert.deepEqual(h.asked, ['Discard your changes?', 'Discard your changes?']);
  h.press(h.field('ep-modal').querySelector('.modal-title')); assert.equal(h.asked.length, 2, 'a press inside is no press beside it'); assert.match(read('assets/ui-dialogs.js'), /\|ep-modal\|/, 'pulled down on a phone it asks as well'); assert.deepEqual(h.writes, []);
});
test('an old template is opened and saved again unchanged: nothing is written, whatever it says', async () => {
  const old = two(t('a', { title: 'School  Fair ' }), t('b', { list: 'design', who: ['o', 'dew', 'gone'] }), t('c', { priority: 'normal', extra: 1 })), h = page(old); for (const i of [0, 1, 2]) { press(h, 'Edit', i); if (i === 2) assert.equal(inside(h).prio, 'medium'); other(h, e => { e.tasks[0].title = 'By Eye'; }); await save(h); assert.ok(!isOpen(h)); } assert.deepEqual(h.writes, []);
  press(h, 'Edit', 2); h.type(h.field('ep-name'), 'New name'); await save(h); assert.deepEqual(first(h)[2], { id: 'c', title: 'New name', priority: 'normal', extra: 1 }, 'only what was changed'); assert.deepEqual(kept(h).slice(1), old.slice(1));
  press(h, 'Edit', 2); h.type(h.field('ep-name'), 'medium'); await save(h); assert.equal(first(h)[2].title, 'medium', 'a title may be any word');
});
test('while the checklists are not known a task keeps the one it has', async () => {
  const h = page(two(t('a', { list: 'design' }))); h.c.answers = { sop: true }; press(h, 'Edit'); assert.equal(h.field('ep-list-group').hidden, true); h.type(h.field('ep-name'), 'Banner'); await save(h); assert.deepEqual(first(h)[0], { id: 'a', title: 'Banner', list: 'design' });
  h.c.answers = { sop: true, 'ready-made lists': true }; press(h, 'Edit'); assert.equal(h.field('ep-list-group').hidden, false);
});

/* ---- Two people at the same moment ---- */
test('Boss and Eye change the same task at the same moment, and both changes stay', async () => {
  const h = page(); press(h, 'Edit'); other(h, e => Object.assign(e.tasks[0], { day: -7, who: ['o'] })); h.type(h.field('ep-name'), 'Pitch'); h.field('ep-prio').value = 'high'; await save(h); assert.deepEqual(first(h)[0], { id: 'a', title: 'Pitch', day: -7, who: ['o'], priority: 'high' }); hear(h); assert.deepEqual(marks(h)[0], ['1 week before', 'O', 'High priority']); assert.deepEqual(h.toasts, [], 'nothing to say');
  press(h, 'Edit'); other(h, e => { e.tasks[0].title = 'Pitch and tent'; }); hear(h); assert.equal(inside(h).title, 'Pitch', 'what stands in the dialog stays'); choose(h, 'ep-when', ''); await save(h); assert.deepEqual(first(h)[0], { id: 'a', title: 'Pitch and tent', who: ['o'], priority: 'high' });
});
test('of the people only those are changed whose box was pressed: both name one, and one takes one off', async () => {
  const h = page(two(t('a', { who: ['junior', 'boss'] }), t('b', { who: ['dew'] }))); press(h, 'Edit'); other(h, e => { e.tasks[0].who = ['junior', 'boss', 'o']; }); tick(h, 'boss', 'dew'); await save(h); assert.deepEqual(first(h)[0].who, ['boss', 'dew', 'o']);
  press(h, 'Edit', 1); other(h, e => { e.tasks[1].who = ['dew', 'o']; }); tick(h); await save(h); assert.deepEqual(first(h)[1].who, ['o']); hear(h); press(h, 'Edit', 1); tick(h); await save(h); assert.deepEqual(first(h)[1], t('b'), 'nobody: nothing is kept');
});
test('whatever one does, the work of the other is not lost', async () => {
  const change = async (what, does) => { const h = page(); await does(h); await h.settle(); return h; }, seen = e => { e.tasks.push(t('new')); e.tasks[1].title = 'By Eye'; };
  for (const [what, does, names] of [
    ['a new task', async h => { press(h, 'Template task'); h.type(h.field('ep-name'), 'Mine'); other(h, seen); await save(h); }, ['Task a', 'By Eye', 'Task c', 'Task new', 'Mine']],
    ['a task moved up', h => { const b = named(right(h), 'Move up', 2); other(h, seen); h.press(b); }, ['Task a', 'Task c', 'By Eye', 'Task new']],
    ['a task moved down', h => { const b = named(right(h), 'Move down'); other(h, seen); h.press(b); }, ['By Eye', 'Task a', 'Task c', 'Task new']],
    ['a task deleted', async h => { press(h, 'Delete'); other(h, seen); await answer(h); }, ['By Eye', 'Task c', 'Task new']]]) {
    const h = await change(what, does); assert.deepEqual(first(h).map(k => k.title), names, what); hear(h); assert.deepEqual(titles(h), names); assert.deepEqual(h.toasts.map(x => x.text).filter(x => /not|Nothing/.test(x)), []);
  }
  const h = page(); pressLeft(h, 'Rename term'); other(h, seen); await answer(h, 'First term'); pressLeft(h, 'Rename', 1); await answer(h, 'Christmas Fair'); pressLeft(h, 'Add event'); await answer(h, 'Halloween'); pressLeft(h, 'Add term'); await answer(h, 'Term 3'); pressLeft(h, 'Move down', 0); await h.settle();
  assert.deepEqual(kept(h).map(x => [x.name, x.events.map(e => e.name)]), [['Term 2', []], ['First term', ['Sports Day', 'Christmas Fair', 'Halloween']], ['Term 3', []]]); assert.deepEqual(kept(h)[1].events[0].tasks.map(k => k.title), ['Task a', 'By Eye', 'Task c', 'Task new']);
});
test('a move goes to the other side of its neighbour, wherever that is by now', async () => {
  const moved = async (title, i, change) => { const h = page(two(t('a'), t('b'), t('c'), t('d'))), b = named(right(h), title, i); other(h, change); h.press(b); await h.settle(); return first(h).map(k => k.id).join(''); };
  assert.equal(await moved('Move down', 0, e => { e.tasks.push(e.tasks.splice(1, 1)[0]); }), 'cdba', 'the neighbour went to the end'); assert.equal(await moved('Move up', 2, e => { e.tasks.splice(1, 0, t('x')); }), 'axcbd'); assert.equal(await moved('Move up', 2, e => { e.tasks.splice(1, 1); }), 'acd', 'the neighbour is gone: it stays where it is'); assert.equal(await moved('Move down', 1, e => { e.tasks.splice(2, 1); }), 'abd');
  const h = page(); named(right(h), 'Move up'); press(h, 'Move up'); press(h, 'Move down', 2); await h.settle(); assert.deepEqual(h.writes, [], 'at the ends there is nowhere to go');
});

/* ---- On the page at once, in the database one after the other ---- */
test('the page shows a change at once, and an answer that comes in between does not take it away', async () => {
  const h = page(); press(h, 'Template task'); h.type(h.field('ep-name'), 'Mine'); h.press(named(h.field('ep-modal'), 'Save')); assert.deepEqual(h.writes, [], 'not saved yet'); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c', 'Mine']); press(h, 'Move up', 3); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Mine', 'Task c']);
  other(h, e => { e.tasks[0].title = 'By Eye'; }); hear(h); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Mine', 'Task c'], 'both are there, and nothing twice'); await h.settle(); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Mine', 'Task c'], 'saved, and still there before the page hears of it');
  hear(h); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Mine', 'Task c']); other(h, e => { e.tasks = e.tasks.filter(k => k.title !== 'Mine'); }); hear(h); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Task c'], 'and when somebody deletes it later, it is gone');
});
test('also when the page hears of its change before it is told that it is saved', async () => {
  const h = page(), run = h.c.db.runTransaction; h.c.db.runTransaction = async fn => { await run(fn); hear(h); }; press(h, 'Move down'); await h.settle(); assert.deepEqual(titles(h), ['Task b', 'Task a', 'Task c'], 'one place, not two');
  other(h, e => { e.tasks.pop(); e.tasks.reverse(); }); hear(h); assert.deepEqual(titles(h), ['Task a', 'Task b']);
});
test('several presses in a row all count, one after the other', async () => {
  const h = page(two(...'abcdef'.split('').map(id => t(id)))), run = h.c.db.runTransaction; let at = 0, most = 0; h.c.db.runTransaction = async fn => { at++; most = Math.max(most, at); await h.settle(); const out = await run(fn); at--; return out; };
  for (let i = 0; i < 4; i++) press(h, 'Move down', i); assert.deepEqual(titles(h).map(x => x.slice(-1)).join(''), 'bcdeaf'); for (let i = 0; i < 12; i++) await h.settle(); assert.equal(first(h).map(k => k.id).join(''), 'bcdeaf'); assert.equal(h.writes.length, 4); assert.equal(most, 1, 'never two at the same moment');
});
test('the very first change saves the templates of the app with it', async () => {
  const h = page(null); assert.ok(events(h).includes('Christmas Fair')); h.press(left(h).querySelectorAll('.sop-event-main').find(e => h.text(e).startsWith('Christmas Fair'))); assert.equal(titles(h).length, 3); press(h, 'Delete'); await answer(h); assert.deepEqual(kept(h).map(x => x.name), ['Term 1', 'Term 2', 'Term 3']); assert.equal(kept(h)[0].events[3].tasks.length, 2);
  last(h).undo(); await h.settle(); assert.equal(kept(h)[0].events[3].tasks.length, 3); const no = page(null); no.refuse = 'unavailable'; pressLeft(no, 'Rename term'); await answer(no, 'One'); assert.equal(termNames(no)[0], 'Term 1', 'refused: they are as they were'); const odd = page(null, { docs: { [MAIN]: { terms: 'x', note: 'stays' } } }); pressLeft(odd, 'Rename term'); await answer(odd, 'One'); assert.equal(kept(odd)[0].name, 'One'); assert.deepEqual(odd.writes[0].slice(3), ['merge'], 'and what else stands there stays');
});

test('the menus of this test page are as strict as a browser: what no line has, chooses none', () => {
  const h = page(); press(h, 'Edit'); const menu = h.field('ep-prio'); menu.value = 'normal'; assert.deepEqual([menu.value, menu.selectedIndex], ['', -1]); menu.value = 'low'; assert.deepEqual([menu.value, menu.selectedIndex], ['low', 2]); menu.innerHTML = ''; menu.value = 'high'; assert.deepEqual([menu.value, menu.selectedIndex], ['', -1]); menu.innerHTML = '<option>A</option><option selected>B</option>'; assert.equal(menu.value, 'B');
});

/* ---- What goes wrong ---- */
test('a change that is refused goes from the page again, and "Try again" makes it as it was, in what is there by then', async () => {
  const h = page(); h.refuse = 'permission-denied'; press(h, 'Edit'); h.type(h.field('ep-name'), 'Pitch'); await save(h); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c']); assert.match(last(h).text, /^Could not save the templates: /); assert.equal(last(h).actionLabel, 'Try again');
  other(h, e => Object.assign(e.tasks[0], { day: -7, who: ['o'], priority: 'high', list: 'design' })); hear(h); press(h, 'Template task'); h.type(h.field('ep-name'), 'Half a w'); h.refuse = false; h.toasts.at(-1).action(); assert.deepEqual([isOpen(h), inside(h).title], [true, 'Half a w'], 'what is being typed meanwhile stays');
  await h.settle(); assert.deepEqual(first(h)[0], { id: 'a', title: 'Pitch', day: -7, who: ['o'], priority: 'high', list: 'design' }, 'only the title was his'); assert.deepEqual(titles(h).slice(0, 1), ['Pitch']);
  await save(h); assert.equal(first(h).at(-1).title, 'Half a w'); h.refuse = 'unavailable'; press(h, 'Template task'); h.type(h.field('ep-name'), 'Tent'); choose(h, 'ep-when', 'w-'); h.field('ep-n').value = '6'; tick(h, 'dew'); await save(h); assert.ok(!titles(h).includes('Tent')); last(h).action(); await h.settle(); assert.match(last(h).text, /^Could not save/, 'refused once more, and said once more');
  h.refuse = false; last(h).action(); await h.settle(); const { id, ...tent } = first(h).at(-1); assert.deepEqual(tent, { title: 'Tent', day: -42, who: ['dew'] });
  const run = h.c.db.runTransaction; h.c.db.runTransaction = async fn => { await run(fn); throw new Error('the answer was lost'); }; press(h, 'Template task'); h.type(h.field('ep-name'), 'Bus'); await save(h); h.c.db.runTransaction = run; other(h, e => { e.tasks.at(-1).title = 'By Eye'; }); last(h).action(); await h.settle(); assert.deepEqual(first(h).map(k => k.title).slice(-2), ['Tent', 'By Eye'], 'it was saved after all: once, and as Eye has it by now');
});
test('a task is deleted, or moved, and only the answer of the database was lost: nobody else is said to have done it, and it is done once', async () => {
  const h = page(); h.lose(hear); press(h, 'Delete'); await answer(h); assert.deepEqual([titles(h), h.toasts.map(x => x.text).filter(text => /somebody/.test(text)), h.writes], [['Task b', 'Task c'], [], []]); const { rev } = h.docs[MAIN];
  h.lose(hear); press(h, 'Move down'); await h.settle(); await h.settle(); assert.deepEqual([titles(h), first(h).map(x => x.id), h.docs[MAIN].rev], [['Task c', 'Task b'], ['c', 'b'], rev + 1]);
});
/* The next change does not get through until the test says so; those after it are the database's business again. */
const held = h => { const run = h.c.db.runTransaction, line = { async refuse() { await h.settle(); line.no(new Error('no line')); await h.settle(); } }; h.c.db.runTransaction = () => new Promise((ok, no) => { line.no = no; h.c.db.runTransaction = run; }); return line; };
const gate = h => { const run = h.c.db.runTransaction; let go; const wait = new Promise(open => { go = open; }); h.c.db.runTransaction = fn => { h.c.db.runTransaction = run; return wait.then(() => run(fn)); }; return go; };
const newTask = (h, words) => { press(h, 'Template task'); h.type(h.field('ep-name'), words); h.press(named(h.field('ep-modal'), 'Save')); };
test('what comes after a refused change waits with it: "Try again" makes all of it, in its order', async () => {
  const h = page(), line = held(h); pressLeft(h, 'Add event'); await answer(h, 'Camp'); newTask(h, 'Bus'); newTask(h, 'Tents'); press(h, 'Move up', 1); newTask(h, 'Food'); press(h, 'Delete', 2); await answer(h); h.c.__sopMoveTask('e1', 'a', 1); assert.deepEqual([h.text(right(h).querySelector('.sop-rh-name')), titles(h).join()], ['Camp', 'Tents,Bus']);
  h.toasts.length = 0; await line.refuse(); assert.deepEqual(events(h), ['Sports Day', 'Fair'], 'gone from the page'); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c']); assert.deepEqual(h.toasts.map(x => [x.text, x.actionLabel]), [['Could not save the templates: no line', 'Try again']], 'said once'); assert.deepEqual(h.writes, []);
  h.c.__sopMoveTask('e1', 'c', -1); await h.settle(); assert.deepEqual(first(h).map(k => k.id), ['a', 'c', 'b'], 'what is done after that goes its own way'); h.refuse = 'unavailable'; last(h).action(); await h.settle(); const sorry = () => h.toasts.filter(x => /^Could not/.test(x.text)).length; assert.equal(sorry(), 2, 'refused once more, and said once more'); assert.deepEqual(events(h), ['Sports Day', 'Fair']);
  h.refuse = false; last(h).action(); await h.settle(); hear(h); assert.deepEqual(kept(h)[0].events.map(e => [e.name, e.tasks.map(k => k.title).join()]), [['Sports Day', 'Task c,Task b,Task a'], ['Fair', 'Task f1'], ['Camp', 'Tents,Bus']], 'also what was deleted while it waited stays away'); assert.equal(sorry(), 2);
  other(h, (e, all) => { all[0].events[2].tasks.pop(); }); hear(h); h.press(left(h).querySelectorAll('.sop-event-main')[2]); assert.deepEqual(titles(h), ['Tents'], 'and what somebody deletes later stays away as well');
});
test('a move waits for its neighbour, and two moves stay in their order', async () => {
  const h = page(); let line = held(h); newTask(h, 'Bus'); press(h, 'Move down', 2); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Bus', 'Task c']); await line.refuse(); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c']); last(h).action(); await h.settle(); assert.deepEqual(first(h).map(k => k.title), ['Task a', 'Task b', 'Bus', 'Task c']); hear(h);
  line = held(h); press(h, 'Move down', 0); press(h, 'Move down', 1); assert.deepEqual(titles(h), ['Task b', 'Bus', 'Task a', 'Task c']); await line.refuse(); assert.deepEqual(first(h).map(k => k.title), ['Task a', 'Task b', 'Bus', 'Task c'], 'the second does not go alone'); last(h).action(); await h.settle(); assert.deepEqual(first(h).map(k => k.title), ['Task b', 'Bus', 'Task a', 'Task c']);
});
test('a refusal leaves alone what was saved before it, and what is gone leaves alone what comes after it', async () => {
  const h = page(); newTask(h, 'Bus'); await h.settle(); h.refuse = 'unavailable'; press(h, 'Move up', 1); await h.settle(); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c', 'Bus'], 'saved, though the page has not heard of it yet');
  const gone = page(), row = named(right(gone), 'Move up', 1); other(gone, e => { e.tasks.splice(1, 1); }); gone.press(row); newTask(gone, 'Bus'); await gone.settle(); await gone.settle(); assert.deepEqual(first(gone).map(k => k.title), ['Task a', 'Task c', 'Bus']); assert.equal(gone.toasts.length, 1);
});
test('an answer from before does not take away what is saved in the meantime', async () => {
  for (const eye of [1, undefined]) { /* Eye with this version of the app, and with the one before it, which does not count */
    const h = page(); other(h, e => { e.tasks[0].title = 'By Eye'; }); if (eye) h.docs[MAIN].rev = eye; const early = plain(h.docs[MAIN]); newTask(h, 'Bus'); await h.settle(); const late = h.docs[MAIN]; assert.equal(late.rev, (eye || 0) + 1);
    h.doc(MAIN, early, 'set'); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Task c', 'Bus'], 'it does not leave the page'); h.docs[MAIN] = late; hear(h); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Task c', 'Bus']); other(h, e => { e.tasks.pop(); }); hear(h); assert.deepEqual(titles(h), ['By Eye', 'Task b', 'Task c'], 'once it is in an answer, the answers count');
  }
});
test('the same with the names of terms and events', async () => {
  const h = page(), again = async (open, words) => { h.refuse = 'unavailable'; open(); await answer(h, words); assert.match(last(h).text, /^Could not save the templates: /, words); h.refuse = false; last(h).action(); await h.settle(); hear(h); };
  await again(() => pressLeft(h, 'Add term'), 'Camp'); await again(() => pressLeft(h, 'Rename term'), 'First'); await again(() => pressLeft(h, 'Add event'), 'Halloween'); await again(() => pressLeft(h, 'Rename'), 'Sports'); await again(() => pressLeft(h, 'Delete term', 1));
  assert.deepEqual(termNames(h), ['First', 'Camp']); assert.deepEqual(events(h), ['Sports', 'Fair', 'Halloween']);
});
test('an old term without events and an old event without tasks take their first', async () => {
  const h = page([{ id: 't1', name: 'Term 1' }, { id: 't2', name: 'Term 2', events: [{ id: 'e9', name: 'Old' }] }]); assert.deepEqual(marks(h), []); press(h, 'Template task'); h.type(h.field('ep-name'), 'x'); await save(h); pressLeft(h, 'Add event'); await answer(h, 'New'); await h.settle();
  assert.deepEqual(kept(h).map(x => x.events.map(e => [e.name, e.tasks.map(k => k.title)])), [[['New', []]], [['Old', ['x']]]]); assert.deepEqual(h.errors, []);
});
test('a name that is empty or as it was changes nothing', async () => {
  const h = page(); for (const [title, box] of [['Rename term', left(h)], ['Rename', left(h)]]) { h.press(named(box, title)); await answer(h); h.press(named(box, title)); await answer(h, '  '); h.press(named(box, title)); h.press(h.field('uxp-modal-foot').querySelector('.btn-ghost')); await h.settle(); } assert.deepEqual(h.writes, []);
  pressLeft(h, 'Add term'); h.wait(30); assert.equal(h.field('uxp-in').value, 'Term 3'); await answer(h); assert.equal(kept(h).at(-1).name, 'Term 3', 'the name that is offered may be taken as it is');
});
test('a checklist that is not there any more stands in the dialog as none, and is only changed by a choice', async () => {
  const h = page(two(t('a', { list: 'old' }), t('b'))); press(h, 'Edit'); assert.equal(inside(h).list, ''); h.type(h.field('ep-name'), 'Poster'); other(h, e => { e.tasks[0].list = 'photo'; }); await save(h); assert.deepEqual(first(h)[0], { id: 'a', title: 'Poster', list: 'photo' }, 'Eye has chosen one meanwhile');
  const alone = page(two(t('a', { list: 'old' }))); press(alone, 'Edit'); await save(alone); assert.deepEqual(alone.writes, []); press(alone, 'Edit'); alone.field('ep-list').value = 'design'; await save(alone); assert.equal(first(alone)[0].list, 'design');
});
test('somebody has deleted the task in the meantime: it comes back with all that stands in the dialog', async () => {
  const typed = h => { h.type(h.field('ep-name'), 'Pitch'); h.field('ep-prio').value = 'high'; }, full = t('a', { day: -7, who: ['dew'], list: 'design' });
  const h = page(two(full, t('b'))); press(h, 'Edit'); typed(h); other(h, e => { e.tasks.shift(); }); await save(h); assert.deepEqual(first(h), [t('b'), { ...full, title: 'Pitch', priority: 'high' }], 'also when this page has not heard of it');
  const told = page(two(full, t('b'))); press(told, 'Edit'); typed(told); other(told, e => { e.tasks.shift(); }); hear(told); assert.ok(isOpen(told)); await save(told); assert.equal(last(told).text, 'Somebody has deleted this task in the meantime. It is back, with your changes.'); assert.deepEqual(first(told)[1], { ...full, title: 'Pitch', priority: 'high' });
  const gone = page(); press(gone, 'Edit'); other(gone, e => { e.tasks.shift(); }); hear(gone); gone.c.MarcomPlan.close(); gone.c.__sopEditTask('e1', 'a'); assert.ok(!isOpen(gone), 'what is not there does not open'); assert.deepEqual(gone.writes, []);
});
test('without its event a task has no place: the dialog stays open, with every word', async () => {
  for (const title of ['Edit', 'Template task']) {
    const h = page(); press(h, title); h.type(h.field('ep-name'), 'Pitch'); other(h, (e, all) => { h.old = all[0].events.shift(); }); hear(h); await save(h); assert.ok(isOpen(h)); assert.equal(inside(h).title, 'Pitch'); assert.equal(last(h).text, 'Its event is not there any more, so this task cannot be saved.'); assert.deepEqual(h.writes, []);
    other(h, (e, all) => { all[0].events.unshift(h.old); }); hear(h); await save(h); assert.ok(!isOpen(h)); assert.ok(first(h).some(k => k.title === 'Pitch'), 'and when it is there again, it is saved');
  }
});
test('the same with everything that is gone: said once, nothing to open', async () => {
  for (const [title, words] of [['Rename term', 'x'], ['Rename', 'x'], ['Add event', 'x']]) { const h = page(); pressLeft(h, title); other(h, (e, all) => { all.shift(); }); await answer(h, words); assert.deepEqual(h.writes, [], title); assert.equal(last(h).text, 'Nothing was changed: somebody has deleted it in the meantime. You had written: x'); assert.deepEqual([last(h).action, last(h).duration], [undefined, 12000]); }
  for (const title of ['Move down', 'Move up']) { const h = page(), b = named(right(h), title, 1); other(h, e => { e.tasks.splice(1, 1); }); h.press(b); await h.settle(); assert.deepEqual(h.writes, []); assert.deepEqual([last(h).text, last(h).duration], ['Nothing was changed: somebody has deleted it in the meantime.', 5000]); assert.deepEqual(titles(h).length, 3, 'as the database last said'); }
  for (const title of ['Template task', 'Edit']) { const h = page(); press(h, title); h.type(h.field('ep-name'), 'Book the pitch'); other(h, (e, all) => { all[0].events.shift(); }); await save(h); assert.equal(last(h).text, 'Nothing was changed: somebody has deleted it in the meantime. You had written: Book the pitch', 'its words are still there to be read'); } const twice = page(); press(twice, 'Delete'); other(twice, e => { e.tasks.shift(); }); await answer(twice); assert.deepEqual(twice.toasts.map(x => x.text), ['Template task deleted'], 'gone is gone, whoever did it');
});

/* ---- Undo ---- */
test('Undo puts back what was deleted, at its place, and leaves alone what has happened since', async () => {
  const full = t('b', { day: -7, who: ['dew'], priority: 'high', list: 'design' }), h = page(two(t('a'), full, t('c'))); press(h, 'Delete', 1); assert.equal(h.text(h.field('uxp-modal-body')), '"Task b" will be deleted from this event template.'); await answer(h); assert.deepEqual(first(h), [t('a'), t('c')]); hear(h);
  other(h, e => { e.tasks[0].title = 'By Eye'; e.tasks.push(t('new')); }); last(h).undo(); await h.settle(); assert.deepEqual(first(h), [t('a', { title: 'By Eye' }), full, t('c'), t('new')]); hear(h); assert.deepEqual(marks(h)[1], ['1 week before', 'Dew', 'High priority', 'Design']); last(h).undo(); await h.settle(); assert.equal(first(h).length, 4, 'and only once');
  pressLeft(h, 'Delete', 0); await answer(h); hear(h); assert.deepEqual(events(h), ['Fair']); assert.equal(h.text(right(h).querySelector('.sop-rh-name')), 'Fair', 'another one is open then'); last(h).undo(); await h.settle(); hear(h); assert.deepEqual(events(h), ['Sports Day', 'Fair']); assert.equal(first(h).length, 4);
  pressLeft(h, 'Delete term'); await answer(h); assert.equal(last(h).text, 'Term deleted'); hear(h); assert.deepEqual(termNames(h), ['Term 2']); last(h).undo(); await h.settle(); hear(h); assert.deepEqual(termNames(h), ['Term 1', 'Term 2']); assert.equal(first(h).length, 4);
});
test('Undo at once, before the deletion is saved, and Undo where nothing is left to put it into', async () => {
  const h = page(); press(h, 'Delete', 1); h.wait(30); h.press(h.field('uxp-ok')); await Promise.resolve(); await Promise.resolve(); assert.deepEqual(titles(h), ['Task a', 'Task c']); last(h).undo(); assert.deepEqual(titles(h), ['Task a', 'Task b', 'Task c']); await h.settle(); assert.deepEqual(first(h).map(k => k.id), ['a', 'b', 'c']);
  hear(h); const go = gate(h); press(h, 'Delete', 1); other(h, e => { Object.assign(e.tasks[1], { title: 'By Eye', day: -7 }); e.tasks.unshift(t('new')); }); await answer(h); last(h).undo(); go(); await h.settle(); assert.deepEqual(first(h), [t('new'), t('a'), t('b', { title: 'By Eye', day: -7 }), t('c')], 'pressed before it was saved: what somebody else has changed comes back as well');
  hear(h); press(h, 'Delete', 2); other(h, e => { e.tasks[2].title = 'Once more'; }); await answer(h); last(h).undo(); await h.settle(); assert.equal(first(h)[2].title, 'Once more', 'and also when the page has not heard of it yet'); hear(h); press(h, 'Delete', 2); other(h, e => { e.tasks[2].title = 'By Eye again'; }); await answer(h); press(h, 'Move down', 0); const undo = h.toasts.at(-1).undo; await h.settle(); undo(); await h.settle(); assert.ok(first(h).some(k => k.title === 'By Eye again'), 'and also when the page is drawn once more before it hears'); const both = page(); press(both, 'Delete'); other(both, e => { e.tasks.shift(); }); await answer(both); last(both).undo(); await both.settle(); assert.deepEqual(first(both).map(k => k.id), ['a', 'b', 'c'], 'both have deleted it, one wants it back'); const asked = page(); press(asked, 'Delete', 1); other(asked, e => { e.tasks.splice(1, 1); }); hear(asked); await answer(asked); last(asked).undo(); await asked.settle(); assert.deepEqual(first(asked).map(k => k.id), ['a', 'b', 'c'], 'also when it went while the question stood there'); hear(asked); assert.deepEqual(asked.errors, []);
  hear(h); press(h, 'Delete', 1); await answer(h); other(h, (e, all) => { all[0].events.shift(); }); last(h).undo(); await h.settle(); assert.match(last(h).text, /^Nothing was changed/);
  const no = page(); press(no, 'Delete'); no.press(no.field('uxp-modal-foot').querySelector('.btn-ghost')); await no.settle(); assert.deepEqual([no.writes.length, no.toasts.length, titles(no).length], [0, 0, 3]);
});

test('a deletion that was refused: Undo calls it off, and made again it offers Undo again, for what is there by then', async () => {
  const h = page(); h.refuse = 'unavailable'; pressLeft(h, 'Delete', 0); await answer(h); const [gone, sorry] = h.toasts.splice(0); assert.deepEqual([gone.text, sorry.actionLabel], ['Event deleted', 'Try again']); assert.deepEqual(events(h), ['Sports Day', 'Fair']); h.refuse = false;
  gone.undo(); await h.settle(); sorry.action(); await h.settle(); assert.deepEqual(kept(h)[0].events.map(e => e.name), ['Sports Day', 'Fair'], 'who has pressed Undo keeps it'); assert.deepEqual(h.toasts, []);
  h.toasts.length = 0; h.refuse = 'unavailable'; pressLeft(h, 'Delete', 0); await answer(h); h.refuse = false; other(h, e => { e.tasks.push(t('new', { day: -7 })); }); h.toasts.splice(0).pop().action(); await h.settle(); assert.deepEqual(kept(h)[0].events.map(e => e.name), ['Fair']); assert.equal(last(h).text, 'Event deleted'); last(h).undo(); await h.settle(); assert.deepEqual(first(h).map(k => k.id), ['a', 'b', 'c', 'new'], 'with what Eye has added in the meantime');
  h.toasts.length = 0; h.refuse = 'unavailable'; pressLeft(h, 'Delete', 0); await answer(h); h.refuse = false; const [old, again] = h.toasts.splice(0); again.action(); await h.settle(); last(h).undo(); await h.settle(); other(h, e => { e.tasks.push(t('late')); }); hear(h); pressLeft(h, 'Delete', 0); await answer(h); old.undo(); await h.settle(); assert.deepEqual(kept(h)[0].events.map(e => e.name), ['Fair'], 'the first Undo is spent'); last(h).undo(); await h.settle(); assert.ok(first(h).some(k => k.id === 'late'));
});

/* ---- Who may, and what a task gives to the form ---- */
test('who does not look after the templates reads them and changes nothing', async () => {
  const h = page(two(t('a', { day: -7 }), t('b')), { role: 'dew' }); assert.deepEqual(marks(h)[0], ['1 week before']); assert.equal(named(right(h), 'Edit'), undefined); for (const go of [() => h.c.__sopAddTask('e1'), () => h.c.__sopEditTask('e1', 'a')]) { go(); assert.ok(!isOpen(h)); }
  for (const go of ['AddTerm', 'RenameTerm', 'DelTerm', 'AddEvent']) h.c['__sop' + go]('t1'); h.c.__sopRenameEvent('t1', 'e1'); h.c.__sopDelEvent('t1', 'e1'); h.c.__sopDelTask('e1', 'a'); assert.equal(h.field('uxp-modal'), null, 'no question either'); h.c.__sopMoveTask('e1', 'a', 1); h.c.__sopMoveEvent('t1', 'e1', 1); h.c.__sopMoveTerm('t1', 1); await h.settle(); assert.deepEqual(h.writes, []);
  for (const role of ['admin', 'boss', 'junior']) assert.ok(named(right(page(undefined, { role })), 'Edit'), role);
});
test('"Add Task" brings the people and the priority into the form; an old task goes as before', () => {
  const h = page(two(t('a', { who: ['o', 'dew'], priority: 'high', day: -7, list: 'design' }), t('b'), t('c', { who: ['boss'], priority: 'low' }))), form = () => [h.field('m-topic').value, h.field('m-priority').value, h.field('m-evt-people').querySelectorAll('input').filter(b => b.checked).map(b => b.value).join(), h.field('m-for').value];
  vm.runInContext(between('function taskForFill(', 'function setTaskType('), h.c); press(h, 'Add Task'); assert.deepEqual(form(), ['Sports Day: Task a', 'high', 'dew,o', '__shared']); h.c.saveTask(); const [list, , card] = h.writes.pop(); assert.equal(list, 'event_tasks'); assert.deepEqual([plain(card.assignees), card.owner, card.priority, plain(card.newFor), card.eventLabel], [['dew', 'o'], 'dew', 'high', ['dew', 'o'], 'Sports Day']); assert.ok(!('who' in card) && !('day' in card)); assert.equal(Object.keys(card.checks).length, 6);
  press(h, 'Add Task', 1); assert.deepEqual(form(), ['Sports Day: Task b', 'medium', 'boss', 'boss']); h.c.closeModal(); press(h, 'Add Task', 2); assert.deepEqual(form(), ['Sports Day: Task c', 'low', 'boss', 'boss']); h.c.closeModal();
  h.c.__sopGenTask('boss', 'e1', 'nowhere'); h.c.__sopGenTask('boss', 'nowhere', 'a'); assert.ok(!h.field('modal').classList.contains('open')); assert.deepEqual(h.errors, []);
});
test('for one other person the form says so, and without sharing the card goes to that board; an old priority is no priority', () => {
  const h = page(two(t('a', { who: ['dew'], priority: 'normal' }), t('b', { who: ['o', 'dew'] }))), openAdd = h.c.openAdd; h.opened = []; h.c.openAdd = who => { h.opened.push(who); openAdd(who); }; vm.runInContext(between('function taskForFill(', 'function setTaskType('), h.c); press(h, 'Add Task'); assert.deepEqual([h.field('m-for').value, h.c.modalState.who, h.c.modalState.taskType, h.field('m-priority').value, h.field('m-evt-on').checked, h.c.evtPeopleGet().join()], ['dew', 'dew', 'standard', 'medium', true, 'dew']); assert.deepEqual(h.opened, ['dew'], 'it is Dew\'s form from the start, so an unfinished task for Dew is offered');
  h.field('m-evt-on').checked = false; h.c.evtToggle(); h.c.saveTask(); assert.equal(h.writes.pop()[0], 'dew_tasks'); press(h, 'Add Task', 1); assert.deepEqual([h.field('m-for').value, h.c.modalState.who, ...h.opened], ['__shared', 'boss', 'dew', 'boss']); h.c.closeModal(); assert.deepEqual(h.errors, []);
  const eye = page(two(t('a', { who: ['dew'] })), { role: 'junior', open: 'junior' }); vm.runInContext(between('function taskForFill(', 'function setTaskType('), eye.c); eye.press(named(eye.field('sop-junior-right'), 'Add Task')); assert.deepEqual([eye.c.modalState.who, eye.c.evtPeopleGet().join()], ['junior', 'dew'], 'a member writes on no other board');
});
test('a task that brings a checklist waits until the lists are here; without them it goes without', () => {
  const h = page(two(t('a', { list: 'design' }), t('b'))), LISTS = 'ready-made lists'; h.c.answers = { sop: true }; press(h, 'Add Task'); assert.ok(!h.field('modal').classList.contains('open')); assert.equal(last(h).text, 'The checklists are still loading. Please try again in a moment.'); press(h, 'Add Task', 1); assert.ok(h.field('modal').classList.contains('open')); h.c.closeModal();
  for (const [answer, steps] of [[true, 6], [false, 0]]) { h.c.answers = { sop: true, [LISTS]: answer }; press(h, 'Add Task'); h.c.saveTask(); assert.equal(Object.keys(h.writes.pop()[2].checks || {}).length, steps); }
});

test('each term and event has its own button, with the small actions beside it', () => {
  for (const role of ['boss', 'dew']) {
    const h = page(undefined, { role }), box = left(h);
    for (const kind of ['term', 'event']) {
      const row = kind === 'term' ? '.sop-term-head' : '.sop-event';
      const buttons = box.querySelectorAll(row + ' > .sop-' + kind + '-main');
      assert.equal(buttons.length, 2);
      for (const b of buttons) {
        assert.equal(b.tagName, 'BUTTON'); assert.equal(b.getAttribute('type'), 'button');
        assert.ok(b.querySelector('.sop-' + kind + '-name')); assert.ok(b.querySelector('.sop-' + kind + '-count'));
        assert.ok(!b.querySelector('button'));
        if (kind === 'term') assert.equal(b.querySelector('.sop-caret').getAttribute('aria-hidden'), 'true');
      }
    }
    for (const el of box.querySelectorAll('.sop-term-head,.sop-term-actions')) assert.equal(el.getAttribute('onclick'), null);
  }
});
test('closing and opening a term keeps the keyboard on it, and a search keeps all terms open', () => {
  const h = page(), terms = () => left(h).querySelectorAll('.sop-term-main'), expanded = () => terms().map(b => b.getAttribute('aria-expanded'));
  h.document.byMouse = false; assert.deepEqual(expanded(), ['true', 'true']); terms()[0].focus();
  h.press(h.document.activeElement); same(h.document.activeElement, terms()[0]); assert.deepEqual(expanded(), ['false', 'true']); assert.deepEqual(events(h), []);
  h.press(h.document.activeElement); same(h.document.activeElement, terms()[0]); assert.deepEqual(expanded(), ['true', 'true']); assert.deepEqual(events(h), ['Sports Day', 'Fair']);
  h.press(terms()[0]); h.type(h.field('sop-boss-search'), 'fair'); assert.deepEqual(expanded(), ['true', 'true']); assert.deepEqual(events(h), ['Fair']);
  h.press(terms()[1]); h.press(terms()[0]); assert.deepEqual(expanded(), ['true', 'true']); assert.deepEqual(events(h), ['Fair']);
});
test('only the open event is current and the keyboard stays on the one picked', () => {
  const h = page(), buttons = () => left(h).querySelectorAll('.sop-event-main'), current = () => buttons().map(b => b.getAttribute('aria-current'));
  assert.deepEqual(current(), ['true', null]); h.document.byMouse = false; buttons()[1].focus(); h.press(buttons()[1]);
  same(h.document.activeElement, buttons()[1]); assert.deepEqual(current(), [null, 'true']); assert.equal(h.text(right(h).querySelector('.sop-rh-name')), 'Fair');
});
test('each small action names its term, event or task as plain text', () => {
  const data = two(); data[1].name = nasty; data[0].events[1].name = nasty;
  data[0].events[0].tasks.push(t('n', { title: nasty })); const h = page(data), box = left(h);
  assert.deepEqual(rows(h).map(r => r.querySelectorAll('button').map(b => b.getAttribute('aria-label'))), [['Add Task', 'Edit', 'Move up', 'Move down', 'Delete'].map(action => action + ' ' + nasty)]);
  assert.deepEqual(termNames(h), ['Term 1', nasty]); assert.deepEqual(events(h), ['Sports Day', nasty]); assert.ok(!box.querySelector('img'));
  for (const [kind, names, actions] of [['term', termNames(h), ['Rename term', 'Move up', 'Move down', 'Delete term']], ['event', events(h), ['Rename', 'Move up', 'Move down', 'Delete']]]) {
    const buttons = box.querySelectorAll('.sop-' + kind + '-actions .sop-ib');
    assert.deepEqual(buttons.map(b => b.getAttribute('title')), names.flatMap(() => actions));
    assert.deepEqual(buttons.map(b => b.getAttribute('aria-label')), names.flatMap(name => actions.map(action => action + ' ' + name)));
  }
});

/* ---- Words of people, looks ---- */
test('what people type is always shown as plain text', async () => {
  const h = page(two(t('a', { title: nasty })), { docs: { [MAIN]: { terms: [{ id: 't1', name: nasty, events: [{ id: 'e1', name: nasty, tasks: [t('a', { title: nasty, list: 'x1', day: -7 })] }] }] }, 'sop_templates/lists': { lists: { x1: { name: nasty, place: 1, steps: ['a'] } } } } });
  assert.deepEqual(titles(h), [nasty]); assert.deepEqual(marks(h)[0], ['1 week before', nasty]); press(h, 'Edit'); assert.equal(inside(h).title, nasty); assert.equal(h.text(h.field('ep-list').options[1]), nasty); h.c.MarcomPlan.close(); press(h, 'Delete'); assert.ok(h.text(h.field('uxp-modal-body')).startsWith('"' + nasty + '"'));
  h.c.memberName = () => nasty; other(h, e => { e.tasks[0].who = ['dew']; }); hear(h); assert.equal(marks(h)[0][1], nasty, 'also the name of a person'); assert.equal(h.document.body.querySelectorAll('img').length, 0);
});
test('each name in the page belongs to one thing only', () => {
  const box = html.slice(html.indexOf('id="ep-modal"'), html.indexOf('<!-- LIEU MODAL -->')), ids = [...box.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]); assert.ok(ids.length > 9);
  for (const id of ids) assert.equal(html.split(new RegExp('id="' + id + '"|\\.id=[\'"]' + id + '[\'"]')).length, 2, id); assert.ok(html.includes("m.id='tpl-modal'"), 'the templates of O have a dialog of their own');
  const page = html.replace(/<script\b[\s\S]*?<\/script>/g, ''), all = [...page.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]); assert.deepEqual(all.filter((id, i) => all.indexOf(id) !== i), [], 'nothing in the page has the name of another');
});
test('every field has a name, and the buttons send nothing', () => {
  const h = page(), box = h.field('ep-modal'); for (const id of ['ep-name', 'ep-when', 'ep-prio', 'ep-list']) assert.ok(box.querySelectorAll('label').some(l => l.getAttribute('for') === id), id); assert.equal(h.field('ep-n').getAttribute('aria-label'), 'How many'); assert.equal(h.field('ep-when').getAttribute('aria-describedby'), 'ep-hint');
  assert.equal(h.field('ep-people').parentNode.getAttribute('role'), 'group'); assert.equal(h.field('ep-people').parentNode.getAttribute('aria-labelledby'), 'ep-who'); assert.ok(box.querySelectorAll('.modal-footer button').every(b => b.getAttribute('type') === 'button')); assert.equal(h.field('ep-n').getAttribute('inputmode'), 'numeric');
});
test('looks: hidden is hidden, letters an iPhone does not zoom into, names a finger finds, only the colours of the app', () => {
  assert.match(block, /:is\(#ep-n,#ep-list-group\)\[hidden\]\{display:none;\}/); assert.match(block, /#ep-hint:empty\{display:none;\}/); const phone = block.slice(block.indexOf('@media(max-width:600px),(pointer:coarse)')); assert.match(phone, /#ep-modal :is\(\.form-input,\.form-select\)\{font-size:16px;\}/); assert.match(phone, /\.evt-chip\{min-height:40px;\}/);
  assert.match(phone, /\.ep-day>\.form-input\{flex-basis:64px;\}/); assert.match(block, /#ep-modal \.form-row\{flex-direction:row;/); assert.doesNotMatch(block, /#[0-9a-f]{3,6}\b(?![^{]*\{)/i); assert.doesNotMatch(block, /:hover|transition|animation/); assert.match(block, /\.sop-mark\{[^}]*color:var\(--muted\);/);
  assert.match(html, /@media\(max-width:600px\),\(pointer:coarse\)\{\n\.sop-term-head,\.sop-event\{min-height:40px;\}/); assert.match(html, /\.sop-left\{flex:1 1 300px;min-width:0;/); assert.match(html, /\.sop-right\{flex:99 1 420px;min-width:0;\}/, 'the tasks go under the events before their titles break into letters'); assert.doesNotMatch(html + css, /\.sop-body\{[^}]*grid/);
});
