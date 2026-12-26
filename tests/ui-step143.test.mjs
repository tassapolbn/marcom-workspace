/* Step 143, the check of round 3: what it has found on the way. The app writes no long dash anywhere that somebody reads,
   a name in the banner of a read-only board is shown as plain text, and a card keeps the link to its calendar entry where
   the card itself is kept. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { boardPage } from './board-page.mjs';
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

/* "Save and add to calendar" with the calendar's own code. told: what the calendar was sent. */
const form = (answer = { ok: true, eventId: 'g1', calendar: 'Marcom' }) => {
  const h = boardPage(), { c } = h; h.told = []; vm.runInContext(between('function saveTaskAndCalendar(){', 'function closeModal(){') + between('  function payloadFor(task,taskId,who){', '  /* Called right after a new task') + between('  window.gcsUpdateFor=function(', '  window.gcsDeleteFor=') + between('  window.calOfferForTask=function(who,id,task,opts){', '  window.taskCalendarPayload='), c);
  Object.assign(c, { call: async (w, message) => { h.told.push([w, message.action, message.taskId, message.eventId, message.date]); return answer; }, taskCalendarPayload: t => ({ title: t.topic, date: t.dueDate, startTime: '', endTime: '', location: '', notes: '' }), gcsConfigured: () => true, gcsTargetWs: () => 'boss', evtPeopleGet: () => ['boss', 'dew'], stampEdit: () => ({ lastEditedBy: c.meEmail() }) });
  h.links = () => h.writes.filter(w => 'gcalEventId' in (w[2] || {}) && w[3] === 'merge').map(([list, id, data]) => [list, id, data.gcalEventId, data.gcalOwner, data.lastEditedBy]);
  h.save = async (shared, day = '2027-02-01') => { h.field('m-topic').value = 'Poster'; h.field('m-due').value = day; h.field('m-evt-on').checked = shared; c.saveTaskAndCalendar(); await h.settle(); return h; }; return h;
};
test('a card that is saved into the calendar keeps the link to its entry, a shared one too: with it the entry moves and goes with the card', async () => {
  for (const [shared, list] of [[false, 'boss_tasks'], [true, 'event_tasks']]) {
    const h = form(); h.c.openAdd('boss'); await h.save(shared); const [, id] = h.writes.find(w => w[3] === 'set'); assert.deepEqual([h.told, h.links()], [[['boss', 'create', id, undefined, '2027-02-01']], [[list, id, 'g1', 'boss', 'admin@example.test']]]); assert.ok(h.writes.every(w => w[0] === list), 'nothing is left on another list');
    assert.equal(h.toasts.at(-1).text, 'Added to Marcom'); assert.ok(!h.writes.some(w => '__src' in (w[2] || {})));
  }
});
test('the same when its type is changed in that moment, and once only', async () => {
  for (const own of [true, false]) for (const linked of [false, true]) {
    const h = form(), { c } = h, more = { topic: 'Poster', dueDate: '2027-01-20', ...(linked ? { gcalEventId: 'g0', gcalOwner: 'boss', calendarAddedAt: 'then' } : {}) }; own ? h.put('boss', 's', 'pending', more) : h.share('s', 'pending', ['boss'], more); c.openEdit('boss', 's'); await h.save(own);
    const [list, id] = h.writes[0]; assert.equal(list, own ? 'event_tasks' : 'boss_tasks'); assert.notEqual(id, 's'); assert.deepEqual([h.told, h.links()], [[['boss', linked ? 'update' : 'create', id, linked ? 'g0' : undefined, '2027-02-01']], [[list, id, 'g1', 'boss', 'admin@example.test']]], own + ' ' + linked);
    assert.deepEqual(h.writes.filter(w => w[3] === 'delete').map(w => [w[0], w[1]]), [[own ? 'boss_tasks' : 'event_tasks', 's']]);
    h.told.length = 0; c.openAdd('boss'); h.field('m-topic').value = 'Next'; h.field('m-due').value = '2027-02-02'; h.field('m-evt-on').checked = false; c.saveTask(); await h.settle(); assert.deepEqual(h.told, [], 'the next card is saved without the calendar');
  }
});
test('and a type that could not be changed sends nothing to the calendar', async () => {
  const h = form(); h.put('boss', 's', 'pending', { topic: 'Poster' }); h.c.openEdit('boss', 's'); h.refuse = 'permission-denied'; await h.save(true); assert.deepEqual([h.told, h.writes], [[], []]); assert.match(h.toasts.at(-1).text, /^Could not change the task type/);
});
