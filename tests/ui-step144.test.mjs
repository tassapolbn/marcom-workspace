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

process.env.TZ = 'Asia/Bangkok'; /* the school's: its day begins seven hours before that of Greenwich */
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const TODAY = '2026-12-17', MOMENT = '2026-12-17T03:00:00.000Z', at = day => ({ seconds: Date.parse(day + 'T15:00') / 1000 });
const SHELF = between('const DONE_ARCHIVE_DAYS=7;', '/* One event label wherever');

/* h.told: what the Google Sheet and the request of a card have heard, and how many saves there had been by then. */
function page(options) {
  const h = boardPage({ templates: true, ...options }), { c } = h, tell = (what, ...said) => h.told.push([what, ...plain(said), h.writes.length]); h.told = [];
  vm.runInContext(between('function stampEdit(', '/* Step 113: unseen') + between('function taskOrder(', '\n}') + '\n}\n' + between('function moveTask(', 'function taskDoneFields('), c);
  Object.assign(c, { meName: () => 'Boss', filterOf: () => 'all', applyTaskFilter: list => list, sheetSyncEdit: (who, id, was, now) => tell('sheet', who, id, was.status, now.status), rcMirrorStatus: (id, status, ...how) => tell('request', id, status, ...how) });
  return h;
}
/* The database has taken what was written, with the time it gives to it, and everybody hears of it. It keeps every time in its own way. */
const said = h => { for (const w of h.writes) for (const key of Object.keys(w[2] || {})) if (w[2][key] === 'now') w[2][key] = { seconds: h.c.Date.now() / 1000 }; else if (key === 'doneAt' && typeof w[2][key] === 'string') w[2][key] = { seconds: Date.parse(w[2][key]) / 1000 }; h.answer(); return h; };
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
    assert.equal(h.writes.length, 1, what); assert.deepEqual([h.writes[0][0], h.writes[0][1], kept(h.writes[0][2])], [shared ? 'event_tasks' : 'boss_tasks', 'x', { status: 'done', done: true, statusBefore: 'in-progress', doneOn: TODAY, doneAt: MOMENT }], what);
    assert.equal(h.c.doneDay(h.find('x')), '', 'it is open as long as the page has not heard'); said(h).wait(3000); assert.deepEqual([h.column('x'), h.c.doneDay(h.find('x')), h.errors], ['done', TODAY, []], what);
  }
});
test('so do a new card that is made as finished, and one whose steps are all ticked', async () => {
  for (const shared of [false, true]) {
    const h = page(); h.c.openAdd('boss'); h.field('m-topic').value = 'Made'; h.field('m-status').value = 'done'; if (shared) h.c.evtPeopleGet = () => ['boss', 'dew']; h.field('m-evt-on').checked = shared; h.c.saveTask(); await h.settle();
    assert.deepEqual([h.writes[0][0], kept(h.writes[0][2])], [shared ? 'event_tasks' : 'boss_tasks', { status: 'done', done: true, statusBefore: 'pending', doneOn: TODAY, doneAt: MOMENT }]);
  }
  const h = one(true, 'pending', { checks: { a: { text: 'Shoot', place: 1, done: true, by: 'boss', on: '2026-12-16' } } }); h.press(h.card('x').querySelector('.tc-checks-all button')); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'done', done: true, statusBefore: 'pending', doneOn: TODAY, doneAt: MOMENT });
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
    assert.deepEqual(h.told.map(t => t.slice(0, -1)), [['sheet', 'boss', 'x', before, 'done'], ['request', 'r', 'done', false, false], ['sheet', 'boss', 'x', 'done', before], ['request', 'r', before, true, true]]);
  }
  /* Finished anew it is another day. */
  const h = one(false, 'pending'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.clock.now = '2026-12-21T09:00:00'; h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.equal(kept(h.writes[0][2]).doneOn, '2026-12-21'); said(h); assert.equal(h.c.doneDay(h.find('x')), '2026-12-21');
});

/* ---- Dew's designs: a stage beside the status ---- */
const design = (status, dzStatus, more, options) => { const h = page({ open: 'dew', ...options }); h.put('dew', 'x', status, { dzStatus, dzType: 'Poster', createdAt: at('2026-12-01'), lastEditedAt: at('2026-12-10'), ...more }).draw(); return h; };
test('a design that is delivered keeps the day, too, and the stage it had', async () => {
  for (const way of [h => h.c.setDesignStatus('dew', 'x', 'Delivered'), h => form(h, 'dew', { 'm-dz-status': 'Delivered' })]) {
    const h = design('in-progress', 'Revision Required'); way(h); await h.settle(); assert.deepEqual([h.writes.length, kept(h.writes[0][2])], [1, { status: 'done', done: true, statusBefore: 'in-progress', doneOn: TODAY, doneAt: MOMENT, dzStatus: 'Delivered', stageBefore: 'Revision Required' }]);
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
  const h = design('waiting', 'Review'); h.c.toggleTaskDone('dew', 'x'); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'done', done: true, statusBefore: 'waiting', doneOn: TODAY, doneAt: MOMENT, stageBefore: 'Review' }); said(h); h.toasts.at(-1).undo(); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'waiting', done: false, doneOn: null, doneAt: null });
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
  for (const shared of [false, true]) { const h = one(shared, 'done', then); h.c.openEdit('boss', 'x'); h.field('m-evt-on').checked = !shared; h.c.evtPeopleGet = () => ['boss']; h.c.saveTask(); await h.settle(); const made = h.writes.find(w => w[3] === 'set'); assert.deepEqual([made[0], made[3], kept(made[2])], [shared ? 'boss_tasks' : 'event_tasks', 'set', { status: 'done', done: true, statusBefore: 'waiting', doneOn: '2026-12-14', doneAt: at('2026-12-14') }]); }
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
test('the moment counts, else the day, else the last change; it leaves the shelf after a week', () => {
  const { c } = page(), done = more => ({ status: 'done', ...more }), day = more => c.doneDay(done(more));
  assert.equal(day({ doneAt: at('2026-12-14'), doneOn: '2026-12-13', lastEditedAt: at('2026-12-16') }), '2026-12-14'); assert.equal(day({ doneAt: new c.Date('2026-12-16T23:50:00'), doneOn: '2026-12-10' }), '2026-12-16', 'as the page itself has written it'); assert.equal(day({ doneAt: null, doneOn: '2026-12-13', lastEditedAt: at('2026-12-16') }), '2026-12-13');
  assert.equal(day({ lastEditedAt: at('2026-12-16'), createdAt: at('2026-12-01') }), '2026-12-16'); assert.equal(day({ createdAt: at('2026-12-01') }), '2026-12-01'); assert.equal(day({}), ''); assert.equal(day({ doneAt: { toMillis: () => Date.parse('2026-12-09T23:30') } }), '2026-12-09'); assert.equal(day({ doneAt: Date.parse('2026-12-09T00:10') }), '2026-12-09');
  for (const status of ['pending', 'in-progress', 'waiting', 'on-hold', 'canceled', undefined]) assert.deepEqual([c.doneDay({ status, doneOn: '2026-12-01', doneAt: at('2026-12-01') }), c.isAutoArchived({ status, doneOn: '2026-12-01' })], ['', false], 'open: ' + status);
  assert.equal(c.doneDay(null), ''); assert.ok(!c.isAutoArchived(null)); assert.ok(!c.isAutoArchived(done({})), 'nobody knows when');
  /* Whole days: it is there through the seventh one, whatever the hour was, and leaves overnight. */
  const gone = more => c.isAutoArchived(done(more)); for (const hour of ['00:05', '09:00', '12:00', '23:55']) assert.deepEqual(['2026-12-10', '2026-12-09', '2026-12-17'].map(day => gone({ doneAt: Date.parse(day + 'T' + hour) })), [false, true, false], hour);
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
    const h = one(shared, 'pending', { requestId: 'r' }); way(h, 'done'); assert.deepEqual(h.told, [], name + ': not yet'); await h.settle(); assert.deepEqual(h.told, [['sheet', 'boss', 'x', 'pending', 'done', 1], ['request', 'r', 'done', false, false, 1]], name);
    const no = one(shared, 'pending', { requestId: 'r' }); no.refuse = 'permission-denied'; way(no, 'done'); await no.settle(); await no.settle(); assert.deepEqual([no.told, no.writes], [[], []], name); assert.match(no.toasts.at(-1).text, /^Could not save /, name);
  }
  for (const way of [h => h.c.setDesignStatus('dew', 'x', 'Delivered')]) { const h = design('in-progress', 'In Progress', { requestId: 'r' }); way(h); assert.deepEqual(h.told, []); await h.settle(); assert.deepEqual(h.told, [['sheet', 'dew', 'x', 'in-progress', 'done', 1], ['request', 'r', 'done', false, false, 1]]); }
  /* Without a request nobody is told of one, and with the same status neither. */
  const h = one(false, 'pending'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.deepEqual(h.told.map(t => t[0]), ['sheet']); const same = one(false, 'pending', { requestId: 'r' }); form(same, 'boss', { 'm-notes': 'typed' }); await same.settle(); assert.deepEqual(same.told.map(t => t[0]), ['sheet']);
});
/* The part of the Request Centre that follows a card, with a database that says each change at once; h.hear: what the list says. */
function requests(status) {
  const h = { sent: [] }, c = vm.createContext({ Date, answers: { requests: true }, reqs: [{ id: 'r', status }], FS: () => ({ collection: () => ({ doc: id => ({ update(change) { h.sent.push([id, change.status, typeof change.completedAtIso === 'string' ? !!change.completedAtIso : 'not said']); h.hear(change.status); return Promise.resolve(); } }) }) }) }); c.window = c;
  vm.runInContext(between('  /* The request follows its card.', '  window.rcSetStatus=function'), c); h.c = c; h.hear = now => { if (now) c.reqs = c.reqs.map(r => ({ ...r, status: now })); vm.runInContext(between('        reqs.forEach(function(r){if(r.status&&', '\n'), c); }; h.hear(); h.tell = (...args) => { c.rcMirrorStatus('r', ...args); return h.sent.at(-1); }; return h;
}
test('the request follows its card, also when that is opened again: it would be deleted a week after "Completed"', () => {
  for (const was of ['Submitted', 'Under Review', 'Needs Clarification', 'Accepted', 'In Progress', 'Awaiting Approval']) {
    const h = requests(was); assert.deepEqual(h.tell('done'), ['r', 'Completed', true]); assert.deepEqual(h.tell('pending', true, true), ['r', was, false], 'Undo: as it was'); assert.deepEqual(h.tell('done'), ['r', 'Completed', true]); assert.deepEqual(h.tell('in-progress', true), ['r', 'In Progress', false]);
    const no = requests(was); no.tell('canceled'); assert.equal(no.sent[0][1], 'Rejected'); assert.equal(no.tell('on-hold', true)[1], was);
    const two = requests(was); two.tell('done'); two.tell('canceled'); assert.equal(two.tell('pending', true)[1], was, 'finished, then canceled, then open again');
    const same = requests(was); same.tell('done'); assert.equal(same.tell('waiting', true, true)[1], was, 'Undo gives back what stood there, not the word of the card');
  }
  /* Somebody has set it by hand in the meantime: that counts, whether the card is again what it was or something else. */
  for (const now of ['Needs Clarification', 'Accepted']) for (const open of ['pending', 'on-hold', 'in-progress', 'waiting']) for (const over of ['done', 'canceled']) for (const back of [true, false]) { const hand = requests('Under Review'); hand.tell(over); hand.hear(now); hand.tell(open, true, back); assert.deepEqual([hand.sent.length, hand.c.reqs[0].status], [1, now], open); hand.tell('in-progress'); assert.equal(hand.sent[1][1], 'In Progress', 'a new status is told'); }
  /* The app was opened anew since: what it was before is not known any more. */
  for (const over of ['Completed', 'Rejected']) for (const [status, back, now] of [['pending', true, 'Accepted'], ['on-hold', false, 'Accepted'], ['in-progress', true, 'In Progress'], ['waiting', true, 'Awaiting Approval']]) assert.deepEqual(requests(over).tell(status, true, back), ['r', now, false]);
  /* An open one is left alone by a card that waits for its turn or is put on hold, and nothing is written twice. */
  for (const status of ['pending', 'on-hold']) { const h = requests('Needs Clarification'); h.tell(status); assert.deepEqual(h.sent, []); } const h = requests('In Progress'); h.tell('in-progress'); assert.deepEqual(h.sent, []);
  /* The list of the requests is not here yet: what is certain is told all the same. */
  const none = requests('In Progress'); none.c.reqs = []; none.c.answers = {}; none.tell('done'); none.tell('pending', true, true); assert.deepEqual(none.sent, [['r', 'Completed', true]]);
});
test('the request hears whether the card is open again, and whether it is what it was before', () => {
  const said = [], c = vm.createContext({ rcMirrorStatus: (...x) => said.push(x) }); c.window = c; vm.runInContext(between('function tellRequest(', '\n}') + '\n}\n', c); const open = ['pending', 'in-progress', 'waiting', 'on-hold'];
  for (const [was, before, now, opened, back] of [['done', 'pending', 'pending', true, true], ['done', 'pending', 'in-progress', true, false], ['done', 'canceled', 'canceled', false, false], ['done', 'waiting', 'canceled', false, false], ['canceled', undefined, 'pending', true, false], ['canceled', 'pending', 'pending', true, false], ['canceled', undefined, 'done', false, false],
    ...open.flatMap(a => [...open, 'done', 'canceled'].filter(b => b !== a).map(b => [a, 'in-progress', b, false, false]))]) { c.tellRequest({ requestId: 'r', status: was, statusBefore: before }, now); assert.deepEqual(said.pop(), ['r', now, opened, back], was + ' to ' + now); }
  for (const none of [null, { status: 'done' }]) c.tellRequest(none, 'pending'); assert.deepEqual(said, [], 'no request');
});
test('an Undo finds the request also before the list has said its new status', () => {
  const h = requests('Under Review'); h.c.FS = () => ({ collection: () => ({ doc: id => ({ update(change) { h.sent.push([id, change.status]); return Promise.resolve(); } }) }) }); h.tell('done'); h.tell('pending', true, true); assert.deepEqual(h.sent, [['r', 'Completed'], ['r', 'Under Review']]);
});
test('a question for approval is still open after a tick and its Undo', async () => {
  const asked = { state: 'asked', of: 'director', by: 'boss', rev: 'q1', on: '2026-12-16' }, h = one(true, 'waiting', { approval: asked, waitWho: 'director', waitSince: '2026-12-16' }); h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.ok(!('approval' in h.writes[0][2])); said(h); h.toasts.at(-1).undo(); await h.settle(); assert.ok(!('approval' in h.writes[0][2])); said(h);
  assert.deepEqual(plain([h.find('x').approval, h.find('x').waitWho, h.find('x').waitSince]), [asked, 'director', '2026-12-16']); assert.ok(h.c.MarcomApproval.isOpen(h.find('x')));
});

/* ---- Codex's first look ---- */
const mover = (...args) => { const h = one(...args), yes = []; vm.runInContext(between('function moveCardTo(', 'function openLinksHub('), h.c); h.c.uiConfirm = () => new Promise(go => yes.push(() => { go(true); return h.settle(); })); h.yes = () => yes.shift()(); return h; };
test('a card moves to another board as it is when Boss says yes: what was done on it while the question stood there goes along', async () => {
  const h = mover(false, 'in-progress', { notes: 'old' }); h.c.moveCardTo('boss', 'x', 'dew'); h.ahead.x = { notes: 'typed meanwhile', status: 'done', done: true, doneOn: '2026-12-16' }; await h.yes(); await h.settle(); const made = h.writes.find(w => w[0] === 'dew_tasks');
  assert.deepEqual([made[2].notes, kept(made[2]), made[2].firstId, made[2].newFor, made[2].lastEditedAt, made[3]], ['typed meanwhile', { status: 'done', done: true, doneOn: '2026-12-16' }, 'x', ['dew'], 'now', 'set']); assert.deepEqual(h.writes.filter(w => w !== made), [['boss_tasks', 'x', null, 'delete']]); assert.equal(h.toasts.at(-1).text, 'Task moved to Dew');
  /* Its event goes along by name. The event itself does so between Boss and Eye only, who have the same ones; and the id it was made with stays, however often it moves. */
  for (const [to, event] of [['dew', ''], ['junior', 'ev1']]) { const far = mover(false, 'pending', { eventId: 'ev1', eventName: 'Fair', firstId: 'first' }); far.c.moveCardTo('boss', 'x', to); await far.yes(); await far.settle(); const [[list, , there]] = far.writes; assert.deepEqual([list, there.eventId, there.eventName, there.firstId], [to + '_tasks', event, 'Fair', 'first']); }
  /* One that was deleted meanwhile does not come back, and without a connection nothing is moved. */
  const gone = mover(false, 'pending'); gone.c.moveCardTo('boss', 'x', 'dew'); gone.ahead.x = null; await gone.yes(); await gone.settle(); assert.deepEqual([gone.writes, gone.toasts.at(-1).text], [[], 'Somebody has deleted this card in the meantime.']);
  const off = mover(false, 'pending'); off.c.db.runTransaction = () => Promise.reject(Object.assign(new Error('offline'), { code: 'unavailable' })); off.c.moveCardTo('boss', 'x', 'dew'); await off.yes(); await off.settle(); assert.deepEqual([off.writes, off.toasts.at(-1).text], [[], 'Move failed. Please try again.']);
  /* A shared one only gets other people. One from before this step gets its day with that, and one that was opened again meanwhile none. */
  const old = mover(true, 'done', { done: true }); old.c.moveCardTo('boss', 'x', 'o'); await old.yes(); assert.deepEqual([old.writes[0][2].assignees, old.writes[0][2].doneOn], [['o'], '2026-12-10']);
  const open = mover(true, 'done', { done: true }); open.c.moveCardTo('boss', 'x', 'o'); open.c.eventTasks[0] = { ...open.c.eventTasks[0], status: 'pending', done: false }; await open.yes(); assert.ok(!('doneOn' in open.writes[0][2]));
});
test("a colleague's own card on the page of an event is not copied when it is shared there, for the original cannot be taken away", async () => {
  /* The rules of the database: a board of somebody's own is changed by that person and by Boss. All of it is refused, or nothing. */
  const share = async role => { const h = page({ open: 'junior', role }); h.refused = id => role === 'junior' && id === 'x'; h.put('dew', 'x', 'done', { done: true, doneOn: '2026-12-01', createdBy: 'dew@example.test' }); h.c.openEdit('dew', 'x'); h.field('m-evt-on').checked = true; h.c.evtPeopleGet = () => ['dew', 'junior']; h.field('m-status').value = 'pending'; h.c.saveTask(); await h.settle(); await h.settle(); return h; };
  const eye = await share('junior'); assert.deepEqual([eye.writes, eye.told], [[], []]); assert.match(eye.toasts.at(-1).text, /^Could not save your changes: .*A card on somebody's own board can only be changed by that person and by Boss\./);
  const back = page({ open: 'o', role: 'o' }); back.refused = id => id !== 'x'; back.share('x', 'pending', ['dew', 'o'], { createdBy: 'o@example.test' }); back.c.openEdit('dew', 'x'); back.field('m-evt-on').checked = false; back.c.saveTask(); await back.settle(); await back.settle(); assert.deepEqual([back.writes, back.told], [[], []], 'nor the other way, onto the own board of somebody else'); assert.match(back.toasts.at(-1).text, /^Could not save your changes: /);
  for (const role of ['admin', 'dew']) { const { writes } = await share(role); assert.deepEqual([writes.map(w => [w[0], w[3]]), writes[0][2].createdBy], [[['event_tasks', 'set'], ['dew_tasks', 'delete']], role + '@example.test'], 'the rules want the signed-in person as the one who made a shared card'); }
});
test('the card of a request is found again when it stands on another board or is shared: no second one is made of it', () => {
  const find = (cards, request = { id: 'r', taskId: 'old' }, missing) => { const did = [], c = vm.createContext({ reqs: [request], MEMBER_ORDER: ['boss', 'dew', 'o', 'junior'], eventTasks: [], switchTab: w => did.push(w), openEdit: (w, id) => did.push(w + ' ' + id), rcCreateTask: () => did.push('new'), rcFindClash: () => null, uiToast: text => did.push(text) }); c.window = c;
    c.eventTasks = cards.shared || []; c.tasksOf = w => (cards[w] || []).concat(c.eventTasks.filter(t => t.assignees.includes(w))); c.answers = { 'boss tasks': true, 'dew tasks': true, 'o tasks': true, 'junior tasks': true, shared: true, ...missing };
    vm.runInContext(between('function editable(', '\n}') + '\n}\n' + between('  window.rcOpenTask=function(w,id){', '  /* Returns the label of an existing commitment'), c); c.rcOpenTask('dew', 'r'); return did; };
  assert.deepEqual(find({ dew: [{ id: 'z', requestId: 'other' }, { id: 'old', requestId: 'r' }] }), ['dew', 'dew old']); assert.deepEqual(find({ shared: [{ id: 'b', requestId: 'r', assignees: ['boss', 'dew'] }] }), ['dew', 'dew b'], 'shared, and Dew is one of its people'); assert.deepEqual(find({ dew: [{ id: 'old' }] }), ['dew', 'dew old'], 'one that does not know its request'); assert.deepEqual(find({ o: [{ id: 'b', requestId: 'r' }] }), ['o', 'o b'], 'moved to O'); assert.deepEqual(find({ shared: [{ id: 'b', requestId: 'r', assignees: ['o'] }] }), ['o', 'o b']);
  assert.deepEqual(find({ shared: [{ id: 'z', assignees: [] }, { id: 'b', requestId: 'r', assignees: [] }] }), ['dew', 'dew b'], 'shared, and nobody has it: it is on no board');
  assert.deepEqual(find({ boss: [{ id: 'z' }], dew: [{ id: 'y', requestId: 'other' }], shared: [{ id: 'w', assignees: [] }] }), ['new']); assert.deepEqual(find({ dew: [{ id: 'y' }] }, { id: 'r' }), ['new'], 'a request without a card');
  /* As long as a list is on its way, or was refused, nobody knows whether there is one. */
  for (const list of ['boss tasks', 'dew tasks', 'o tasks', 'junior tasks', 'shared']) { assert.deepEqual(find({}, undefined, { [list]: undefined }), ['The cards are still loading. Please try again in a moment.'], list); assert.deepEqual(find({}, undefined, { [list]: false }), ['The cards could not be loaded, so nothing can be changed now. Please reload the page.'], list); }
  assert.deepEqual(find({ dew: [{ id: 'old' }] }, undefined, { shared: undefined }), ['dew', 'dew old'], 'one that is here already opens at once');
});
test('a request becomes what it was before it was finished, also when somebody else has changed it since', () => {
  /* Dew has begun, Boss finishes the card, and Dew takes the tick off again. */
  const h = requests('Submitted'); h.tell('in-progress'); h.hear('Completed'); assert.deepEqual(h.tell('in-progress', true, true), ['r', 'In Progress', false]);
  /* Somebody asks a question about it, and Boss finishes it on another computer. */
  for (const over of ['Completed', 'Rejected']) { const two = requests('Submitted'); two.hear('Needs Clarification'); two.hear(over); assert.equal(two.tell('pending', true, true)[1], 'Needs Clarification'); }
  assert.ok(between("        answered('requests');", 'rcCleanup();').indexOf('rcBefore[r.id]=r.status') < between("        answered('requests');", 'rcCleanup();').indexOf('Object.keys(rcLater)'), 'the list says it before anything is handed on');
});
test('Undo of a tick gives back what the card was, also when that was canceled; the tick taken off later opens it', async () => {
  for (const shared of [false, true]) { const h = one(shared, 'canceled'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.toasts.at(-1).undo(); await h.settle(); assert.deepEqual(kept(h.writes[0][2]), { status: 'canceled', done: false, doneOn: null, doneAt: null }); }
  const h = one(false, 'canceled'); h.c.toggleTaskDone('boss', 'x'); await h.settle(); said(h); h.c.toggleTaskDone('boss', 'x'); await h.settle(); assert.equal(h.writes[0][2].status, 'pending');
});
test('the request of a canceled card is rejected, whatever it was before', () => {
  const h = requests('Under Review'); assert.equal(h.tell('canceled')[1], 'Rejected'); assert.equal(h.tell('done')[1], 'Completed'); assert.deepEqual(h.tell('canceled', false, false), ['r', 'Rejected', false], 'Undo of the tick on a canceled card'); assert.equal(h.tell('pending', true)[1], 'Under Review');
});
test('a card is opened again before the list of the requests is here: the request hears of it when the list comes, before anything is deleted', () => {
  const load = status => { const h = requests(status), list = h.c.reqs; h.c.reqs = []; h.c.answers = {}; h.c.rcBefore = {}; h.come = () => { h.c.reqs = list.map(r => ({ ...r, status: (h.sent.at(-1) || [])[1] || r.status })); h.c.answers.requests = true; vm.runInContext(between('        Object.keys(rcLater)', '\n'), h.c); return h.sent; }; /* what was sent already is in the list */ return h; };
  for (const [status, now] of [['pending', 'Accepted'], ['on-hold', 'Accepted'], ['in-progress', 'In Progress']]) { const h = load('Completed'); h.tell(status, true); assert.deepEqual(h.come().at(-1), ['r', now, false], status); assert.equal(h.sent.length, 1, 'once'); h.come(); assert.equal(h.sent.length, 1); }
  /* A tick and its Undo in that time end as they should, too, and an open request is left alone. */
  const both = load('In Progress'); both.tell('done'); both.tell('waiting', true, true); assert.deepEqual(both.come().map(x => x[1]), ['Completed', 'Awaiting Approval']); const still = load('Needs Clarification'); still.tell('pending'); assert.deepEqual(still.come(), []);
  /* What it was before is known once the list has been here; and what somebody has set by hand meanwhile stays. */
  const undone = load('Completed'); undone.c.rcBefore = { r: 'Under Review' }; undone.tell('in-progress', true, true); assert.deepEqual(undone.come().map(x => x[1]), ['Under Review']); for (const back of [true, false]) { const byHand = load('Needs Clarification'); byHand.tell('in-progress', true, back); assert.deepEqual(byHand.come(), []); }
  /* It is heard once: what somebody sets by hand after that stays, and a request that is gone is not told again. */
  const hand = load('Completed'); hand.tell('pending', true); hand.come(); hand.sent.push(['r', 'Completed', true]); hand.come(); assert.equal(hand.sent.at(-1)[1], 'Completed'); const gone = requests('Accepted'); gone.c.reqs = []; gone.tell('done'); vm.runInContext(between('        Object.keys(rcLater)', '\n'), gone.c); assert.equal(gone.sent.length, 1);
  assert.ok(between("        answered('requests');", 'rcCleanup();').includes('Object.keys(rcLater)'), 'the list clears up only after that');
});
test('a design from before that is open and yet says Delivered gets a stage that suits it when it is ticked and opened again', async () => {
  for (const [status, stage] of [['pending', 'Brief Received'], ['in-progress', 'In Progress'], ['waiting', 'Waiting for Brief']]) {
    const h = design(status, 'Delivered'); h.c.toggleTaskDone('dew', 'x'); await h.settle(); assert.ok(!('stageBefore' in h.writes[0][2])); said(h); h.c.toggleTaskDone('dew', 'x'); await h.settle(); assert.deepEqual([h.writes[0][2].status, h.writes[0][2].dzStatus], [status, stage]);
  }
});
/* ---- The tool that moves old event cards onto the Event Board, with a small database that knows the time ---- */
const tool = docs => {
  const h = page(), { c } = h, time = n => ({ toMillis: () => n }); let clock = 100, made = 0;
  const doc = (list, id = 'copy' + ++made) => ({ id, path: list + '/' + id }), all = list => Object.keys(docs).filter(path => path.startsWith(list + '/')), put = (d, data) => { docs[d.path] = Object.fromEntries(Object.entries(data).map(([name, value]) => [name, value === 'now' ? time(clock) : value])); };
  const fs = { collection: list => ({ doc: id => doc(list, id), get: async () => ({ docs: all(list).map(path => ({ id: path.split('/')[1], data: () => ({ ...docs[path] }) })) }) }),
    async runTransaction(fn) { const out = [], result = await fn({ get: async d => ({ exists: d.path in docs, data: () => docs[d.path] && { ...docs[d.path] } }), set: (d, data) => out.push(() => put(d, data)), update: (d, data) => out.push(() => put(d, { ...docs[d.path], ...data })), delete: d => out.push(() => delete docs[d.path]) }); if (h.no) throw new Error('no'); clock++; out.forEach(go => go()); return result; } };
  Object.assign(c, { FS: () => fs, COLS: { boss: 'boss_tasks', dew: 'dew_tasks', o: 'o_tasks', junior: 'junior_tasks' }, plan: null, esc: c.escHtml, nm: c.memberName, isAdmin: () => true, uiConfirm: options => { h.asked.push(options.message); return Promise.resolve(true); } }); c.window = c;
  vm.runInContext(between('function hasSheetLink(', 'function deleteTask(') + between('  function isEventy(t){', '  /* entry point in Settings, admin only */'), c);
  const press = async step => { step(); for (let i = 0; i < 12; i++) await h.settle(); return [h.text(h.field('evt-mig-body')), h.text(h.field('evt-mig-foot'))]; };
  Object.assign(h, { docs, review: () => press(c.evtMigrate), copy: () => press(c.evtMigCopy), clean: () => press(c.evtMigCleanup), write: (path, data) => { clock++; put({ path }, { ...docs[path], ...data, lastEditedAt: 'now' }); }, time, copies: () => all('event_tasks').map(path => docs[path]) }); return h;
};
const dewCard = more => ({ topic: 'Poster', eventName: 'Fair', status: 'pending', createdBy: 'dew@example.test', ...more });
test('the tool that moves old event cards onto the Event Board takes each as it is when it is copied, with its day and the id its rows in the Google Sheet answer to', async () => {
  const h = tool({ 'dew_tasks/x': dewCard(), 'dew_tasks/y': dewCard({ topic: 'Old', status: 'done', done: true, lastEditedAt: at('2026-12-01'), firstId: 'first' }), 'dew_tasks/z': dewCard({ topic: 'No event', eventName: '' }), 'o_tasks/w': dewCard({ topic: 'Shoot' }) }); const [seen] = await h.review(); assert.match(seen, /^3 tasks would move/);
  /* Dew adds a note and finishes one while Boss reads the list; another one is taken off its event, and is no longer meant. */
  h.write('dew_tasks/x', { notes: 'typed meanwhile', status: 'done', done: true, doneOn: '2026-12-17' }); h.write('o_tasks/w', { eventName: '' }); const [text, foot] = await h.copy();
  assert.deepEqual(h.copies().map(d => [d.topic, d.notes, d.doneOn, d.firstId, d.migratedFrom, d.eventLabel, d.owner, d.assignees.join(), d.createdBy, d.lastEditedBy]), [['Poster', 'typed meanwhile', '2026-12-17', 'x', 'dew_tasks/x', 'Fair', 'dew', 'dew', 'admin@example.test', 'admin@example.test'], ['Old', undefined, '2026-12-01', 'first', 'dew_tasks/y', 'Fair', 'dew', 'dew', 'admin@example.test', 'admin@example.test']]);
  assert.match(text, /^Copied: 2 of 3 \u00b7 no longer there: 1Verified on the Event Board: 2 migrated/); assert.match(foot, /Step 3: remove originals/);
  const [end] = await h.clean(); assert.equal(end, 'Removed 2 original task(s). The migration is complete.'); assert.deepEqual(Object.keys(h.docs).sort(), ['dew_tasks/z', 'event_tasks/copy1', 'event_tasks/copy2', 'o_tasks/w']); assert.match(h.asked[0], /^The 2 original task\(s\)/);
});
test('an original goes only when its copy has everything: not when somebody has worked on it since, nor when the copy was deleted', async () => {
  const h = tool({ 'dew_tasks/x': dewCard(), 'dew_tasks/y': dewCard({ topic: 'Flyer <b>' }), 'o_tasks/w': dewCard({ topic: 'Shoot' }) }); await h.review(); await h.copy();
  /* The change of a computer that was offline arrives, a copy is worked on, and another one is deleted. */
  h.write('dew_tasks/y', { notes: 'typed offline' }); h.write('event_tasks/copy2', { notes: 'on the copy', lastEditedBy: 'dew@example.test' }); h.write('event_tasks/copy1', { status: 'done' }); delete h.docs['event_tasks/copy3']; const [text] = await h.clean();
  assert.equal(text, 'Removed 1 original task(s). 2 stay on their own boards, because somebody has worked on them there since the copy was made, or the copy has been deleted: Flyer <b> (Dew), Shoot (O). Where there is a copy on the Event Board, please compare the two and delete the one that is not needed.');
  assert.deepEqual(Object.keys(h.docs).sort(), ['dew_tasks/y', 'event_tasks/copy1', 'event_tasks/copy2', 'o_tasks/w']); assert.deepEqual([h.docs['event_tasks/copy2'].migratedFrom, h.docs['event_tasks/copy2'].notes, h.docs['event_tasks/copy2'].lastEditedBy, h.docs['event_tasks/copy1'].migratedFrom], ['', 'on the copy', 'admin@example.test', 'dew_tasks/x'], 'it is shown on its own board again');
});
test('a copy from before that does not say when it was made: its original goes only when all its work is on the copy, too', async () => {
  const then = n => ({ seconds: n / 1000, toMillis: () => n }), steps = { b: { text: 'Shoot', place: 2 }, a: { place: 1, text: 'Plan' } }, turned = { a: { text: 'Plan', place: 1 }, b: { place: 2, text: 'Shoot' } };
  const pairs = { a: [{}, {}, false], same: [{ checks: steps, notes: 'n' }, { checks: turned, notes: 'n', eventLabel: 'Fair', owner: 'dew', assignees: ['dew'], lastEditedAt: then(90), lastEditedByName: 'Boss', newFor: ['dew'], sortOrder: 4, doneAt: then(3) }, false], more: [{}, { notes: 'on the copy' }, false],
    offline: [{ notes: 'arrived later' }, { status: 'done', lastEditedAt: then(999) }, true], copy: [{}, { status: 'in-progress' }, true], step: [{ checks: steps }, { checks: { ...turned, a: { text: 'Plan', place: 1, done: true } } }, true], gone: [{}, {}, false],
    /* What the app itself has written differs in every field. */
    apps: [{ createdBy: 'x', lastEditedBy: 'x', lastEditedByName: 'X', lastEditedAt: then(70), newFor: ['boss'], sortOrder: 3, doneAt: then(5), firstId: 'f', eventLabel: 'Old', owner: 'boss', assignees: ['boss'] }, { createdBy: 'y', lastEditedBy: 'y', lastEditedByName: 'Y', lastEditedAt: then(80), newFor: [], sortOrder: null, doneAt: then(6), firstId: 'g', eventLabel: 'Fair', owner: 'dew', assignees: ['dew'] }, false] };
  const old = tool(Object.fromEntries(Object.entries(pairs).flatMap(([id, [own, copy]]) => [['dew_tasks/' + id, dewCard({ topic: 'Card ' + id, lastEditedAt: then(50), ...own })], ['event_tasks/of-' + id, dewCard({ topic: 'Card ' + id, lastEditedAt: then(60), ...own, ...copy, migratedFrom: 'dew_tasks/' + id })]])));
  /* A note that was typed without a connection arrives long after the copy was made, and the copy is worked on after that. */
  old.docs['event_tasks/of-offline'].notes = ''; const [, foot] = await old.review(); assert.match(foot, /Step 3: remove 8 duplicated originals/); delete old.docs['dew_tasks/gone']; const [text] = await old.clean(), stay = Object.keys(pairs).filter(id => pairs[id][2]);
  assert.match(text, /^Removed 5 original task\(s\)\. 3 stay on their own boards, .*: Card offline \(Dew\), Card copy \(Dew\), Card step \(Dew\)\. /); assert.deepEqual(Object.keys(old.docs).filter(path => path.startsWith('dew_tasks/')), stay.map(id => 'dew_tasks/' + id)); assert.deepEqual(stay.map(id => old.docs['event_tasks/of-' + id].migratedFrom), ['', '', ''], 'both are shown, to be compared'); assert.equal(old.docs['dew_tasks/offline'].notes, 'arrived later');
});
test('an original and its copy from before that both stay know that the rows in the Google Sheet and the calendar entry belong to both', async () => {
  const row = (tab, n) => ({ tab, row: n, title: 'Poster' }), pairs = {
    /* own, copy: the id that the copy gets */
    rows: [{ sheetRows: { dew: row('Dew', 7) } }, { sheetRows: { dew: row('Dew', 9), o: row('O', 8) } }, 'rows'], old: [{ sheetRow: row('Dew', 7), firstId: 'first' }, { sheetRows: { dew: row('Dew', 9) } }, 'first'], entry: [{ gcalEventId: 'g1' }, { gcalEventId: 'g1' }, 'entry'],
    /* Nothing belongs to both of them, or the copy has said already which id its rows answer to. */
    none: [{}, {}, undefined], late: [{}, { sheetRows: { dew: row('Dew', 7) }, gcalEventId: 'g2' }, undefined], gone: [{ sheetRow: row('Dew', 7), gcalEventId: 'g5' }, {}, undefined], two: [{ gcalEventId: 'g3' }, { gcalEventId: 'g4' }, undefined], own: [{ sheetRow: row('Dew', 7) }, { sheetRow: row('Dew', 9), firstId: null }, null], said: [{ sheetRow: row('Dew', 7), firstId: 'x' }, { sheetRow: row('Dew', 9), firstId: 'x' }, 'x'] };
  const h = tool(Object.fromEntries(Object.entries(pairs).flatMap(([id, [own, copy]]) => [['dew_tasks/' + id, dewCard({ topic: 'Card ' + id, ...own })], ['event_tasks/of-' + id, dewCard({ topic: 'Card ' + id, ...copy, checks: { a: { text: 'Shoot', done: true } }, notes: 'on the copy', migratedFrom: 'dew_tasks/' + id })]])));
  for (const id of Object.keys(pairs)) h.docs['dew_tasks/' + id].checks = { a: { text: 'Shoot', done: false } }; await h.review(); const [text] = await h.clean(); assert.match(text, /^Removed 0 original task\(s\)\. 9 stay on their own boards/);
  for (const [id, [, , first]] of Object.entries(pairs)) { const copy = h.docs['event_tasks/of-' + id]; assert.deepEqual([copy.firstId, copy.migratedFrom, copy.notes], [first, '', 'on the copy'], id); }
  /* One of the two is deleted: the other one is found, and so its rows stay. */
  const { c } = h, card = path => ({ id: path.split('/')[1], ...h.docs[path] }); Object.assign(c, { MEMBER_ORDER: ['boss', 'dew', 'o', 'junior'], ownTasksOf: w => Object.keys(h.docs).filter(p => p.startsWith(w + '_tasks/')).map(card), eventTasks: Object.keys(h.docs).filter(p => p.startsWith('event_tasks/')).map(p => ({ __src: 'event', assignees: ['dew'], ...card(p) })) });
  for (const [id, both] of [['rows', true], ['old', true], ['entry', true], ['said', true], ['none', false], ['late', false], ['gone', false], ['two', false], ['own', false]]) { const own = card('dew_tasks/' + id), copy = c.eventTasks.find(t => t.id === 'of-' + id); assert.deepEqual([(c.twinOf(own, id) || { card: {} }).card.id, (c.twinOf(copy, 'of-' + id) || { card: {} }).card.id], both ? ['of-' + id, id] : [undefined, undefined], id); }
});
test('the copy has arrived and only the answer of the database was lost: what somebody has written on it meanwhile stays', async () => {
  const h = tool({ 'dew_tasks/x': dewCard() }), fs = h.c.FS(), run = fs.runTransaction; h.c.FS = () => fs; await h.review(); fs.runTransaction = async fn => { await run(fn); h.write('event_tasks/copy1', { notes: 'typed on the copy' }); return run(fn); };
  const [text] = await h.copy(); assert.match(text, /^Copied: 1 of 1Verified on the Event Board: 1 migrated/); assert.deepEqual(h.copies().map(d => [d.topic, d.notes]), [['Poster', 'typed on the copy']]); fs.runTransaction = run; const [end] = await h.clean(); assert.equal(end, 'Removed 1 original task(s). The migration is complete.'); assert.equal(h.docs['event_tasks/copy1'].notes, 'typed on the copy');
});
test('what could not be copied is said, nothing is removed then, and it can be tried again; so it is with what could not be removed', async () => {
  const h = tool({ 'dew_tasks/x': dewCard() }); await h.review(); h.no = true; const [text, foot] = await h.copy(); assert.match(text, /^Copied: 0 of 1 \u00b7 failed: 1.*The counts do NOT match/); assert.ok(!/Step 3/.test(foot)); assert.deepEqual([h.c.plan.fresh.length, h.c.plan.leftover.length, h.copies()], [1, 0, []]);
  h.no = false; await h.copy(); assert.equal(h.copies().length, 1); h.no = true; const [end] = await h.clean(); assert.equal(end.trim(), 'Removed 0 original task(s), 1 could not be removed.'); assert.ok('dew_tasks/x' in h.docs);
});
test('an old card stays where it is when it is edited, whatever the hour of its last change was', async () => {
  for (const hour of ['00:30', '09:00', '16:00', '23:30']) for (const [day, there] of [['2026-12-10', true], ['2026-12-09', false]]) {
    const h = one(false, 'done', { done: true, lastEditedAt: { seconds: Date.parse(day + 'T' + hour) / 1000 } }), shown = () => h.field('boss-list').querySelectorAll('.task-card').length === 1; assert.equal(shown(), there, day + ' ' + hour); form(h, 'boss', { 'm-notes': 'typed' }); await h.settle(); said(h); assert.equal(shown(), there, 'edited: ' + day + ' ' + hour);
  }
});
test('the boards are drawn again when a new day begins, and only then', () => {
  const every = [], drawn = [], c = vm.createContext({ setInterval: (fn, ms) => every.push([fn, ms]), todayStr: () => c.now, now: '2026-12-17', members: () => ['boss', 'dew'], renderBoss: () => drawn.push('boss'), renderMember: w => drawn.push(w), renderAllMyDay: () => drawn.push('today'), decorateWidgets() {} });
  vm.runInContext(between('    var day=todayStr();', '  }\n  function start(){ whenAuthed(boot); }'), c); assert.deepEqual(every.map(e => e[1]), [60000]); const minute = () => { drawn.length = 0; every[0][0](); return drawn.join(); };
  assert.equal(minute(), 'today'); c.now = '2026-12-18'; assert.equal(minute(), 'boss,dew,today'); assert.equal(minute(), 'today');
});

/* ---- Codex's third look ---- */
/* The transaction is asked twice, for somebody has written onto the card in between. */
const twice = (h, meanwhile) => { const run = h.c.db.runTransaction; h.c.db.runTransaction = async fn => { h.c.db.runTransaction = run; await fn({ get: doc => doc.get(), update() {}, set() {}, delete() {} }); meanwhile(); return run(fn); }; };
test('a card that becomes a shared one, or one of its board only, takes along the steps that were added, ticked or taken off until that very moment', async () => {
  const s = (text, place, more) => ({ text, place, done: false, by: '', on: '', ...more }), then = { a: s('Shoot', 1), b: s('Edit', 2), c: s('Print', 3), d: s('Hang up', 4) }, dew = { done: true, by: 'dew', on: '2026-12-17' };
  const typed = [{ id: 'a', text: 'Shoot at noon' }, { id: 'c', text: 'Print' }, { id: 'd', text: 'Hang up' }, { id: 'mine', text: 'From Boss' }], now = { a: { ...then.a, ...dew }, b: { ...then.b, text: 'Edit twice' }, d: { ...then.d, text: 'Hang it up' }, new1: s('From Dew', 5) };
  for (const shared of [true, false]) for (const change of [true, false]) {
    const h = one(shared, 'pending', { checks: then }), { c } = h; c.openEdit('boss', 'x'); h.field('m-evt-on').checked = change ? !shared : shared; c.evtPeopleGet = () => ['boss', 'dew']; if (change) c.MarcomChecks.putBack(typed); twice(h, () => { h.ahead.x = { checks: now }; }); c.saveTask(); await h.settle(); await h.settle();
    if (!change) { assert.ok(!Object.keys(h.writes[0][2]).some(name => /^checks/.test(name)), 'nothing was changed on them, so nothing is written'); continue; }
    const made = h.writes.find(w => w[3] === 'set'); assert.equal(made[0], shared ? 'boss_tasks' : 'event_tasks'); assert.ok(!Object.keys(made[2]).some(name => name.includes('.')), 'a whole card has no field with a point in its name'); const got = made[2].checks; assert.deepEqual(Object.keys(got).sort(), ['a', 'd', 'mine', 'new1'], 'c is off, for Dew has taken it off, and b, for Boss has'); assert.deepEqual([got.a, got.d.text, got.mine.text, got.new1], [{ ...then.a, ...dew, text: 'Shoot at noon' }, 'Hang it up', 'From Boss', now.new1]);
    assert.deepEqual(h.c.MarcomChecks.words(made[2]).split('\n').sort(), ['From Boss', 'From Dew', 'Hang it up', 'Shoot at noon']);
  }
  /* The form is open for another card before the first one has reached its new place; and the last step can be taken off, too. */
  const next = one(true, 'pending', { checks: then }); next.c.openEdit('boss', 'x'); next.field('m-evt-on').checked = false; next.c.MarcomChecks.putBack([{ id: 'a', text: 'Shoot at noon' }]); next.c.saveTask(); next.c.openAdd('boss'); next.c.MarcomChecks.putBack([{ id: 'z', text: 'Of another card' }]); await next.settle(); assert.deepEqual(next.writes.find(w => w[3] === 'set')[2].checks, { a: s('Shoot at noon', 1) });
  const off = one(true, 'pending', { checks: { a: s('Shoot', 1) } }); off.c.openEdit('boss', 'x'); off.field('m-evt-on').checked = false; off.c.MarcomChecks.putBack([]); off.c.saveTask(); await off.settle(); assert.deepEqual(off.writes.find(w => w[3] === 'set')[2].checks, {});
  /* New words for a step that somebody has taken off: they are not lost. One without a checklist gets none. */
  const h = one(true, 'pending', { checks: then }); h.c.openEdit('boss', 'x'); h.field('m-evt-on').checked = false; h.c.MarcomChecks.putBack([{ id: 'a', text: 'Shoot at noon' }, { id: 'b', text: 'Edit' }, { id: 'c', text: 'Print' }, { id: 'd', text: 'Hang up' }]); h.ahead.x = { checks: {} }; h.c.saveTask(); await h.settle(); assert.deepEqual(h.writes.find(w => w[3] === 'set')[2].checks, { a: s('Shoot at noon', 1) });
  const bare = one(true, 'pending'); bare.c.openEdit('boss', 'x'); bare.field('m-evt-on').checked = false; bare.c.saveTask(); await bare.settle(); assert.ok(!('checks' in bare.writes.find(w => w[3] === 'set')[2]));
});
test('finished without a connection, it has the day of the press, also when the database hears of it on another day', async () => {
  for (const shared of [false, true]) for (const [name, way] of Object.entries(ways)) {
    const h = one(shared, 'pending'); way(h, 'done'); await h.settle(); h.clock.now = '2026-12-18T09:00:00'; said(h).wait(3000); assert.deepEqual([h.c.doneDay(h.find('x')), h.find('x').doneOn], [TODAY, TODAY], name);
    h.clock.now = '2026-12-24T09:00:00'; h.draw(); assert.equal(h.column('x'), 'done'); h.clock.now = '2026-12-25T09:00:00'; h.draw(); assert.equal(h.field('boss-list').querySelectorAll('.task-card').length, 0, 'it leaves the shelf after its own week');
  }
  /* From before this step: the menus did not write the day, so it can still be that of the first time. */
  assert.equal(page().c.doneDay({ status: 'done', doneOn: '2026-12-01', doneAt: at('2026-12-16') }), '2026-12-16');
});
