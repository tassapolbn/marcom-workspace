/* Step 144: the day a card is finished is always kept, whichever way it is finished, on the cards of one person and on those
   shared with the team. The boards, the form and the stamp of an edit are the app's own here (board-page.mjs). Today is Thursday
   17 December 2026, ten o'clock; on the Overview and the page of an event Friday 25 December, half past eleven. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, html, plain } from './board-page.mjs';
import { eventPage } from './event-page.mjs';
import { miniDom } from './mini-dom.mjs';
import { overview } from './overview-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const TODAY = '2026-12-17', at = day => ({ seconds: Date.parse(day + 'T15:00') / 1000 });
const SHELF = between('const DONE_ARCHIVE_DAYS=7;', '/* One event label wherever');

/* h.told: what the Google Sheet and the request of a card have heard, and how many saves there had been by then. */
function page(options) {
  const h = boardPage({ templates: true, ...options }), { c } = h, tell = (what, ...said) => h.told.push([what, ...plain(said), h.writes.length]); h.told = [];
  vm.runInContext(between('function stampEdit(', '/* Step 113: unseen') + between('function taskOrder(', '\n}') + '\n}\n' + between('function moveTask(', 'function taskDoneFields('), c);
  Object.assign(c, { meName: () => 'Boss', filterOf: () => 'all', applyTaskFilter: list => list, sheetSyncEdit: (who, id, was, now) => tell('sheet', who, id, was.status, now.status), rcMirrorStatus: (id, status, back) => tell('request', id, status, back) });
  return h;
}
/* The database has taken what was written, with the moment it gives to it, and everybody hears of it. */
const said = h => { for (const w of h.writes) for (const key of Object.keys(w[2] || {})) if (w[2][key] === 'now') w[2][key] = { seconds: h.c.Date.now() / 1000 }; h.answer(); return h; };
const KEPT = ['status', 'done', 'statusBefore', 'doneOn', 'doneAt', 'dzStatus', 'stageBefore'];
const kept = data => Object.fromEntries(KEPT.filter(name => name in data).map(name => [name, data[name]]));
/* One card, own or shared, with what the database has of any card. */
const one = (shared, status, more, options) => { const h = page(options), all = { owner: 'boss', createdBy: 'boss@example.test', createdAt: at('2026-12-01'), lastEditedAt: at('2026-12-10'), ...more }; return (shared ? h.share('x', status, ['boss', 'dew'], all) : h.put('boss', 'x', status, all)).draw(); };
const form = (h, who, fields = {}, id = 'x') => { h.c.openEdit(who, id); for (const [name, value] of Object.entries(fields)) h.field(name).value = value; h.c.saveTask(); };
const ways = {
  tick: h => h.c.toggleTaskDone('boss', 'x'), menu: (h, to) => h.c.setTaskStatus('boss', 'x', to), drop: (h, to) => h.drop('boss', 'x', to), form: (h, to) => form(h, 'boss', { 'm-status': to }),
};

test('every way to finish a card keeps the day, the moment and what it was before, on own and on shared cards', async () => {
  for (const shared of [false, true]) for (const [name, way] of Object.entries(ways)) {
    const h = one(shared, 'in-progress'), what = name + (shared ? ' (shared)' : ''); way(h, 'done'); await h.settle();
    assert.equal(h.writes.length, 1, what); assert.deepEqual([h.writes[0][0], h.writes[0][1], kept(h.writes[0][2])], [shared ? 'event_tasks' : 'boss_tasks', 'x', { status: 'done', done: true, statusBefore: 'in-progress', doneOn: TODAY, doneAt: 'now' }], what);
    assert.equal(h.c.doneDay(h.find('x')), '', 'it is open as long as the page has not heard'); said(h).wait(3000); assert.deepEqual([h.column('x'), h.c.doneDay(h.find('x')), h.errors], ['done', TODAY, []], what);
  }
});
test('so do a new card that is made as finished, and one whose steps are all ticked', async () => {
  for (const shared of [false, true]) {
    const h = page(); h.c.openAdd('boss'); h.field('m-topic').value = 'Made'; h.field('m-status').value = 'done'; if (shared) h.c.evtPeopleGet = () => ['boss', 'dew']; h.field('m-evt-on').checked = shared; h.c.saveTask(); await h.settle();
    assert.deepEqual([h.writes[0][0], kept(h.writes[0][2])], [shared ? 'event_tasks' : 'boss_tasks', { status: 'done', done: true, statusBefore: 'pending', doneOn: TODAY, doneAt: 'now' }]);
  }
  const h = one(true, 'pending', { checks: { a: { text: 'Shoot', place: 1, done: true, by: 'boss', on: '2026-12-16' } } }); h.press(h.card('x').querySelector('.tc-checks-all button')); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'done', done: true, statusBefore: 'pending', doneOn: TODAY, doneAt: 'now' });
});
test('every way to open a card again takes the day away', async () => {
  const finished = { statusBefore: 'waiting', done: true, doneOn: '2026-12-15', doneAt: at('2026-12-15') };
  for (const shared of [false, true]) for (const [name, way] of Object.entries(ways)) for (const to of name === 'tick' ? ['waiting'] : ['pending', 'in-progress', 'on-hold', 'canceled']) {
    const h = one(shared, 'done', finished); way(h, to); await h.settle(); assert.deepEqual([h.writes.length, kept(h.writes[0][2])], [1, { status: to, done: false, doneOn: null, doneAt: null }], name + ' ' + to + ' ' + shared);
    said(h).wait(3000); assert.deepEqual([h.column('x'), h.c.doneDay(h.find('x'))], [to, '']);
  }
  /* What was never finished has nothing to take away, also when it is canceled or opened again after that. */
  const h = one(false, 'pending'); h.c.setTaskStatus('boss', 'x', 'canceled'); await h.settle(); said(h); h.c.setTaskStatus('boss', 'x', 'in-progress'); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'in-progress', done: false });
});
test('Undo takes the day away, too, at once as well as after the database has answered', async () => {
  for (const shared of [false, true]) for (const soon of [true, false]) for (const before of ['pending', 'in-progress', 'waiting', 'on-hold']) {
    const h = one(shared, before, { requestId: 'r' }); h.c.toggleTaskDone('boss', 'x'); if (!soon) { await h.settle(); said(h); } h.toasts.at(-1).undo(); await h.settle();
    assert.deepEqual(kept(h.writes.at(-1)[2]), { status: before, done: false, doneOn: null, doneAt: null }, before); said(h).wait(3000); assert.deepEqual([h.column('x'), h.c.doneDay(h.find('x'))], [before, '']);
    assert.deepEqual(h.told.map(t => t.slice(0, -1)), [['sheet', 'boss', 'x', before, 'done'], ['request', 'r', 'done', false], ['sheet', 'boss', 'x', 'done', before], ['request', 'r', before, true]]);
  }
  /* Finished anew it is another day. */
  const h = one(false, 'pending'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.clock.now = '2026-12-21T09:00:00'; h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.equal(kept(h.writes[0][2]).doneOn, '2026-12-21'); said(h); assert.equal(h.c.doneDay(h.find('x')), '2026-12-21');
});

/* ---- Dew's designs: a stage beside the status ---- */
const design = (status, dzStatus, more, options) => { const h = page({ open: 'dew', ...options }); h.put('dew', 'x', status, { dzStatus, dzType: 'Poster', createdAt: at('2026-12-01'), lastEditedAt: at('2026-12-10'), ...more }).draw(); return h; };
test('a design that is delivered keeps the day, too, and the stage it had', async () => {
  for (const way of [h => h.c.setDesignStatus('dew', 'x', 'Delivered'), h => form(h, 'dew', { 'm-dz-status': 'Delivered' })]) {
    const h = design('in-progress', 'Revision Required'); way(h); await h.settle(); assert.deepEqual([h.writes.length, kept(h.writes[0][2])], [1, { status: 'done', done: true, statusBefore: 'in-progress', doneOn: TODAY, doneAt: 'now', dzStatus: 'Delivered', stageBefore: 'Revision Required' }]);
    /* Open again: it is not delivered any more, whichever way. */
    for (const [again, status, stage] of [[h => h.c.toggleTaskDone('dew', 'x'), 'in-progress', 'Revision Required'], [h => h.c.setTaskStatus('dew', 'x', 'in-progress'), 'in-progress', 'Revision Required'], [h => h.drop('dew', 'x', 'on-hold'), 'on-hold', 'Revision Required'], [h => h.c.setTaskStatus('dew', 'x', 'pending'), 'pending', 'Brief Received'],
      [h => form(h, 'dew', { 'm-dz-status': '__on-hold' }), 'on-hold', 'Revision Required'], [h => form(h, 'dew', { 'm-dz-status': '__canceled' }), 'canceled', 'Revision Required'], [h => form(h, 'dew', { 'm-dz-status': 'Waiting for Brief' }), 'waiting', 'Waiting for Brief'], [h => form(h, 'dew', { 'm-dz-status': 'In Progress' }), 'in-progress', 'In Progress'], [h => h.c.setDesignStatus('dew', 'x', 'Review'), 'in-progress', 'Review']]) {
      const x = design('done', 'Delivered', { done: true, statusBefore: 'in-progress', stageBefore: 'Revision Required', doneOn: '2026-12-15', doneAt: at('2026-12-15') }); again(x); await x.settle(); const data = kept(x.writes[0][2]); assert.deepEqual([data.status, data.done, data.dzStatus, data.doneOn, data.doneAt], [status, false, stage, null, null], status + ' ' + stage);
      /* The Google Sheet has the word of the stage for a card that is at work: "Completed" would stay there. */
      vm.runInContext(read('assets/sheet-sync.js'), x.c); assert.notEqual(x.c.MarcomSheet.rowFor({ ...x.find('x'), ...x.writes[0][2] }, 'dew', 'dew').values.status, 'Completed', status);
    }
  }
});
test('a tick leaves the stage of a design as it is, and so does taking it back', async () => {
  const h = design('waiting', 'Review'); h.c.toggleTaskDone('dew', 'x'); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'done', done: true, statusBefore: 'waiting', doneOn: TODAY, doneAt: 'now', stageBefore: 'Review' }); said(h); h.toasts.at(-1).undo(); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'waiting', done: false, doneOn: null, doneAt: null });
  /* Ticked first and delivered after that: it keeps the day of the tick and the stage from before. */
  const x = design('waiting', 'Review'); x.c.toggleTaskDone('dew', 'x'); await x.settle(); said(x); x.clock.now = '2026-12-18T09:00:00'; x.c.setDesignStatus('dew', 'x', 'Delivered'); await x.settle(); assert.deepEqual(kept(x.writes[0][2]), { status: 'done', done: true, dzStatus: 'Delivered' }); said(x); x.c.toggleTaskDone('dew', 'x'); await x.settle(); assert.deepEqual(kept(x.writes[0][2]), { status: 'waiting', done: false, doneOn: null, doneAt: null, dzStatus: 'Review' });
  /* Delivered before this step, or with an old stage: one that suits its status. */
  for (const [status, more, stage] of [['pending', {}, 'Brief Received'], ['in-progress', { statusBefore: 'in-progress' }, 'In Progress'], ['waiting', { statusBefore: 'waiting', stageBefore: '' }, 'Waiting for Brief']]) { const o = design('done', 'Delivered', { done: true, ...more }); o.c.setTaskStatus('dew', 'x', status); await o.settle(); assert.equal(o.writes[0][2].dzStatus, stage); }
});
test("Dew's lists beside the board show what is still to be done", () => {
  const card = (id, status, dzStatus, more) => ({ id, topic: id, status, dzStatus, ...more }), dom = miniDom({}), c = vm.createContext({ document: dom.document, whenHere: (lists, what, html) => html, escHtml: x => x, safeUrl: x => x, deptAssets: {},
    tasksOf: () => [card('a', 'waiting', 'Review'), card('b', 'done', 'Review'), card('c', 'canceled', 'Review'), card('d', 'in-progress', 'Revision Required'), card('e', 'done', 'Revision Required'), card('f', 'in-progress', 'In Progress', { dzRevisions: 2 }), card('g', 'done', 'In Progress', { dzRevisions: 3 })] });
  dom.document.body.innerHTML = '<div id="dew-review-body"></div><div id="dew-revision-body"></div>'; vm.runInContext(between('function renderDewWidgets(){', '\n}') + '\n}\nrenderDewWidgets();', c);
  const names = (id, name) => dom.document.getElementById(id).querySelectorAll(name).map(el => el.textContent.trim().split(' ')[0]); assert.deepEqual([names('dew-review-body', '.wf-name'), names('dew-revision-body', '.rev-name')], [['a'], ['f', 'd']]);
});

/* ---- The day stays ---- */
const step = h => h.c.MarcomChecks.tick(h.field('boss-list').querySelector('.tc-step') || h.document.createElement('button'), 'boss', 'x', 'a'); /* one that has left the shelf stands on no board */
test('a finished card keeps its day whatever else is changed on it, also when it goes to another list', async () => {
  const then = { statusBefore: 'waiting', done: true, doneOn: '2026-12-14', doneAt: at('2026-12-14'), checks: { a: { text: 'Shoot', place: 1, done: true, by: 'boss', on: '2026-12-13' } }, newFor: ['boss'] };
  for (const shared of [false, true]) for (const change of [h => form(h, 'boss', { 'm-topic': 'Another name' }), h => h.c.setTaskStatus('boss', 'x', 'done'), step, h => h.c.taskMarkSeen('boss', 'x')]) {
    const h = one(shared, 'done', then); change(h); await h.settle(); assert.ok(h.writes.length); for (const w of h.writes) assert.deepEqual(Object.keys(kept(w[2])).filter(name => !['status', 'done'].includes(name)), [], change.toString()); said(h); assert.equal(h.c.doneDay(h.find('x')), '2026-12-14');
  }
  for (const shared of [false, true]) { const h = one(shared, 'done', then); h.c.openEdit('boss', 'x'); h.field('m-evt-on').checked = !shared; h.c.evtPeopleGet = () => ['boss']; h.c.saveTask(); await h.settle(); const made = h.writes.find(w => w[3] === 'add'); assert.deepEqual([made[0], made[3], kept(made[2])], [shared ? 'boss_tasks' : 'event_tasks', 'add', { status: 'done', done: true, statusBefore: 'waiting', doneOn: '2026-12-14', doneAt: at('2026-12-14') }]); }
});
test('a card that was finished before this step gets the day of its last change with the next edit, whatever that is', async () => {
  const steps = { checks: { a: { text: 'Shoot', place: 1, done: true, by: 'boss', on: '2026-12-13' } }, newFor: ['boss'], done: true };
  const edits = { form: h => form(h, 'boss', { 'm-notes': 'typed' }), menu: h => h.c.setTaskStatus('boss', 'x', 'done'), tick: step, seen: h => h.c.taskMarkSeen('boss', 'x'),
    order: h => { h.put('boss', 'y', 'done', { done: true, sortOrder: 2, createdAt: at('2026-11-01'), lastEditedAt: at('2026-12-10') }); h.find('x').sortOrder = 1; h.c.moveTask('boss', 'x', 1); } };
  for (const shared of [false, true]) for (const [name, edit] of Object.entries(edits)) for (const [has, day] of [[{}, '2026-12-10'], [{ lastEditedAt: null }, '2026-12-01'], [{ doneAt: at('2026-12-08') }, '2026-12-08']]) {
    const h = one(shared, 'done', { ...steps, ...has }); edit(h); await h.settle(); const w = h.writes.find(w => w[1] === 'x'); assert.deepEqual([w[2].doneOn, 'doneAt' in w[2], w[2].lastEditedAt], [day, false, 'now'], name + ' ' + shared); said(h); assert.equal(h.c.doneDay(h.find('x')), day, name);
  }
  /* An open one gets none, and one that is opened by the edit neither. */
  const open = one(false, 'pending'); form(open, 'boss', { 'm-notes': 'typed' }); await open.settle(); assert.ok(!('doneOn' in open.writes[0][2])); const back = one(false, 'done', { done: true }); back.c.toggleTaskDone('boss', 'x'); await back.settle(); assert.deepEqual(kept(back.writes[0][2]), { status: 'pending', done: false });
  /* Every edit that can meet a finished card gives it to its stamp; without one are only new cards and what is asked of open ones. */
  const bare = [...html.matchAll(/^.*stampEdit\(\).*$/gm)].map(m => m[0].trim()).filter(line => !line.startsWith('/*')); assert.deepEqual(bare, ['return Object.assign(data,stampEdit());']);
  for (const [file, times] of [['approval.js', 2], ['checklist.js', 0], ['event-cards.js', 1], ['waiting.js', 1], ['event-plan.js', 0]]) assert.equal(read('assets/' + file).split('stampEdit()').length - 1, times, file);
});

/* ---- When it was finished, and how long it stays on the shelf ---- */
test('the moment of the database counts, else the day, else the last change; it leaves the shelf after a week', () => {
  const { c } = page(), done = more => ({ status: 'done', ...more }), day = more => c.doneDay(done(more));
  assert.equal(day({ doneAt: at('2026-12-14'), doneOn: '2026-12-13', lastEditedAt: at('2026-12-16') }), '2026-12-14'); assert.equal(day({ doneAt: 'now', doneOn: '2026-12-17' }), '2026-12-17', 'its moment is still on the way'); assert.equal(day({ doneAt: null, doneOn: '2026-12-13', lastEditedAt: at('2026-12-16') }), '2026-12-13');
  assert.equal(day({ lastEditedAt: at('2026-12-16'), createdAt: at('2026-12-01') }), '2026-12-16'); assert.equal(day({ createdAt: at('2026-12-01') }), '2026-12-01'); assert.equal(day({}), ''); assert.equal(day({ doneAt: { toMillis: () => Date.parse('2026-12-09T23:30') } }), '2026-12-09'); assert.equal(day({ doneAt: Date.parse('2026-12-09T00:10') }), '2026-12-09');
  for (const status of ['pending', 'in-progress', 'waiting', 'on-hold', 'canceled', undefined]) assert.deepEqual([c.doneMs({ status, doneOn: '2026-12-01', doneAt: at('2026-12-01') }), c.isAutoArchived({ status, doneOn: '2026-12-01' })], [null, false], 'open: ' + status);
  assert.equal(c.doneMs(null), null); assert.ok(!c.isAutoArchived(null)); assert.ok(!c.isAutoArchived(done({})), 'nobody knows when');
  const gone = (more, now) => c.isAutoArchived.call(null, done(more)), ago = ms => ({ doneAt: Date.parse('2026-12-17T10:00') - ms }), WEEK = 7 * 864e5; assert.deepEqual([gone(ago(WEEK - 1000)), gone(ago(WEEK + 1000)), gone(ago(0))], [false, true, false]);
  assert.deepEqual([gone({ doneOn: '2026-12-10' }), gone({ doneOn: '2026-12-09' }), gone({ doneOn: '2026-12-17' }), gone({ lastEditedAt: at('2026-12-01') }), gone({ lastEditedAt: at('2026-12-16'), createdAt: at('2026-06-01') })], [false, true, false, true, false]);
});
test('a finished card leaves the Done shelf after a week, a shared one too, and nothing is written for that', () => {
  for (const shared of [false, true]) {
    const h = one(shared, 'done', { done: true, doneOn: '2026-12-15' }); assert.equal(h.column('x'), 'done'); h.clock.now = '2026-12-22T11:00:00'; h.draw(); assert.equal(h.column('x'), 'done'); h.clock.now = '2026-12-23T09:00:00'; h.draw(); assert.ok(!h.field('boss-list').querySelectorAll('.task-card').length); assert.deepEqual(h.writes, []);
  }
  /* The app wrote the moment later by itself before, from every page that was open, and only on own cards. */
  assert.doesNotMatch(html, /reconcileDoneAt|__doneAt|completion timestamp/);
});
test('a found card that has left the shelf opens at once, and one that is on a board is shown there first', () => {
  for (const shared of [false, true]) for (const [day, gone] of [['2026-11-02', true], ['2026-12-16', false]]) {
    const h = one(shared, 'done', { done: true, doneOn: day, topic: 'Poster' }), later = []; vm.runInContext(between('function showTask(', '\ndocument.addEventListener'), h.c); h.c.setTimeout = fn => later.push(fn); h.field('panel-boss').querySelectorAll = () => []; const open = () => h.field('m-topic').value === 'Poster';
    h.c.showTask('boss', 'x', { open: true }); assert.equal(open(), gone, day); while (later.length) later.shift()(); assert.ok(open());
  }
});
test('the numbers of the Overview are those of the Done shelves, and a shared card counts once', () => {
  const h = overview(); vm.runInContext(SHELF, h.c); const ago = n => ({ status: 'done', doneOn: h.date(-n) }), look = () => { h.draw(); return [h.text(h.one('#team-sum')), ...['boss', 'dew', 'o', 'junior'].map(w => (h.tile(w).getAttribute('aria-label').match(/(\d+) done in the last 7 days/) || [0, '0'])[1])].join(); };
  h.set('boss', [ago(1), ago(9), { status: 'pending' }]).set('dew', [ago(3)]); assert.equal(look(), '2 done,1,1,0,0');
  h.share([{ ...ago(2), assignees: ['boss', 'dew', 'o'], owner: 'boss' }, { ...ago(8), assignees: ['o'], owner: 'o' }]); assert.equal(look(), '3 done,2,2,1,0', 'each person has it on the own shelf');
  h.share([{ status: 'done', lastEditedAt: at('2026-12-20'), assignees: ['junior'], owner: 'junior' }, { status: 'done', lastEditedAt: at('2026-12-10'), assignees: ['junior'], owner: 'junior' }]); assert.equal(look(), '3 done,1,1,0,1', 'one from before counts by its last change');
});
test('on the page of its event a finished card stays, whenever that was', () => {
  const h = eventPage({ events: [{ id: 'fair', name: 'Fair', day: 5 }], shared: [{ id: 'old', topic: 'Old', status: 'done', doneOn: '2026-11-02', eventId: 'fair', assignees: ['boss'] }, { id: 'new', topic: 'New', status: 'done', doneOn: '2026-12-24', eventId: 'fair', assignees: ['boss'] }] }); vm.runInContext(SHELF, h.c);
  assert.ok(h.c.isAutoArchived(h.c.eventTasks[0])); h.c.evwsOpenEvent('boss', 'fair'); assert.match(h.text(h.page('boss')), /2 of 2 event tasks completed/); h.c.evwsTab('boss', 'tasks'); assert.deepEqual(h.page('boss').querySelectorAll('.task-card').map(h.text).sort(), ['New', 'Old']);
});

/* ---- The Google Sheet and the request hear of it once it is saved ---- */
test('the Google Sheet and the request hear of a new status once it is saved, and of a refused one never', async () => {
  for (const shared of [false, true]) for (const [name, way] of Object.entries(ways)) {
    const h = one(shared, 'pending', { requestId: 'r' }); way(h, 'done'); assert.deepEqual(h.told, [], name + ': not yet'); await h.settle(); assert.deepEqual(h.told, [['sheet', 'boss', 'x', 'pending', 'done', 1], ['request', 'r', 'done', false, 1]], name);
    const no = one(shared, 'pending', { requestId: 'r' }); no.refuse = 'permission-denied'; way(no, 'done'); await no.settle(); await no.settle(); assert.deepEqual([no.told, no.writes], [[], []], name); assert.match(no.toasts.at(-1).text, /^Could not save /, name);
  }
  for (const way of [h => h.c.setDesignStatus('dew', 'x', 'Delivered')]) { const h = design('in-progress', 'In Progress', { requestId: 'r' }); way(h); assert.deepEqual(h.told, []); await h.settle(); assert.deepEqual(h.told, [['sheet', 'dew', 'x', 'in-progress', 'done', 1], ['request', 'r', 'done', false, 1]]); }
  /* Without a request nobody is told of one, and with the same status neither. */
  const h = one(false, 'pending'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.deepEqual(h.told.map(t => t[0]), ['sheet']); const same = one(false, 'pending', { requestId: 'r' }); form(same, 'boss', { 'm-notes': 'typed' }); await same.settle(); assert.deepEqual(same.told.map(t => t[0]), ['sheet']);
});
/* The part of the Request Centre that follows a card, with a database that says each change at once. */
function requests(status) {
  const h = { sent: [] }, c = vm.createContext({ Date, reqs: [{ id: 'r', status }], FS: () => ({ collection: () => ({ doc: id => ({ update(change) { h.sent.push([id, change.status, typeof change.completedAtIso === 'string' ? !!change.completedAtIso : 'not said']); c.reqs = c.reqs.map(r => ({ ...r, ...change })); return Promise.resolve(); } }) }) }) }); c.window = c;
  vm.runInContext(between('  /* The request follows its card.', '  window.rcSetStatus=function'), c); h.c = c; h.tell = (...args) => { c.rcMirrorStatus('r', ...args); return h.sent.at(-1); }; return h;
}
test('the request follows its card, also when that is opened again: it would be deleted a week after "Completed"', () => {
  for (const was of ['Submitted', 'Under Review', 'Needs Clarification', 'Accepted', 'In Progress', 'Awaiting Approval']) {
    const h = requests(was); assert.deepEqual(h.tell('done', false), ['r', 'Completed', true]); assert.deepEqual(h.tell('pending', true), ['r', was, false], 'Undo: as it was'); assert.deepEqual(h.tell('done', false), ['r', 'Completed', true]); assert.deepEqual(h.tell('in-progress', false), ['r', 'In Progress', false]);
    const no = requests(was); no.tell('canceled', false); assert.equal(no.sent[0][1], 'Rejected'); assert.equal(no.tell('on-hold', false)[1], was);
    const two = requests(was); two.tell('done', false); two.tell('canceled', false); assert.equal(two.tell('pending', false)[1], was, 'finished, then canceled, then open again');
    const same = requests(was); same.tell('done', false); assert.equal(same.tell('waiting', true)[1], was, 'Undo gives back what stood there, not the word of the card');
  }
  /* Somebody has set it by hand in the meantime: that counts. */
  const hand = requests('Under Review'); hand.tell('done', false); hand.c.reqs = [{ id: 'r', status: 'Needs Clarification' }]; hand.tell('pending', true); assert.equal(hand.sent.length, 1);
  /* The app was opened anew since: what it was before is not known any more. */
  for (const over of ['Completed', 'Rejected']) for (const [status, back, now] of [['pending', true, 'Accepted'], ['on-hold', false, 'Accepted'], ['in-progress', true, 'In Progress'], ['waiting', true, 'Awaiting Approval']]) assert.deepEqual(requests(over).tell(status, back), ['r', now, false]);
  /* An open one is left alone by a card that waits for its turn or is put on hold, and nothing is written twice. */
  for (const status of ['pending', 'on-hold']) { const h = requests('Needs Clarification'); h.tell(status, false); assert.deepEqual(h.sent, []); } const h = requests('In Progress'); h.tell('in-progress', false); assert.deepEqual(h.sent, []);
  /* The list of the requests is not here yet: what is certain is told all the same. */
  const none = requests('In Progress'); none.c.reqs = []; none.tell('done', false); none.tell('pending', true); assert.deepEqual(none.sent, [['r', 'Completed', true]]);
});
test('an Undo finds the request also before the list has said its new status', () => {
  const h = requests('Under Review'); h.c.FS = () => ({ collection: () => ({ doc: id => ({ update(change) { h.sent.push([id, change.status]); return Promise.resolve(); } }) }) }); h.tell('done', false); h.tell('pending', true); assert.deepEqual(h.sent, [['r', 'Completed'], ['r', 'Under Review']]);
});
test('a question for approval is still open after a tick and its Undo', async () => {
  const asked = { state: 'asked', of: 'director', by: 'boss', rev: 'q1', on: '2026-12-16' }, h = one(true, 'waiting', { approval: asked, waitWho: 'director', waitSince: '2026-12-16' }); h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.ok(!('approval' in h.writes[0][2])); said(h); h.toasts.at(-1).undo(); await h.settle(); assert.ok(!('approval' in h.writes[0][2])); said(h);
  assert.deepEqual(plain([h.find('x').approval, h.find('x').waitWho, h.find('x').waitSince]), [asked, 'director', '2026-12-16']); assert.ok(h.c.MarcomApproval.isOpen(h.find('x')));
});
