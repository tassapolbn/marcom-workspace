/* Step 143, the check of round 3: what it has found on the way. The app writes no long dash anywhere that somebody reads,
   a name in the banner of a read-only board is shown as plain text, and a card keeps the link to its calendar entry where
   the card itself is kept. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { boardPage, plain } from './board-page.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8'), html = read('index.html');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const bare = text => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');

test('no long dash in anything that somebody reads', () => {
  const files = ['index.html', ...['assets', 'netlify/functions', 'netlify/functions/lib'].flatMap(dir => readdirSync(new URL('../' + dir, import.meta.url)).filter(name => /\.(m?js|css|html)$/.test(name)).map(name => dir + '/' + name))], found = [];
  assert.ok(files.length > 25);
  for (const file of files) bare(read(file)).split('\n').forEach((line, i) => { if (/\u2014|\\u2014|&mdash;|&#(8212|x2014);/i.test(line) && !/return spaced\(line\.replace\(/.test(line)) found.push(file + ': ' + line.trim().slice(0, 120)); });
  assert.deepEqual(found, [], 'a comma, a colon or a full stop does it; only the checklist knows the sign, to take it off a pasted list');
});

test('no function of the page takes the name of another one, unless it goes on to call that one', () => {
  const names = [...html.matchAll(/window\.(\w+)\s*=\s*(?:async\s+)?function\b|^(?:async )?function (\w+)\(/gm)].map(m => m[1] || m[2]), more = {}; names.forEach(name => { more[name] = (more[name] || 0) + 1; }); assert.ok(names.length > 400);
  const taken = Object.keys(more).filter(name => more[name] - 1 > (html.match(new RegExp('var \\w+=window\\.' + name + ';', 'g')) || []).length); assert.deepEqual(taken.sort(), ['openLieu', 'renderLieu', 'renderSickWidget'], 'these three were replaced on purpose, long ago');
});

test('a request says its parts as headings', () => {
  const c = vm.createContext({ Date }); vm.runInContext(between('  function rcDesc(T,data){', '  window.rcSubmit=function(key){'), c);
  const type = { label: 'Photo', sections: [{ t: 'Event details', fields: [{ k: 'what', l: 'Event name (short)' }, { k: 'who', l: 'Guests', type: 'multi' }] }, { t: 'Left empty', fields: [{ k: 'none', l: 'Nothing' }] }, { t: 'Files', fields: [{ k: 'links', l: 'Links', type: 'links' }] }] };
  assert.deepEqual(c.rcDesc(type, { refNo: 'PH-1', what: 'Sports Day', who: ['Parents', 'Staff'], none: '', links: [{}] }).split('\n').filter((line, i) => i !== 1), ['REQUEST PH-1 \u00b7 Photo', '', 'EVENT DETAILS', 'Event name: Sports Day', 'Guests: Parents, Staff']);
});

test('the banner of a read-only board names its person in plain text, once, and goes again', () => {
  const { document } = miniDom({ layout: () => null }), names = { dew: '<img src="x"> & Co', boss: 'Boss', o: 'O', junior: 'Eye' }; document.body.innerHTML = Object.keys(names).map(w => '<div id="panel-' + w + '"><p>board</p></div>').join(''); document.body.className = 'theme-dew';
  const c = vm.createContext({ document, memberName: w => names[w], escHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), curTab: () => c.tab, tab: 'dew', __cur: { role: 'member', workspace: 'o' }, setInterval() {}, setTimeout() {}, addEventListener() {} }); c.window = c;
  vm.runInContext(between('/* A name in a text that is drawn only once', 'function tabLabel(w)') + between('(function(){\n  if(window.__rovInit)return;', '  function curTabSafe(){') + 'window.lock=setLock;})();', c); const panel = document.getElementById('panel-dew');
  c.lock('dew', true); c.lock('dew', true); const banner = panel.querySelectorAll('.rov-banner'); assert.equal(banner.length, 1); assert.equal(banner[0].textContent.trim(), 'Read Only View: you are viewing <img src="x"> & Co\u2019s workspace. You can see this information but cannot make changes.'); assert.equal(banner[0].querySelectorAll('img').length, 0);
  c.lock('dew', false); assert.equal(panel.querySelectorAll('.rov-banner').length, 0);
});

test('the reminder to clock off says the time', () => {
  const line = between("document.getElementById('cob-title').textContent=", ';\n'), box = {}; vm.runInNewContext(line, { t: '16:30', document: { getElementById: () => box } }); assert.equal(box.textContent, 'It is past 16:30, time to clock off');
});

/* "Save and add to calendar" on the form, with the calendar's own code behind it and a calendar that does what it is asked. told:
   what that was sent; google: its entries. What happens when something is late or gets lost is played in ui-step143d. */
const form = () => {
  const h = boardPage(), { c } = h; Object.assign(h, { told: [], google: new Map() });
  vm.runInContext(between('function deleteWithUndo(', '// TASK MODAL') + between('function saveTaskAndCalendar(){', 'function closeModal(){') + between('  window.gcsTargetWs=function(w,card){', '  function watch(){') + between('  function payloadFor(task,taskId,who){', '  /* ---------- Settings panel ---------- */') + between('  window.calOfferForTask=function(who,id,task,opts){', '  window.taskCalendarPayload='), c);
  Object.assign(c, { taskCalendarPayload: t => ({ title: t.topic, date: t.dueDate, startTime: '', endTime: '', location: '', notes: '' }), gcsConfigured: w => ['boss', 'o'].includes(w), evtPeopleGet: () => ['boss', 'dew'], stampEdit: () => ({ lastEditedBy: c.meEmail() }),
    call: async (w, message) => { const m = plain(message), id = m.eventId || 'g' + (h.google.size + 1); h.told.push([w, m.action, m.taskId, m.eventId, m.date]); if (m.action === 'create') h.google.set(id, m.date); return m.action === 'create' || h.google.has(id) ? (h.google.set(id, m.date), { ok: true, calendar: 'Marcom', eventId: id }) : { ok: false, error: 'not found' }; } });
  /* What was written stands on the card at once, as in the database. */
  h.there = async (list, id) => { const made = h.writes.filter(w => w[0] === list && w[1] === id), { id: key, __src, ...card } = Object.assign({}, h.find(id), ...made.map(w => w[2])); return { exists: !!(h.find(id) || made.length) && (made.at(-1) || [])[3] !== 'delete', data: () => ({ ...card }) }; };
  h.save = async (shared, day = '2027-02-01') => { h.field('m-topic').value = 'Poster'; h.field('m-due').value = day; h.field('m-evt-on').checked = shared; c.saveTaskAndCalendar(); await h.settle(); await h.settle(); return h; };
  /* What was written about the entry of a card: [list, id, the entry, whose calendar, asked for on which day, by whom]. */
  h.links = () => h.writes.filter(w => w[3] !== 'set' && 'gcalEventId' in (w[2] || {})).map(([list, id, data]) => [list, id, data.gcalEventId, data.gcalOwner, data.calendarAskedDay, data.lastEditedBy]);
  return h;
};
const ME = 'admin@example.test', LINKED = { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' };
test('a card that is saved into the calendar says first that an entry was asked for, and then keeps the link to it, a shared one too: with it the entry moves and goes with the card', async () => {
  for (const [shared, list] of [[false, 'boss_tasks'], [true, 'event_tasks']]) {
    const h = form(); h.c.openAdd('boss'); await h.save(shared); const [, id] = h.writes.find(w => w[3] === 'set'); assert.deepEqual([h.told, h.links()], [[['boss', 'create', id, undefined, '2027-02-01']], [[list, id, null, 'boss', '2027-02-01', ME], [list, id, 'g1', 'boss', null, ME]]]); assert.ok(h.writes.every(w => w[0] === list), 'nothing is left on another list');
    assert.equal(h.toasts.at(-1).text, 'Added to Marcom'); assert.deepEqual(h.asked, [], 'it was said on the button, so nothing is asked'); assert.ok(!h.writes.some(w => '__src' in (w[2] || {})));
  }
});
test('the same when its type is changed in that moment, and once only', async () => {
  for (const own of [true, false]) for (const linked of [false, true]) {
    const h = form(), { c } = h, more = { topic: 'Poster', dueDate: '2027-01-20', ...(linked ? LINKED : {}) }; if (linked) h.google.set('g0', '2027-01-20'); own ? h.put('boss', 's', 'pending', more) : h.share('s', 'pending', ['boss'], more); c.openEdit('boss', 's'); await h.save(own);
    const [list, id, made] = h.writes.find(w => w[3] === 'set'); assert.equal(list, own ? 'event_tasks' : 'boss_tasks'); assert.notEqual(id, 's'); assert.deepEqual([h.told, made.gcalEventId], [[['boss', linked ? 'update' : 'create', 's', linked ? 'g0' : undefined, '2027-02-01']], linked ? 'g0' : undefined], 'the mark of the entry is the id with which the card was made');
    assert.deepEqual([h.links(), [...h.google]], [linked ? [] : [[list, id, null, 'boss', '2027-02-01', ME], [list, id, 'g1', 'boss', null, ME]], [[linked ? 'g0' : 'g1', '2027-02-01']]], own + ' ' + linked); assert.deepEqual(h.writes.filter(w => w[3] === 'delete').map(w => [w[0], w[1]]), [[own ? 'boss_tasks' : 'event_tasks', 's']]);
    h.told.length = 0; c.openAdd('boss'); h.field('m-topic').value = 'Next'; h.field('m-due').value = '2027-02-02'; h.field('m-evt-on').checked = false; c.saveTask(); await h.settle(); assert.deepEqual(h.told, [], 'the next card is saved without the calendar');
  }
});
test('and a type that could not be changed sends nothing to the calendar', async () => {
  const h = form(); h.put('boss', 's', 'pending', { topic: 'Poster' }); h.c.openEdit('boss', 's'); h.refuse = 'permission-denied'; await h.save(true); assert.deepEqual([h.told, h.writes], [[], []]); assert.match(h.toasts.at(-1).text, /^Could not save your changes: /);
});
test('only an answer that has not come at all counts as lost, and without a connection nothing was sent', async () => {
  const LOST = { ok: false, lost: true, offline: false, error: 'Failed to fetch' }, c = vm.createContext({ window: {}, console: { error() {} }, cfgOf: () => ({ url: 'https://calendar.example.test', secret: 'x' }) }); vm.runInContext(between('  function call(w,payload){', '  function payloadFor('), c); const ask = async fetch => { c.fetch = fetch; return plain(await c.call('boss', { action: 'create' })); };
  assert.deepEqual(await ask(async () => ({ json: async () => ({ ok: false, error: 'unauthorised' }) })), { ok: false, error: 'unauthorised' }); assert.deepEqual(await ask(async () => ({ json: async () => ({ ok: true, eventId: 'g1' }) })), { ok: true, eventId: 'g1' });
  const no = async () => { throw new Error('Failed to fetch'); }; assert.deepEqual(await ask(no), LOST); assert.deepEqual(await ask(async () => ({ json: async () => { throw new Error('Unexpected token'); } })), { ...LOST, error: 'Unexpected token' });
  c.window.navigator = { onLine: true }; assert.deepEqual(await ask(no), LOST); c.window.navigator.onLine = false; assert.deepEqual(await ask(no), { ok: false, lost: false, offline: true, error: 'this device is offline' });
});
/* Step 144: a card that was finished long ago has its day from its last change. So whoever writes onto it hands it to the stamp, which keeps that day. */
test('what is written about the entry is stamped with the card it is written on, and so is one that comes back', async () => {
  const h = form(), { c } = h, kinds = []; h.put('boss', 's', 'done', { topic: 'Poster', dueDate: '2027-02-01' }); c.stampEdit = card => { kinds.push(card && card.status); return {}; }; c.gcsPut('boss', 's', h.find('s')); await h.settle(); await h.settle(); assert.deepEqual([kinds.splice(0), h.links().length], [['done', 'done'], 2], 'that it was asked for, and the link');
  h.share('t', 'done', ['boss'], { topic: 'Poster', dueDate: '2027-02-01', createdBy: 'x' }); c.deleteWithUndo(c.eventTasksRef, 't', h.find('t'), 'Task deleted'); await h.settle(); h.toasts.at(-1).undo(); await h.settle(); assert.deepEqual(kinds, ['done']);
});
test('a card that is being deleted is pale until the database has answered; it goes, or is there as before when that is refused', async () => {
  for (const refused of [false, true]) {
    const h = form(), { c } = h, run = c.db.runTransaction; h.put('boss', 's', 'pending', { topic: 'Poster' }); h.put('boss', 't', 'pending', { topic: 'Leaflet' }); h.draw(); const pale = () => ['s', 't'].map(id => h.card(id).classList.contains('is-going')); assert.deepEqual(pale(), [false, false]);
    let go; c.db.runTransaction = fn => new Promise((yes, no) => { go = () => refused ? no(Object.assign(new Error('no'), { code: 'permission-denied' })) : yes(run(fn)); }); const gone = c.deleteWithUndo(c.refOf('boss'), 's', h.find('s'), 'Task deleted'); await h.settle(); assert.deepEqual([pale(), h.toasts], [[true, false], []]);
    go(); assert.deepEqual([!!await gone, h.toasts.length, h.writes.map(w => [w[1], w[3]])], refused ? [false, 1, []] : [true, 1, [['s', 'delete']]]); assert.deepEqual(pale(), [!refused, false]);
    /* By then the card has gone from the board. When a plan has made it anew meanwhile, it stands there, and it can be used. */
    h.wait(5000); assert.deepEqual(pale(), [false, false]);
  }
  /* It had gone already, because somebody else was quicker: that is said, and no Undo is offered. */
  const h = form(), { c } = h; h.put('boss', 's', 'pending', { topic: 'Poster' }); h.draw(); c.db.runTransaction = fn => fn({ get: async () => ({ exists: false, data: () => undefined }), delete: () => assert.fail('nothing is there') }); assert.equal(await c.deleteWithUndo(c.refOf('boss'), 's', h.find('s'), 'Task deleted'), false);
  assert.deepEqual([h.toasts.map(t => [t.text || t.msg || t.message, !!t.undo]), h.card('s').classList.contains('is-going')], [[['It was gone already: somebody else has deleted it, or moved it to another list.', false]], false]);
});
test('asked a second time for a deletion, the app looks on every list for a card that somebody has moved meanwhile', async () => {
  const LISTS = ['boss_tasks', 'dew_tasks', 'o_tasks', 'junior_tasks', 'event_tasks'];
  /* was: the card as it stood when it was asked the first time. there: what stands on the lists by the second time. */
  const ask = async (was, there = [], item = was) => {
    const asked = [], list = id => ({ where: (name, is, value) => ({ get: async () => { asked.push([id, name, is, value]); return { docs: there.filter(d => d.on === id && d.firstId === value).map(d => ({ data: () => d })) }; } }) }); let turns = 0;
    const run = async fn => fn({ get: async () => ({ exists: !turns++, data: () => was }), delete() {} }), c = vm.createContext({ window: { navigator: {} }, MEMBER_ORDER: ['boss', 'dew', 'o', 'junior'], refOf: w => list(w + '_tasks'), eventTasksRef: list('event_tasks'), db: { runTransaction: async fn => { await run(fn); await run(fn); } } });
    vm.runInContext(between('function takeAway(', '// TASK MODAL'), c); return [await c.takeAway({ id: 'c', path: 'dew_tasks/c' }, item), asked.map(a => a.join(' ')).sort()];
  };
  const card = { topic: 'Poster' }, all = first => LISTS.map(on => on + ' firstId == ' + first).sort();
  for (const on of LISTS) for (const more of [{}, { firstId: 'x' }, { planRun: 'one' }]) { const was = { ...card, ...more }, [answer, asked] = await ask(was, [{ ...was, on, firstId: more.firstId || 'c' }]); assert.deepEqual([answer, asked], [null, all(more.firstId || 'c')], on); }
  /* The migration tool leaves a card and its copy side by side when somebody has worked on the card: these are two, from whichever board and wherever they went since. A copy that was moved is still that copy. */
  const copy = { ...card, firstId: 'x', migratedFrom: '', copyOf: 'dew_tasks/x' }, old = { ...card, firstId: 'x', migratedFrom: 'dew_tasks/x' };
  for (const [was, other, gone] of [[card, { copyOf: 'dew_tasks/c' }, false], [{ ...card, firstId: 'x' }, copy, false], [{ ...card, firstId: 'x' }, old, false], [copy, { firstId: 'x' }, false], [old, { firstId: 'x' }, false], [copy, copy, true], [old, old, true], [old, copy, true], [copy, { ...copy, copyOf: 'event_tasks/k' }, false], [copy, { ...copy, migratedFrom: 'event_tasks/k' }, false]])
    assert.deepEqual([(await ask(was, [{ firstId: 'c', ...other, on: 'o_tasks' }]))[0] === null, was.copyOf], [gone, was.copyOf], JSON.stringify([was, other]));
  /* Nothing of it is there; or a copy of it, or the card of another run of its plan. A link or a note is on no other list. */
  for (const [was, there, item] of [[card], [card, [{ on: 'o_tasks', firstId: 'c', migratedFrom: 'dew_tasks/c' }]], [{ ...card, planRun: 'two' }, [{ on: 'o_tasks', firstId: 'c', planRun: 'one' }]], [{ title: 'Link' }, [], undefined]]) assert.ok((await ask(was, there, item))[0] === was, JSON.stringify(there));
});
test('the copy of a card keeps a category that is not in the menu any more', () => {
  const h = boardPage({ templates: true }), { c } = h; vm.runInContext(between('function setTaskCategory(', 'function designEventName('), c); c.duplicateTask ||= vm.runInContext('(' + between('function duplicateTask(', '\n// TASK RENDERING') + ')', c); h.put('boss', 's', 'pending', { topic: 'Poster', category: 'Home' }); c.duplicateTask('boss', 's'); assert.deepEqual([h.field('m-topic').value, h.field('m-cat').value], ['Poster (copy)', 'Home']);
});
