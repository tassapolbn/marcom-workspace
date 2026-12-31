/* Step 143, after the third look at round 3: what somebody has typed is not lost when it could not be saved, one question is
   asked after the other, and the Google Sheet, the calendar and a request hear of a card once it is saved. The form, its
   drafts, the dialogs and the questions are the app's own here, on the small page of board-page.mjs. Today is Thursday
   17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const GONE = 'Somebody has deleted this card in the meantime, so your changes are not saved.';

/* h.google: what the Google Sheet, the calendar and a request were told, and how much had been written by then. */
function page(options) {
  const h = boardPage({ templates: true, ...options }), { c, document } = h, watchers = [], seen = [], proto = h.dom.Element.prototype, put = proto.setAttribute;
  /* The browser tells the dialogs which classes have changed, a moment later. */
  c.MutationObserver = class { constructor(fn) { this.fn = fn; } observe() { watchers.push(this.fn); } };
  proto.setAttribute = function (name, value) {
    const old = this.getAttribute('class'); put.call(this, name, value);
    if (name === 'class' && old !== value && this.ownerDocument === document) { if (!seen.length) queueMicrotask(() => { const all = seen.splice(0); watchers.forEach(fn => fn(all)); }); seen.push({ target: this, oldValue: old }); }
  };
  document.addEventListener = (type, fn) => document.body.addEventListener(type, fn);
  Object.defineProperty(proto, 'type', { get() { return this.localName === 'input' ? this.getAttribute('type') || 'text' : this.localName; }, set(value) { this.setAttribute('type', value); } });
  vm.runInContext(read('assets/ui-dialogs.js') + read('assets/task-draft.js'), c);
  h.google = []; const tell = (what, ...said) => h.google.push([what, ...plain(said), h.writes.length]);
  Object.assign(c, { sheetSyncNew: (who, id, card, ref) => tell('row', who, id, card.topic, card.__src || 'own', ref.list), sheetSyncEdit: (who, id, was, card, ref) => tell('change', who, id, [was.topic, card.topic], card.__src || 'own', ref.list),
    calAfterSave: (ref, id, card, who) => tell('calendar', who, id, card.topic, card.__src || 'own', ref.list), rcMirrorStatus: (id, status) => tell('request', id, status), syncModalDelete() { h.field('modal-delete').hidden = !c.modalState.editId; } });
  h.renderLinks = c.renderModalLinks;
  return h;
}
const isOpen = (h, id = 'modal') => h.field(id)?.classList.contains('open') || false;
const title = h => isOpen(h) ? h.text(h.field('modal-title')) : 'it is closed';
const val = (h, id) => h.field(id).value;
const last = h => h.toasts.at(-1);
const fields = h => h.field('ck-rows').querySelectorAll('.ck-text');
const steps = h => plain(h.c.MarcomChecks.inForm().map(s => [s.text, s.done]));
const question = h => isOpen(h, 'uxp-modal') ? h.text(h.field('uxp-modal-title')) : '';
const say = async (h, yes) => { h.press(h.field('uxp-modal-foot').querySelectorAll('button')[yes ? 1 : 0]); await h.settle(); return h; };
const go = async h => { h.c.saveTask(); await h.settle(); return h; };
const again = async h => { last(h).action(); await h.settle(); return h; };
/* As the database has it, with what somebody else has done to it. */
const CARD = { topic: 'Poster', description: 'Brief', notes: '', dueDate: '2027-01-20', checks: { s1: { text: 'Draft', place: 1, done: false }, s2: { text: 'Print', place: 2, done: false } } };
const card = (h, own, more) => own ? h.put('boss', 's', 'pending', { ...plain(CARD), ...more }) : h.share('s', 'pending', ['boss'], { ...plain(CARD), ...more });
const type = (h, own) => {
  h.type(h.field('m-notes'), 'typed'); h.pick('m-due', '2027-02-01'); h.pick('m-status', 'waiting'); h.type(h.field('m-wait'), 'Printer'); h.c.modalLinks.push({ title: 'Folder', url: 'https://example.test/a' });
  h.c.MarcomChecks.more(); h.type(fields(h).at(-1), 'Pay');
  if (!own) { h.c.evtPeopleSet(['boss', 'dew']); }
  return h;
};

for (const own of [true, false]) test('what was typed over ' + (own ? 'a card of one\'s own' : 'a shared card') + ' and could not be saved comes back with one press, over the card as it is by then', async () => {
  const h = page(), { c } = h; card(h, own); c.openEdit('boss', 's'); await h.settle(); type(h, own); h.refuse = 'unavailable'; await go(h);
  assert.deepEqual([isOpen(h), last(h).text, last(h).actionLabel, last(h).duration, h.google], [false, 'Could not save your changes: no', 'Open again', 12000, []]);
  /* Somebody else has changed other parts of it since. */
  h.refuse = false; h.change('s', { description: 'New brief', priority: 'high', 'checks.s1.done': true, 'checks.s3': { text: 'By Dew', place: 3, done: false } }); let shown; c.tfSync = () => { shown = [val(h, 'm-notes'), val(h, 'm-status'), val(h, 'm-due')]; }; await again(h); assert.deepEqual(shown, ['typed', 'waiting', '2027-02-01'], 'and the fields that belong to it are shown');
  assert.deepEqual([title(h), val(h, 'm-notes'), val(h, 'm-due'), val(h, 'm-status'), val(h, 'm-wait'), plain(c.modalLinks), plain(c.evtPeopleGet())], [own ? 'Edit Task' : 'Edit Event Task', 'typed', '2027-02-01', 'waiting', 'Printer', [{ title: 'Folder', url: 'https://example.test/a' }], own ? ['boss'] : ['boss', 'dew']]);
  assert.deepEqual([val(h, 'm-desc'), val(h, 'm-priority'), val(h, 'm-topic')], ['New brief', 'high', 'Poster'], 'what the others have changed is there, too');
  assert.ok(c.MarcomDialogs.isDirty(h.field('modal')), 'it is typed, so it is asked about before it goes'); assert.deepEqual(steps(h), [['Draft', false], ['Print', false], ['Pay', false]]);
  await go(h); const [[list, id, data]] = h.writes; assert.deepEqual([list, id, data.notes, data.description, data.priority, data.dueDate, data.waitFor], [own ? 'boss_tasks' : 'event_tasks', 's', 'typed', 'New brief', 'high', '2027-02-01', 'Printer']);
  const written = Object.keys(data).filter(name => name.startsWith('checks')); assert.equal(written.length, 1, 'of the steps only the new one'); assert.equal(data[written[0]].text, 'Pay'); assert.equal(h.google.length, 1); assert.equal(h.google[0][0], 'change');
});

test('of the steps only what was changed comes back: a new word, a tick and one that was taken off', async () => {
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); 
  h.type(fields(h)[0], 'First draft'); h.press(h.field('ck-rows').querySelectorAll('.ck-del')[1]); assert.deepEqual(steps(h), [['First draft', false]]);
  h.refuse = 'unavailable'; await go(h); h.refuse = false; h.change('s', { 'checks.s1.done': true, 'checks.s1.by': 'dew' }); await again(h); assert.deepEqual(steps(h), [['First draft', false]]); await go(h);
  const data = h.writes[0][2]; assert.deepEqual(Object.keys(data).filter(name => name.startsWith('checks')).sort(), ['checks.s1.text', 'checks.s2']); assert.deepEqual([data['checks.s1.text'], data['checks.s2']], ['First draft', null], 'the tick of the other person stays');
});

const written = data => Object.keys(data).filter(name => name.startsWith('checks')).sort();
test('refused once more, and more often: what somebody has added to the steps or ticked since the first time stays, however late the save comes', async () => {
  for (const own of [true, false]) {
    const h = page(), { c } = h; card(h, own, { planRun: 'one' }); c.openEdit('boss', 's'); await h.settle(); h.type(fields(h)[0], 'First draft'); h.refuse = 'unavailable'; await go(h);
    h.change('s', { 'checks.s2.done': true, 'checks.s3': { text: 'By Dew', place: 3, done: false } }); await again(h); await go(h); h.change('s', { 'checks.s4': { text: 'By O', place: 4, done: true } }); await again(h); await go(h); h.refuse = false; await again(h);
    assert.deepEqual(steps(h), [['First draft', false], ['Print', false]]); await go(h); assert.equal(h.writes.length, 1); assert.deepEqual([written(h.writes[0][2]), h.writes[0][2]['checks.s1.text']], [['checks.s1.text'], 'First draft']);
  }
  /* The word is put back in between: then nothing of the steps was changed, and nothing is written of them. */
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); h.type(fields(h)[0], 'First draft'); h.refuse = 'unavailable'; await go(h); h.change('s', { 'checks.s2.done': true }); await again(h); h.type(fields(h)[0], 'Draft'); await go(h); h.refuse = false; await again(h); await go(h); assert.deepEqual([h.writes.length, written(h.writes[0][2])], [1, []]);
});

test('refused, and before the button is pressed the plan was undone and made again: all that stood in the form goes onto the new card, in whole steps', async () => {
  const h = page(), { c } = h; card(h, true, { planRun: 'first' }); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.type(fields(h)[0], 'First draft'); h.refuse = 'unavailable'; await go(h); h.refuse = false;
  h.own.boss.length = 0; card(h, true, { planRun: 'second', description: 'By the new plan', checks: { n1: { text: 'Other', place: 1, done: false } } }); await again(h);
  assert.deepEqual([title(h), c.modalState.run, val(h, 'm-desc'), val(h, 'm-notes'), steps(h).map(s => s[0])], ['Edit Task', 'second', 'Brief', 'typed', ['First draft', 'Print', 'Pay']]); await go(h);
  const data = h.writes[0][2]; assert.equal(data['checks.n1'], null); assert.deepEqual(written(data).filter(name => data[name]).map(name => [data[name].text, data[name].place, data[name].done]).sort((a, b) => a[1] - b[1]), [['First draft', 1, false], ['Print', 2, false], ['Pay', 3, false]]);
});

test('nothing else was changed: then the form shows the card as it is now', async () => {
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); h.refuse = 'unavailable'; await go(h); h.refuse = false; h.change('s', { notes: 'From Dew', topic: 'Banner', checks: null }); await again(h);
  assert.deepEqual([title(h), val(h, 'm-topic'), val(h, 'm-notes'), steps(h)], ['Edit Task', 'Banner', 'From Dew', []]);
});

for (const code of ['not-found', 'permission-denied']) test('a card that somebody has deleted (' + code + '): what was typed over it can be made a new one, with all its steps', async () => {
  for (const own of [true, false]) {
    /* A new card of the same person was begun before, and the "For" line still says what it said then. */
    const h = page(), { c } = h; h.field('m-for').innerHTML = '<option value="dew">Dew</option><option value="boss">Boss</option>'; h.field('m-for').value = 'dew'; c.openAdd('boss'); await h.settle(); h.type(h.field('m-topic'), 'Half a job'); h.wait(400); c.closeModal(); await h.settle();
    c.taskForFill = () => { h.field('m-for').value = c.modalState.who; }; const older = { ...h.saved }; assert.match(Object.values(older).join(), /Half a job/);
    card(h, own); c.openEdit('boss', 's'); h.field('m-for').value = 'dew'; await h.settle(); type(h, own); h.own.boss.length = c.eventTasks.length = 0;
    /* The list has heard of it only after the press. */
    card(h, own); h.refuse = code; c.saveTask(); h.own.boss.length = c.eventTasks.length = 0; await h.settle(); h.refuse = false;
    assert.deepEqual([last(h).text, last(h).actionLabel, last(h).duration, h.google], [GONE, 'Open again', 12000, []]); await again(h);
    assert.deepEqual([title(h), h.field('modal-delete').hidden, val(h, 'm-topic'), val(h, 'm-notes'), val(h, 'm-for'), steps(h).map(s => s[0])], ['Add Task', true, 'Poster', 'typed', 'boss', ['Draft', 'Print', 'Pay']], 'for the same person');
    assert.equal(h.document.querySelectorAll('.task-draft-banner').length, 0, 'and it is not offered here'); h.type(h.field('m-notes'), 'typed'); h.wait(400); assert.deepEqual(h.saved, older, 'nor while it is typed in'); await go(h); assert.equal(h.writes.length, 1); const [list, id, data, how] = h.writes[0]; assert.notEqual(id, 's'); assert.deepEqual([list, how, data.notes, Object.values(data.checks).map(s => [s.text, s.done, s.place]), data.createdBy], [own ? 'boss_tasks' : 'event_tasks', 'set', 'typed', [['Draft', false, 1], ['Print', false, 2], ['Pay', false, 3]], 'admin@example.test']);
    assert.deepEqual(h.saved, older, 'the draft of another new card is not touched'); assert.deepEqual(h.google.map(x => x[0]), ['row']);
  }
});

test('the database knows of it before the page does: then too it is said that somebody has deleted it', async () => {
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.refuse = 'not-found'; await go(h); assert.deepEqual([last(h).text, last(h).actionLabel], [GONE, 'Open again']); h.refuse = false; h.own.boss.length = 0; await again(h); assert.deepEqual([title(h), val(h, 'm-topic'), val(h, 'm-notes')], ['Add Task', 'Poster', 'typed']);
});

const RIGHT = 'Could not save your changes: your account does not have permission';
test('a shared card is deleted in the very moment of the save: the database refuses that like a card without the right to it, so the page looks whether it is there', async () => {
  let eventTasks;
  for (const [what, look, text] of [['gone', async () => ({ exists: false }), GONE], ['there', async () => ({ exists: true }), RIGHT], ['no answer', () => Promise.reject(new Error('offline')), RIGHT], ['no answer, and the list has heard of it', () => { eventTasks.length = 0; return Promise.reject(new Error('offline')); }, GONE]]) {
    const h = page(), { c } = h, asked = []; card(h, false); eventTasks = c.eventTasks; c.openEdit('boss', 's'); await h.settle(); h.type(h.field('m-notes'), 'typed'); c.evtPeopleSet(['boss', 'dew']); h.refuse = 'permission-denied'; h.there = (list, id) => { asked.push([list, id]); return look(); }; await go(h);
    assert.deepEqual([asked, h.toasts.length, last(h).text.slice(0, text.length), last(h).actionLabel, h.google], [[['event_tasks', 's']], 1, text, 'Open again', []], what);
    h.refuse = false; if (text === GONE) eventTasks.length = 0; await again(h); assert.deepEqual([title(h), val(h, 'm-notes'), plain(c.evtPeopleGet())], [text === GONE ? 'Add Task' : 'Edit Event Task', 'typed', ['boss', 'dew']], what);
  }
  /* A card that was to go to another list is looked for where it stands. */
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); c.evtPeopleSet(['boss']); h.field('m-evt-on').checked = true; h.refuse = 'permission-denied'; await go(h); assert.equal(last(h).text.slice(0, RIGHT.length), RIGHT);
});

test('it is there again before the button is pressed: then it is an edit like any other', async () => {
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.refuse = 'not-found'; c.saveTask(); h.own.boss.length = 0; await h.settle(); assert.equal(last(h).text, GONE); h.refuse = false; card(h, true); await again(h);
  assert.deepEqual([title(h), c.modalState.editId, val(h, 'm-notes')], ['Edit Task', 's', 'typed']); await go(h); assert.deepEqual(h.writes.map(w => [w[0], w[1], w[3], w[2].notes]), [['boss_tasks', 's', undefined, 'typed']]);
});

test('deleted and made again while it was open, and then refused: all that stood in the form goes onto the new one, instead of its own steps', async () => {
  const h = page(), { c } = h; card(h, true, { planRun: 'first' }); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.own.boss.length = 0; await go(h); assert.match(last(h).text, /^This card is not there any more/);
  card(h, true, { planRun: 'second', description: 'By the new plan', checks: { n1: { text: 'Other', place: 1, done: false } } }); await go(h); assert.match(last(h).text, /^This card was deleted and made again/); assert.equal(c.modalState.first, null);
  h.refuse = 'unavailable'; await go(h); h.refuse = false; await again(h); assert.deepEqual([title(h), val(h, 'm-desc'), steps(h).map(s => s[0])], ['Edit Task', 'Brief', ['Draft', 'Print', 'Pay']]); await go(h);
  const data = h.writes.at(-1)[2]; assert.equal(data['checks.n1'], null, 'its own step goes'); assert.deepEqual(Object.keys(data).filter(name => name.startsWith('checks.') && data[name]).map(name => data[name].text), ['Draft', 'Print', 'Pay']);
});

test('another form is open by then: it is asked first, and when that one stays the message comes once more', async () => {
  const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.refuse = 'unavailable'; await go(h); h.refuse = false; c.openAdd('dew'); await h.settle(); h.type(h.field('m-topic'), 'A new job'); h.toasts.splice(0, h.toasts.length - 1);
  await again(h); assert.equal(question(h), 'Discard this task?'); await say(h, false); assert.deepEqual([val(h, 'm-topic'), h.toasts.length, last(h).text, last(h).actionLabel], ['A new job', 2, 'Could not save your changes: no', 'Open again']);
  h.wait(400); await again(h); await say(h, true); assert.deepEqual([title(h), val(h, 'm-topic'), val(h, 'm-notes')], ['Edit Task', 'Poster', 'typed']);
});

test('a type that could not be changed comes back the same way; the old card stays, and nothing hears of it', async () => {
  for (const own of [true, false]) {
    const h = page(), { c } = h; card(h, own); c.openEdit('boss', 's'); await h.settle(); h.field('m-evt-on').checked = own; h.type(h.field('m-notes'), 'typed'); if (own) c.evtPeopleSet(['o']); c.__calAfterSave = true; h.refuse = 'unavailable'; await go(h);
    assert.deepEqual([last(h).text, last(h).actionLabel, h.writes, h.google, c.__calAfterSave], ['Could not save your changes: no', 'Open again', [], [], false]); h.refuse = false; await again(h);
    assert.deepEqual([title(h), h.field('m-evt-on').checked, val(h, 'm-notes'), h.field('m-evt-fields').style.display], [own ? 'Edit Task' : 'Edit Event Task', own, 'typed', own ? 'block' : 'none']); if (own) assert.deepEqual(plain(c.evtPeopleGet()), ['o']);
    await go(h); assert.deepEqual(h.writes.map(w => [w[0], w[3]]), own ? [['event_tasks', 'set'], ['boss_tasks', 'delete']] : [['boss_tasks', 'set'], ['event_tasks', 'delete']]);
  }
});

test('its type is changed in one go: a card never stands in both places, nor in none, and it goes as it is at that moment', async () => {
  const start = async () => { const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); h.field('m-evt-on').checked = true; h.type(h.field('m-notes'), 'typed'); return h; }, NEW = [['event_tasks', 'set'], ['boss_tasks', 'delete']], ways = h => h.writes.map(w => [w[0], w[3]]);
  for (const half of ['s', 'new']) { const h = await start(); h.refused = id => id.startsWith(half); await go(h); assert.deepEqual([h.writes, h.google], [[], []], half); assert.match(last(h).text, /^Could not save your changes: /); h.refused = null; await again(h); assert.deepEqual([h.field('m-evt-on').checked, val(h, 'm-notes')], [true, 'typed']); await go(h); assert.deepEqual(ways(h), NEW); }
  /* What the form knows nothing of has come while it was saved: the rows in the Google Sheet, for example. */
  const h = await start(); h.ahead.s = { sheetRows: { boss: { row: 4 } }, notes: 'by somebody else' }; await go(h); assert.deepEqual([ways(h), h.writes[0][2].sheetRows, h.writes[0][2].notes, h.writes[0][2].firstId, last(h).text], [NEW, { boss: { row: 4 } }, 'typed', 's', 'Moved to the shared Event Board']);
  assert.deepEqual(h.google, [['change', 'boss', h.writes[0][1], ['Poster', 'Poster'], 'event', 'event_tasks', 2]], 'the Sheet hears of it once both are done');
  const gone = await start(); gone.ahead.s = null; await go(gone); assert.deepEqual([gone.writes, gone.google, last(gone).text, last(gone).actionLabel], [[], [], GONE, 'Open again']);
  /* It was done, only the answer of the database was lost, so the browser asks once more: it is there already, and one is enough. */
  const lost = await start(), run = lost.c.db.runTransaction; lost.c.db.runTransaction = async fn => { await run(fn); const [list, id, data] = lost.writes[0]; lost.docs[list + '/' + id] = data; lost.ahead.s = null; return run(fn); };
  await go(lost); assert.deepEqual([ways(lost), last(lost).text, lost.google.map(g => [g[0], g[2]])], [NEW, 'Moved to the shared Event Board', [['change', lost.writes[0][1]]]]);
});

test('two people who add at one time can give a card more steps than the form lets in: none of them is lost', async () => {
  const many = Object.fromEntries(Array.from({ length: 61 }, (_, i) => ['s' + i, { text: 'Step ' + i, place: i + 1, done: false }]));
  for (const refused of [false, true]) {
    const h = page(), { c } = h; card(h, true, { checks: many }); c.openEdit('boss', 's'); await h.settle(); h.type(fields(h)[0], 'First'); if (refused) { h.refuse = 'unavailable'; await go(h); h.refuse = false; await again(h); }
    assert.deepEqual([fields(h).length, h.field('ck-more').hidden], [61, true]); await go(h); assert.deepEqual(Object.keys(h.writes[0][2]).filter(name => name.startsWith('checks')), ['checks.s0.text'], String(refused));
  }
});

test('a category that is not in the menu any more comes back, too: into the form of a new card, and out of a draft', async () => {
  const h = page(), { c } = h; vm.runInContext(between('function setTaskCategory(', 'function designEventName('), c); card(h, true, { category: 'Home' }); c.openEdit('boss', 's'); await h.settle(); assert.equal(val(h, 'm-cat'), 'Home'); h.type(h.field('m-notes'), 'typed'); h.refuse = 'not-found'; await go(h);
  h.own.boss.length = 0; h.refuse = false; await again(h); assert.deepEqual([title(h), val(h, 'm-cat'), h.field('m-cat').options.at(-1).textContent], ['Add Task', 'Home', 'Home (old)']); await go(h); assert.equal(h.writes[0][2].category, 'Home');
  c.openAdd('boss'); await h.settle(); assert.equal(val(h, 'm-cat'), ''); c.MarcomDraft.restore({ v: 1, who: 'boss', fields: { 'm-topic': 'From a draft', 'm-cat': 'Home' } }); assert.deepEqual([val(h, 'm-topic'), val(h, 'm-cat')], ['From a draft', 'Home']);
});

/* ---- Google hears of a card once it is saved ---- */
test('a new card is said to be added once it is, also when that took a second try', async () => {
  const h = page(), { c } = h; c.openAdd('boss'); await h.settle(); h.type(h.field('m-topic'), 'Poster'); h.pick('m-due', '2027-02-01'); h.refuse = 'unavailable'; await go(h); assert.deepEqual(h.toasts.map(t => [t.text, t.actionLabel]), [['Could not save the task: no', 'Try again']]);
  h.refuse = false; await again(h); assert.deepEqual([h.toasts.length, last(h).text, last(h).actionLabel], [2, 'Added for Boss \u00b7 due 1 Feb 2027', 'Show']);
});

test('a new card that is refused is told to nobody; when it is saved at last, its row and its calendar entry follow, once', async () => {
  for (const shared of [false, true]) {
    const h = page(), { c } = h; c.openAdd('boss'); await h.settle(); h.type(h.field('m-topic'), 'Poster'); h.field('m-evt-on').checked = shared; c.__calAfterSave = true; h.refuse = 'unavailable'; await go(h); assert.deepEqual([h.google, c.__calAfterSave, last(h).actionLabel], [[], false, 'Try again']);
    /* In the meantime somebody else's card is saved without the calendar. */
    h.refuse = false; c.openAdd('dew'); await h.settle(); h.type(h.field('m-topic'), 'Other'); const retry = last(h).action; c.saveTask(); retry(); await h.settle();
    const list = shared ? 'event_tasks' : 'boss_tasks', id = h.writes.find(w => w[2].topic === 'Poster')[1], src = shared ? 'event' : 'own'; assert.deepEqual(h.google.filter(x => x[2] === id).map(x => x.slice(0, -1)), [['row', 'boss', id, 'Poster', src, list], ['calendar', 'boss', id, 'Poster', src, list]]);
    assert.deepEqual(h.google.filter(x => x[2] !== id).map(x => x.slice(0, 2)), [['row', 'dew']]); assert.ok(h.google.every(x => x.at(-1) > 0), 'after it was written');
  }
});

test('an edit the same: the Sheet, the calendar and the request it came from hear of it when it is saved', async () => {
  for (const own of [true, false]) {
    const h = page(), { c } = h; card(h, own, { requestId: 'r1' }); c.openEdit('boss', 's'); await h.settle(); h.type(h.field('m-topic'), 'Banner'); h.pick('m-status', 'in-progress'); c.__calAfterSave = true; h.refuse = 'unavailable'; await go(h); assert.deepEqual(h.google, []); h.refuse = false; await again(h); c.__calAfterSave = true; await go(h);
    const list = own ? 'boss_tasks' : 'event_tasks', src = own ? 'own' : 'event'; assert.deepEqual(h.google, [['change', 'boss', 's', ['Poster', 'Banner'], src, list, 1], ['calendar', 'boss', 's', 'Banner', src, list, 1], ['request', 'r1', 'in-progress', 1]]);
  }
});

test('a card that is shared with nobody goes to the Sheet as a shared one, so that the row of its person is finished', async () => {
  const h = page(), { c } = h; card(h, true, { sheetRows: { boss: { tab: 'Boss', row: 5, title: 'Poster' } } }); let told; c.sheetSyncEdit = (who, id, was, now) => { told = [who, id, was.__src, now.__src, now.assignees, now.firstId]; };
  c.openEdit('boss', 's'); await h.settle(); h.field('m-evt-on').checked = true; c.evtPeopleSet([]); await go(h); assert.deepEqual(plain(told), ['boss', h.writes[0][1], undefined, 'event', [], 's'].map(x => x === undefined ? null : x)); assert.ok(!('__src' in h.writes[0][2]));
});

/* ---- One question at a time ---- */
const ask = (h, name, how = 'uiConfirm') => { const one = { name, answer: 'none yet' }; h.c[how]({ title: name, okLabel: 'Yes' }).then(answer => { one.answer = answer; }); return one; };
test('a question that comes while another one is open waits for its turn, and each one gets its own answer', async () => {
  const h = page(), one = ask(h, 'First?'), two = ask(h, 'Second?'), three = ask(h, 'Third?', 'uiPrompt'); assert.equal(question(h), 'First?'); await say(h, true); assert.deepEqual([one.answer, two.answer, question(h)], [true, 'none yet', '']);
  h.wait(399); assert.equal(question(h), '', 'a second press on the same place meets nothing'); h.wait(1); assert.equal(question(h), 'Second?'); await say(h, false); assert.deepEqual([two.answer, three.answer], [false, 'none yet']);
  h.wait(400); assert.equal(question(h), 'Third?'); h.field('uxp-in').value = 'words'; await say(h, true); assert.equal(three.answer, 'words'); h.wait(1000); assert.equal(question(h), '');
});
test('one that follows from an answer comes first, and the one that waits comes after it', async () => {
  const h = page(), one = ask(h, 'First?'), two = ask(h, 'Second?'); let next; h.c.uiModalClose(true); await h.settle(); next = ask(h, 'Follows?'); assert.equal(question(h), 'Follows?'); h.wait(400); assert.equal(question(h), 'Follows?', 'nothing takes its place'); await say(h, true); assert.deepEqual([one.answer, next.answer, two.answer], [true, true, 'none yet']);
  h.wait(400); assert.equal(question(h), 'Second?'); await say(h, true); assert.equal(two.answer, true);
});
test('the question of the Sheet and "Open again" at one time: neither gets lost', async () => {
  for (const discard of [false, true]) {
    const h = page(), { c } = h; card(h, true); c.openEdit('boss', 's'); await h.settle(); type(h, true); h.refuse = 'unavailable'; await go(h); h.refuse = false; c.openAdd('dew'); await h.settle(); h.type(h.field('m-topic'), 'A new job'); const sheet = ask(h, 'The Google Sheet has different information');
    await again(h); assert.equal(question(h), 'The Google Sheet has different information'); assert.equal(sheet.answer, 'none yet'); await say(h, true); assert.equal(sheet.answer, true); h.wait(400); assert.equal(question(h), 'Discard this task?');
    await say(h, discard); if (discard) assert.deepEqual([title(h), val(h, 'm-notes')], ['Edit Task', 'typed']); else assert.deepEqual([title(h), val(h, 'm-topic'), last(h).actionLabel], ['Add Task', 'A new job', 'Open again']);
    /* And from now on questions are asked as ever. */
    h.wait(400); c.requestCloseModal(); await h.settle(); assert.equal(question(h), discard ? 'Discard your changes?' : 'Discard this task?'); await say(h, true); assert.equal(title(h), 'it is closed');
  }
});
