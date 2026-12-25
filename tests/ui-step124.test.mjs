/* Step 124: a card is lifted and carried with the mouse; on a phone it is swiped aside. The app's own
   board code and movement script run together on a small page (mini-dom.mjs) whose positions are known. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const block = css.slice(css.indexOf('/* Step 124:')).split('/* Step 125:')[0];
const SPRING = 'cubic-bezier(.34,1.36,.5,1)';
const statuses = ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled'];
const HEAD = 40, CARD = 100;

/* Six columns of 200 side by side, or under each other on a phone; a heading of 40, cards 100 apart. */
function page({ phone = false, reduced = false, mouse = !phone, high = 90, image = true } = {}) {
  const frames = new Map(), timers = new Map(), listeners = [], wide = phone ? 366 : 180, view = { width: phone ? 390 : 1200 };
  let clock = 1000, last = 0;
  const cardsOf = col => col.querySelector('.kb-col-body').children.filter(el => el.matches('.task-card,.ews-ownwrap'));
  const heightOf = col => HEAD + (col.classList.contains('kb-col-folded') ? 0 : cardsOf(col).length * CARD);
  const dom = miniDom({ layout(el) {
    if (el.classList.contains('m-leaving')) return { left: 0, top: 0, width: parseFloat(el.style.width), height: parseFloat(el.style.height) };
    if (el.id === 'beside') return { left: 900, top: 100, width: 100, height: 50 };
    if (el === list) return { left: 0, top: 100, width: 1200, height: 900 };
    const col = el.closest('.kb-col');
    if (el.matches('.task-head')) return { left: 0, top: 0, width: 100, height: 40 };
    if (!col || el.closest('.m-leaving')) return null;
    const all = col.parentNode.children, i = all.indexOf(col), left = phone ? 12 : i * 200;
    const top = 100 + (phone ? all.slice(0, i).reduce((sum, c) => sum + heightOf(c), 0) : 0);
    if (el === col) return { left, top, width: wide, height: heightOf(col) };
    if (el.matches('.kb-col-head')) return { left, top, width: wide, height: HEAD };
    if (el.matches('.kb-col-count')) return { left: left + 150, top: top + 10, width: 20, height: 20 };
    if (!el.matches('.task-card,.ews-ownwrap') || col.classList.contains('kb-col-folded')) return null;
    return { left, top: top + HEAD + cardsOf(col).indexOf(el.closest('.ews-ownwrap') || el) * CARD, width: wide, height: high };
  } });
  const { document } = dom, E = dom.Element.prototype;
  const own = (name, get) => Object.defineProperty(E, name, { get });
  own('offsetParent', function () { return this.parentNode.closest('.kb-col,.ews-ownwrap'); });
  for (const side of ['Left', 'Top']) own('offset' + side, function () { return this.getBoundingClientRect()[side.toLowerCase()] - this.offsetParent.getBoundingClientRect()[side.toLowerCase()]; });
  for (const side of ['Width', 'Height']) own('offset' + side, function () { return this.getBoundingClientRect()[side.toLowerCase()]; });
  E.click = function () { if (!h.send('click', this, { isTrusted: false }).stopped) h.said.push([this.className, this.closest('.task-card').dataset.id]); };
  E.dispatchEvent = function (event) { h.said.push([event.type, this.closest('.task-card').dataset.id, this.value]); };
  E.showPopover = function () { this.shown = this.getAttribute('popover'); };
  document.addEventListener = (type, fn, capture = false) => listeners.push({ type, fn, capture });
  document.removeEventListener = (type, fn, capture = false) => { const i = listeners.findIndex(l => l.type === type && l.fn === fn && l.capture === capture); if (i >= 0) listeners.splice(i, 1); };
  document.body.innerHTML = '<div class="tab-panel active" id="panel-boss"><div id="boss-list"></div></div><div class="modal-overlay" id="status-modal"><div id="status-for"></div><div id="status-list"></div></div>';
  const list = document.getElementById('boss-list'), tasks = [];
  const c = vm.createContext({ document, console: { error(...e) { throw Error(e.join(' ')); } }, innerWidth: view.width, innerHeight: 800,
    matchMedia: query => ({ get matches() { return query.includes('reduce') ? reduced : query.includes('hover') ? mouse : view.width <= 600; } }), Event: class { constructor(type) { this.type = type; } },
    Image: image ? class {} : undefined, localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame(fn) { frames.set(++last, fn); return last; }, cancelAnimationFrame(id) { frames.delete(id); },
    setTimeout(fn, ms) { timers.set(++last, { fn, at: clock + ms }); return last; }, clearTimeout(id) { timers.delete(id); },
    SC: Object.fromEntries(statuses.map(s => [s, { l: s.toUpperCase(), i: 'ti-' + s }])), scColors: s => ['bg-' + s, 'ink-' + s],
    tcLingerFrom: () => '', tcLingerRec: () => null, isAutoArchived: () => false, isSoon: () => false, dueSortValue: t => t.due,
    skeletonHTML: () => '', kbSearchSync() {}, kbSearchNote() {}, tcMomentGoOn() {}, tasksOf: () => tasks,
    tcMoment: (id, done) => h.said.push(['moment', id, done]), setTaskStatus: (who, id, status) => h.said.push(['status', id, status]),
    taskCardHTML: t => '<div class="task-card tc-' + t.status + '" draggable="true" data-id="' + t.id + '"><div class="task-head"><button class="task-check"></button><div class="task-topic">Task &lt;' + t.id + '&gt;</div></div><input><select class="tc-quick-sel">'
      + statuses.map(s => '<option' + (s === t.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' });
  c.window = c;
  vm.runInContext(loading + motion + between('const KB_STATUS_ORDER=', 'window.__tcOpen={};') + between('function kbFilterPass(', 'const DONE_ARCHIVE_DAYS=')
    + between('function kanbanHTML(', '/* The board is rebuilt') + between('var __boardArgs=', 'function isUrl(') + between('/* Step 124: on a phone a swipe over a card', '</script>'), c);
  const h = { c, document, list, frames, timers, listeners, view, said: [],
    put(id, status, due) { tasks.push({ id, status, due }); return h; },
    set(id, change) { Object.assign(tasks.find(t => t.id === id), change); return h; },
    draw() {
      c.__boardArgs['boss-list'] = { tasks: tasks.map(t => ({ ...t })), who: 'boss', emptyId: '', filter: 'all' }; c.drawBoard('boss-list');
      list.querySelectorAll('select').forEach(s => { s.value ??= s.options.find(o => o.defaultSelected).textContent; });
      return h;
    },
    card: id => list.querySelector('.task-card[data-id="' + id + '"]'), col: status => list.querySelector('.kb-col[data-status="' + status + '"]'),
    /* An event as the page's own listeners get it: first on the way down, then on the way up. */
    send(type, target, extra) {
      const event = { type, target, isTrusted: true, timeStamp: clock, ...extra, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } };
      for (const capture of [true, false]) if (!event.stopped) listeners.filter(l => l.type === type && l.capture === capture).forEach(l => l.fn(event));
      return event;
    },
    pass(ms) { clock += ms; for (const [id, timer] of [...timers]) if (timer.at <= clock) { timers.delete(id); timer.fn(); } return h; },
    frame(times = 1) { while (times--) { h.pass(16); const run = [...frames.values()]; frames.clear(); run.forEach(fn => fn(clock)); } return h; },
    /* Everything that moves arrives. */
    arrive() { document.body.querySelectorAll('*').forEach(el => el.animations.splice(0).forEach(a => a.state === 'running' && a.finish())); dom.reports(); return h; },
    shell: () => document.querySelector('.m-carry'), under: () => document.querySelector('.m-under'),
    /* The mouse takes a card 60 right and 30 down of its corner. */
    lift(id) {
      const card = h.taken = h.card(id), r = card.getBoundingClientRect();
      h.from = [r.left + 60, r.top + 30];
      h.event = { currentTarget: card, clientX: h.from[0], clientY: h.from[1], dataTransfer: { setData() {}, setDragImage(...what) { this.picture = what; } } };
      c.taskDragStart(h.event, 'boss', id); return h;
    },
    to(x, y, status) {
      const event = h.send('dragover', status ? h.col(status) : document.body, { clientX: h.from[0] + x, clientY: h.from[1] + y, dataTransfer: {} });
      if (status) c.taskColOver({ ...event, preventDefault() {}, currentTarget: h.col(status) });
      return event;
    },
    drop(status) {
      if (status) c.taskColDrop({ preventDefault() {}, currentTarget: h.col(status) }, 'boss', status);
      const event = h.send('drop', status ? h.col(status) : document.body); c.taskDragEnd({ currentTarget: h.taken }); return event;
    },
    /* Where the card in the hand is, how far it leans and how large it is. */
    hand() {
      const [, x, y] = h.shell().style.transform.match(/^translate\((.+)px,(.+)px\)$/).map(Number), [, lean, size] = h.shell().firstElementChild.style.transform.match(/^rotate\((.+)deg\) scale\((.+)\)$/).map(Number);
      return { x, y, lean, size };
    },
    left: () => document.body.querySelectorAll('.m-carry,.m-held,.m-leaving,.m-under,.m-swipe,.m-move,.m-above,.kb-dragging,.kb-over').map(el => el.className),
    /* A finger, from a point, by steps of [right, down]. */
    finger(on, steps, { end = 'pointerup', from = [200, 300], touch } = {}) {
      let [x, y] = from; const target = typeof on === 'string' ? h.card(on) : on, at = () => ({ pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, ...touch });
      h.send('pointerdown', target, at());
      for (const [dx, dy] of steps) { x += dx; y += dy; h.pass(16).send('pointermove', target, at()); }
      if (end) h.send(end, target, at());
      return h;
    } };
  return h;
}
const board = options => page(options).put('a', 'pending', 1).put('b', 'pending', 2).put('c', 'waiting', 3).put('d', 'done', 4).draw().arrive();
const near = (value, wanted, by = 1) => assert.ok(Math.abs(value - wanted) <= by, value + ' is not ' + wanted);
const steps = (count, right, down = 0) => Array.from({ length: count }, () => [right, down]);

/* ---- Lift and carry ---- */
test('what the mouse carries is the card itself, drawn a moment after the start; its own place stays, pale', () => {
  const h = board().lift('a');
  assert.deepEqual([h.event.dataTransfer.picture.length, h.event.dataTransfer.effectAllowed], [3, 'move'], 'the browser is given an empty picture');
  assert.match(h.event.dataTransfer.picture[0].src, /^data:image\/gif;base64,/);
  assert.ok(!h.shell() && !h.taken.classList.contains('m-held'), 'the page is not changed while the drag starts');
  h.frame();
  const shell = h.shell(), picture = shell.firstElementChild;
  assert.equal(shell.className, 'kb-col-body m-leaving m-above m-carry');
  assert.equal(shell.parentNode, h.col('pending'), 'in its own surroundings, so it looks the same');
  assert.deepEqual([shell.shown, shell.style.width, shell.style.height], ['manual', '180px', '90px'], 'above everything else on the page');
  assert.equal(picture.querySelector('.task-topic').textContent, 'Task <a>');
  assert.deepEqual([picture.getAttribute('data-id'), picture.getAttribute('aria-hidden'), picture.inert, picture.classList.contains('kb-dragging')], [null, 'true', true, false], 'nobody takes it for the real one');
  assert.equal(picture.style.transformOrigin, '60px 30px', 'it hangs from the mouse');
  assert.ok(h.taken.classList.contains('m-held') && h.taken.isConnected);
  assert.deepEqual([h.hand().x, h.hand().y], [0, 140], 'it starts exactly on its place');
});

test('it follows the mouse closely, a little larger, and leans into the movement', () => {
  const h = board().lift('a').frame();
  h.to(400, 50); h.frame();
  assert.ok(h.hand().x > 150 && h.hand().x < 260, 'half the way in one picture: ' + h.hand().x);
  h.frame(14);
  near(h.hand().x, 400); near(h.hand().y, 190); h.frame(40);
  near(h.hand().lean, 1.5, .05); near(h.hand().size, 1.03, .001);
  const most = way => { let lean = 1.5; for (let i = 1; i <= 25; i++) { h.to(400 + way * 40 * i, 50); lean = Math[way > 0 ? 'max' : 'min'](lean, h.frame().hand().lean); } return lean; };
  const right = most(1); assert.ok(right > 5 && right <= 7, 'to the right ' + right);
  h.to(400, 50); h.frame(60);
  const back = most(-1); assert.ok(back < -2.5 && back >= -4, 'to the left ' + back);
});

test('let go anywhere else it goes back to its place with a spring, and nothing is left behind', () => {
  const h = board().lift('a').frame(); h.to(500, 300); h.frame(20);
  assert.equal(h.drop().prevented, true, 'the browser does nothing of its own with it');
  const [way] = h.shell().animations, [turn] = h.shell().firstElementChild.animations;
  assert.deepEqual([way.options, turn.options], [{ duration: 320, easing: SPRING }, { duration: 320, easing: SPRING }]);
  assert.match(way.frames[0].transform, /^translate\(49\d.*px,43\d.*px\)$/); assert.equal(way.frames[1].transform, 'translate(0px,140px)'); assert.equal(turn.frames[1].transform, 'none');
  assert.ok(h.shell().classList.contains('m-put') && h.taken.classList.contains('m-held'), 'on its way');
  h.arrive(); assert.deepEqual([h.left(), h.frames.size, h.timers.size], [[], 0, 0]); assert.deepEqual(h.said, []); assert.ok(!h.c.MarcomMotion.carried(), 'the hand is empty');
});

test('let go on another column it waits there, and the card travels on from the hand', () => {
  const h = board().lift('a').frame(); h.to(390, 160, 'waiting'); h.frame(20);
  assert.ok(h.col('waiting').classList.contains('kb-over'));
  h.drop('waiting'); assert.deepEqual(h.said, [['status', 'a', 'waiting']]);
  assert.ok(!h.col('waiting').classList.contains('kb-over')); h.frame(5);
  assert.ok(h.shell().classList.contains('m-put') && !h.shell().animations.length, 'it waits for the board'); near(h.hand().x, 390); near(h.hand().size, 1, .02); near(h.hand().lean, 0, .4);
  h.set('a', { status: 'waiting' }).draw();
  assert.ok(!h.shell(), 'the picture and the card are never seen together');
  const card = h.card('a'), [move] = card.animations;
  assert.equal(card.closest('.kb-col').dataset.status, 'waiting'); assert.ok(card.classList.contains('m-above'));
  const [, x, y] = move.frames[0].transform.match(/^translate\((.+)px,(.+)px\)$/).map(Number); near(x, 390 - 400); near(y, 300 - 140);
  h.arrive().pass(1000); /* the counts have rolled */ assert.deepEqual([h.left(), h.frames.size, h.timers.size], [[], 0, 0]);
});

test('only the drawing that brings the card to its new column takes it out of the hand', () => {
  const h = board(), beside = h.document.createElement('div'); beside.id = 'beside'; h.document.body.appendChild(beside);
  h.lift('a').frame(); h.to(390, 160, 'waiting'); h.frame(20);
  vm.runInContext("MarcomMotion.glide(document.getElementById('boss-list'),function(){},BOARD_GLIDE)", h.c); assert.ok(h.shell(), 'it is not let go yet'); h.drop('waiting');
  h.c.MarcomMotion.glide(beside, () => {}, { items: '.row', key: () => '' }); assert.ok(h.shell(), 'the list of Today is drawn first');
  h.set('a', { status: 'waiting' }).draw(); assert.ok(!h.shell());
});

test('if the board does not change after the drop, e.g. nothing could be saved, the card goes back after a while', () => {
  const h = board().lift('a').frame(); h.to(390, 0, 'waiting'); h.frame(10).drop('waiting'); h.frame(50); assert.ok(!h.shell().animations.length);
  h.pass(200); assert.equal(h.shell().animations.length, 1); h.arrive(); assert.deepEqual(h.left(), []);
});

test('let go on Done it gets the moment of a tick there and then; on the folded shelf it shrinks into the count', () => {
  const h = board().lift('a').frame(); h.to(800, 0, 'done'); h.frame(10).drop('done');
  assert.deepEqual(h.said, [['moment', 'a', true], ['status', 'a', 'done']]); assert.ok(h.shell().querySelector('.task-head').classList.contains('m-done'));
  h.set('a', { status: 'done' }).draw();
  assert.ok(!h.shell()); const flying = h.document.querySelector('.m-leaving'); assert.ok(flying.classList.contains('m-above'));
  near(Number(flying.animations[0].frames[0].transform.match(/[\d.]+/)[0]), 800, 2); /* from the hand */ h.arrive().pass(1000); assert.deepEqual(h.left(), []);
  const same = board().lift('a').frame(); same.to(0, 100, 'pending'); same.drop('pending'); assert.deepEqual(same.said, [], 'on its own column nothing is saved'); same.arrive(); assert.deepEqual(same.left(), []);
});

test('where it would go hangs on the card in the hand; without one it follows the pointer', () => {
  const label = h => h.document.getElementById('kb-drop-hint');
  const h = board().lift('a').frame(); h.to(400, 0, 'waiting');
  assert.equal(label(h).parentNode, h.shell()); assert.deepEqual([label(h).textContent, label(h).style.display, label(h).style.left], ['Move to WAITING', 'block', undefined]);
  const late = board({ mouse: false }).lift('a').frame(); 
  late.to(400, 0, 'waiting'); assert.equal(label(late).parentNode, late.document.body); assert.deepEqual([label(late).style.left, label(late).style.top], ['474px', '188px']);
});

test('a finger, less motion or an old browser: the browser shows its own picture, and all else is as before', () => {
  for (const options of [{ mouse: false }, { reduced: true }, { image: false }]) {
    const h = board(options).lift('a').frame(3); assert.ok(!h.event.dataTransfer.picture && !h.shell()); assert.ok(h.taken.classList.contains('kb-dragging'));
    h.to(400, 0, 'waiting'); h.drop('waiting'); assert.deepEqual(h.said, [['status', 'a', 'waiting']]); h.document.getElementById('kb-drop-hint').remove(); assert.deepEqual(h.left(), []);
  }
  const done = board({ reduced: true }).lift('a'); done.to(800, 0, 'done'); done.drop('done'); assert.deepEqual(done.said, [['moment', 'a', true], ['status', 'a', 'done']]);
});

test('the whole page takes the card while it is carried, and only then', () => {
  const h = board(), before = h.listeners.length; h.lift('a').frame(); const event = h.to(5, 5);
  assert.deepEqual([event.prevented, event.dataTransfer.dropEffect], [true, 'move']);
  h.drop(); h.arrive(); assert.equal(h.listeners.length, before); assert.ok(!h.to(5, 5).prevented);
});

test('a card that leaves the page while it is carried, or another one taken: nothing stays behind', () => {
  const h = board().lift('a').frame(); h.taken.remove(); h.frame(); assert.deepEqual([!!h.shell(), h.frames.size], [false, 0]);
  const early = board().lift('a'); early.taken.remove(); early.frame(); assert.deepEqual([!!early.shell(), early.frames.size], [false, 0]);
  const two = board().lift('a').frame(); two.drop(); const first = two.shell(); two.lift('b').frame(); assert.ok(!first.isConnected && !two.card('a').classList.contains('m-held'));
  assert.equal(two.document.querySelectorAll('.m-carry').length, 1); assert.equal(two.shell().querySelector('.task-topic').textContent, 'Task <b>');
});

test('on the board of an event the name above the card comes along', () => {
  const h = board(), card = h.card('a'), wrap = h.document.createElement('div'); wrap.className = 'ews-ownwrap'; card.replaceWith(wrap); wrap.innerHTML = '<span class="ews-owner-chip">Boss</span>'; wrap.appendChild(card);
  h.lift('a').frame(); assert.ok(wrap.classList.contains('m-held') && !card.classList.contains('m-held'));
  assert.equal(h.shell().firstElementChild.className, 'ews-ownwrap'); assert.equal(h.shell().querySelector('.ews-owner-chip').textContent, 'Boss'); assert.equal(h.shell().querySelectorAll('[data-id]').length, 0);
});

test('a board is not drawn again under a card that is carried or swiped', () => {
  const h = board().lift('a').frame(); h.set('b', { status: 'waiting' }).draw(); assert.equal(h.card('b').closest('.kb-col').dataset.status, 'pending');
  h.drop(); h.arrive(); h.pass(150); assert.equal(h.card('b').closest('.kb-col').dataset.status, 'waiting');
  const p = board({ phone: true }); p.finger('a', steps(5, 10), { end: '' }); p.set('b', { status: 'waiting' }).draw(); assert.equal(p.card('b').closest('.kb-col').dataset.status, 'pending');
  assert.match(html, /function inUse\(box\)\{\s*var at=document\.activeElement;\s*return !!\(box\.querySelector\('\.kb-dragging,\.m-swipe'\)/, 'the board of an event waits too (more in step 127)');
});

test('a column takes a card from the moment the pointer enters any part of it', () => {
  assert.equal(html.match(/ondragover="taskColOver\(event\)"/g).length, 2); assert.equal(html.match(/ondragenter="taskColOver\(event\)"/g).length, 2);
  const event = { preventDefault() { this.prevented = true; }, dataTransfer: {}, currentTarget: null }, h = board(); event.currentTarget = h.col('waiting'); h.c.taskColOver(event); assert.ok(event.prevented);
  assert.match(html, /taskDropped\(d\.who,d\.id,status\);/, 'an event\'s board puts it down in the same way');
});

/* ---- The swipe ---- */
test('a card pushed to the right far enough is ticked once, and comes back', () => {
  const h = board({ phone: true }).finger('a', steps(10, 14), { end: '' });
  assert.deepEqual([h.under().textContent, h.under().className, h.under().querySelector('i').className], ['Done', 'm-under m-far', 'ti ti-check']);
  assert.equal(h.card('a').style.transform, 'translate(' + 126 * .92 + 'px,0px)', 'it sticks to the finger from the place where the swipe began');
  assert.deepEqual(['left', 'top', 'width', 'height'].map(side => h.under().style.cssText.match(new RegExp('(?:^|;)' + side + ':([^;]+);'))[1]), ['0px', '40px', '366px', '90px'], 'the word lies exactly under it');
  assert.deepEqual([h.under().getAttribute('aria-hidden'), h.under().parentNode], ['true', h.col('pending')]); assert.deepEqual(h.said, [], 'nothing before it is let go');
  h.finger('a', []); /* a second finger lets go of nothing */
  assert.deepEqual(h.said, []);
  const n = board({ phone: true }).finger('a', steps(10, 14)); assert.deepEqual(n.said, [['task-check', 'a']]);
  const [way] = n.card('a').animations; assert.deepEqual([way.frames, way.options], [[{ transform: 'translate(' + 126 * .92 + 'px,0px)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }]);
  assert.ok(n.under() && n.card('a').classList.contains('m-swipe')); assert.equal(n.card('a').style.transform, ''); n.arrive(); assert.deepEqual(n.left(), []);
});

test('pushed to the left it opens its status list; a choice there is the choice of its own status button', () => {
  const h = board({ phone: true }).finger('a', steps(10, -14), { end: '' }); assert.deepEqual([h.under().textContent, h.under().className], ['Status', 'm-under m-left m-far']); assert.match(h.card('a').style.transform, /^translate\(-115\.92/);
  const n = board({ phone: true }).finger('a', steps(10, -14)), rows = n.document.getElementById('status-list').children;
  assert.ok(n.document.getElementById('status-modal').classList.contains('open')); assert.equal(n.document.getElementById('status-for').textContent, 'Task <a>');
  assert.deepEqual(rows.map(row => row.textContent), statuses.map(s => s.toUpperCase())); assert.deepEqual(rows.map(row => row.getAttribute('aria-pressed')), ['true', 'false', 'false', 'false', 'false', 'false']);
  assert.deepEqual(rows.map(row => row.querySelectorAll('.ti-check').length), [1, 0, 0, 0, 0, 0]); assert.equal(rows[2].getAttribute('onclick'), "pickStatus('waiting')"); assert.equal(rows[2].firstElementChild.getAttribute('style'), 'background:bg-waiting;color:ink-waiting');
  n.c.pickStatus('waiting'); assert.deepEqual(n.said, [['change', 'a', 'waiting']]); assert.ok(!n.document.getElementById('status-modal').classList.contains('open'));
  n.said.length = 0; n.c.openStatusModal(n.card('c')); n.c.pickStatus('waiting'); assert.deepEqual(n.said, [], 'the same status again saves nothing'); assert.ok(!n.document.getElementById('status-modal').classList.contains('open'));
});

test('let go too early, pulled back again, or taken over by the browser: nothing happens but the way back', () => {
  for (const [name, way, options] of [['early', steps(7, 14)], ['early left', steps(7, -14)], ['and back', [...steps(12, 14), ...steps(8, -14)]], ['the browser', steps(12, 14), { end: 'pointercancel' }]]) {
    const h = board({ phone: true }).finger('a', way, options); assert.deepEqual(h.said, [], name); assert.ok(!h.document.getElementById('status-modal').classList.contains('open')); assert.equal(h.card('a').animations.length, 1); h.arrive(); assert.deepEqual(h.left(), [], name);
  }
  const h = board({ phone: true }).finger('a', steps(7, 14), { end: '' }); assert.ok(!h.under().classList.contains('m-far'));
  h.send('pointerdown', h.card('b'), { pointerId: 8, pointerType: 'touch', isPrimary: false, clientX: 200, clientY: 400 }); assert.equal(h.card('a').animations.length, 1, 'a second finger ends it');
  const far = board({ phone: true }).finger('a', steps(12, 14), { end: '' }); far.send('pointerdown', far.card('b'), { pointerId: 8, pointerType: 'touch', isPrimary: false, clientX: 200, clientY: 400 }); far.arrive(); assert.deepEqual([far.said, far.left()], [[], []]);
});

test('up, down and slanted ways belong to the page; a swipe that wanders stays a swipe', () => {
  for (const way of [steps(10, 1, 14), steps(10, -2, -14), steps(10, 9, 9), steps(10, 12, 9), steps(10, 5, 14), [...steps(3, 0, 6), ...steps(12, 14)], steps(1, 12), [[13, 0], [0, 8]], [[14, 10]]]) {
    const h = board({ phone: true }).finger('a', way, { end: '' }); assert.ok(!h.under(), JSON.stringify(way)); h.finger('a', way); assert.deepEqual([h.said, h.left()], [[], []]);
  }
  assert.deepEqual(board({ phone: true }).finger('a', [...steps(3, 10, 2), ...steps(8, 12, 9)]).said, [['task-check', 'a']]);
});

test('further than needed it follows more slowly, and to the other side it uncovers the other word', () => {
  const h = board({ phone: true }).finger('a', steps(20, 14), { end: '' }); near(Number(h.card('a').style.transform.match(/[\d.]+/)[0]), (130 + (266 - 130) * .3) * .92, .01);
  const over = board({ phone: true }).finger('a', [...steps(8, 14), ...steps(17, -14)], { end: '' }); assert.deepEqual([over.under().textContent, over.under().className, over.document.querySelectorAll('.m-under').length], ['Status', 'm-under m-left m-far', 1]);
});

test('no swipe with a mouse, on a wide screen, from the edge of the screen, from a field or list, or on a finished card', () => {
  const none = (h, on, options) => { h.finger(on, steps(10, 14), { end: '', ...options }); assert.ok(!h.under() && !h.left().length); };
  none(board({ phone: true }), 'a', { touch: { pointerType: 'mouse' } }); none(board({ phone: true }), 'a', { touch: { isPrimary: false } }); none(board(), 'a');
  none(board({ phone: true }), 'a', { from: [23, 300] }); none(board({ phone: true }), 'a', { from: [367, 300] });
  for (const field of ['input', 'select']) { const h = board({ phone: true }); none(h, h.card('a').querySelector(field)); }
  const h = board({ phone: true }); h.set('d', { status: 'canceled' }).put('e', 'done', 5).draw().arrive(); none(h, 'd'); none(h, 'e'); none(h, h.document.body);
  for (const x of [24, 366]) { const edge = board({ phone: true }).finger('a', steps(4, 10), { end: '', from: [x, 300] }); assert.ok(edge.under(), 'from ' + x); }
  const button = board({ phone: true }); button.finger(button.card('a').querySelector('.task-check'), steps(10, 14)); assert.deepEqual(button.said, [['task-check', 'a']], 'a button is no obstacle, and is pressed once');
});

test('the end of a swipe does not open the card; a press afterwards does', () => {
  const h = board({ phone: true }).finger('a', steps(7, 14)), click = h.pass(5).send('click', h.card('a')); assert.ok(click.prevented && click.stopped);
  h.pass(300); assert.ok(!h.send('click', h.card('a')).stopped);
  const tap = board({ phone: true }).finger('a', [[3, 1]]); assert.ok(!tap.send('click', tap.card('a')).stopped, 'a press that slips a little is a press');
});

test('a card that was drawn again under the finger is let go; the next swipe works', () => {
  const h = board({ phone: true }), old = h.card('a'); h.send('pointerdown', old, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: 200, clientY: 300 });
  old.remove(); h.send('pointermove', old, { pointerId: 7, clientX: 240, clientY: 300 }); h.send('pointermove', old, { pointerId: 7, clientX: 340, clientY: 300 }); h.send('pointerup', old, { pointerId: 7 });
  assert.deepEqual([h.left(), h.said], [[], []]); assert.deepEqual(h.finger('b', steps(10, 14)).said, [['task-check', 'b']]);
  const other = board({ phone: true }).finger('a', steps(5, 14), { end: '' }); other.send('pointermove', other.card('b'), { pointerId: 9, clientX: 900, clientY: 300 }); assert.match(other.card('a').style.transform, /^translate\(51/, 'another pointer does not move it');
});

test('a swipe catches a card that is still on its way, is solid while it moves, and has its word beside the finger', () => {
  const h = board({ phone: true }); h.set('c', { status: 'pending', due: 0 }).draw(); const glide = h.card('a').animations[0]; assert.equal(glide.state, 'running');
  h.finger('a', steps(5, 14), { end: '' }); assert.equal(glide.state, 'idle'); assert.ok(h.card('a').classList.contains('m-move')); assert.equal(h.under().style['--m-at'], '45px', 'in the middle');
  const at = y => { const t = board({ phone: true, high: 400 }); t.finger('a', steps(5, 14), { end: '', from: [200, 140 + y] }); return t.under().style['--m-at']; };
  assert.deepEqual([at(300), at(10), at(390)], ['300px', '40px', '360px'], 'a tall card');
  const e = board({ phone: true }), card = e.card('a'), wrap = e.document.createElement('div'); wrap.className = 'ews-ownwrap'; card.replaceWith(wrap); wrap.appendChild(card); e.finger(card, steps(5, 14), { end: '' });
  assert.deepEqual([wrap.classList.contains('m-move'), card.classList.contains('m-move'), e.under().parentNode === wrap], [true, false, true], 'on the board of an event'); e.finger(card, []).arrive(); assert.deepEqual(e.left(), []);
});

test('with less motion a swipe works too, and the card is back at once', () => {
  const h = board({ phone: true, reduced: true }).finger('a', steps(10, 14)); assert.deepEqual([h.said, h.left(), h.card('a').animations.length, h.card('a').style.transform], [[['task-check', 'a']], [], 0, '']);
});

/* ---- The look ---- */
const rule = (selector, from = block) => { const at = from.indexOf(selector + '{'); assert.ok(at >= 0, selector); return from.slice(at + selector.length + 1, from.indexOf('}', at)); };
test('up and down stay with the browser on a phone, and the words under the card can be read', () => {
  assert.match(block, /@media\(max-width:600px\)\{\.kb-col \.task-card\{touch-action:pan-y pinch-zoom;\}\}/);
  const light = hex => { const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  assert.match(rule('.m-under'), /z-index:-1;.*color:#fff;.*pointer-events:none;/);
  for (const selector of ['.m-under', '.m-under.m-left']) assert.ok(1.05 / (light(rule(selector).match(/background:(#[0-9a-f]{6});/)[1]) + .05) >= 4.5, selector);
});
test('the status list is a dialog like the others, with rows large enough for a thumb', () => {
  const dialog = between('<div class="modal-overlay" id="status-modal"', '<!-- LIEU MODAL -->');
  assert.match(dialog, /onclick="if\(event\.target===this\)closeStatusModal\(\)"/); assert.match(dialog, /<div class="modal-title">Status<\/div>\s*<button class="modal-close" aria-label="Close" onclick="closeStatusModal\(\)">/);
  assert.match(rule('.status-row'), /min-height:52px;.*color:var\(--text\);/); assert.doesNotMatch(dialog, /<input|<select|<textarea/, 'nothing in it can be lost');
});
test('the column under a carried card lights up in its own colour without moving, and the card in the hand has a deep shadow', () => {
  assert.match(rule('.kb-col::before'), /position:absolute;.*z-index:-1;pointer-events:none;.*opacity:0;\s*background:color-mix\(in srgb,var\(--c\) 9%,transparent\);box-shadow:inset 0 0 0 2px var\(--c\);/s);
  assert.equal(rule('.kb-col.kb-over::before'), 'opacity:1;'); assert.match(rule('.m-held'), /^opacity:\.28;$/);
  assert.match(block, /\.m-carry:not\(\.m-put\) \.task-card\{box-shadow:/); assert.match(block, /html\.dark \.m-carry:not\(\.m-put\) \.task-card\{box-shadow:/);
});
