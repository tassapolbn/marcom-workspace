/* Step 121: cards glide to their new place. The app's own board code and movement script run here
   together on a small page (mini-dom.mjs) whose positions are known. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const block = css.slice(css.indexOf('/* Step 121:'), css.indexOf('/* Step 122:'));
const statuses = ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled'];
const HEAD = 40, CARD = 100, COL = 200;

/* Six columns of 200 side by side, or under each other on a phone; a heading of 40, cards of 100 apart. */
function page({ phone = false, top = 100, reduced = false, cover = '', tab = 'tab-panel active' } = {}) {
  const at = { top, side: 300 }, timers = [], scrolled = [], saved = {};
  const box = (left, top, width, height) => ({ left, top, width, height });
  const cardsOf = col => col.querySelector('.kb-col-body').children.filter(el => el.matches('.task-card'));
  const heightOf = col => HEAD + (col.classList.contains('kb-col-folded') ? 0 : cardsOf(col).length * CARD);
  const dom = miniDom({ layout(el) {
    if (/hidden/.test(tab)) return null;
    if (el.classList.contains('m-leaving')) return box(0, 0, parseFloat(el.style.width), parseFloat(el.style.height));
    if (el.matches('.side-col>*')) return phone ? null : box(1000, at.side, 180, 60); /* a drawer on a phone */
    if (el === list) return box(0, at.top, 1200, 900);
    const col = el.closest('.kb-col'), shell = el.closest('.m-leaving');
    if (!col || shell) return null;
    const all = col.parentNode.children, i = all.indexOf(col);
    const left = phone ? 0 : i * COL, y = at.top + (phone ? all.slice(0, i).reduce((sum, c) => sum + heightOf(c), 0) : 0);
    if (el.matches('.kb-col-head')) return box(left, y, 180, HEAD);
    if (el.matches('.kb-col-count')) return box(left + 150, y + 10, 20, 20);
    if (!el.matches('.task-card') || col.classList.contains('kb-col-folded')) return null;
    return box(left, y + HEAD + cardsOf(col).indexOf(el) * CARD, 180, 90);
  } });
  const { document } = dom;
  document.body.innerHTML = '<div id="boot-cover" class="' + cover + '"></div><div class="' + tab + '" id="panel-boss"><div id="boss-list"></div><div class="side-col"><div class="widget"></div></div></div>';
  if (!cover) document.getElementById('boot-cover').remove();
  const list = document.getElementById('boss-list');
  const c = vm.createContext({ document, console: { error(...e) { throw Error(e.join(' ')); } }, innerWidth: 1200, innerHeight: 800,
    matchMedia: () => ({ matches: reduced }), localStorage: { getItem: key => saved[key] ?? null, setItem(key, value) { saved[key] = value; } },
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length; }, clearTimeout() {},
    scrollBy({ top, behavior }) { scrolled.push([top, behavior]); at.top -= top; at.side -= top; },
    SC: Object.fromEntries(statuses.map(s => [s, { l: s, i: 'ti-circle' }])), scColors: () => ['#fff', '#000'],
    tcLingerFrom: t => t.linger || '', tcLingerRec: t => t.linger ? { h: 88 } : null, isAutoArchived: () => false, isSoon: () => false,
    dueSortValue: t => t.due, skeletonHTML: () => '<p>Loading</p>', kbSearchSync() {}, kbSearchNote() {}, tcMomentGoOn() {},
    taskCardHTML: t => '<div class="task-card tc-' + t.status + '" draggable="true" data-id="' + t.id + '"><b>' + t.name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</b><select>'
      + statuses.map(s => '<option' + (s === t.status ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' });
  c.window = c;
  vm.runInContext(loading + motion + between('const KB_STATUS_ORDER=', 'function taskCardClick(') + between('function kbFilterPass(', 'const DONE_ARCHIVE_DAYS=')
    + between('function kanbanHTML(', '/* The board is rebuilt') + between('var __boardArgs=', 'function isUrl('), c);
  const tasks = [];
  const h = { c, dom, document, list, at, tasks, timers, scrolled, filter: 'all',
    put(id, status, due, more) { tasks.push({ id, status, due, name: 'Task ' + id, ...more }); return h; },
    set(id, change) { Object.assign(tasks.find(t => t.id === id), change); return h; },
    draw(still) { c.__boardArgs['boss-list'] = { tasks: tasks.map(t => ({ ...t })), who: 'boss', emptyId: '', filter: h.filter }; c.drawBoard('boss-list', still); return h; },
    card: id => list.querySelector('.task-card[data-id="' + id + '"]'),
    count: status => list.querySelector('.kb-col[data-status="' + status + '"]').querySelector('.kb-col-count'),
    /* What set off since the last look: {name: 'start, length, on top?'} */
    moves() {
      const found = {};
      list.querySelectorAll('.kb-col-head,.task-card[data-id],.m-leaving').concat(document.body.querySelectorAll('.side-col>*')).forEach(el => {
        el.animations.splice(0).forEach(a => {
          if (a.frames.length === 1) assert.equal(a.frames[0].offset, 0, 'a lone place is where the movement starts, not where it ends');
          const from = a.frames[0], name = el.dataset.id || (el.matches('.kb-col-head') ? 'heading ' + el.parentNode.dataset.status : el.matches('.m-leaving') ? 'picture' : 'beside');
          found[name] = [('opacity' in from ? 'fade ' + from.opacity + ' ' : '') + from.transform, a.options.duration + 'ms', ...(el.classList.contains('m-above') ? ['on top'] : [])].join(', ');
          (h.running ||= []).push(a);
        });
      });
      return found;
    },
    end() { h.moves(); (h.running || []).splice(0).forEach(a => { if (a.state === 'running') a.finish(); }); timers.splice(0).forEach(t => t.fn()); dom.reports(); return h; },
    left: () => document.body.querySelectorAll('.m-move,.m-above,.m-leaving,.m-roll,.m-down,[data-was],[data-kept]').length,
    /* The board now against one drawn in full, with everything that only belongs to the movement taken off. */
    right(when = '') {
      const now = list.cloneNode(), full = document.createElement('div');
      now.querySelectorAll('.m-leaving').forEach(el => el.remove());
      now.querySelectorAll('.m-roll').forEach(el => { el.textContent = el.textContent; el.removeAttribute('data-was'); });
      now.querySelectorAll('.m-roll,.m-move').forEach(el => el.classList.remove('m-roll', 'm-down', 'm-move', 'm-above'));
      full.innerHTML = c.kanbanHTML(tasks, 'boss', h.filter, []);
      const a = now.innerHTML, b = full.innerHTML; let i = 0;
      while (i < b.length && a[i] === b[i]) i++;
      assert.ok(a === b, 'the board is not right ' + when + ': ' + a.slice(Math.max(0, i - 60), i + 60) + ' <> ' + b.slice(Math.max(0, i - 60), i + 60));
      return h;
    } };
  return h;
}
const three = options => { const h = page(options).put('a', 'pending', 1).put('b', 'pending', 2).put('c', 'waiting', 3).draw(); h.first = h.moves(); return h.end(); };

test('a card with a new status travels to its new column on top; its neighbours close and open the gap; the rest stands still', () => {
  const h = three();
  assert.ok(Object.values(h.first).length && Object.values(h.first).every(move => move.startsWith('fade 0 ')), 'the first drawing only fades in');
  h.set('a', { status: 'waiting' }).draw();
  assert.deepEqual(h.moves(), { a: 'translate(-400px,0px), 320ms, on top', b: 'translate(0px,100px), 240ms', c: 'translate(0px,-100px), 240ms' });
  assert.equal(h.end().left(), 0, 'nothing of the movement is left behind');
  h.right();
});

test('the counts roll: the new number is there at once, the old one is only drawn, down when it shrinks', () => {
  const h = three().set('a', { status: 'waiting' }).draw();
  const [from, to] = [h.count('pending'), h.count('waiting')];
  assert.deepEqual([from.textContent, from.getAttribute('data-was'), from.className], ['1', '2', 'kb-col-count m-down m-roll']);
  assert.deepEqual([to.textContent, to.getAttribute('data-was'), to.className], ['2', '1', 'kb-col-count m-roll']);
  assert.equal(h.count('done').className, 'kb-col-count', 'a count that stays the same does not roll');
  h.end();
  assert.equal(from.outerHTML, '<span class="kb-col-count">1</span>');
});

test('only the cards that changed are made anew; the others stay the same elements', () => {
  const h = three(), a = h.card('a'), b = h.card('b'), c = h.card('c'), head = h.list.querySelector('.kb-col[data-status="on-hold"]').firstElementChild;
  h.set('a', { status: 'waiting' }).draw();
  assert.notEqual(h.card('a'), a);
  assert.ok(h.card('b') === b && h.card('c') === c && head.isConnected);
  h.end().set('b', { name: 'Renamed <b>&amp;' }).draw();
  assert.notEqual(h.card('b'), b);
  assert.equal(h.card('b').firstElementChild.textContent, 'Renamed <b>&amp;', 'the words a person typed stay words');
  assert.equal(h.card('c'), c);
});

test('a card somebody touched is made anew, so a choice that was not saved never stays on the screen', () => {
  const h = three(), c = h.card('c'), b = h.card('b');
  c.querySelector('select').selectedIndex = 4;
  b.classList.add('tc-new-flash');
  h.set('a', { status: 'waiting' }).draw();
  assert.notEqual(h.card('c'), c); assert.equal(h.card('c').querySelector('select').selectedIndex, 2);
  assert.notEqual(h.card('b'), b);
  const kept = h.card('c');
  kept.draggable = false; /* a press on its status list */
  h.end().set('a', { status: 'on-hold' }).draw();
  assert.notEqual(h.card('c'), kept);
});

test('hundreds of random changes: the board always equals one drawn in full', () => {
  let seed = 121; const pick = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (const phone of [false, true]) {
    const h = page({ phone }); let next = 0, kept = 0, same = 0;
    for (let i = 0; i < 12; i++) h.put('t' + next++, statuses[pick(6)], pick(40));
    h.draw();
    for (let k = 0; k < 250; k++) {
      const before = new Map(h.list.querySelectorAll('.task-card[data-id]').map(el => [el.dataset.id, [el, el.__html]])), t = h.tasks[pick(h.tasks.length)] || {}, what = pick(9);
      if (what < 3) t.status = statuses[pick(6)];
      else if (what === 3) t.due = pick(40);
      else if (what === 4) t.name = 'Name ' + k;
      else if (what === 5) h.put('t' + next++, statuses[pick(6)], pick(40));
      else if (what === 6 && h.tasks.length > 4) h.tasks.splice(h.tasks.indexOf(t), 1);
      else if (what === 7) h.filter = ['all', 'all', 'pending', 'done', 'canceled'][pick(5)];
      else t.linger = t.linger ? '' : 'pending';
      h.draw(pick(4) === 0);
      if (pick(3)) h.end();
      h.right('after change ' + k);
      h.list.querySelectorAll('.task-card[data-id]').forEach(el => { const was = before.get(el.dataset.id); if (was && was[1] === el.__html) { same++; if (was[0] === el) kept++; } });
    }
    assert.equal(h.end().left(), 0);
    assert.equal(kept, same, 'and no unchanged card was thrown away');
  }
});

test('one task listed twice does not lose a card', () => {
  const h = three().put('c', 'waiting', 3).draw();
  assert.equal(h.list.querySelectorAll('.task-card[data-id="c"]').length, 2);
  h.end().set('a', { status: 'waiting' }).draw();
  assert.equal(h.list.querySelectorAll('.task-card[data-id="c"]').length, 2);
});

test('if a board is not as expected it is drawn again in full', () => {
  const h = three(), errors = [];
  h.c.console.error = (...e) => errors.push(e[0]);
  h.list.querySelector('.kb-col-body').remove();
  h.set('a', { status: 'waiting' }).draw();
  assert.deepEqual(errors, ['[board] drawn again in full']);
  assert.equal(h.right().end().left(), 0);
});

test('a new card fades in; a deleted one fades out as a picture nobody can press, find or hear', () => {
  const h = three().put('d', 'pending', 0).draw();
  assert.deepEqual(h.moves(), { d: 'fade 0 translate(0px,10px) scale(0.97), 240ms', a: 'translate(0px,-100px), 240ms', b: 'translate(0px,-100px), 240ms' });
  h.end().tasks.splice(h.tasks.findIndex(t => t.id === 'a'), 1);
  h.draw();
  const picture = h.list.querySelector('.m-leaving');
  assert.deepEqual([picture.getAttribute('aria-hidden'), picture.inert, picture.style.width, picture.style.height], ['true', true, '180px', '90px']);
  assert.equal(picture.firstElementChild.textContent.startsWith('Task a'), true);
  assert.equal(picture.querySelector('[data-id]'), null);
  assert.deepEqual(h.moves(), { picture: 'fade 1 translate(0px,240px) scale(1), 160ms', b: 'translate(0px,100px), 240ms' });
  assert.equal(h.end().left(), 0);
});

test('into a folded shelf the card shrinks into the count of that shelf', () => {
  const h = three(), a = h.card('a');
  h.set('a', { status: 'done' }).draw();
  const picture = h.list.querySelector('.m-leaving'), [run] = picture.animations;
  assert.equal(picture.firstElementChild, a);
  assert.equal(run.options.duration, 320);
  assert.deepEqual(run.frames.at(-1), { opacity: 0, transform: 'translate(870px,75px) scale(0.12)' }, 'the middle of the picture ends on the middle of the count');
  assert.equal(h.count('done').textContent, '1');
  h.end().set('a', { name: 'Kept in the shelf' }).draw();
  assert.equal(h.end().left(), 0);
  assert.ok(h.card('a').closest('.kb-col-folded'), 'the card itself is in the shelf');
});

test('folding a shelf by hand: its cards shrink away as pictures and stay in the shelf themselves', () => {
  const h = three().put('d', 'done', 1); h.c.kbFoldSet('boss', 'done', false); h.draw().end();
  const d = h.card('d');
  h.c.kbFoldSet('boss', 'done', true); h.draw();
  const picture = h.list.querySelector('.m-leaving');
  assert.ok(picture.firstElementChild !== d && picture.textContent.startsWith('Task d'));
  assert.ok(h.card('d') === d && d.closest('.kb-col-folded'));
  assert.equal(h.end().left(), 0);
  h.right();
});

test('a second change in the middle of a move: every card goes on from where it is, still on top', () => {
  const h = three().set('a', { status: 'waiting' }).draw(), a = h.card('a'), b = h.card('b');
  h.moves(); a.offset = { x: -150, y: 0 }; b.offset = { x: 0, y: 30 };
  h.set('c', { name: 'Renamed' }).draw();
  assert.ok(h.card('a') === a && h.card('b') === b, 'a card on its way is not taken for a changed one');
  assert.deepEqual(h.moves(), { a: 'translate(-150px,0px), 320ms, on top', b: 'translate(0px,30px), 240ms' });
  h.dom.reports(); /* the browser tells later that the first move was cancelled */
  assert.ok(a.classList.contains('m-above') && a.classList.contains('m-move'));
  assert.equal(h.end().left(), 0);
});

test('cards on the move are solid and lie over a card that is fading away; only one going into a shelf flies on top', () => {
  const h = three(); h.tasks.shift(); h.draw();
  assert.equal(h.list.querySelector('.m-leaving').className, 'kb-col-body m-leaving');
  assert.ok(h.card('b').classList.contains('m-move'));
  const widget = h.document.querySelector('.side-col').firstElementChild; h.at.side = 200;
  assert.equal(widget.className, 'widget', 'the blocks beside keep their own looks');
  h.end().set('b', { status: 'done' }).draw();
  assert.equal(h.list.querySelector('.m-leaving').className, 'kb-col-body m-leaving m-above');
  assert.match(block, /\.kanban-board,#ov-deadlines,#evb-body\{isolation:isolate;\}/);
  assert.match(block, /\.m-leaving\{[^}]*z-index:-1;/); assert.match(block, /\.m-leaving\.m-above\{z-index:5;\}/);
  assert.match(block, /\.m-move\{transition:none!important;\}/, 'solid at once, not over the length of the movement');
});

test('a way too long to follow: the card leaves in that direction and arrives at the other end', () => {
  const h = page({ phone: true }).put('a', 'pending', 1);
  for (let i = 0; i < 6; i++) h.put('p' + i, 'pending', 2 + i);
  h.put('w', 'waiting', 9).draw().moves();
  h.end().set('a', { status: 'waiting' }).draw();
  const moves = h.moves();
  assert.equal(moves.a, 'fade 0 translate(0px,-46px), 240ms');
  assert.equal(moves.picture, 'fade 1 translate(0px,140px) scale(1), 160ms');
  assert.equal(moves.p0, 'translate(0px,100px), 240ms');
  assert.equal(h.end().left(), 0);
});

test('what you are reading stays where it is when only something above it changes', () => {
  const h = page({ phone: true, top: -500 }).put('a', 'pending', 1);
  for (let i = 0; i < 9; i++) h.put('p' + i, 'pending', 2 + i);
  h.draw().moves(); h.end();
  const place = () => h.card('p5').getBoundingClientRect().top, before = place();
  h.tasks.shift(); h.draw();
  assert.deepEqual(JSON.parse(JSON.stringify(h.scrolled)), [[-100, 'instant']]);
  assert.equal(place(), before);
  assert.deepEqual(h.moves(), {}, 'and nothing on the screen moves');
  h.end().set('p6', { status: 'on-hold' }).draw();
  assert.equal(h.scrolled.length, 1, 'a change on the screen itself never scrolls the page');
  h.end().tasks.splice(0, 1); h.tasks.splice(h.tasks.findIndex(t => t.id === 'p7'), 1); h.draw();
  assert.equal(h.scrolled.length, 1, 'nor do two changes, one above and one on the screen');
});

test('the blocks beside the board close their gap with it', () => {
  const h = three(), draw = h.draw;
  h.set('a', { status: 'waiting' }); h.at.side = 300;
  const set = h.c.boardPatch; h.c.boardPatch = (...args) => { h.at.side = 220; return set(...args); };
  draw();
  assert.equal(h.moves().beside, 'translate(0px,80px), 240ms');
});

test('no movement where nobody can see it or somebody asked for less; the board is right all the same', () => {
  const cases = { 'less motion': { reduced: true }, 'another tab': { tab: 'tab-panel' }, 'not on the page': { tab: 'tab-panel active hidden' }, 'under the loading cover': { cover: 'busy' }, 'below the screen': { top: 900 } };
  for (const [name, options] of Object.entries(cases)) {
    const h = three(options).set('a', { status: 'waiting' }).draw();
    assert.deepEqual(h.moves(), {}, name); assert.equal(h.left(), 0, name); h.right(name);
  }
  const away = three(); away.document.visibilityState = 'hidden';
  assert.deepEqual(away.set('a', { status: 'waiting' }).draw().moves(), {}, 'a window in the background');
  assert.ok(Object.keys(three({ cover: 'done' }).set('a', { status: 'waiting' }).draw().moves()).length, 'it moves once the cover is lifting');
  const typing = three().set('a', { status: 'waiting' }).draw(true);
  assert.deepEqual(typing.moves(), {}, 'typing in the search is answered at once');
  assert.match(between('function kbSearchRender(', '\n}'), /drawBoard\([^)]*,true\)/);
});

test('the numbers beside a name follow with the change, and only whole numbers roll', () => {
  const h = page(), { count } = h.c.MarcomMotion, el = h.document.createElement('b');
  h.list.appendChild(el); el.getClientRects = () => [{}]; el.textContent = '6';
  count(el, 5);
  assert.deepEqual([el.textContent, el.getAttribute('data-was'), el.classList.contains('m-down')], ['5', '6', true]);
  count(el, 7);
  assert.deepEqual([el.textContent, el.getAttribute('data-was'), el.classList.contains('m-down')], ['7', '5', false], 'again in the middle of a roll');
  h.end();
  assert.equal(el.outerHTML, '<b class="">7</b>');
  count(el, 'None'); assert.equal(el.outerHTML, '<b class="">None</b>');
  count(null, 3);
  for (const start of ['function renderBoss(){', 'function renderMember(']) assert.match(between(start, '\n}'), /if\(window\.headCounts\)headCounts\(/);
});

test('Deadlines, the event list, Today and the board of one event glide as well', () => {
  assert.match(html, /class="ov-dl" data-key="/);
  for (const [name, items] of [['DL_GLIDE', '.ov-dl'], ['EVB_GLIDE', '.evb-row'], ['DAY_GLIDE', '.myday-row'], ['EWS_GLIDE', '.ews-ownwrap']]) {
    const at = html.search(new RegExp('(?:var|const) ' + name + '='));
    assert.ok(at > 0 && html.slice(at, at + 260).includes(items), name);
    assert.ok(html.split(name).length > 2, name + ' is used');
  }
});

test('the movement uses the shared timings, solid colours on the way, and no movement of its own at rest', () => {
  const root = html.match(/--m-press:[^}]*/)[0], token = name => root.match(new RegExp('--m-' + name + ':([^;}]+)'))[1];
  for (const [name, length, curve] of [['timing', 'move', 'enter'], ['across', 'large', 'spring'], ['away', 'small', 'enter'], ['inside', 'large', 'leave']]) {
    const [, ms, easing] = motion.match(new RegExp('var ' + name + " = \\{duration:(\\d+), easing:'([^']+)'"));
    assert.deepEqual([ms + 'ms', easing], [token(length), token(curve)], name);
  }
  assert.match(block, /#panel-overview :is\(\.ov-dl,\.evb-row\)\.m-move,#panel-overview \.m-leaving>:is\(\.ov-dl,\.evb-row\)\{background:var\(--surface\)!important;\}/, 'a row of the Overview has no ground of its own at rest');
  assert.match(css.slice(css.indexOf('/* Step 125:')), /html\.dark \.kb-col-body \.task-card[^{]*\{background:var\(--surface\);\}/, 'a card is solid at all times (step 125)');
  assert.match(block, /\.m-leaving\{position:fixed;[^}]*pointer-events:none;\}/);
  for (const [, selector] of block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|\})\s*([^@{}]+)\{/g))
    if (!/^(to|from|\.kanban-board,#ov-deadlines,#evb-body)$/.test(selector.trim())) assert.match(selector, /\.m-(move|above|leaving|roll)/, 'only things on the move: ' + selector.trim());
});
