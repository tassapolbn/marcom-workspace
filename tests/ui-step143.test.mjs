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
  for (const file of files) bare(read(file)).split('\n').forEach((line, i) => { if (/\u2014|\\u2014|&mdash;|&#(8212|x2014);/i.test(line) && !/return tidy\(line\.replace\(/.test(line)) found.push(file + ': ' + line.trim().slice(0, 120)); });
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
  vm.runInContext(between('(function(){\n  if(window.__rovInit)return;', '  function curTabSafe(){') + 'window.lock=setLock;})();', c); const panel = document.getElementById('panel-dew');
  c.lock('dew', true); c.lock('dew', true); const banner = panel.querySelectorAll('.rov-banner'); assert.equal(banner.length, 1); assert.equal(banner[0].textContent.trim(), 'Read Only View: you are viewing <img src="x"> & Co\u2019s workspace. You can see this information but cannot make changes.'); assert.equal(banner[0].querySelectorAll('img').length, 0);
  c.lock('dew', false); assert.equal(panel.querySelectorAll('.rov-banner').length, 0);
});

test('the reminder to clock off says the time', () => {
  const line = between("document.getElementById('cob-title').textContent=", ';\n'), box = {}; vm.runInNewContext(line, { t: '16:30', document: { getElementById: () => box } }); assert.equal(box.textContent, 'It is past 16:30, time to clock off');
});

/* "Save and add to calendar" with the calendar's own code. told: what the calendar was sent; answer: what it says, or a
   function that is asked each time. When it is a card's turn the database is asked for it: it knows what has been written,
   and gone says which cards somebody has deleted. h.google: the Google Calendar itself, with the entries that are in it. */
const ALL = { ok: true, calendar: 'Marcom' };
const form = answer => {
  const h = boardPage(), { c } = h; Object.assign(h, { told: [], google: new Map(), gone: new Set(), asked: [] });
  vm.runInContext(between('function saveTaskAndCalendar(){', 'function closeModal(){') + between('  window.gcsTargetWs=function(w,card){', '  function watch(){') + between('  function payloadFor(task,taskId,who){', '  /* Live availability for the Overview.') + between('  /* Called when a task carrying a linked event is deleted.', '  /* ---------- Settings panel ---------- */') + between('  window.calOfferForTask=function(who,id,task,opts){', '  window.taskCalendarPayload='), c);
  const script = m => {
    const found = [...h.google].find(([id, entry]) => id === m.eventId || entry.card === m.taskId);
    if (m.action === 'create') { const id = 'g' + (h.google.size + 1); h.google.set(id, { card: m.taskId, title: m.title, date: m.date }); return { ...ALL, eventId: id }; }
    if (m.action === 'delete') return { ok: true, deleted: found && h.google.delete(found[0]) ? 1 : 0 };
    if (!found) return { ok: false, error: 'not found' }; Object.assign(found[1], { title: m.title, date: m.date }); return { ok: true, eventId: found[0] };
  };
  Object.assign(c, { call: async (w, message) => { const m = plain(message); h.told.push([w, m.action, m.taskId, m.eventId, m.date]); return answer ? answer(m, () => script(m)) : script(m); }, taskCalendarPayload: t => ({ title: t.topic, date: t.dueDate, startTime: '', endTime: '', location: '', notes: '' }), gcsConfigured: w => ['boss', 'o'].includes(w), evtPeopleGet: () => ['boss', 'dew'], stampEdit: () => ({ lastEditedBy: c.meEmail() }),
    uiConfirm: options => { h.asked.push([options.title, options.message]); return new Promise(() => {}); } });
  /* What was written of a card, with what it was before. */
  h.there = async (list, id) => { if (h.cut) throw new Error('offline'); const known = h.find(id), made = h.writes.filter(w => w[0] === list && w[1] === id && w[2]); return { exists: !h.gone.has(id) && !!(known || made.length), data: () => Object.assign({}, known, ...made.map(w => w[2])) }; };
  const write = h.write; h.write = change => h.gone.has(change[1]) && !['set', 'merge', 'add', 'delete'].includes(change[3]) ? Promise.reject(Object.assign(new Error('gone'), { code: 'not-found' })) : write(change);
  h.links = () => h.writes.filter(w => 'gcalEventId' in (w[2] || {}) && !['set', 'add'].includes(w[3])).map(([list, id, data]) => [list, id, data.gcalEventId, data.gcalOwner, data.lastEditedBy]);
  h.save = async (shared, day = '2027-02-01') => { h.field('m-topic').value = 'Poster'; h.field('m-due').value = day; h.field('m-evt-on').checked = shared; c.saveTaskAndCalendar(); await h.settle(); return h; };
  h.edit = async (day, id = 's') => { c.openEdit('boss', id); return h.save(false, day); };
  h.dates = () => [...h.google.values()].map(entry => entry.date); return h;
};
/* A calendar that takes its time: go() lets it answer the oldest question. */
const slow = () => { const waits = [], h = form((m, script) => new Promise(yes => waits.push(() => yes(script())))); h.go = async () => { waits.shift()(); await h.settle(); return h; }; h.waits = waits; return h; };
const own = (h, more) => h.put('boss', 's', 'pending', { topic: 'Poster', dueDate: '2027-01-20', ...more });
test('a card that is saved into the calendar keeps the link to its entry, a shared one too: with it the entry moves and goes with the card', async () => {
  for (const [shared, list] of [[false, 'boss_tasks'], [true, 'event_tasks']]) {
    const h = form(); h.c.openAdd('boss'); await h.save(shared); const [, id] = h.writes.find(w => w[3] === 'set'); assert.deepEqual([h.told, h.links()], [[['boss', 'create', id, undefined, '2027-02-01']], [[list, id, 'g1', 'boss', 'admin@example.test']]]); assert.ok(h.writes.every(w => w[0] === list), 'nothing is left on another list');
    assert.equal(h.toasts.at(-1).text, 'Added to Marcom'); assert.ok(!h.writes.some(w => '__src' in (w[2] || {})));
  }
});
test('the same when its type is changed in that moment, and once only', async () => {
  for (const own of [true, false]) for (const linked of [false, true]) {
    const h = form(), { c } = h, more = { topic: 'Poster', dueDate: '2027-01-20', ...(linked ? { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' } : {}) }; if (linked) h.google.set('g0', { card: 's' }); own ? h.put('boss', 's', 'pending', more) : h.share('s', 'pending', ['boss'], more); c.openEdit('boss', 's'); await h.save(own);
    const [list, id] = h.writes[0]; assert.equal(list, own ? 'event_tasks' : 'boss_tasks'); assert.notEqual(id, 's'); assert.deepEqual([h.told, h.links()], [[['boss', linked ? 'update' : 'create', id, linked ? 'g0' : undefined, '2027-02-01']], [[list, id, linked ? 'g0' : 'g1', 'boss', 'admin@example.test']]], own + ' ' + linked);
    assert.deepEqual(h.writes.filter(w => w[3] === 'delete').map(w => [w[0], w[1]]), [[own ? 'boss_tasks' : 'event_tasks', 's']]);
    h.told.length = 0; c.openAdd('boss'); h.field('m-topic').value = 'Next'; h.field('m-due').value = '2027-02-02'; h.field('m-evt-on').checked = false; c.saveTask(); await h.settle(); assert.deepEqual(h.told, [], 'the next card is saved without the calendar');
  }
});
test('and a type that could not be changed sends nothing to the calendar', async () => {
  const h = form(); h.put('boss', 's', 'pending', { topic: 'Poster' }); h.c.openEdit('boss', 's'); h.refuse = 'permission-denied'; await h.save(true); assert.deepEqual([h.told, h.writes], [[], []]); assert.match(h.toasts.at(-1).text, /^Could not save your changes: /);
});

/* ---- One card, one entry (Codex's fifth look) ---- */
test('two saves in a row make one entry, on the day of the last one: the second waits until the card knows its entry', async () => {
  const h = own(slow()); await h.edit('2027-02-05'); await h.edit('2027-02-12'); assert.deepEqual(h.told, [['boss', 'create', 's', undefined, '2027-02-05']]); await h.go(); assert.deepEqual(h.told[1], ['boss', 'update', 's', 'g1', '2027-02-12']); await h.go();
  assert.deepEqual([h.dates(), h.told.length, h.links().map(l => l[2]), h.toasts.slice(-2).map(t => t.text)], [['2027-02-12'], 2, ['g1', 'g1'], ['Added to Marcom', 'Calendar event updated']]);
  /* Two cards do not wait for each other. */
  const two = own(slow()); two.put('boss', 't', 'pending', { topic: 'Poster', dueDate: '2027-01-21' }); await two.edit('2027-02-05'); await two.edit('2027-02-06', 't'); assert.deepEqual(two.told.map(t => t[2]), ['s', 't']);
});
test('a card that has been deleted since gets no entry, and nothing of it comes back', async () => {
  const h = own(form()), save = h.c.calAfterSave; let later; h.c.calAfterSave = (...a) => { later = () => save(...a); }; await h.edit('2027-02-05'); h.gone.add('s'); later(); await h.settle(); assert.deepEqual([h.told, h.google.size, h.links(), h.asked, h.errors], [[], 0, [], [], []]);
});
test('one that is deleted while its entry is being made leaves none behind; when that cannot be taken out again it is said', async () => {
  const h = own(slow()); await h.edit('2027-02-05'); h.gone.add('s'); await h.go(); assert.deepEqual([h.google.size, h.told[1]], [1, ['boss', 'delete', 's', 'g1', '2027-02-05']]); await h.go();
  assert.deepEqual([h.google.size, h.links(), h.toasts.at(-1).text], [0, [], 'The card has been deleted or moved in the meantime, so its new calendar entry was taken out again.']); assert.ok(!h.writes.some(w => w[3] === 'merge'));
  const stays = own(form((m, script) => { if (m.action === 'delete') return { ok: false, error: 'network' }; stays.gone.add('s'); return script(); })); await stays.edit('2027-02-05'); assert.deepEqual([stays.google.size, stays.toasts.at(-1).text], [1, 'There is an entry "Poster" in the calendar that belongs to no card any more. Please take it out there by hand.']);
});
test('an entry somebody took out of the calendar by hand is made again, once; one in another calendar stays there; without the database the card counts as it was saved', async () => {
  const h = own(form(), { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' }); await h.edit('2027-02-05'); assert.deepEqual([h.told.map(t => t.slice(0, 4)), h.dates(), h.links().map(l => l[2]), h.toasts.at(-1).text], [[['boss', 'update', 's', 'g0'], ['boss', 'create', 's', undefined]], ['2027-02-05'], ['g1'], 'Added to Marcom']);
  const o = own(form(), { gcalEventId: 'g0', gcalOwner: 'o', calendarAddedAt: 'then' }); o.google.set('g0', { card: 's' }); await o.edit('2027-02-05'); assert.deepEqual([o.told, o.links()[0][3]], [[['o', 'update', 's', 'g0', '2027-02-05']], 'o']);
  const cut = own(form()); cut.cut = true; await cut.edit('2027-02-05'); assert.deepEqual([cut.told, cut.links().map(l => l[2])], [[['boss', 'create', 's', undefined, '2027-02-05']], ['g1']]);
});
test('what Google refuses is said, the card stays without a link, and the next one is not held up by it', async () => {
  for (const [more, action, name] of [[{}, 'create', 'created'], [{ gcalEventId: 'g0', gcalOwner: 'boss' }, 'update', 'updated']]) {
    let no = true; const h = own(form((m, script) => no ? { ok: false, error: 'unauthorised' } : script()), more); h.google.set('g0', { card: 's' }); await h.edit('2027-02-05'); assert.deepEqual([h.told.map(t => t[1]), h.asked.map(a => a[0]), h.links()], [[action], ['Calendar event was NOT ' + name], []]); assert.match(h.asked[0][1], /^Google answered: "unauthorised"\./);
    no = false; await h.edit('2027-02-06'); assert.equal(h.links().length, 1);
  }
});
test('a card is deleted with its entry after all that was asked for it before', async () => {
  const h = own(slow(), { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' }); h.google.set('g0', { card: 's', date: '2027-01-20' }); await h.edit('2027-02-05'); h.c.gcsDeleteFor('boss', h.find('s'), 's'); await h.settle(); assert.deepEqual(h.told.map(t => t[1]), ['update']); h.gone.add('s'); await h.go(); assert.deepEqual(h.told.map(t => t[1]), ['update', 'delete']); await h.go();
  assert.deepEqual([h.google.size, h.waits.length, h.toasts.at(-1).text], [0, 0, 'Calendar event removed']);
});
test('Undo makes the entry anew once the old one is out, and a card that is deleted again then keeps none', async () => {
  for (const again of [false, true]) {
    const h = own(slow(), { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' }), { c } = h, card = h.find('s'); h.google.set('g0', { card: 's', date: '2027-01-20' }); c.gcsDeleteFor('boss', card, 's'); c.deleteWithUndo(c.refOf('boss'), 's', card, 'Task deleted'); h.gone.add('s'); await h.settle();
    h.gone.delete('s'); h.toasts.at(-1).undo(); await h.settle(); assert.deepEqual(h.told.map(t => t[1]), ['delete'], 'one after the other'); await h.go(); assert.deepEqual([h.told.map(t => t.slice(1, 4)), h.google.size], [[['delete', 's', 'g0'], ['create', 's', undefined]], 0]);
    if (again) h.gone.add('s'); await h.go(); if (again) await h.go(); assert.deepEqual([h.google.size, h.links().map(l => l[2]), h.waits.length], again ? [0, [], 0] : [1, ['g1'], 0]);
  }
});
test('the copy of a card keeps a category that is not in the menu any more', () => {
  const h = boardPage({ templates: true }), { c } = h; vm.runInContext(between('function setTaskCategory(', 'function designEventName('), c); c.duplicateTask ||= vm.runInContext('(' + between('function duplicateTask(', '\n// TASK RENDERING') + ')', c); h.put('boss', 's', 'pending', { topic: 'Poster', category: 'Home' }); c.duplicateTask('boss', 's'); assert.deepEqual([h.field('m-topic').value, h.field('m-cat').value], ['Poster (copy)', 'Home']);
});
