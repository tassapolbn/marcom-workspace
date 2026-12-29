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
  const h = boardPage(), { c } = h; Object.assign(h, { made: 0, told: [], raw: [], google: new Map(), gone: new Set(), asked: [] });
  vm.runInContext(between('function deleteWithUndo(', '// TASK MODAL') + between('function saveTaskAndCalendar(){', 'function closeModal(){') + between('  window.gcsTargetWs=function(w,card){', '  function watch(){') + between('  function payloadFor(task,taskId,who){', '  /* Live availability for the Overview.') + between('  /* Called when a task carrying a linked event is deleted.', '  /* ---------- Settings panel ---------- */') + between('  window.calOfferForTask=function(who,id,task,opts){', '  window.taskCalendarPayload='), c);
  const script = m => {
    const found = [...h.google].find(([id, entry]) => id === m.eventId || entry.card === m.taskId);
    if (m.action === 'create') { const id = 'g' + ++h.made; h.google.set(id, { card: m.taskId, title: m.title, date: m.date }); return { ...ALL, eventId: id }; }
    if (m.action === 'delete') return { ok: true, deleted: found && h.google.delete(found[0]) ? 1 : 0 };
    if (!found) return { ok: false, error: 'not found' }; for (const part of ['title', 'date', 'location']) if (m[part] || (part === 'location' && m[part] !== undefined)) found[1][part] = m[part]; return { ok: true, eventId: found[0] };
  };
  Object.assign(c, { call: async (w, message) => { const m = plain(message); h.told.push([w, m.action, m.taskId, m.eventId, m.date]); h.raw.push(m); return answer ? answer(m, () => script(m)) : script(m); }, taskCalendarPayload: t => ({ title: t.topic, date: t.dueDate, startTime: '', endTime: '', location: '', notes: '' }), gcsConfigured: w => ['boss', 'o'].includes(w), evtPeopleGet: () => ['boss', 'dew'], stampEdit: () => ({ lastEditedBy: c.meEmail() }),
    uiConfirm: options => { h.asked.push([options.title, options.message]); return new Promise(() => {}); } });
  /* What was written of a card, with what it was before. */
  h.there = async (list, id) => { if (h.cut) throw new Error('offline'); const known = h.find(id), made = h.writes.filter(w => w[0] === list && w[1] === id && w[2]); return { exists: !h.gone.has(id) && !!(known || made.length), data: () => { const { id: key, __src, ...data } = Object.assign({}, known, ...made.map(w => w[2])); return data; } }; };
  const write = h.write; h.write = change => h.gone.has(change[1]) && !['set', 'merge', 'add', 'delete'].includes(change[3]) ? Promise.reject(Object.assign(new Error('gone'), { code: 'not-found' })) : write(change);
  h.links = () => h.writes.filter(w => 'gcalEventId' in (w[2] || {}) && !['set', 'add'].includes(w[3])).map(([list, id, data]) => [list, id, data.gcalEventId, data.gcalOwner, data.lastEditedBy]);
  h.save = async (shared, day = '2027-02-01') => { h.field('m-topic').value = 'Poster'; h.field('m-due').value = day; h.field('m-evt-on').checked = shared; c.saveTaskAndCalendar(); await h.settle(); return h; };
  h.edit = async (day, id = 's') => { c.openEdit('boss', id); return h.save(false, day); };
  h.dates = () => [...h.google.values()].map(entry => entry.date); return h;
};
/* A calendar that takes its time: go() lets it answer the oldest question. */
const slow = answer => { const waits = [], h = form((m, script) => new Promise(yes => waits.push(() => yes(answer ? answer(m, script) : script())))); h.go = async () => { waits.shift()(); await h.settle(); return h; }; h.waits = waits; return h; };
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
  assert.deepEqual([h.google.size, h.links(), h.toasts.at(-1).text], [0, [], 'The card has been deleted or moved in the meantime, so its calendar entry was taken out again.']); assert.ok(!h.writes.some(w => w[3] === 'merge'));
  const stays = own(form((m, script) => { if (m.action === 'delete') return { ok: false, error: 'network' }; stays.gone.add('s'); return script(); })); await stays.edit('2027-02-05'); assert.deepEqual([stays.google.size, stays.toasts.at(-1).text], [1, 'There is an entry "Poster" in the calendar that is linked to no card. Please take it out there by hand.']);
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
    if (again) h.gone.add('s'); await h.go(); if (again) await h.go(); assert.deepEqual([h.google.size, h.links().map(l => l[2]), h.waits.length], again ? [0, [], 0] : [1, ['g1'], 0]); assert.ok(!h.toasts.some(t => /^Added/.test(t.text)), 'that it is back is nothing to say');
  }
});
/* ---- Codex's sixth look: what the page has done itself counts when the database or Google does not answer ---- */
const LOST = { ok: false, lost: true, error: 'Failed to fetch' }, linked = { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' };
const acts = h => h.told.map(t => [t[1], t[3], t[4]]), ids = h => h.links().map(l => l[2]), says = h => h.toasts.at(-1).text;
test('only an answer that has not come at all counts as lost, and without a connection nothing was sent', async () => {
  const c = vm.createContext({ window: {}, console: { error() {} }, cfgOf: () => ({ url: 'https://calendar.example.test', secret: 'x' }) }); vm.runInContext(between('  function call(w,payload){', '  function payloadFor('), c); const ask = async fetch => { c.fetch = fetch; return plain(await c.call('boss', { action: 'create' })); };
  assert.deepEqual(await ask(async () => ({ json: async () => ({ ok: false, error: 'unauthorised' }) })), { ok: false, error: 'unauthorised' }); assert.deepEqual(await ask(async () => ({ json: async () => ({ ok: true, eventId: 'g1' }) })), { ok: true, eventId: 'g1' });
  const no = async () => { throw new Error('Failed to fetch'); }; assert.deepEqual(await ask(no), { ...LOST, offline: false }); assert.deepEqual(await ask(async () => ({ json: async () => { throw new Error('Unexpected token'); } })), { ...LOST, offline: false, error: 'Unexpected token' });
  c.window.navigator = { onLine: true }; assert.deepEqual(await ask(no), { ...LOST, offline: false }); c.window.navigator.onLine = false; assert.deepEqual(await ask(no), { ok: false, lost: false, offline: true, error: 'this device is offline' });
});
test('a second save finds the entry of the first one, too, when the database cannot be asked at that moment', async () => {
  const h = own(slow()); await h.edit('2027-02-05'); h.cut = true; await h.edit('2027-02-12'); await h.go(); await h.go(); assert.deepEqual([acts(h), h.dates(), ids(h)], [[['create', undefined, '2027-02-05'], ['update', 'g1', '2027-02-12']], ['2027-02-12'], ['g1', 'g1']]);
  /* The entry was made anew by somebody else since: what the card knows itself counts more. */
  const x = own(form()); await x.edit('2027-02-05'); x.change('s', { gcalEventId: 'g9', gcalOwner: 'o' }); x.google.set('g9', { card: 's' }); x.cut = true; await x.edit('2027-02-12'); assert.deepEqual(x.told.at(-1), ['o', 'update', 's', 'g9', '2027-02-12']);
  /* An answer had been lost before the link was made: the entry is looked for in the calendar for which it was asked, and stays there. */
  let lost = true; const y = own(form((m, script) => { const res = script(); return lost ? LOST : res; })), before = { ...y.find('s') }; await y.edit('2027-02-05'); lost = false; y.c.gcsTargetWs = (who, t) => t && t.gcalOwner || 'o'; await y.edit('2027-02-06'); y.cut = true; y.c.gcsPut('boss', 's', { ...before, dueDate: '2027-02-09' }); await y.settle(); assert.deepEqual([y.told.slice(-2), y.google.size], [[['boss', 'update', 's', '', '2027-02-06'], ['boss', 'update', 's', 'g1', '2027-02-09']], 1]);
});
test('the answer to a new entry is lost: the page looks whether it is there; when it is not, or not yet, it says that it does not know', async () => {
  let made; const lose = own(form((m, script) => { if (m.action !== 'create') return script(); if (made) script(); return LOST; }));
  made = true; await lose.edit('2027-02-05'); assert.deepEqual([acts(lose), lose.google.size, ids(lose), lose.asked, says(lose)], [[['create', undefined, '2027-02-05'], ['update', undefined, '2027-02-05']], 1, ['g1'], [], 'Added to the calendar']);
  await lose.edit('2027-02-12'); assert.deepEqual([acts(lose).slice(2), lose.dates()], [[['update', 'g1', '2027-02-12']], ['2027-02-12']]);
  const none = own(form((m, script) => m.action === 'create' && !made ? LOST : script())); made = false; await none.edit('2027-02-05'); assert.deepEqual([none.google.size, ids(none), none.asked.map(a => a[0])], [0, [], ['No answer from the calendar']]); assert.match(none.asked[0][1], /^No answer came from Google \("Failed to fetch"\)/);
  /* The script may have been at it still: the next time it is looked for first. */
  none.google.set('late', { card: 's', date: '2027-02-05' }); made = true; await none.edit('2027-02-06'); assert.deepEqual([acts(none).slice(2), none.dates(), ids(none), says(none)], [[['update', '', '2027-02-06']], ['2027-02-06'], ['late'], 'Added to the calendar']);
});
test('with no answer at all the page says that it does not know, and looks first when it is pressed again', async () => {
  for (const there of [true, false]) {
    let out = true; const h = own(form((m, script) => { if (!out) return script(); if (there && m.action === 'create') script(); return LOST; })); await h.edit('2027-02-05'); assert.deepEqual([h.links(), h.asked.map(a => a[0])], [[], ['No answer from the calendar']]);
    assert.match(h.asked[0][1], /^No answer came from Google \("Failed to fetch"\), so it is not certain whether the entry was created\. Please press the calendar button on the card again at 10:08 or later\. The app looks for the entry first and makes a new one only when there is none, so there will not be two\.\n\nIf this happens every time, /); assert.doesNotMatch(h.asked[0][1], /secret/);
    out = false; h.told.length = 0; h.c.gcsPut('boss', 's', h.find('s')); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size, h.links().length, h.asked.length], [[['update', '']], there ? 1 : 0, there ? 1 : 0, there ? 1 : 2]);
    /* Google stops a script after six minutes, and one more is left for clocks that do not agree. */
    if (!there) { h.clock.now = '2026-12-17T10:06:59'; h.c.gcsPut('boss', 's', h.find('s')); await h.settle(); assert.deepEqual([h.google.size, h.asked.length], [0, 3]); h.clock.now = '2026-12-17T10:07:00'; h.asked.length = 2; h.told.length = 0; h.c.gcsPut('boss', 's', h.find('s')); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size, h.links().length, h.asked.length], [[['update', ''], ['create', undefined]], 1, 1, 2], 'by now it is certain that there is none'); }
    h.told.length = 0; await h.edit('2027-02-07'); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.dates()], [[['update', 'g1']], ['2027-02-07']], 'from then on it is known');
    h.told.length = 0; h.c.gcsDeleteFor('boss', { ...h.find('s'), gcalEventId: 'g1' }, 's'); await h.settle(); h.c.gcsPut('boss', 's', h.find('s')); await h.settle(); assert.deepEqual(acts(h).map(a => a[0]), ['delete', 'create'], 'and nothing has to be looked for');
  }
  /* The next answer: still none, a refusal, or the link is refused. */
  for (const [answer, title] of [[LOST, 'No answer from the calendar'], [{ ok: false, error: 'unauthorised' }, 'Calendar event was NOT created']]) { let next = LOST; const h = own(form(() => next)); await h.edit('2027-02-05'); next = answer; await h.edit('2027-02-06'); assert.deepEqual([acts(h).length, h.asked[1][0]], [3, title]); if (answer === LOST) assert.match(h.asked[1][1], /whether the entry was created\. Please press the calendar button on the card again at 10:08 or later\./); }
  let away = true; const no = own(form((m, script) => { const res = script(); return away ? LOST : res; })); await no.edit('2027-02-05'); away = false; no.told.length = 0; no.refuse = 'permission-denied'; no.c.gcsPut('boss', 's', no.find('s')); await no.settle(); no.refuse = false; no.c.gcsPut('boss', 's', no.find('s')); await no.settle(); assert.deepEqual([acts(no).map(a => a.slice(0, 2)), no.google.size, ids(no)], [[['update', ''], ['update', 'g1']], 1, ['g1']], 'one that was only found stays, and is known from then on');
  const h = own(form(() => LOST), linked); await h.edit('2027-02-05'); assert.deepEqual([acts(h).length, h.asked[0][0]], [1, 'No answer from the calendar']); assert.match(h.asked[0][1], /whether the entry was updated\./);
});
test('an entry that somebody has taken out: the way Google may say it itself counts, a calendar that is not there does not', async () => {
  for (const [error, again] of [['not found', true], ['Exception: The calendar event does not exist, or it has already been deleted.', true], ['calendar not found', false]]) { const h = own(form((m, script) => m.action === 'update' ? { ok: false, error } : script()), linked); await h.edit('2027-02-05'); assert.deepEqual([acts(h).map(a => a[0]), h.asked.length], again ? [['update', 'create'], 0] : [['update'], 1], error); }
});
/* A linked card that has just been deleted, with its entry g0 in the calendar. */
const deleted = async h => { const { c } = own(h, linked), card = h.find('s'); h.google.set('g0', { card: 's', date: '2027-01-20' }); c.gcsDeleteFor('boss', card, 's'); c.deleteWithUndo(c.refOf('boss'), 's', card, 'Task deleted'); h.gone.add('s'); await h.settle(); h.back = h.toasts.find(t => t.undo).undo; return card; };
test('Undo, and the calendar button of the card before the database has answered: one entry', async () => {
  for (const cut of [false, true]) {
    const h = slow(), card = await deleted(h), write = h.write; let ack; h.write = change => write(change).then(done => change[3] === 'set' ? new Promise(yes => { ack = yes; }) : done); h.gone.delete('s'); h.cut = cut; h.back(); h.c.gcsPut('boss', 's', card); await h.settle(); await h.go(); await h.go(); ack(); await h.settle();
    assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size, ids(h), h.waits.length], [[['delete', 'g0'], ['create', undefined]], 1, ['g1'], 0], String(cut)); assert.deepEqual(h.toasts.map(t => t.text), ['Task deleted', 'Calendar event removed', 'Added to Marcom'], 'Undo itself says nothing of it');
  }
});
test('Undo of a card whose entry could not be taken out keeps that one; what goes wrong at Undo is said', async () => {
  let no = 'delete'; const h = form((m, script) => m.action === no ? { ok: false, error: 'busy' } : script()); await deleted(h); assert.equal(says(h), 'The task was deleted, but the calendar event could not be removed: busy'); h.gone.delete('s'); h.back(); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size], [[['delete', 'g0']], 1], 'nothing is sent, for nothing was taken out');
  no = 'create'; const x = form((m, script) => m.action === no ? { ok: false, error: 'busy' } : script()); await deleted(x); x.gone.delete('s'); x.back(); await x.settle(); assert.deepEqual([x.google.size, x.asked.map(a => a[0])], [0, ['Calendar event was NOT created']]);
  const lost = form(m => LOST); await deleted(lost); assert.equal(says(lost), 'The task was deleted, but no answer came from the calendar. Please look there whether its entry is gone.');
});
test('a card that comes back and is deleted once more, before it knows its new entry: that one goes as well', async () => {
  const h = form(), card = await deleted(h); h.gone.delete('s'); h.back(); await h.settle(); assert.equal(h.google.size, 1); h.told.length = 0; h.c.gcsDeleteFor('boss', card, 's'); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size], [[['delete', 'g1']], 0]);
  for (const cut of [false, true]) { h.told.length = 0; h.cut = cut; h.c.gcsPut('boss', 's', card); await h.settle(); assert.deepEqual(acts(h).map(a => a[0]), ['create'], 'both are known to be out'); h.cut = false; h.c.gcsDeleteFor('boss', card, 's'); await h.settle(); assert.equal(h.google.size, 0); }
});
test('a link that cannot be saved on a card that is still there is not told as a deleted card', async () => {
  for (const [code, gone, words] of [['permission-denied', false, 'The link between the card and its new calendar entry could not be saved, so the entry was taken out again. Please try once more.'], ['permission-denied', true, 'The card has been deleted or moved in the meantime, so its calendar entry was taken out again.'], ['unavailable', null, 'The link between the card and its new calendar entry could not be saved, so the entry was taken out again. Please try once more.']]) {
    const h = own(slow()), write = h.write; await h.edit('2027-02-05'); h.write = change => h.refuse ? Promise.reject(Object.assign(new Error('no'), { code: h.refuse })) : write(change); h.refuse = code; if (gone) h.gone.add('s'); h.cut = gone === null; await h.go(); await h.go(); assert.deepEqual([h.google.size, says(h), h.waits.length], [0, words, 0], code + gone); if (gone) continue;
    h.refuse = h.cut = false; await h.edit('2027-02-06'); await h.go(); assert.deepEqual([acts(h).at(-1)[0], h.dates(), ids(h)], ['create', ['2027-02-06'], ['g2']], 'the next time it is made');
  }
  /* And when it cannot be taken out either, this page knows it all the same. */
  const h = own(form((m, script) => m.action === 'delete' ? { ok: false, error: 'busy' } : script())); h.edit('2027-02-05'); h.refuse = false; const write = h.write; h.write = change => 'gcalEventId' in (change[2] || {}) ? Promise.reject(Object.assign(new Error('no'), { code: 'permission-denied' })) : write(change); await h.settle();
  assert.deepEqual([h.google.size, says(h)], [1, 'There is an entry "Poster" in the calendar that is linked to no card. Please take it out there by hand.']); h.write = write; await h.edit('2027-02-06'); assert.deepEqual([acts(h).at(-1), h.google.size, ids(h)], [['update', 'g1', '2027-02-06'], 1, ['g1']]);
});
/* ---- Codex's seventh look: only what was made just now is taken out again, and it is the card that remembers a lost answer ---- */
const unlinked = { calendarAddedAt: 'then' }, HERE = { card: 's', date: '2027-01-20', title: 'By hand', location: 'Hall' };
const press = async (h, who = 'boss') => { h.told.length = h.raw.length = 0; h.c.gcsPut(who, 's', h.find('s')); await h.settle(); return acts(h).map(a => a.slice(0, 2)); };
const written = h => Object.assign({}, h.find('s'), ...h.writes.filter(w => w[1] === 's' && w[2]).map(w => plain(w[2])));
const byHand = h => { const { title, location, date } = h.google.get('g0'); return [title, location, date]; };
test('the link to an entry that was there before is refused: the entry stays; only when the card has gone it goes, too', async () => {
  const h = own(form(), unlinked), write = h.write; h.google.set('old', { ...HERE }); h.write = change => 'gcalEventId' in (change[2] || {}) ? Promise.reject(Object.assign(new Error('no'), { code: 'permission-denied' })) : write(change);
  assert.deepEqual([await press(h), h.google.size, says(h), h.links()], [[['update', '']], 1, '"Poster" is in the calendar, but the link between the card and its entry could not be saved. Please press the calendar button on the card once more.', []]);
  h.write = write; assert.deepEqual([await press(h), ids(h), says(h)], [[['update', 'old']], ['old'], 'Calendar event updated'], 'this page knows it by now');
  /* Google's answer to a new one was lost, it is found, and then its link is refused: nobody can say whether it was there before. */
  const l = own(form((m, script) => { const res = script(); return m.action === 'create' ? LOST : res; })), save = l.write; l.write = change => 'gcalEventId' in (change[2] || {}) ? Promise.reject(Object.assign(new Error('no'), { code: 'permission-denied' })) : save(change); assert.deepEqual([await press(l), l.google.size], [[['create', undefined], ['update', undefined]], 1]);
  const x = own(slow(), unlinked); x.google.set('old', { ...HERE }); await press(x); x.gone.add('s'); await x.go(); await x.go(); assert.deepEqual([acts(x).map(a => a.slice(0, 2)), x.google.size, says(x)], [[['update', ''], ['delete', 'old']], 0, 'The card has been deleted or moved in the meantime, so its calendar entry was taken out again.']);
});
test('Undo leaves an entry as it is that Google has not taken out, with all that was written there by hand, and makes none that was not there', async () => {
  for (const [answer, there] of [[{ ok: false, error: 'busy' }, true], [{ ok: true, deleted: 0 }, false], [{ ok: false, error: 'not found' }, false]]) {
    const h = form((m, script) => m.action === 'delete' ? answer : script()); await deleted(h); if (there) h.google.set('g0', { ...HERE }); else h.google.clear(); assert.equal(says(h), there ? 'The task was deleted, but the calendar event could not be removed: busy' : 'The task was deleted. No matching calendar event was found, so nothing was removed.'); h.gone.delete('s'); h.back(); await h.settle(); assert.deepEqual([acts(h).length, h.google.size], [1, there ? 1 : 0]); if (there) assert.deepEqual(byHand(h), ['By hand', 'Hall', '2027-01-20']);
  }
});
test('no answer whether the entry was taken out: Undo looks for it without changing it, and puts it back only when it is gone', async () => {
  for (const [out, look] of [[false, true], [true, true], [false, false]]) {
    const h = form((m, script) => { if (m.action === 'delete') { if (out) script(); return LOST; } return look ? script() : LOST; }); await deleted(h); if (!out) h.google.set('g0', { ...HERE }); h.gone.delete('s'); h.raw.length = 0; h.back(); await h.settle();
    assert.deepEqual(h.raw[0], { action: 'update', taskId: 's', eventId: 'g0' }, 'nothing is changed by that'); assert.equal(h.google.size, 1);
    if (out) { assert.deepEqual([h.raw.map(m => m.action), ids(h)], [['update', 'create'], ['g1']]); continue; }
    assert.deepEqual([h.raw.length, byHand(h), says(h), h.asked], [1, ['By hand', 'Hall', '2027-01-20'], 'The card is back, but Google gave no answer about its calendar entry. Please press the calendar button on the card in a few minutes: that puts the entry back if it has gone.', []]);
  }
  /* It goes late, and the button is pressed. */
  let late; const h = form((m, script) => { if (m.action === 'delete') { late = script; return LOST; } return script(); }); await deleted(h); h.gone.delete('s'); h.back(); await h.settle(); late(); assert.equal(h.google.size, 0); assert.deepEqual([await press(h), h.google.size, ids(h)], [[['update', 'g0'], ['create', undefined]], 1, ['g1']]);
  /* The next time it is refused: what was not known then counts no more. */
  let first = true; const x = form((m, script) => m.action === 'delete' ? first ? LOST : { ok: false, error: 'busy' } : script()), card = await deleted(x); x.gone.delete('s'); x.back(); await x.settle(); first = false; x.told.length = 0; x.c.gcsDeleteFor('boss', card, 's'); x.c.deleteWithUndo(x.c.refOf('boss'), 's', card, 'Task deleted'); await x.settle(); x.toasts.filter(t => t.undo).at(-1).undo(); await x.settle(); assert.deepEqual(acts(x).map(a => a[0]), ['delete']);
});
test('an entry that is only known by the mark of its card comes back with Undo as well; one that was put in by hand is neither taken out nor made', async () => {
  for (const [mark, words, after] of [['s', 'Calendar event removed', 1], ['', 'The task was deleted. No matching calendar event was found, so nothing was removed.', 1]]) {
    const h = own(form(), unlinked), { c } = h, card = h.find('s'); h.google.set('old', { ...HERE, card: mark }); c.gcsDeleteFor('boss', card, 's'); c.deleteWithUndo(c.refOf('boss'), 's', card, 'Task deleted'); h.gone.add('s'); await h.settle(); assert.equal(says(h), words); h.gone.delete('s'); h.toasts.find(t => t.undo).undo(); await h.settle();
    assert.deepEqual([h.google.size, acts(h).map(a => a[0]), ids(h)], [after, mark ? ['delete', 'create'] : ['delete'], mark ? ['g1'] : []]); if (!mark) continue;
    /* It was taken out, and the answer about the new one is lost: that one is looked for all the same. */
    let late; const l = own(form((m, script) => { if (m.action === 'create' && !late) { late = script; return LOST; } return script(); }), unlinked), it = l.find('s'); l.google.set('old', { ...HERE }); l.c.gcsDeleteFor('boss', it, 's'); l.c.deleteWithUndo(l.c.refOf('boss'), 's', it, 'Task deleted'); l.gone.add('s'); await l.settle(); l.gone.delete('s'); l.toasts.find(t => t.undo).undo(); await l.settle(); late(); assert.deepEqual([await press(l), l.google.size, ids(l)], [[['update', '']], 1, ['g1']]);
    h.told.length = 0; h.c.gcsDeleteFor('boss', card, 's'); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size], [[['delete', 'g1']], 0]);
  }
});
test('Google is slow with a new entry, and its answer is lost: however often it is saved, there is one entry', async () => {
  let late; const h = own(form((m, script) => { if (m.action === 'create' && !late) { late = script; return LOST; } return script(); })); await h.edit('2027-02-05'); await h.edit('2027-02-06');
  assert.deepEqual([acts(h), h.asked.map(a => a[0]), h.links()], [[['create', undefined, '2027-02-05'], ['update', undefined, '2027-02-05'], ['update', '', '2027-02-06']], ['No answer from the calendar', 'The entry is not in the calendar yet'], []]);
  assert.match(h.asked[1][1], /^Google's answer was lost when the entry was asked for, so it may still come\. Please press the calendar button on the card again at 10:08 or later\. The app looks for the entry first and makes a new one only when there is none, so there will not be two\./);
  assert.deepEqual(plain(h.writes.find(w => 'calendarAskedAt' in w[2])), ['boss_tasks', 's', { gcalOwner: 'boss', calendarAskedAt: new Date('2026-12-17T10:00:00').toISOString(), lastEditedBy: 'admin@example.test' }], 'as every change of a card says who has made it');
  /* The card remembers it: another page, or this one after it was opened anew, looks first as well. */
  const card = written(h); assert.deepEqual([card.calendarAskedAt, card.gcalOwner, card.calendarAddedAt], [new Date('2026-12-17T10:00:00').toISOString(), 'boss', undefined]); const x = form(); x.put('boss', 's', 'pending', card); x.google.set('late', { card: 's' }); assert.deepEqual([await press(x), x.google.size, ids(x), written(x).calendarAskedAt], [[['update', '']], 1, ['late'], null], 'and once it knows the entry nothing has to be remembered');
  late(); await h.edit('2027-02-07'); assert.deepEqual([acts(h).at(-1), h.dates(), ids(h), says(h), written(h).calendarAskedAt], [['update', '', '2027-02-07'], ['2027-02-07'], ['g1'], 'Added to the calendar', null]);
  /* On another page the time counts as well: it is the card that says since when. */
  const y = form(); y.put('boss', 's', 'pending', card); y.clock.now = '2026-12-17T10:06:59'; assert.deepEqual([await press(y), y.asked[0][0], /at 10:08 or later/.test(y.asked[0][1])], [[['update', '']], 'The entry is not in the calendar yet', true]); y.clock.now = '2026-12-17T10:07:00'; assert.deepEqual([await press(y), y.google.size], [[['update', ''], ['create', undefined]], 1]);
  /* What a card does not have is not written onto it either. */
  const plainOne = own(form()); await plainOne.edit('2027-02-05'); assert.ok(!('calendarAskedAt' in written(plainOne)));
});
test('an entry is looked for in the calendar for which it was asked, from whichever board the button is pressed', async () => {
  let out = true; const h = form((m, script) => { const res = m.action === 'create' || !out ? script() : null; return out ? LOST : res; }); h.share('s', 'pending', ['boss', 'o'], { topic: 'Poster', dueDate: '2027-02-01' }); assert.deepEqual(await press(h, 'o'), [['create', undefined], ['update', undefined]]); assert.deepEqual(new Set(h.told.map(t => t[0])), new Set(['o'])); out = false;
  assert.deepEqual([await press(h, 'boss'), h.told[0][0], h.google.size, h.links().map(l => l.slice(2, 4))], [[['update', '']], 'o', 1, [['g1', 'o']]]);
});
test('a card is deleted while its entry may still come: it is looked for, and when it is not there yet that is said', async () => {
  for (const [made, now, words] of [[true, '10:00:30', 'Calendar event removed'], [false, '10:00:30', 'The task was deleted, but Google may still be adding its calendar entry. Please look there in a few minutes, and take it out by hand.'], [false, '10:07:00', 'The task was deleted. No matching calendar event was found, so nothing was removed.']]) {
    const h = own(form((m, script) => { if (m.action === 'delete') return script(); if (made && m.action === 'create') script(); return LOST; })); await h.edit('2027-02-05'); h.clock.now = '2026-12-17T' + now; h.told.length = 0; h.c.gcsDeleteFor('boss', written(h), 's'); await h.settle(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size, says(h)], [[['delete', '']], 0, words]);
  }
  /* Deleted while the entry is being made, before the card can know of it. */
  const h = own(slow()); await h.edit('2027-02-05'); h.c.gcsDeleteFor('boss', h.find('s'), 's'); await h.go(); assert.deepEqual([acts(h).map(a => a.slice(0, 2)), h.google.size], [[['create', undefined], ['delete', 'g1']], 1]); await h.go(); assert.deepEqual([h.google.size, says(h)], [0, 'Calendar event removed']);
  /* It goes out of the calendar that has it. */
  const o = own(form(), { ...linked, gcalOwner: 'o' }); o.google.set('g0', { ...HERE }); o.c.gcsDeleteFor('boss', o.find('s'), 's'); await o.settle(); assert.deepEqual([o.told.map(t => t.slice(0, 2)), o.google.size], [[['o', 'delete']], 0]);
  /* The same, and Google's answer about the new one is lost: that is said, and with Undo the card comes back with its note, so that every page looks before it makes another one. */
  let late; const x = own(slow((m, script) => { if (m.action === 'create' && !late) { late = script; return LOST; } return script(); })), del = x.c.deleteWithUndo; await x.edit('2027-02-05'); const card = x.find('s'); x.c.gcsDeleteFor('boss', card, 's'); del(x.c.refOf('boss'), 's', card, 'Task deleted'); x.gone.add('s'); for (let i = 0; i < 3; i++) await x.go();
  assert.deepEqual([acts(x).map(a => a.slice(0, 2)), says(x), x.google.size], [[['create', undefined], ['update', undefined], ['delete', '']], 'The task was deleted, but Google may still be adding its calendar entry. Please look there in a few minutes, and take it out by hand.', 0]);
  x.gone.delete('s'); x.toasts.find(t => t.undo).undo(); await x.settle(); const back = plain(x.writes.at(-1)); assert.deepEqual([back[0], back[2].topic, back[2].gcalOwner, back[2].calendarAskedAt, 'gcalEventId' in back[2], x.waits.length], ['boss_tasks', 'Poster', 'boss', new Date('2026-12-17T10:00:00').toISOString(), false, 0]);
  late(); x.c.gcsPut('boss', 's', x.find('s')); await x.settle(); await x.go(); assert.deepEqual([acts(x).at(-1).slice(0, 2), x.google.size, ids(x)], [['update', ''], 1, ['g1']]);
  /* Its new entry was taken out again with it, and Google will not make another one: the card does not say that it is in the calendar. */
  const z = own(slow((m, script) => m.action === 'create' && z.made ? { ok: false, error: 'busy' } : script())), off = z.c.deleteWithUndo; await z.edit('2027-02-05'); const that = z.find('s'); z.c.gcsDeleteFor('boss', that, 's'); off(z.c.refOf('boss'), 's', that, 'Task deleted'); z.gone.add('s'); await z.go(); await z.go(); assert.deepEqual([acts(z).map(a => a[0]), z.google.size], [['create', 'delete'], 0]); z.gone.delete('s'); z.toasts.find(t => t.undo).undo(); await z.settle(); await z.go(); assert.deepEqual([acts(z).at(-1)[0], z.google.size, Object.keys(plain(z.writes.at(-1)[2])).filter(k => /cal/.test(k)), z.asked.at(-1)[0]], ['create', 0, [], 'Calendar event was NOT created']);
  /* And one that was never asked for sends nothing, not even with Undo. */
  const none = own(form()), it = none.find('s'); none.c.gcsDeleteFor('boss', it, 's'); none.c.deleteWithUndo(none.c.refOf('boss'), 's', it, 'Task deleted'); await none.settle(); assert.deepEqual(none.toasts.map(t => t.text), ['Task deleted']); none.toasts[0].undo(); await none.settle(); assert.deepEqual([none.told, none.toasts.length], [[], 1]); assert.deepEqual(Object.keys(plain(none.writes.at(-1)[2])).filter(k => /cal/.test(k)), []);
});
test('without a connection nothing was sent: that is said, and the next press makes the entry at once', async () => {
  let off = true; const h = own(form((m, script) => off ? { ok: false, lost: false, offline: true, error: 'this device is offline' } : script())); await h.edit('2027-02-05'); assert.deepEqual([acts(h).length, h.asked, written(h).calendarAskedAt], [1, [['This device is offline', 'Nothing was sent to the calendar. Please press the calendar button on the card again when there is a connection.']], undefined]); off = false; assert.deepEqual([await press(h), h.google.size], [[['create', undefined]], 1]);
});
/* Step 144: a card that was finished long ago has its day from its last change. So whoever writes onto it hands it to the stamp, which keeps that day. */
test('the note, the link and the new day of an entry are stamped with the card they are written on', async () => {
  let out = true; const h = own(form((m, script) => { if (out) { if (m.action === 'create') script(); return LOST; } return script(); }), { status: 'done' }), kinds = []; h.c.stampEdit = card => { kinds.push(card && card.status); return {}; };
  await press(h); assert.deepEqual(kinds.splice(0), ['done'], 'the note'); out = false; await press(h); assert.deepEqual(kinds.splice(0), ['done'], 'the link'); await press(h); assert.deepEqual(kinds.splice(0), ['done'], 'the entry as it is now');
  h.share('t', 'done', ['boss'], { topic: 'Poster', dueDate: '2027-02-01', ...linked, createdBy: 'x' }); h.google.set('g0', { card: 't' }); h.c.meEmail = () => 'admin@example.test'; h.c.deleteWithUndo(h.c.eventTasksRef, 't', h.find('t'), 'Task deleted'); await h.settle(); assert.deepEqual(kinds, ['done'], 'and one that comes back');
});
test('the copy of a card keeps a category that is not in the menu any more', () => {
  const h = boardPage({ templates: true }), { c } = h; vm.runInContext(between('function setTaskCategory(', 'function designEventName('), c); c.duplicateTask ||= vm.runInContext('(' + between('function duplicateTask(', '\n// TASK RENDERING') + ')', c); h.put('boss', 's', 'pending', { topic: 'Poster', category: 'Home' }); c.duplicateTask('boss', 's'); assert.deepEqual([h.field('m-topic').value, h.field('m-cat').value], ['Poster (copy)', 'Home']);
});
