/* Step 122: a finished job gets its moment. The app's own tick, card, board and movement code run
   here together on a small page (mini-dom.mjs), with a clock and a database the test controls. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const next = css.indexOf('/* Step 123:');
const block = css.slice(css.indexOf('/* Step 122:'), next < 0 ? undefined : next).replace(/\/\*[\s\S]*?\*\//g, '');
const statuses = { pending: 'Pending', 'in-progress': 'In Progress', waiting: 'Waiting', 'on-hold': 'On Hold', done: 'Done', canceled: 'Canceled' };
const plain = value => JSON.parse(JSON.stringify(value));
/* The parts of a list in CSS; commas inside brackets do not count. */
const parts = value => { let depth = 0, list = ['']; for (const x of value) { depth += (x === '(') - (x === ')'); if (x === ',' && !depth) list.push(''); else list[list.length - 1] += x; } return list.map(part => part.trim()); };

/* Boss's tab is open; Dew's is there but hidden. As in the app, a hidden tab still has its places
   (step 120); a page that is put away (class "away") has none. */
function page({ reduced = false, open = 'boss', events = false } = {}) {
  const timers = [], writes = [], toasts = [], errors = [], drawn = [], tasks = { boss: [], dew: [] };
  let clock = 5000, next = 0;
  const dom = miniDom({ layout(el) {
    if (el.closest('.away') || !el.closest('.task-card,.kb-col-head')) return null;
    return { left: 0, top: 0, width: 180, height: el.matches('.task-card') ? (el.closest('.tab-panel.active') ? 168 : 90) : 40 };
  } });
  const { document } = dom;
  document.body.innerHTML = ['boss', 'dew'].map(w => '<div class="tab-panel' + (w === open ? ' active' : '') + '" id="panel-' + w + '"><div id="' + w + '-list"></div><div id="' + w + '-sub-events"></div></div>').join('');
  const c = vm.createContext({ document, console: { error(...e) { errors.push(e.join(' ')); } }, innerWidth: 1200, innerHeight: 800, performance: { now: () => clock },
    matchMedia: () => ({ matches: reduced }), localStorage: { getItem: () => null, setItem() {} }, scrollBy() {},
    setTimeout(fn, ms) { timers.push({ fn, at: clock + ms, id: ++next }); return next; }, clearTimeout(id) { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); },
    __cur: { role: 'admin', email: 'boss@example.test' }, MEMBER_ORDER: ['boss', 'dew'], DZ_STATUSES: [],
    SC: Object.fromEntries(Object.entries(statuses).map(([key, l]) => [key, { l, i: 'ti-circle' }])), scColors: () => ['#fff', '#000'],
    tasksOf: w => tasks[w], eventTasks: [], taskRef: () => ({ doc: id => ({ update(change) { h.said.push('saved'); writes.push([id, plain(change)]); return h.refuse ? Promise.reject(new Error('no')) : Promise.resolve(); } }) }),
    stampEdit: () => ({}), firebase: { firestore: { FieldValue: { serverTimestamp: () => null } } }, dbSaveFailed(error, what) { errors.push('not saved: ' + what); }, uiToast(text, options) { toasts.push({ text, ...options }); }, todayStr: () => '2026-12-25',
    daysUntil: day => (Date.parse(day) - Date.parse('2026-12-25')) / 864e5, fmtDate: day => 'on ' + day, fmtDue: () => 'soon', skeletonHTML: () => '',
    dueSortValue: t => t.dueDate, isAutoArchived: () => false, eventsOf: () => [], evOkClr: () => false, isEventTask: () => false, taskAssignees: () => [], memberName: w => w, esc: x => x, nmW: w => w,
    escHtml: text => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), safeUrl: url => url, isUrl: () => false,
    /* In the app the pages of the events follow every board a moment later (drawEventsSoon, step 127). */
    evRedrawCards(w) { drawn.push(w); h.draw(w); if (events) c.setTimeout(() => c.evwsRefresh('boss'), 0); }, statusSelectHTML: (w, t) => '<select>' + t.status + '</select>', designSelectHTML: () => '<select>Design</select>', moveSelectHTML: () => '',
    WS: ['boss', 'dew'], ST: { boss: { open: true, tab: 'tasks' }, dew: { open: false } }, updateGtHint() {},
    renderPanel(w) { document.getElementById(w + '-sub-events').innerHTML = c.sharedKanbanHTML(h.event(), w); } });
  c.window = c;
  vm.runInContext(loading + motion + between('function cardOn(', '/* Own tasks plus shared cards') + between('function myBoardKey(', 'function refOf(') + between('function isSoon(', '\n}') + '\n}\n' + between('function taskDoneFields(', 'const DONE_ARCHIVE_DAYS=')
    + between('function evLabelHTML(', '/* The board is rebuilt') + between('var __boardArgs=', 'function isUrl(') + between('function oCardExtra(', 'function dewCardExtra(') + between('function dewCardExtra(', '\n}') + '\n}\n'
    + between('  function sharedKanbanHTML(', '  window.evwsColDrop=') + between('  var FIELD=', '  /* Step 121: the cards of an event')
    + 'var EWS_GLIDE=Object.assign({},BOARD_GLIDE,' + between('  var EWS_GLIDE=', '  });').split('BOARD_GLIDE,')[1] + '  });', c);
  const h = { c, dom, document, tasks, writes, toasts, errors, drawn, timers, said: [], refuse: false,
    put(w, id, status, more) { tasks[w].push({ id, topic: 'Task ' + id, status, dueDate: '2026-12-20', priority: 'medium', ...more }); return h; },
    event: () => ['boss', 'dew'].flatMap(w => tasks[w].filter(t => t.eventId === 'fair').map(t => ({ ...t, __own: w }))),
    draw(w = open) { c.__boardArgs[w + '-list'] = { tasks: tasks[w].map(t => ({ ...t })), who: w, emptyId: '', filter: 'all' }; c.drawBoard(w + '-list'); return h; },
    /* The database tells the app of the last change, and the boards are drawn again a moment later. */
    answer() { for (const [id, change] of writes.splice(0)) for (const w of ['boss', 'dew']) tasks[w].filter(t => t.id === id).forEach(t => Object.assign(t, change)); return h.draw('boss').draw('dew'); },
    cards: (id, where = '#') => document.body.querySelectorAll('.task-card').filter(card => card.dataset.id === id && !card.closest('.m-leaving') && (where === '#' || card.closest('.' + where) || false)),
    card(id, w = open) { const found = document.getElementById(w + '-list').querySelectorAll('.task-card').filter(card => card.dataset.id === id && !card.closest('.m-leaving')); assert.equal(found.length, 1, id + ' is there once'); return found[0]; },
    head: (id, w) => h.card(id, w).querySelector('.task-head'),
    column: (id, w) => h.card(id, w).closest('.kb-col').dataset.status,
    /* [is it on, how long ago it began] */
    moment: (id, w) => { const head = h.head(id, w); return head.classList.contains('m-done') ? head.style['--m-since'] : ''; },
    tick(id, w = open) { c.toggleTaskDone(w, id); return h; },
    wait(ms) { for (const to = clock + ms; ;) { const due = timers.filter(t => t.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!due) { clock = to; return h; } timers.splice(timers.indexOf(due), 1); clock = Math.max(clock, due.at); due.fn(); } },
    left: () => document.body.querySelectorAll('.m-done').length + document.body.querySelectorAll('.task-head').filter(head => '--m-since' in head.style).length };
  return h;
}
const start = options => page(options).put('boss', 'a', 'pending').put('boss', 'b', 'pending', { dueDate: '2026-12-21' }).draw().wait(2000);

test('the moment begins at the press, before anything is saved; the redrawn card goes on from there; then it is cleared away', () => {
  const h = start().put('boss', 'old', 'done').draw(), first = h.head('a');
  h.c.tcMoment = (was => (...args) => { h.said.push('moment'); was(...args); })(h.c.tcMoment);
  h.tick('a');
  assert.deepEqual(h.said, ['moment', 'saved'], 'the first sign does not wait for the save');
  assert.equal(h.moment('a'), '0ms'); assert.equal(h.moment('b'), '', 'only the ticked card');
  h.wait(140).answer();
  assert.ok(h.head('a') !== first, 'the card was made anew');
  assert.equal(h.moment('a'), '140ms', 'and goes on where the old one was');
  assert.equal(h.column('a'), 'pending', 'it waits in its place'); assert.equal(h.moment('old'), '', 'nor a job finished before');
  h.wait(859); assert.equal(h.moment('a'), '140ms');
  h.wait(1); assert.equal(h.left(), 0, 'one second after the press nothing of it is left');
  h.draw(); assert.equal(h.left(), 0, 'and drawing the board again does not play it again');
  h.wait(400); assert.equal(h.column('a'), 'done', 'after 1.4 seconds it goes to Done');
  assert.equal(h.left(), 0); assert.deepEqual(h.errors, []);
});

test('any number of redraws in between go on, none starts again', () => {
  const h = start().tick('a').wait(120).answer();
  for (const at of [250, 600, 999]) { h.wait(at - (h.at || 120)); h.at = at; h.tasks.boss[0].topic = 'Renamed at ' + at; h.draw(); assert.equal(h.moment('a'), at + 'ms'); }
  h.wait(1); assert.equal(h.left(), 0);
});

test('a card that is not drawn again plays on undisturbed when another one changes', () => {
  const h = start().tick('a').wait(130).answer().wait(100), card = h.card('a');
  h.tasks.boss[1].topic = 'Renamed'; h.draw();
  assert.ok(h.card('a') === card); assert.equal(h.moment('a'), '130ms', 'its time is not moved');
  h.wait(770); assert.equal(h.left(), 0, 'and it is cleared in time');
});

test('Undo ends the moment at once and the card is open again in its place', () => {
  const h = start().tick('a').wait(130).answer().wait(300);
  assert.equal(h.toasts.length, 1); h.toasts[0].undo();
  assert.equal(h.moment('a'), '', 'at the press');
  h.tasks.boss[0].topic = 'Renamed'; h.wait(50).draw(); assert.equal(h.moment('a'), '', 'also when the board is drawn before the database has answered');
  h.wait(70).answer();
  assert.equal(h.moment('a'), ''); assert.equal(h.column('a'), 'pending');
  assert.ok(!h.head('a').querySelector('.checked') && !h.card('a').querySelector('.tc-line'), 'neither ticked nor struck');
  h.wait(3000); assert.equal(h.column('a'), 'pending'); assert.equal(h.left(), 0);
});

test('two quick ticks leave the job open, without a moment; a third one starts a new moment', () => {
  const h = start().tick('a').wait(60); h.tasks.boss[0].status = 'done'; /* the app knows before the board is drawn */
  h.tick('a'); assert.equal(h.moment('a'), '', 'taken back at the press');
  assert.deepEqual(h.writes.map(([, change]) => change.status), ['done', 'pending']);
  h.answer(); assert.equal(h.moment('a'), ''); assert.equal(h.column('a'), 'pending');
  h.wait(200).tick('a'); assert.equal(h.moment('a'), '0ms');
  h.wait(130).answer(); assert.equal(h.moment('a'), '130ms', 'counted from the last press');
  h.wait(870); assert.equal(h.left(), 0);
});

test('the job ticked last has the moment; the one before it finishes on its own', () => {
  const h = start().tick('a').wait(130).answer().wait(200).tick('b');
  assert.equal(h.moment('a'), '130ms', 'still playing'); assert.equal(h.moment('b'), '0ms');
  h.wait(130).answer(); assert.equal(h.moment('b'), '130ms');
  h.wait(3000); assert.equal(h.left(), 0); assert.equal(h.column('a'), 'done'); assert.equal(h.column('b'), 'done');
});

test('for people who asked for less motion there is no moment; the tick, the line and the wait are the same', () => {
  const h = start({ reduced: true }).tick('a');
  assert.equal(h.left(), 0); h.wait(130).answer();
  assert.equal(h.left(), 0); assert.equal(h.column('a'), 'pending');
  assert.ok(h.head('a').querySelector('.checked') && h.card('a').querySelector('.tc-line'));
  h.wait(1300); assert.equal(h.column('a'), 'done');
});

test('a save that fails is said, and nothing of the moment stays behind', async () => {
  const h = start(); h.refuse = true; h.tick('a'); await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(h.errors, ['not saved: the completed task']);
  h.wait(1000); assert.equal(h.left(), 0); assert.equal(h.column('a'), 'pending');
});

test('the card that waits keeps its height, its facts and its buttons; the plain ones come when it has left', () => {
  const h = page().put('boss', 'b', 'waiting').draw().wait(10);
  const before = h.card('b').querySelector('.task-meta').textContent;
  assert.match(before, /Overdue · on\u00a02026-12-20/);
  h.tick('b').wait(130).answer();
  const facts = card => card.querySelector('.task-meta').textContent.replace(/^(waiting|done)/, '');
  assert.equal(facts(h.card('b')), before.replace(/^waiting/, ''), 'no fact in it changes while it waits');
  assert.equal(h.card('b').getAttribute('style'), 'min-height:168px');
  h.wait(1300); assert.equal(h.column('b'), 'done');
  assert.doesNotMatch(facts(h.card('b')), /Overdue/); assert.equal(h.card('b').getAttribute('style'), null);
  /* The controls of a person's own work, from the card builder itself. */
  const task = { id: 'x', topic: 'Film the fair', status: 'done', dueDate: '2026-12-27' };
  assert.match(h.c.taskCardHTML(task, 'o', 'pending'), /Pending upload[\s\S]*Story email/); assert.doesNotMatch(h.c.taskCardHTML(task, 'o'), /Pending upload|Story email/);
  assert.match(h.c.taskCardHTML(task, 'o', 'pending'), /soon/); assert.doesNotMatch(h.c.taskCardHTML(task, 'o'), /soon/);
  assert.match(h.c.taskCardHTML(task, 'o', 'pending'), /task-card tc-done[\s\S]*task-check checked/, 'it is ticked all the same');
  assert.equal(h.c.taskCardHTML({ ...task, status: 'pending' }, 'o', ''), h.c.taskCardHTML({ ...task, status: 'pending' }, 'o'), 'a card that does not wait is drawn as always');
});

test('a job shared by two people: only the board where it was ticked waits and plays', () => {
  const h = page({ open: 'dew' }); for (const w of ['dew', 'boss']) h.put(w, 'both', 'waiting'); h.draw('boss').draw('dew').wait(10);
  h.tick('both', 'dew').wait(130).answer();
  assert.equal(h.moment('both', 'dew'), '130ms'); assert.equal(h.column('both', 'dew'), 'waiting');
  assert.equal(h.card('both', 'dew').getAttribute('style'), 'min-height:168px', 'the height it has here, not in the hidden tab');
  assert.equal(h.moment('both', 'boss'), '', 'nothing plays where nobody can see it'); assert.equal(h.column('both', 'boss'), 'done');
  h.wait(1300); assert.equal(h.column('both', 'dew'), 'done'); assert.equal(h.left(), 0);
});

test('the board of an event waits and plays too, also when the job belongs to somebody else', () => {
  for (const owner of ['boss', 'dew']) {
    const h = page({ events: true }).put(owner, 'e', 'pending', { eventId: 'fair' }).put('boss', 'other', 'waiting', { eventId: 'fair' }).draw('boss').draw('dew');
    const panel = h.document.getElementById('boss-sub-events'), there = () => panel.querySelectorAll('.task-card').filter(card => card.dataset.id === 'e' && !card.closest('.m-leaving'))[0];
    h.document.getElementById('boss-list').className = 'away'; /* the list of all tasks is another page of the tab */
    h.c.evwsRefresh('boss'); h.tick('e', owner);
    assert.ok(there().querySelector('.m-done'), 'at the press');
    h.wait(130).answer(); h.c.evwsRefresh('boss');
    assert.equal(there().closest('.kb-col').dataset.status, 'pending'); assert.equal(there().getAttribute('style'), 'min-height:168px');
    assert.equal(there().querySelector('.m-done').style['--m-since'], '130ms');
    h.wait(1300);
    assert.equal(there().closest('.kb-col').dataset.status, 'done', owner + ': it moves when the wait is over');
    assert.deepEqual(h.drawn, [owner]); assert.equal(h.left(), 0);
  }
});

test('with the keyboard: the tick keeps the focus while the card waits, so the same key takes it back; it does not follow to Done', () => {
  const h = start(), focus = () => h.document.activeElement;
  h.head('a').querySelector('.task-check').focus(); h.tick('a').wait(130).answer();
  assert.ok(focus() === h.head('a').querySelector('.task-check')); assert.deepEqual(plain(focus().lastFocus), { preventScroll: true });
  h.wait(200).tick('a').wait(120).answer(); assert.ok(focus() === h.head('a').querySelector('.task-check'), 'after taking it back too');
  h.tick('a').wait(130).answer().wait(1300); assert.equal(h.column('a'), 'done');
  assert.ok(focus() === h.document.body, 'the focus is not carried away to another column');
  const other = h.card('b').querySelectorAll('button').find(button => !button.matches('.task-check')); other.focus();
  h.tasks.boss[1].topic = 'Renamed'; h.wait(1000).draw(); assert.ok(!other.isConnected);
  assert.ok(h.card('b').contains(focus()) && !focus().matches('.task-check'), 'any other button of a card that somebody changed is given back too');
  assert.equal(focus().getAttribute('onclick'), other.getAttribute('onclick'));
});

test('the line of a finished title is drawn: on finished titles only, once, where the browser would put it, also on paper', () => {
  const h = page(), title = status => h.c.taskCardHTML({ id: 'x', topic: 'A < B & "C"', status }, 'boss').match(/<div class="task-topic[\s\S]*?<\/div>/)[0];
  for (const status of ['done', 'canceled']) assert.equal(title(status), '<div class="task-topic struck" title="A &lt; B &amp; &quot;C&quot;"><span><span class="tc-line">A &lt; B &amp; &quot;C&quot;</span></span></div>');
  for (const status of ['pending', 'waiting']) assert.equal(title(status), '<div class="task-topic " title="A &lt; B &amp; &quot;C&quot;">A &lt; B &amp; &quot;C&quot;</div>');
  const line = html.match(/\.tc-line\{([^}]*)\}/)[1];
  assert.match(line, /^background:linear-gradient\(currentColor,currentColor\) 0 56%\/100% 1px no-repeat;/);
  assert.match(line, /(?:^|;)print-color-adjust:exact/);
  for (const text of [html, css]) assert.doesNotMatch(text, /\.(task-topic\.struck|myday-row\.done[^{}]*|tc-line)\{[^}]*text-decoration/, 'not a second line');
});

test('the looks: only what was just ticked moves, once, with the shared timings, and all of it within the second', () => {
  const root = html.match(/--m-press:[^}]*/)[0], ms = name => parseInt(root.match(new RegExp('--m-' + name + ':(\\d+)ms'))[1]);
  const [, moment] = motion.match(/var moment = (\d+);/).map(Number);
  const rules = [...block.matchAll(/([^{}]+)\{([^{}]*animation:[^{}]*)\}/g)].map(([, selector, body]) => [selector.trim(), body]);
  assert.equal(rules.length, 5, 'the circle, the sparks, the tick, the line, and the line in Today');
  for (const [selector, body] of rules) {
    assert.match(selector, /^(\.m-done |\.myday-row\.done )/, selector); assert.doesNotMatch(body, /infinite|alternate/);
    for (const one of parts(body.match(/animation:([^;]+)/)[1])) {
      const [length, delay = 0] = [...one.matchAll(/--m-(press|small|move|large|fill)\)/g)].map(([, name]) => ms(name));
      assert.ok(length + delay <= moment, one + ' is over before it is cleared away'); assert.match(one, / both$/, 'it holds its first look until its turn');
      if (!/myday/.test(selector)) assert.match(one, /- var\(--m-since\)\)/, 'a card drawn again goes on: ' + one);
    }
  }
  assert.match(block, /max\(0ms,calc\(var\(--m-small\) - var\(--m-since\)\)\)/, 'the line starts with the card that has it');
  assert.match(block, /@media\(prefers-reduced-motion:no-preference\)\{\.myday-row\.done \.tc-line\{animation:/, 'the row in Today has no script that asks');
  /* What is drawn again on every frame is small: the sparks only grow and fade. */
  assert.match(block, /@keyframes m-done-fly\{from\{transform:scale\(\.3\);\}\}/); assert.match(block, /@keyframes m-done-fade\{from\{opacity:0;\}5%\{opacity:1;\}to\{opacity:0;\}\}/);
  assert.equal(parts(block.match(/box-shadow:([^;]+);/)[1]).length, 10, 'a few sparks');
});

test('the white tick reads on its green in both themes', () => {
  const light = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const dark = block.match(/html\.dark \.task-check\.checked,html\.dark \.task-check\.checked:hover\{background:(#[0-9a-f]{6});border-color:\1;\}/)[1];
  /* The app's palette comes after the first one in the file and wins; its own light theme comes first there. */
  for (const green of [dark, [...html.matchAll(/--green:(#[0-9a-fA-F]{6})/g)][1][1]]) assert.ok(1.05 / (light(green) + .05) >= 4.5, green);
  assert.match(block, /html\.dark \.m-done \.task-check\{--m-green:#0b8360;/); assert.equal(dark, '#0b8360', 'the circle fills with the colour it keeps');
});
