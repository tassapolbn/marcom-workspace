/* Step 128: the small moments. What a place says while its list is on its way, when it was refused and
   when there is nothing in it; the bell; the circle of the other theme; the fade of what arrives.
   The app's own code runs here on a small page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { eventPage } from './event-page.mjs';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';
import { overview, html, css, motion, between } from './overview-page.mjs';

const render = readFileSync(new URL('../assets/ui-render.js', import.meta.url), 'utf8');
const summary = readFileSync(new URL('../assets/widget-summary.js', import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 128:')).replace(/\/\*[\s\S]*?\*\//g, '');
const whole = start => between(start, '\n}') + '\n}\n';
const line = start => between(start, '\n') + '\n';
const said = el => el.textContent.replace(/\s+/g, ' ').trim();
const shapes = el => el.querySelectorAll('.gh-box').length;
const people = ['boss', 'dew', 'o', 'junior'];
const every = (value, ...more) => Object.fromEntries([...people.map(w => w + ' tasks'), 'shared', ...more].map(list => [list, value]));

/* ---- What has answered ---- */
function lists() {
  const { document } = miniDom(), heard = [], errors = [], light = {};
  document.body.innerHTML = '<span id="sync-text"></span>'; Object.defineProperty(document.body, 'dataset', { value: light });
  const c = vm.createContext({ document, console: { error: e => errors.push(e) }, Event: class { constructor(type) { this.type = type; } }, dispatchEvent: e => heard.push(e.type), MEMBER_ORDER: people });
  c.window = c;
  vm.runInContext(between('const answers={};', 'function known(') + line('function known(') + between('/* Every list with tasks (of one', 'function linksOf(') + between('function syncSay(', '/* One voice for every failed') + 'globalThis.all=answers;', c);
  /* A list of the database: it answers or refuses when the test says so. */
  const query = () => { const q = { onSnapshot(next, fail) { q.next = next; q.fail = fail; return 'stop'; } }; return q; };
  return { c, heard, errors, query, light: () => [light.sync, document.getElementById('sync-text').textContent] };
}

test('a list keeps what it brings and is drawn then; until it answers nobody knows what is in it', () => {
  const h = lists(), q = h.query(), order = [];
  assert.equal(h.c.listen('dew links', q, s => order.push('keep ' + s), () => order.push('draw')), 'stop', 'it can be stopped');
  assert.ok(!('dew links' in h.c.all)); assert.equal(h.c.known('dew links', 0), '');
  q.next('3 links');
  assert.deepEqual(order, ['keep 3 links', 'draw']); assert.equal(h.c.all['dew links'], true); assert.equal(h.c.known('dew links', 0), '0'); assert.deepEqual(h.heard, ['marcom-answer']);
  q.next('4 links'); assert.deepEqual(order.slice(2), ['keep 4 links', 'draw']);
});

test('a refused list is drawn too, so that its place can say it; what it had sent before stays', () => {
  const h = lists(), never = h.query(), later = h.query(), order = [];
  h.c.listen('boss notes', never, () => order.push('keep'), () => order.push('draw'));
  h.c.listen('events', later, () => order.push('keep'), () => order.push('draw'));
  never.fail(Error('over the limit'));
  assert.deepEqual(order, ['draw']); assert.equal(h.c.all['boss notes'], false); assert.equal(h.c.known('boss notes', 0), '?'); assert.equal(h.errors.length, 1);
  later.next(); later.fail(Error('over the limit'));
  assert.equal(h.c.all.events, true); assert.deepEqual(h.heard.length, 3, 'whoever waits for the lists hears of a refusal as well');
});

test('the light is grey until something answers, green then, and red as long as one list is lost', () => {
  const h = lists(), one = h.query(), two = h.query(), draw = () => h.c.syncOk();
  h.c.listen('shared', one, () => {}, draw); h.c.listen('events', two, () => {}, draw);
  assert.deepEqual(h.light(), [undefined, '']);
  one.next(); assert.equal(h.light()[0], 'ok'); assert.match(h.light()[1], /^Synced \d/);
  two.fail(Error('no')); assert.deepEqual(h.light(), ['error', 'Some data could not be loaded']);
  one.next(); assert.deepEqual(h.light(), ['error', 'Some data could not be loaded'], 'another list that answers does not hide it');
  assert.match(html, /\.sdot\{--light:#9fb0c6;/); assert.match(html, /\[data-sync="ok"\] \.sdot\{--light:#34d399;\}\s*\[data-sync="error"\] \.sdot\{--light:#f87171;\}/);
  assert.doesNotMatch(html, /getElementById\('sdot'\)\.style/);
});

test('a person\'s tasks are here when their own list and the shared one have answered; the team\'s when all have', () => {
  const h = lists(), all = h.c.all, now = who => [h.c.tasksAnswered(who), h.c.tasksRefused(who)];
  all['dew tasks'] = true; assert.deepEqual(now('dew'), [false, false]);
  all.shared = true; assert.deepEqual(now('dew'), [true, false]); assert.deepEqual(now(), [false, false]);
  Object.assign(all, { 'boss tasks': true, 'o tasks': false, 'junior tasks': true });
  assert.deepEqual(now(), [true, true]); assert.deepEqual(now('dew'), [true, false]); assert.deepEqual(now('o'), [true, true]);
  all.shared = false; assert.deepEqual(now('dew'), [true, true], 'a part of them is missing');
});

test('every list the page shows says when it was refused', () => {
  /* What is left to listen on its own: the old "best" workspace that nobody sees, and settings that work silently. */
  const alone = [...html.matchAll(/^.*\.onSnapshot\(.*$/gm)].map(m => m[0].trim()).filter(text => !/^(return query|bestRef|chatRef|dayoffRef|bestLinksRef|bestNotesRef)/.test(text));
  assert.deepEqual(alone.map(text => (text.match(/doc\('(\w+)'\)|collection\('(director_notes|requests)'\)/g) || ['?']).pop()).sort(),
    ["collection('director_notes')", "collection('requests')", "doc('announcements')", "doc('board_share')", "doc('gcalsync')", "doc('lieu')", "doc('photoupload')", "doc('presence')", "doc('sheetsync')", "doc('team')", "doc('theme')"]);
  assert.match(html, /answered\('requests'\);/); assert.match(html, /refused\('requests',e\);\s*renderQueue\('dew'\);renderQueue\('o'\);renderDashCard\(\);/);
  assert.match(html, /answered\('director'\);/); assert.match(html, /refused\('director',e\)/);
  for (const list of ['boss tasks', 'shared', 'boss lieu', 'boss links', 'boss notes', 'boss sick', 'events', 'team', 'assets', 'petty', 'petty start', 'announcements', 'resources', 'hours', 'users', 'brand', 'recurring', 'chat', 'suggestions', 'sop'])
    assert.ok(html.includes("listen('" + list + "',"), list);
  for (const list of ['tasks', 'links', 'notes', 'events', 'sick', 'lieu']) assert.ok(html.includes("listen(k+' " + list + "',DATA[k]."), list); assert.ok(html.includes("listen(w+' calendar',"));
});

/* ---- What stands in a place ---- */
function places(answers) {
  const { document } = miniDom(), toasts = [];
  const c = vm.createContext({ document, answers, MEMBER_ORDER: people, uiToast: text => toasts.push(text), SC: Object.fromEntries(['pending', 'in-progress', 'waiting', 'on-hold', 'done'].map(s => [s, { l: s }])), scColors: () => ['#123456'], evGridHTML: (list, key, tile) => '<div class="ev-grid">' + list.map(tile).join('') + '</div>' });
  vm.runInContext(loading + whole('function skeletonHTML('), c);
  return { c, toasts, box(html) { document.body.innerHTML = html; return document.body; } };
}

test('a place shows shapes while one of its lists is on its way, says when one was refused, and else has its say', () => {
  const at = answers => { const h = places(answers), box = h.box(h.c.whenHere(['a', 'b'], 'links', '<p>No links yet</p>')); return [shapes(box), said(box)]; };
  assert.deepEqual(at({}), [1, '']); assert.deepEqual(at({ a: true }), [1, '']); assert.deepEqual(at({ a: false }), [1, ''], 'the other one may still come');
  assert.deepEqual(at({ a: true, b: false }), [0, 'The links could not be loaded.Try again']); assert.deepEqual(at({ a: true, b: true }), [0, 'No links yet']);
  const h = places({}), box = h.box(h.c.whenHere(['a'], 'links', ''));
  assert.deepEqual(['role', 'aria-label'].map(name => box.children[0].getAttribute(name)), ['img', 'Loading links'], 'said once to a screen reader, not shape by shape');
  assert.equal(h.box(h.c.refusedHTML('The links')).querySelector('button').getAttribute('onclick'), 'location.reload()', 'a refused list answers only after the page is loaded again');
});

test('the shapes of a board stand in its real columns, each with its own name, and hold no number', () => {
  const h = places({}), board = h.box(h.c.skeletonHTML()).children[0];
  assert.equal(board.className, 'gh-box kanban-board'); assert.deepEqual(board.querySelectorAll('.kb-col').map(col => [col.dataset.status, said(col), col.querySelectorAll('.task-card').length, col.classList.contains('kb-col-folded')]),
    [['pending', 'pending', 3, false], ['in-progress', 'in-progress', 2, false], ['waiting', 'waiting', 2, false], ['on-hold', 'on-hold', 1, false], ['done', 'done', 0, true]]);
  assert.ok(!board.querySelector('[data-id]'), 'no card that could be opened, ticked or carried');
  assert.match(html, /querySelector\('\.kanban-board:not\(\.gh-box\)'\)/, 'the shapes are never taken for the board that is changed piece by piece');
});

test('what is saved in one piece can only be changed once it is here', () => {
  for (const [answers, may, words] of [[{}, false, /still loading\. Please try again in a moment/], [{ team: true }, false, /still loading/], [{ team: true, hours: false }, false, /could not be loaded, so nothing can be changed now/], [{ team: true, hours: true }, true, null]]) {
    const h = places(answers); assert.equal(h.c.editable(['team', 'hours'], 'The team settings'), may); assert.equal(h.toasts.length, may ? 0 : 1); if (words) assert.match(h.toasts[0], words);
  }
  /* Each window asks first: with the answer no, nothing else of it runs. */
  const nothing = new Proxy({}, { get(_, key) { throw Error('it went on to ' + String(key)); } });
  for (const [code, call, lists] of [[whole('function openAssets('), 'openAssets()', ['assets']], [whole('function openPcSettings('), 'openPcSettings()', ['petty start']],
    [line('  window.ovOpenResources='), 'ovOpenResources()', ['resources']], [between('  window.openBrandEdit=', "el('brand-edit-modal').classList.add('open'); };") + '};', 'openBrandEdit()', ['brand']]]) {
    const asked = [], c = vm.createContext({ document: nothing, editable(names) { asked.push(...names); return false; } }); c.window = c;
    vm.runInContext(code + call, c); assert.deepEqual(asked, lists, call);
  }
  assert.match(whole('function openSettings('), /if\(admin&&!editable\(\['team','hours'\],/);
  const add = between('window.ovAddAnnouncement=', '  window.ovTogglePin='); assert.ok(add.indexOf("editable(['announcements']") < add.indexOf('saveAnn(') && add.indexOf("editable(['announcements']") > 0);
  assert.ok(add.indexOf("editable(['announcements']") < add.indexOf("ta.value=''"), 'the text stays in its box'); assert.doesNotMatch(html, /annItems=null|annItems\|\|\[\]/);
  assert.match(html, /function canEdit\(\)\{ var c=window\.__cur; return !!\(answers\.sop&&c&&/);
});

/* ---- Boards, links, notes ---- */
function board(answers, tasks = [], filter = 'all') {
  const { document } = miniDom(), drawn = [], went = [];
  document.body.innerHTML = '<div id="boss-list"></div><div id="boss-empty" style="display:none"></div><div id="boss-kb-search-note" class="kb-search-note"></div>';
  const c = vm.createContext({ document, answers, MEMBER_ORDER: people, memberName: () => 'Boss', location: { reload: () => went.push('reload') }, setFilter: (...a) => went.push(a.join(' ')), kbSearchClear: who => went.push('clear ' + who),
    escHtml: x => x, setTimeout() {}, clearTimeout() {}, boardBusy: () => false, kbSearchSync() {}, tcMomentGoOn() {}, kbSearchGet: () => c.search, SC: Object.fromEntries(['pending', 'in-progress', 'waiting', 'on-hold', 'done'].map(s => [s, { l: s }])), scColors: () => ['#fff'],
    kanbanHTML: list => '<div class="kanban-board">' + list.filter(t => filter === 'all' || t.status === filter).map(t => '<div class="task-card" data-id="' + t.id + '"></div>').join('') + '</div>', setBoardHTML(list, html) { drawn.push(html); list.innerHTML = html; }, search: '' });
  c.window = c;
  vm.runInContext(loading + whole('function skeletonHTML(') + 'var __boardTimer={},__boardArgs={};' + between('var KB_NONE=', '\n}') + '\n}\n' + between('function drawBoard(', 'function renderList('), c);
  c.__boardArgs['boss-list'] = { tasks, who: 'boss', emptyId: 'boss-empty', filter };
  const h = { c, document, went, list: document.getElementById('boss-list'), empty: document.getElementById('boss-empty'), draw() { c.drawBoard('boss-list'); return h; }, note: () => document.querySelectorAll('.kb-search-note').filter(el => !el.hidden).map(el => el.children.map(said)) };
  return h.draw();
}

test('a board waits for its own list and the shared one, says when it was refused, and is only empty when it is', () => {
  const task = { id: 'a', status: 'pending' };
  for (const answers of [{}, { 'boss tasks': true }, { shared: true }]) { const h = board(answers, [task]); assert.equal(shapes(h.list), 1); assert.ok(!h.list.querySelector('[data-id]')); assert.equal(h.empty.style.display, 'none'); assert.deepEqual(h.note(), []); }
  let h = board({ 'boss tasks': false, shared: true }); assert.equal(said(h.list), 'Boss’s tasks could not be loaded.Try again'); assert.equal(h.empty.style.display, 'none', 'nobody can say that the board is empty');
  h = board({ 'boss tasks': false, shared: true }, [task]); assert.equal(h.list.querySelectorAll('[data-id]').length, 1); assert.deepEqual(h.note(), [['Some of the tasks could not be loaded', 'Try again']]);
  h.document.querySelector('.kb-search-reset').onclick(); assert.deepEqual(h.went, ['reload']);
  h = board({ 'boss tasks': true, shared: true }); assert.equal(h.empty.style.display, ''); assert.equal(h.list.innerHTML, ''); assert.deepEqual(h.note(), []);
});

test('a filter that finds nothing says so and leads back to the whole board; a search does as before', () => {
  const all = { 'boss tasks': true, shared: true }, task = { id: 'a', status: 'pending' };
  let h = board(all, [task], 'waiting'); assert.deepEqual(h.note(), [], 'a status without words of its own');
  h = board(all, [task], 'canceled'); assert.deepEqual(h.note(), [['No canceled tasks', 'Show all tasks']]); h.document.querySelector('.kb-search-reset').onclick(); assert.deepEqual(h.went, ['boss all']);
  h = board(all, [task], 'pending'); assert.deepEqual(h.note(), []);
  h.c.search = 'fair'; h.draw(); assert.deepEqual(h.note(), [['1 task matches', 'Clear search']]); h.document.querySelector('.kb-search-reset').onclick(); assert.deepEqual(h.went, ['clear boss']);
});

function shelf(answers, { links = [], notes = [] } = {}) {
  const { document } = miniDom();
  document.body.innerHTML = ['links', 'notes'].map(kind => '<div id="dew-' + kind + '-grid"></div><div id="dew-' + kind + '-empty" class="empty-state"></div>').join('') + '<input id="dew-notes-search">';
  const search = document.getElementById('dew-notes-search'); search.value = '';
  const c = vm.createContext({ document, answers, MEMBER_ORDER: people, sortedLinks: x => x, linksOf: () => links, notesOf: () => notes, renderPinned() {}, renderLinksHub() {}, escHtml: x => String(x), safeUrl: x => x, fmtDate: x => x });
  vm.runInContext(loading + between('function renderLinks(who){', '// NOTES') + between('/* A list of links or notes with nothing in it', '// SICK LEAVE'), c);
  const h = { c, document, search, draw() { c.renderLinks('dew'); c.renderNotes('dew'); return h; }, at: kind => { const grid = document.getElementById('dew-' + kind + '-grid'); return [shapes(grid), said(grid), document.getElementById('dew-' + kind + '-empty').style.display !== 'none']; } };
  return h.draw();
}

test('links and notes: shapes first, the words of an empty list only when it is empty, a search that finds nothing can be cleared', () => {
  const both = h => ['links', 'notes'].map(h.at);
  assert.deepEqual(both(shelf({})), [[1, '', false], [1, '', false]]);
  assert.deepEqual(both(shelf({ 'dew links': false, 'dew notes': false })), [[0, 'This list could not be loaded.Try again', false], [0, 'This list could not be loaded.Try again', false]]);
  const all = { 'dew links': true, 'dew notes': true }; assert.deepEqual(both(shelf(all)), [[0, '', true], [0, '', true]]);
  const h = shelf(all, { links: [{ id: 'l', title: 'Drive', url: 'https://example.com' }], notes: [{ id: 'n', title: 'Printer', content: 'Call' }] });
  assert.match(h.at('links')[1], /Drive/); assert.ok(!h.at('links')[2]);
  h.search.value = 'zebra'; h.draw(); assert.deepEqual(h.at('notes'), [0, 'No notes matchClear search', false]);
  h.c.notesSearchClear('dew'); assert.match(h.at('notes')[1], /Printer/); assert.ok(h.document.activeElement === h.search); assert.equal(h.search.value, '');
  assert.match(html, /MEMBER_ORDER\.forEach\(w=>\{renderLinks\(w\);renderNotes\(w\);\}\);/, 'the shapes stand there before the first answer');
});

test('an empty board, list of links or list of notes says what it is for, with one button', () => {
  const { document } = miniDom(); document.body.innerHTML = people.map(w => ['', '-links', '-notes'].map(kind => '<div id="' + w + kind + '-empty"></div>').join('')).join('');
  const c = vm.createContext({ document, answers: {}, MEMBER_ORDER: people, members: () => people }); vm.runInContext(loading + line('function putHTML(') + between('  function upgradeEmpties(){', '\n  }') + '\n  }\nupgradeEmpties();', c);
  for (const w of people) assert.deepEqual(['', '-links', '-notes'].map(kind => { const el = document.getElementById(w + kind + '-empty'); return [el.querySelectorAll('button').map(b => b.getAttribute('onclick')).join(), el.querySelector('p').textContent.length > 40]; }), [["openAdd('" + w + "')", true], ["openLink('" + w + "')", true], ["openNote('" + w + "')", true]]);
});

/* ---- Header, Today ---- */
test('the numbers beside a name are shapes until both lists are here, and a question mark when one is lost', () => {
  const at = answers => {
    const { document } = miniDom();
    document.body.innerHTML = '<b id="dew-s-total">4</b><b id="dew-s-soon">2</b><b id="dew-s-done">6</b><div id="panel-dew"><div class="member-head"><span class="wrap"><svg class="mh-ring"></svg></span>' + ['active', 'soon', 'done'].map(n => '<button class="mh-stat mh-stat-' + n + '"><b></b></button>').join('') + '</div></div>';
    const c = vm.createContext({ document, answers, MEMBER_ORDER: people, putText(el, text) { if (el.textContent !== text) el.textContent = text; } }); c.window = c;
    vm.runInContext(loading + between('  window.headCounts=function(w){', '\n  };') + '\n  };headCounts("dew")', c);
    const ring = document.querySelector('.mh-ring'); return [document.querySelectorAll('.mh-stat b').map(b => b.textContent).join(' '), String(ring.style['--done']), ring.getAttribute('aria-label')];
  };
  assert.deepEqual(at({}), ['  ', '0', '']); assert.deepEqual(at({ 'dew tasks': true }), ['  ', '0', '']); assert.deepEqual(at({ 'dew tasks': true, shared: true }), ['4 2 6', '0.6', '6 of 10 tasks done']);
  assert.deepEqual(at({ 'dew tasks': false, shared: true }), ['? ? ?', '0', '']); assert.deepEqual(at({ 'dew tasks': true, shared: false }), ['? ? ?', '0', ''], 'a part of the number is not the number');
  assert.doesNotMatch(between("var STAT_CHIPS='", "</button>';"), /<b>0<\/b>/);
});

function today(answers, tasks = [], hour = 11) {
  const { document } = miniDom(), clock = '2026-12-25T' + hour + ':30:00';
  class Clock extends Date { constructor(...given) { super(...(given.length ? given : [clock])); } }
  const c = vm.createContext({ document, answers, MEMBER_ORDER: people, Date: Clock, tdy: () => '2026-12-25', tmr: () => '2026-12-26', evs: () => [], esc: x => String(x), nm: () => 'Dew', isOwn: () => false, taskNewCount: () => 0, roleFocus: () => null, fmtNear: d => d.slice(5), tasksOf: () => tasks }); c.window = c;
  vm.runInContext(loading + between('  function myDayTasks(', '  function renderMyDay('), c); document.body.innerHTML = c.myDayHTML('dew'); return document.body;
}
const due = (dueDate, more) => ({ id: 't' + dueDate.slice(-2), topic: 'Task ' + dueDate.slice(-2), status: 'pending', dueDate, ...more }), here = every(true);

test('Today: shapes, then the work; "All clear" only when it is, with the next task beside it', () => {
  let box = today({}, [due('2026-12-25')]); assert.equal(shapes(box), 2); assert.equal(said(box), "Dew's day");
  box = today(here, []); assert.equal(said(box.querySelector('.myday-list')), 'All clear for now. A good moment to plan ahead.');
  box = today(here, [due('2027-01-09'), due('2026-12-29'), due('2026-12-28', { status: 'done' })]); assert.equal(said(box.querySelector('.myday-list')), 'All clear for now. Next is:Task 2912-29'); assert.equal(box.querySelector('.myday-row.next').getAttribute('onclick'), "openEdit('dew','t29')");
  box = today(here, [due('2026-12-25')]); assert.ok(!box.querySelector('.myday-clear')); assert.match(said(box), /Nothing overdue/);
  assert.match(said(today(here, [], 18)), /Tomorrow is clear so far/); assert.doesNotMatch(said(today({}, [], 18)), /Tomorrow/);
});

test('Today says it when a part of the tasks was refused, and never "clear" or "nothing" then', () => {
  for (const answers of [{ ...every(true), 'dew tasks': false }, { ...every(true), shared: false }]) {
    assert.equal(said(today(answers).querySelector('.myday-list')), 'The tasks could not be loaded.Try again');
    const some = today(answers, [due('2026-12-25')], 18); assert.equal(some.querySelectorAll('.gh-no').length, 1); assert.match(said(some), /Some of the tasks could not be loaded.*OverdueNot loadedDue todayTask 25/); assert.doesNotMatch(said(some), /clear|Nothing/);
    assert.match(said(today(answers, [due('2026-12-30')])), /Some of the tasks could not be loaded\.Try againTask 30/);
  }
});

/* ---- Overview ---- */
test('the Overview while the tasks are on their way: days without numbers, no count, no "nothing"', () => {
  const h = overview({ own: { boss: [{ due: 0 }] }, answers: { ...every(true), 'o tasks': undefined } });
  delete h.c.answers['o tasks']; h.draw();
  assert.deepEqual(h.strip().map(day => day[1]), ['', '25', '26', '27', '28', '29', '30', '31']); assert.equal(h.text(h.one('#ov-week-sum')), ''); assert.equal(h.rows().length, 4); assert.ok(!h.one('#ov-deadlines [data-key]'));
  assert.equal(shapes(h.one('#ov-deadlines')), 1); assert.deepEqual(h.all('.tm-open').map(h.text), ['', '', '', '']); assert.match(h.day(1).getAttribute('aria-label'), /: loading$/); assert.match(h.tile('dew').getAttribute('aria-label') || h.tile('dew').outerHTML, /loading/);
  h.c.answers['o tasks'] = true; h.draw(); assert.equal(shapes(h.document.body), 0); assert.equal(h.text(h.one('#ov-week-sum')), '1 open task'); assert.equal(h.text(h.tile('dew').querySelector('.tm-open')), 'Nothing open');
});

test('the Overview when one person\'s tasks were refused: it says so, shows the others, and counts nothing it cannot know', () => {
  const answers = { ...every(true), 'o tasks': false }; let h = overview({ answers, own: { boss: [{ due: 1 }] } });
  assert.match(h.text(h.one('#ov-deadlines')), /^Some of the tasks could not be loaded\.Try again/); assert.equal(h.text(h.one('#ov-week-sum')), 'Open tasks'); assert.equal(h.strip()[0][1], '?'); assert.equal(h.strip()[2][2], 'boss 1');
  assert.deepEqual(h.all('.tm-open').map(h.text), ['1 open', 'Nothing open', 'Not loaded', 'Nothing open']); assert.match(h.day(3).getAttribute('aria-label'), /not loaded$/);
  h = overview({ answers: every(false) }); assert.equal(h.text(h.one('#ov-deadlines')), 'The tasks could not be loaded.Try again'); assert.deepEqual(h.all('.tm-open').map(h.text), Array(4).fill('Not loaded'));
});

test('a day with nothing in it leads to the next day that has something; an empty team can begin', () => {
  const go = own => { const h = overview({ own }); if (!h.one('.ov-empty-sm')) h.press(h.day(1)); return [h.text(h.one('.ov-empty-sm')), h]; }; /* it opens on the next day with work; today is pressed */
  let [words, h] = go({ dew: [{ due: 3 }, { due: 3 }, { due: 5 }] }); assert.equal(words, 'Nothing is due today.Next: Monday, 2 tasks'); h.press(h.one('.ov-next')); assert.equal(h.open(), 4); assert.equal(h.rows().length, 2);
  assert.equal(go({ o: [{ due: 1 }] })[0], 'Nothing is due today.Next: tomorrow, 1 task');
  [words, h] = go({ o: [{ due: 40 }, { due: 40 }, { due: 60 }] }); assert.equal(words, 'Nothing is due today.Next: 3 Feb, 2 tasks'); h.press(h.one('.ov-next')); assert.equal(h.all('.ov-dl-grp').length, 1); assert.equal(h.rows().length, 3);
  assert.equal(go({ o: [{}] })[0], 'Nothing is due today.', 'work without a date is no day to go to');
  h = overview({ who: { role: 'admin' } }); assert.equal(h.text(h.one('.ov-empty-sm')), 'No open tasks.Add a task'); h.press(h.one('.ov-next')); assert.deepEqual(h.opened.map(String), ['add,boss']);
  h = overview({ who: { role: 'member', workspace: 'dew' } }); h.press(h.one('.ov-next')); assert.deepEqual(h.opened.map(String), ['add,dew']);
  h = overview({ who: { role: 'viewer' } }); assert.ok(!h.one('.ov-next'), 'nobody is sent to a board that is not theirs');
});

/* ---- Events ---- */
test('events: tiles of the right size while they are on their way, a word when refused, a first step when there are none', () => {
  const at = (answers, loaded) => { const h = eventPage({ loaded, answers }); h.c.evwsBack('boss'); return [h.hub('boss'), h.document.getElementById('ov-countdown'), h.page('boss')]; };
  const [hub, over, page] = at({ ...every(true) }, false);
  assert.deepEqual([hub, over].map(box => [shapes(box), box.querySelectorAll('.ev-chip').length, said(box)]), [[1, 5, ''], [1, 5, '']]); assert.ok(!hub.querySelector('.ev-chip[onclick]')); assert.equal(shapes(page), 1); assert.equal(page.querySelector('.evc-count').textContent, '', 'no number yet');
  const no = at({ ...every(true), events: false }, false); for (const box of no) { assert.equal(shapes(box), 0); assert.match(said(box), /The events could not be loaded\.Try again/); }
  const none = at({ ...every(true), events: true }, true); assert.match(said(none[0]), /No events yet.*Add an event/); assert.match(said(none[2]), /No events yet.*Add an event/); assert.equal(none[2].querySelector('.evc-count').textContent, '0');
  assert.equal(none[0].querySelector('.empty-state button').getAttribute('onclick'), 'openEventModal(null,"boss")');
});

/* ---- The bell ---- */
function bell({ answers = {}, who = { role: 'admin' }, seen, reduced = false, tasks = {} } = {}) {
  const { document } = miniDom({ layout: () => ({ left: 0, top: 0, width: 20, height: 20 }) }), timers = [], heard = {}, saved = { ...(seen ? { uxp_bell_seen: JSON.stringify(seen) } : {}) };
  document.body.innerHTML = '<button id="uxp-bell"><i class="ti ti-bell"></i><span id="uxp-bell-badge"></span></button>'; document.documentElement = document.body;
  class Clock extends Date { constructor(...given) { super(...(given.length ? given : ['2026-12-25T11:30:00'])); } }
  const c = vm.createContext({ document, answers, Date: Clock, MEMBER_ORDER: people, __cur: who, __rcCounts: {}, innerHeight: 800, matchMedia: () => ({ matches: reduced }), localStorage: { getItem: k => saved[k] ?? null, setItem(k, v) { saved[k] = v; } }, setTimeout(fn, ms) { timers.push([fn, ms]); return timers.length; },
    tasksOf: w => tasks[w] || [], tabLabel: w => ({ boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' })[w], fmtDate: d => d, escHtml: x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;'), putText(el, text) { if (el.textContent !== text) el.textContent = text; } });
  c.window = c; c.addEventListener = (type, fn) => { heard[type] = fn; };
  const code = between('<script id="uxp-script2">', '  function handleOverlayEscape(').replace('<script id="uxp-script2">', '').replace(/document\.addEventListener\('mousedown'[\s\S]*?\n {2}\}\);/, '');
  vm.runInContext(loading + render + motion + code + '\nglobalThis.badge=badge;globalThis.badgeSoon=badgeSoon;})();', c);
  const icon = document.querySelector('#uxp-bell i'), h = { c, document, tasks, saved, timers, icon, swings: () => icon.animations.length, number: () => document.getElementById('uxp-bell-badge').textContent, kept: () => JSON.parse(saved.uxp_bell_seen || 'null'),
    draw() { c.badge(); return h; }, panel: () => document.getElementById('uxp-bell-panel') };
  return h;
}
const all = every(true, 'requests', 'director'), late = (id, dueDate = '2026-12-20') => ({ id, topic: 'Task ' + id, status: 'pending', dueDate });

test('the bell swings once for what is new on it, never when it is drawn again or something goes away', () => {
  const h = bell({ answers: all, tasks: { dew: [late('a')] } }).draw();
  assert.equal(h.swings(), 0, 'on the very first visit there is nothing to compare with'); assert.deepEqual(h.kept(), ['late dew a']); assert.equal(h.number(), '1');
  h.draw(); assert.equal(h.swings(), 0); h.tasks.dew.push(late('b', '2026-12-25')); h.draw(); assert.equal(h.swings(), 1); assert.equal(h.number(), '2'); h.draw(); assert.equal(h.swings(), 1);
  h.tasks.dew.push(late('c', '2027-01-20')); h.draw(); assert.equal(h.swings(), 1, 'work for later does not hang on it');
  h.tasks.dew.splice(0, 1); h.draw(); assert.equal(h.swings(), 1); assert.deepEqual(h.kept(), ['today dew b']);
  h.c.__rcCounts = { unreadList: [{ id: 'r1', ev: 'Fair', ws: 'dew' }], waitingList: [] }; h.draw(); assert.equal(h.swings(), 2); h.c.__rcCounts = { unreadList: [], waitingList: [{ id: 'r1', ev: 'Fair', ws: 'dew', st: 'Waiting' }] }; h.draw(); assert.equal(h.swings(), 3, 'a request that now waits for an answer is something new');
  const [swing] = h.icon.animations; assert.deepEqual([swing.frames.transform[0], swing.frames.transform.at(-1), swing.options.duration], ['rotate(0deg)', 'rotate(0deg)', 600]);
});

test('on the next visit it swings for what came meanwhile, but not before every list has answered', () => {
  const some = { ...all }; delete some['o tasks']; const tasks = { dew: [late('a'), late('b')] };
  const h = bell({ answers: some, seen: ['late dew a'], tasks }).draw(); assert.equal(h.swings(), 0); assert.deepEqual(h.kept(), ['late dew a']); assert.equal(h.number(), '2', 'its number does not wait');
  h.c.answers['o tasks'] = true; h.draw(); assert.equal(h.swings(), 1); assert.deepEqual(h.kept(), ['late dew a', 'late dew b']);
  assert.equal(bell({ answers: all, seen: ['late dew a', 'late dew b'], tasks }).draw().swings(), 0);
  const own = bell({ answers: { 'dew tasks': true, shared: true, requests: true, director: true }, who: { role: 'member', workspace: 'dew' }, seen: [], tasks: { ...tasks, o: [late('z')] } }).draw(); assert.equal(own.swings(), 0, 'a card on any board may wait for a member (step 133)');
  Object.assign(own.c.answers, all); own.draw(); assert.equal(own.swings(), 1); assert.equal(own.number(), '2', 'the late work of others is not theirs');
});

test('a swing nobody could see waits; with less motion there is none', () => {
  const h = bell({ answers: all, seen: [], tasks: { dew: [late('a')] } }); h.document.visibilityState = 'hidden'; h.draw(); assert.equal(h.swings(), 0); assert.deepEqual(h.kept(), []); h.document.visibilityState = 'visible'; h.draw(); assert.equal(h.swings(), 1);
  const calm = bell({ answers: all, seen: [], reduced: true, tasks: { dew: [late('a')] } }).draw(); assert.equal(calm.swings(), 0); assert.equal(calm.number(), '1');
});

test('the list of the bell: shapes, "All clear" only when it is, a word for a lost list, and it counts what it does not show', () => {
  const open = o => { const h = bell(o); h.c.uxpBellToggle(); return h; };
  const { requests, ...waiting } = all; let h = open({ answers: waiting }); assert.equal(shapes(h.panel()), 1); assert.equal(said(h.panel()), '');
  assert.match(said(open({ answers: all }).panel()), /^All clear/); assert.equal(said(open({ answers: { ...all, 'o tasks': false } }).panel()), 'Some of the lists could not be loaded.Try again');
  const many = Array.from({ length: 9 }, (_, i) => late('n' + i)); h = open({ answers: { ...all, 'o tasks': false }, tasks: { dew: many } }); assert.match(said(h.panel()), /^Some of the lists could not be loaded/); assert.equal(h.panel().querySelectorAll('.uxp-nt').length, 6); assert.equal(said(h.panel().querySelector('.uxp-nt-more')), 'Show 3 more');
  h.tasks.dew.length = 5; h.draw(); assert.equal(h.panel().querySelectorAll('.uxp-nt').length, 5, 'the open list follows'); assert.ok(!h.panel().querySelector('.uxp-nt-more')); assert.equal(h.document.getElementById('uxp-bell').getAttribute('aria-label'), 'Notifications, 5');
  assert.match(html, /unreadList:__un\.map\(__mini\),\s*waitingList:__wa\.map\(__mini\)/, 'all requests, not only the first six');
});

test('a press on "Show 3 more" shows the rest of that group, with the keyboard on the first row that has come; closed, the bell is folded again (step 170)', () => {
  const h = bell({ answers: all, tasks: { dew: Array.from({ length: 9 }, (_, i) => late('n' + i)), o: Array.from({ length: 8 }, (_, i) => late('t' + i, '2026-12-25')) } }); h.c.uxpBellToggle();
  const rows = () => h.panel().querySelectorAll('.uxp-nt').map(el => said(el.querySelector('.uxp-nt-t'))), more = () => h.panel().querySelectorAll('.uxp-nt-more'), press = el => vm.runInContext('(function(event){' + el.getAttribute('onclick') + '})', h.c).call(el, {});
  assert.deepEqual(more().map(said), ['Show 3 more', 'Show 2 more']); assert.ok(more().every(el => el.localName === 'button')); press(more()[0]);
  assert.equal(rows().length, 15); assert.deepEqual(rows().slice(0, 9), Array.from({ length: 9 }, (_, i) => 'Task n' + i)); assert.deepEqual(more().map(said), ['Show 2 more'], 'the other group stays as it is'); assert.ok(h.document.activeElement === h.panel().querySelectorAll('.uxp-nt')[6]);
  h.draw(); assert.equal(rows().length, 15, 'drawn again it stays open'); press(more()[0]); assert.equal(rows().length, 17); assert.ok(h.document.activeElement === h.panel().querySelectorAll('.uxp-nt')[15]); assert.equal(more().length, 0);
  h.c.uxpBellToggle(true); h.c.uxpBellToggle(); assert.deepEqual([rows().length, more().map(said)], [12, ['Show 3 more', 'Show 2 more']]);
});

test('a request whose card stands on no board is all there on the bell, and only its own button can be pressed (step 170)', () => {
  const h = bell({ answers: all }), wish = i => ({ k: 'd' + i, g: 'Director requests', cls: 'warn', ic: 'ti-user-star', t: 'Request ' + i, s: 'Poster', go: 'dew', ...(i > 4 ? { html: '<div class="dirq-note">Before Friday</div><button type="button" class="dirq-ok">Mark as handled</button>' } : { id: 'x' + i }) });
  h.c.dirqItems = () => Array.from({ length: 8 }, (_, i) => wish(i)); h.c.uxpBellToggle(); const row = i => h.panel().querySelectorAll('.uxp-nt')[i];
  assert.deepEqual([row(4), row(5)].map(el => [el.localName, el.getAttribute('onclick')]), [['button', "uxpBellGo('dew','x4')"], ['div', null]]); assert.equal(said(row(5)), 'Request 5PosterBefore FridayMark as handled');
  const more = h.panel().querySelector('.uxp-nt-more'); vm.runInContext('(function(event){' + more.getAttribute('onclick') + '})', h.c).call(more, {}); assert.ok(h.document.activeElement === row(6).querySelector('.dirq-ok'), 'the keyboard finds the button in it');
  assert.match(css, /\ndiv\.uxp-nt\{cursor:default;/);
});

test('twenty lists that answer one after the other make it count once', () => {
  const h = bell({ answers: all, tasks: { dew: [late('a')] } }); for (let i = 0; i < 20; i++) h.c.badgeSoon(); assert.deepEqual(h.timers.map(t => t[1]), [300]); h.timers[0][0](); assert.equal(h.number(), '1'); h.c.badgeSoon(); assert.equal(h.timers.length, 2);
  assert.match(html, /window\.addEventListener\('marcom-answer',badgeSoon\);/);
});

/* ---- Motion: the circle, the fade of what arrives ---- */
function stage({ reduced = false, can = true, layout = () => ({ left: 0, top: 0, width: 100, height: 40 }) } = {}) {
  const dom = miniDom({ layout }), { document } = dom, order = [], frames = []; let watch;
  document.body.innerHTML = '<div class="tab-panel active"><div id="list"></div><button id="more"></button></div><div class="tab-panel" id="away"><div id="other"></div></div>'; const page = document.createElement('html'); document.documentElement = page; page.getBoundingClientRect = () => { order.push('looks ' + page.className); return {}; };
  if (can) document.startViewTransition = change => { order.push('picture'); change(); return { ready: { then(fn) { fn(); return { catch() {} }; } } }; };
  const c = vm.createContext({ document, innerWidth: 1000, innerHeight: 600, matchMedia: () => ({ matches: reduced }), requestAnimationFrame: fn => frames.push(fn), MutationObserver: class { constructor(fn) { watch = fn; } observe(el, what) { order.push(['watch', el === document.body, what]); } } }); c.window = c;
  vm.runInContext(motion, c); const watched = order.pop();
  return { c, dom, document, page, order, frames, watched, id: name => document.getElementById(name),
    /* As in a browser: whoever changes a list, the observer hears what went and what came. */
    put(box, html) { const removedNodes = [...box.childNodes]; box.innerHTML = html; const addedNodes = [...box.childNodes]; watch([{ target: box, removedNodes, addedNodes }]); },
    frame() { frames.splice(0).forEach(fn => fn()); } };
}

test('the other theme opens as a circle out of what was pressed, to beyond the farthest corner', () => {
  const h = stage({ layout: el => el.id === 'more' ? { left: 880, top: 20, width: 40, height: 40 } : { left: 0, top: 0, width: 1000, height: 600 } });
  h.c.MarcomMotion.iris(() => h.order.push('change'), h.id('more'));
  assert.deepEqual(h.order, ['picture', 'change', 'looks m-iris']); assert.equal(h.page.className, '', 'colours may fade again afterwards');
  const [circle] = h.page.animations, [from, to] = circle.frames.clipPath; assert.equal(from, 'circle(0px at 900px 40px)'); assert.ok(parseFloat(to.slice(7)) > Math.hypot(900, 560)); assert.match(to, /at 900px 40px\)$/);
  assert.deepEqual(circle.options, { duration: 600, easing: 'cubic-bezier(.4,0,1,1)', pseudoElement: '::view-transition-new(root)' });
  assert.match(block, /::view-transition-old\(root\),::view-transition-new\(root\)\{animation:none;mix-blend-mode:normal;\}/); assert.match(block, /\.m-iris,\.m-iris \*,\.m-iris ::before,\.m-iris ::after\{transition:none!important;\}/);
});

test('with less motion, or where the browser cannot do it, the theme simply changes', () => {
  for (const o of [{ reduced: true }, { can: false }]) { const h = stage(o); h.c.MarcomMotion.iris(() => h.order.push('change'), h.id('more')); assert.deepEqual(h.order, ['change']); assert.equal(h.page.animations.length, 0); }
});

test('the theme button passes itself on; from the search box the circle waits until that has left', () => {
  const { document } = miniDom(), calls = [], saved = {}; document.body.innerHTML = '<div id="html-root" class="dark"></div><i id="dm-icon"></i><button id="hdr-more"></button><button id="item"></button>';
  const c = vm.createContext({ document, localStorage: { setItem(k, v) { saved[k] = v; } }, tabsStale: () => calls.push('stale'), uxpMoreToggle: shut => calls.push('menu ' + shut), MarcomMotion: { iris(change, from) { calls.push('from ' + from.id); change(); } } }); c.window = c;
  vm.runInContext(whole('function toggleDark('), c); c.toggleDark(document.getElementById('item'));
  assert.deepEqual(calls, ['from item', 'stale', 'menu true']); assert.deepEqual(saved, { bb_dark: '0' }); assert.equal(document.getElementById('dm-icon').className, 'ti ti-moon'); c.toggleDark(); assert.equal(calls[3], 'from hdr-more'); assert.deepEqual(saved, { bb_dark: '1' });
  assert.match(html, /role="menuitem" onclick="toggleDark\(this\)"/); assert.match(html, /run:\(\)=>\{closeCmdk\(\);setTimeout\(\(\)=>toggleDark\(\),180\);\}/);
});

test('what arrives takes the place of its shapes and fades in once; what stood beside them stays still', () => {
  const h = stage(), list = h.id('list'); assert.deepEqual(JSON.parse(JSON.stringify(h.watched)), ['watch', true, { childList: true, subtree: true }]);
  h.put(list, '<h3>Links</h3><div class="gh-box"></div>'); h.frame(); assert.ok(list.children.every(el => !el.animations.length), 'the shapes themselves are drawn by the style sheet');
  h.put(list, '<h3>Links</h3><p>One</p><p>Two</p>'); assert.ok(!list.children[1].animations.length, 'not yet: the page is asked once before the next picture'); h.frame();
  assert.deepEqual(list.children.map(el => el.animations.map(a => [a.frames, a.options.duration])), [[], [[[{ opacity: 0, offset: 0 }], 240]], [[[{ opacity: 0, offset: 0 }], 240]]]);
  h.put(list, '<h3>Links</h3><p>Three</p>'); h.frame(); assert.ok(list.children.every(el => !el.animations.length), 'a later change is no arrival');
});

test('lists that arrive in the same moment are looked at together, and one drawn twice fades in as it stands last', () => {
  const looks = []; const h = stage({ layout: el => { looks.push(el.id); return { left: 0, top: 0, width: 100, height: 40 }; } }), list = h.id('list'), other = h.id('other');
  h.put(list, '<div class="gh-box"></div>'); h.put(other, '<div class="gh-box"></div>'); looks.length = 0;
  h.put(list, '<p>One</p>'); h.put(other, '<p>Far</p>'); const first = list.children[0]; h.put(list, '<p>One</p><p>Two</p>');
  assert.equal(h.frames.length, 1); assert.deepEqual(looks, [], 'nothing is measured while the lists come in'); h.frame();
  assert.deepEqual(list.children.map(el => el.animations.length), [1, 1]); assert.equal(first.animations.length, 0); assert.equal(other.children[0].animations.length, 0, 'a tab nobody sees'); assert.deepEqual(looks, ['list'], 'one look at the page');
  h.put(list, '<div class="gh-box"></div>'); h.put(list, '<p>Again</p>'); h.frame(); assert.equal(list.children[0].animations.length, 1);
  const calm = stage({ reduced: true }); calm.put(calm.id('list'), '<div class="gh-box"></div>'); calm.put(calm.id('list'), '<p>One</p>'); calm.frame(); assert.equal(calm.id('list').children[0].animations.length, 0);
});

test('a row of shapes is not asked how far it was pushed along; a real row stays where it was', () => {
  const { document } = miniDom(), c = vm.createContext({ document }); c.window = c; vm.runInContext(render, c); document.body.innerHTML = '<div id="hub"></div>'; const hub = document.getElementById('hub');
  c.MarcomUI.setHTML(hub, '<div class="gh-box"><div data-keep="boss"></div></div>'); Object.defineProperty(hub.querySelector('[data-keep]'), 'scrollLeft', { get() { throw Error('asked'); } });
  c.MarcomUI.setHTML(hub, '<div data-keep="boss"><b>1</b></div>'); hub.querySelector('[data-keep]').scrollLeft = 120; c.MarcomUI.setHTML(hub, '<div data-keep="boss"><b>2</b></div>'); assert.equal(hub.querySelector('[data-keep]').scrollLeft, 120);
});

/* ---- Side widgets ---- */
test('petty cash, sick leave and days in lieu show no amount that is not known', () => {
  const at = answers => { const { document } = miniDom(); document.body.innerHTML = '<div id="pc-body"></div>'; const c = vm.createContext({ document, answers, MEMBER_ORDER: people, pettyMeta: { startingBalance: 10000 }, pettyExpenses: [], escHtml: x => x, fmtDate: x => x, safeUrl: x => x }); vm.runInContext(loading + line('function fmtTHB(') + whole('function renderPettyCash('), c); c.renderPettyCash(); return said(document.getElementById('pc-body')); };
  for (const answers of [{}, { petty: true }, { 'petty start': true }]) assert.equal(at(answers), 'Remaining Balance'); assert.equal(at({ petty: true, 'petty start': false }), 'Petty cash could not be loaded.Try again'); assert.match(at({ petty: true, 'petty start': true }), /^Remaining Balance10,000 THB/);
  assert.match(html, /cnt\.textContent=known\(who\+' sick',list\.length\)/); assert.match(html, /if\(!answers\[who\+' lieu'\]\)\{/); assert.match(html, /id="boss-sick-count"><\/div>/);
  assert.match(summary, /tasksAnswered\(memberOf\(widget\)\)/); assert.match(summary, /'Asset Library': function\(w\)\{ var n = count\(w, '\.asset-open'\)/, 'only links that are set are counted');
});

test('a widget without content asks its own list before it says "none"', () => {
  for (const [words, lists] of [['No watermark dates yet', "['o tasks','shared']"], ['Nothing awaiting review', "['dew tasks','shared']"], ['No revisions in progress', "['dew tasks','shared']"], ['No calendar connected yet', "[who+' calendar']"], ['No calendar connected.', "[who+' calendar']"], ['No pinned notes yet', "MEMBER_ORDER.map(w=>w+' notes')"], ['No users yet', "['users']"],
    ['No templates yet', "['recurring']"], ['No messages yet.<br>', "['chat']"], ['No requests yet', "['suggestions']"], ['No links shared yet', "['assets']"]]) {
    const at = html.indexOf(words), from = html.lastIndexOf('whenHere(', at); assert.ok(at > 0 && from > 0 && at - from < 330, words); assert.ok(html.slice(from + 9).startsWith(lists), words + ': ' + html.slice(from, from + 60));
  }
});

/* ---- What a person typed is only text ---- */
test('a title or a category is always shown as text: in the little calendar, in the lists and on the card', () => {
  const nasty = '<img src="x" onerror="alert(1)">', { document } = miniDom();
  document.body.innerHTML = '<div id="dew-cal-detail"><b id="dew-cal-detail-title"></b><div id="dew-cal-detail-list"></div></div>';
  const c = vm.createContext({ document, DAYS: ['Sunday', 'Monday'], selDate: { dew: '2026-12-28' }, tasksOf: () => [{ topic: nasty, status: 'done', dueDate: '2026-12-28' }, { title: nasty, dueDate: '2026-12-28' }], sickOf: () => [], isSoon: () => false, daysUntil: () => 3, fmtDate: d => d });
  vm.runInContext(line('function escHtml(') + whole('function showCalDetail(') + 'showCalDetail("dew","2026-12-28")', c);
  const list = document.getElementById('dew-cal-detail-list'); assert.equal(list.querySelectorAll('img').length, 0); assert.deepEqual(list.children.map(said), [nasty, nasty]);
  assert.doesNotMatch(html, /'\+\((?:t|x|task)\.topic\|\|(?:t|x|task)\.title\|\|''\)\+'/); assert.doesNotMatch(html, /'\+task\.category\+'/); assert.match(html, /'">'\+escHtml\(task\.category\)\+'<\/span>'/);
});

/* ---- The look ---- */
test('the shapes wait a moment, breathe, and stand still with less motion', () => {
  assert.match(block, /\.gh-box,:is\([^)]*\):empty\{\s*animation:gh-in var\(--m-small\) linear var\(--m-small\) backwards,gh-breathe 1\.2s ease-in-out var\(--m-large\) infinite alternate;\}/);
  assert.match(block, /@media\(prefers-reduced-motion:reduce\)\{\s*\.gh-box,\.kanban-board\.gh-box \.task-card,:is\([^)]*\):empty\{animation:none;\}/); assert.match(block, /\.gh-box\{pointer-events:none;\}/);
  const places = [...block.matchAll(/:is\(((?:\.[\w-]+(?: \.[\w-]+)?(?: b)?,?)+)\):empty/g)].map(m => m[1].split(',').sort().join());
  assert.ok(places.length >= 4); assert.equal(places[0], places[2], 'whatever has a shape also breathes'); assert.equal(places[0], places[3], 'and stands still with less motion');
  assert.doesNotMatch(html + css, /task-skel|skel-line|ev-skel|@keyframes skel/, 'the old jumping shapes are gone');
});

test('the marks of the little calendar can be seen in the dark theme too', () => {
  assert.match(html, /\.cd-normal\{background:var\(--navy-ink\);\}/); assert.match(html, /\.cal-day\.sel\{outline:2px solid var\(--focus-ink\);/); assert.doesNotMatch(html, /cal-leg-dot" style="background:var\(--navy\)/); assert.doesNotMatch(html, /var\(--coral\)':'var\(--navy\)'/);
});

test('on a phone the bell\'s list keeps the page\'s margin and the heading of the events has room; the search of the notes has its width', () => {
  assert.match(block, /@media\(max-width:640px\)\{#uxp-bell-panel\{right:12px;left:12px;max-width:none;\}\}/); assert.match(block, /@media\(max-width:600px\)\{\s*\.evc-title\{flex:1 1 174px;/); assert.match(html, /\.notes-search\{width:100%;max-width:280px;/);
  assert.match(block, /#uxp-bell>i\{transform-origin:50% 8%;\}/);
});
