/* Step 123: a card opens out of itself. The app's own dialog, movement and draft code run here
   together on a small page (mini-dom.mjs). Places, clock, frames, fingers and keyboard are the test's. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js'), dialogs = read('assets/ui-dialogs.js'), draft = read('assets/task-draft.js');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const next = css.indexOf('/* Step 124:');
const block = css.slice(css.indexOf('/* Step 123: a card'), next < 0 ? undefined : next).replace(/\/\*[\s\S]*?\*\//g, '');
const plain = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));
const ENTER = 'cubic-bezier(.2,.8,.2,1)';

const dialog = (id, title, fields) => '<div class="modal-overlay" id="' + id + '"><div class="modal"><div class="modal-header"><div class="modal-title">' + title + '</div><button class="modal-close" onclick="cross(' + id + ')"></button></div>'
  + '<div class="modal-body" id="' + id + '-body">' + fields + '</div><div class="modal-footer"><button class="cancel"></button><button class="save"></button></div></div></div>';
const WINDOW = { left: 0, top: 0 };
/* A dialog of 540 by 640 in the middle of a window of 1200 by 800; on a phone 390 wide, from 20 to 844. */
function page({ phone = false, reduced = false } = {}) {
  const listeners = [], frames = [], timers = [], records = [], store = new Map(), places = new Map(), looks = new Map(), styleReads = [];
  let clock = 1e6, watch = null;
  const box = phone ? { left: 0, top: 20, width: 390, height: 824 } : { left: 330, top: 80, width: 540, height: 640 };
  const dom = miniDom({ layout(el) {
    if (el.closest('.modal-overlay:not(.open)') || el.closest('.away')) return null; /* a hidden tab keeps its places (step 120) */
    if (el.matches('.modal-overlay')) return { ...WINDOW, width: phone ? 390 : 1200, height: phone ? 844 : 800 };
    return places.get(el) || (el.closest('.modal') ? box : null);
  } });
  const { document } = dom, E = dom.Element.prototype;
  const add = on => (type, fn, options) => { const capture = options === true || !!options?.capture; if (!listeners.some(l => l.on === on && l.type === type && l.fn === fn && l.capture === capture)) listeners.push({ on, type, fn, capture, passive: options?.passive }); };
  const { setAttribute, focus, animate } = E;
  Object.assign(E, {
    addEventListener(...args) { add(this)(...args); }, removeEventListener() {},
    /* As in a browser: every change of a class is reported, a moment later. */
    setAttribute(name, value) { const oldValue = this.getAttribute(name); setAttribute.call(this, name, value); if (name === 'class') records.push({ target: this, oldValue }); },
    /* What is not shown cannot take the keyboard, and now and then the browser refuses it (h.refuse). */
    focus(options) { if (!this.isConnected || this.closest('.modal-overlay:not(.open)')) return; if (h.refuse) { h.refuse--; return; } focus.call(this, options); },
    animate(...args) { const a = animate.apply(this, args); a.playbackRate = 1; Object.defineProperty(a, 'playState', { get() { return this.state; } }); a.reverse = function () { this.playbackRate *= -1; }; a.ends = clock + args[1].duration; h.said.push('moves'); return a; },
    getAnimations() { return this.animations.filter(a => a.state === 'running'); },
    scrollIntoView(options) { h.said.push(['into view', this.id, options.block]); },
    click() { h.send('click', this, { isTrusted: false }); this.act(); },
    act() { const el = this.closest('[onclick]'), code = el && el.getAttribute('onclick'); if (code && h.does[code.split('(')[0]]) h.does[code.split('(')[0]](code); },
  });
  for (const [name, value] of Object.entries({ offsetLeft: box.left, offsetTop: box.top, offsetWidth: box.width, clientHeight: phone ? 844 : 800, scrollTop: 0 })) Object.defineProperty(E, name, { value, writable: true, configurable: true });
  Object.defineProperty(E, 'offsetHeight', { get() { return this.matches('.modal-footer') ? 74 : box.height; } });
  Object.defineProperty(E, 'tabIndex', { get() { return this.hasAttribute('tabindex') ? +this.getAttribute('tabindex') : /^(BUTTON|INPUT|SELECT|TEXTAREA|A)$/.test(this.tagName) ? 0 : -1; }, set(value) { this.setAttribute('tabindex', value); } });
  const view = { height: 844, offsetTop: 0, scale: 1 };
  view.addEventListener = add(view);
  document.addEventListener = add(document);
  document.documentElement = document.body;
  class Clock extends Date { constructor(...args) { super(...(args.length ? args : [clock])); } static now() { return clock; } }
  const c = vm.createContext({ document, console, Date: Clock, innerWidth: phone ? 390 : 1200, innerHeight: phone ? 844 : 800, visualViewport: view, performance: { now: () => clock },
    matchMedia: query => ({ get matches() { return query.includes('reduce') ? reduced : h.phone; } }), requestAnimationFrame(fn) { frames.push(fn); return frames.length; }, addEventListener(...args) { add(c)(...args); },
    setTimeout(fn, ms) { timers.push({ fn, at: clock + ms, id: timers.length + 1 }); return timers.length; }, clearTimeout(id) { timers.forEach(t => { if (t.id === id) t.fn = null; }); },
    getComputedStyle: el => { styleReads.push(el); return { transform: 'none', clipPath: 'none', transformOrigin: box.width / 2 + 'px ' + box.height / 2 + 'px', borderTopLeftRadius: '0px', ...looks.get(el) }; },
    MutationObserver: function (fn) { watch = fn; this.observe = () => {}; },
    localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) },
    modalState: null, modalLinks: [], eventEditId: null, evtPeopleGet: () => [],
    uiToast: text => h.toasts.push(text), uiConfirm: question => { h.asked.push(question.title); return new Promise(resolve => { h.reply = resolve; }); },
    closeModal: () => h.shut('modal'), closeEventModal: () => h.shut('event-modal') });
  c.window = c;
  document.body.innerHTML = '<div class="tab-panel active" id="panel-boss"><div class="task-card" data-id="a" onclick="openEdit(a)" id="card"><div class="task-topic" id="topic">A</div><button id="more" onclick="more()"></button></div>'
    + '<button id="add" onclick="openAdd()">Add Task</button><button id="row" onclick="openEdit(a)">A row of Today</button><button id="note" onclick="openNote()"></button><button id="event" onclick="openEvent()"></button><button id="list" onclick="openList()"></button><div id="plain"></div></div>'
    + '<div class="tab-panel" id="panel-dew"><div class="task-card" data-id="a" id="hidden"></div></div>'
    + dialog('modal', 'Edit Task', '<input id="m-topic"><textarea id="m-desc"></textarea><select id="m-priority"></select>') + dialog('note-modal', 'Add Note', '<textarea id="nm-content"></textarea>') + dialog('event-modal', 'Add Event', '<input id="ev-name">') + dialog('list-modal', 'Checklist', '<input id="list-name">') + dialog('settings-modal', 'Team Settings', '<input id="set-name">')
    + '<div class="modal-overlay" id="uxp-modal"><div class="modal"><div class="modal-header"><button class="modal-close"></button></div><button id="uxp-ok"></button></div></div><div class="cmdk-overlay" id="cmdk"><button id="found"></button></div><div id="uxp-toasts"></div>';
  const el = id => { const found = document.getElementById(id); assert.ok(found, id); return found; };
  const flush = () => { while (records.length) { const list = records.splice(0); watch(list); } };
  const h = { c, dom, document, el, places, looks, view, frames, store, listeners, styleReads, toasts: [], asked: [], said: [], refuse: 0, phone,
    api: () => c.MarcomDialogs, box: id => el(id || 'modal').querySelector('.modal'), at: () => (document.activeElement.id || document.activeElement.className), open: () => document.querySelectorAll('.modal-overlay.open').map(o => o.id).join('+') || '-',
    moves: id => h.box(id).animations, running: id => h.box(id).getAnimations(),
    show(id) { el(id).classList.add('open'); flush(); return h; }, shut(id) { el(id).classList.remove('open'); flush(); return h; },
    does: { more() { h.does.openEdit(); }, openEdit() { c.modalState = { who: 'boss', editId: 'a' }; el('modal').classList.add('open'); }, openNote() { el('note-modal').classList.add('open'); }, openEvent() { el('event-modal').classList.add('open'); }, openList() { el('list-modal').classList.add('open'); },
      openAdd() { c.modalState = { who: 'boss', editId: null }; el('modal').classList.add('open'); const first = el('m-topic'); first.focus({ preventScroll: true }); h.said.push('asked for the cursor'); if (document.activeElement !== first) c.MarcomDialogs.enter(el('modal'), first); },
      cross(code) { h.said.push(code); if (/\(modal/.test(code)) c.requestCloseModal(); else if (/event/.test(code)) c.requestCloseEventModal(); else if (/list/.test(code)) c.MarcomDialogs.requestClose('list-modal', 'Discard your changes?', () => h.shut('list-modal')); else el(code.slice(6, -1)).classList.remove('open'); } },
    send(type, target, extra) {
      const event = { type, target, isTrusted: true, defaultPrevented: false, cancelable: true, timeStamp: clock, ...extra, preventDefault() { if (this.cancelable) this.defaultPrevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
      const path = []; for (let on = target; on && on !== document; on = on.parentNode) path.push(on); if (target !== view) path.push(document, c);
      const run = (on, capture) => listeners.filter(l => l.on === on && l.type === type && l.capture === capture).forEach(l => event.stopped || l.fn(event));
      [...path].reverse().forEach(on => run(on, true)); path.forEach(on => run(on, false)); flush();
      return event;
    },
    /* A press with the mouse or a finger: a button and a field take the keyboard, a card does not. */
    press(id) { const target = typeof id === 'string' ? el(id) : id, stop = target.closest('button,input,textarea,select'); h.send('pointerdown', target); document.activeElement = stop || document.body; const event = h.send('click', target); if (!event.stopped) target.act(); flush(); return h; },
    key(key, extra) { return h.send('keydown', document.activeElement, { key, ...extra }); },
    /* A real change by hand: the field, and the event the app hears. */
    type(id, value) { el(id).value = value; h.send('input', el(id)); return h; },
    frame(times = 1) { while (times--) { clock += 16; frames.splice(0).forEach(fn => fn()); flush(); } return h; },
    wait(ms) { clock += ms; document.querySelectorAll('.modal').forEach(box => box.getAnimations().forEach(a => a.ends <= clock && a.finish())); timers.filter(t => t.fn && t.at <= clock).forEach(t => { const { fn } = t; t.fn = null; fn(); }); flush(); return h; },
    keyboard(height, offsetTop = 0, scale = 1) { Object.assign(view, { height, offsetTop, scale }); h.send('resize', view); return h; },
    /* A finger: from a thing, by steps of [right, down, after so many ms]. Returns its events. */
    finger(target, steps, { end = 'touchend', rest = 8, from = [150, 60], fingers = 1, cancelable = true } = {}) {
      let [x, y] = from; const touches = () => Array.from({ length: fingers }, (_, i) => ({ clientX: x + i * 60, clientY: y })), list = [h.send('touchstart', target, { touches: touches() })];
      for (const [dx, dy, ms = 16] of steps) { x += dx; y += dy; clock += ms; list.push(h.send('touchmove', target, { touches: touches(), cancelable })); }
      if (end) { clock += rest; list.push(h.send(end, target, { touches: [] })); }
      return list;
    } };
  document.activeElement = document.body;
  vm.runInContext(motion, c); vm.runInContext(dialogs, c); vm.runInContext(draft, c);
  places.set(el('card'), { left: 100, top: 300, width: 240, height: 150 }); looks.set(el('card'), { borderTopLeftRadius: '16px' });
  places.set(el('add'), { left: 900, top: 200, width: 100, height: 40 }); looks.set(el('add'), { borderTopLeftRadius: '30px' });
  places.set(el('row'), { left: 40, top: 500, width: 700, height: 36 });
  return h;
}
/* Where a frame of the movement puts the dialog in the window: its corner, its width, and how much of its height is not cut away. */
function shape(frame, { left, top, width, height } = { left: 330, top: 80, width: 540, height: 640 }) {
  const [, x, y, size] = frame.transform.match(/^translate\((.+)px,(.+)px\) scale\((.+)\)$/).map(Number), [, cut, round] = frame.clipPath.match(/^inset\(0 0 (.+)px round (.+)px\)$/).map(Number);
  const about = value => Math.round(value * 10) / 10;
  return { left: about(left + width / 2 * (1 - size) + x), top: about(top + height / 2 * (1 - size) + y), width: about(width * size), height: about((height - cut) * size), round: about(round * size) };
}
const REST = { transform: 'none', clipPath: 'inset(-48px round 16px)' };

test('the dialog starts exactly on the pressed card, whatever part of it was pressed, and opens to its own place', () => {
  for (const pressed of ['topic', 'card', 'more']) {
    const h = page(); h.places.set(h.el('more'), { left: 300, top: 310, width: 30, height: 30 }); h.press(pressed); const [move] = h.moves();
    assert.equal(h.moves().length, 1);
    assert.deepEqual(shape(move.frames[0]), { left: 100, top: 300, width: 240, height: 150, round: 16 });
    assert.deepEqual(move.frames[1], REST, 'its shadow is not cut off');
    assert.deepEqual(move.options, { duration: 320, easing: ENTER });
    assert.ok(h.el('modal').classList.contains('m-home'));
  }
});

test('closing takes it back into the card, or into the same card drawn again in the meantime', () => {
  const h = page().press('card'); h.running()[0].finish(); h.shut('modal');
  const home = h.moves()[1];
  assert.deepEqual(home.frames[0], REST); assert.deepEqual(shape(home.frames[1]), { left: 100, top: 300, width: 240, height: 150, round: 16 });
  assert.deepEqual(home.options, { duration: 240, easing: ENTER, fill: 'forwards' }, 'and stays there until it is gone');
  h.press('card'); h.running().at(-1).finish();
  const old = h.el('card'), again = old.cloneNode(); old.replaceWith(again); h.places.set(again, { left: 400, top: 340, width: 240, height: 120 }); h.shut('modal');
  assert.deepEqual(shape(h.moves().at(-1).frames[1]), { left: 400, top: 340, width: 240, height: 120, round: 0 });
  /* Anything else is found again by what it does, whatever stands in its name. */
  const n = page(), note = n.el('note'); note.setAttribute('onclick', 'openNote("a \\\\ b", \'c\')'); n.places.set(note, { left: 600, top: 100, width: 300, height: 90 }); n.press('note'); n.wait(400);
  const drawn = note.cloneNode(); note.replaceWith(drawn); n.places.set(drawn, { left: 20, top: 600, width: 300, height: 90 }); n.shut('note-modal');
  assert.equal(n.moves('note-modal').length, 2); assert.equal(shape(n.moves('note-modal')[1].frames[1]).left, 20);
});

test('a small button, a long row, and something at the edge of the window', () => {
  const add = shape(page().press('add').moves()[0].frames[0]);
  assert.deepEqual({ ...add, round: 0 }, { left: 896, top: 200, width: 108, height: 40, round: 0 }, 'never smaller than a fifth; then its middle is the middle of the button');
  assert.equal(add.round, 20, 'as round as the button really is: half its height at most');
  const h = page().press('row');
  assert.deepEqual(shape(h.moves()[0].frames[0]), { left: 200, top: 500, width: 540, height: 36, round: 0 }, 'never larger than itself; in a long row it starts as near to its place as it can');
  h.places.set(h.el('row'), { left: 400, top: 500, width: 700, height: 36 }); h.shut('modal'); h.wait(3000).press('row');
  assert.equal(shape(h.moves().at(-1).frames[0]).left, 400);
  h.shut('modal'); h.places.set(h.el('row'), { left: 0, top: 500, width: 1200, height: 36 }); h.wait(3000).press('row');
  assert.equal(shape(h.moves().at(-1).frames[0]).left, 330, 'straight up or down when the row lies over its place');
});

test('it comes out of the first place that can be seen: the search is gone, so out of the card of the open tab', () => {
  const h = page(); h.el('cmdk').classList.add('open'); h.places.set(h.el('found'), { left: 300, top: 100, width: 500, height: 40 });
  h.send('click', h.el('found')); h.el('cmdk').classList.remove('open'); h.does.openEdit(); h.send('nothing', h.document.body);
  assert.deepEqual(shape(h.moves()[0].frames[0]), { left: 100, top: 300, width: 240, height: 150, round: 16 });
  const other = page(); other.places.set(other.el('hidden'), { left: 5, top: 5, width: 50, height: 50 }); /* the first card with this number is on a tab that is not open */
  other.el('panel-boss').classList.remove('active'); other.el('panel-dew').classList.add('active'); other.press('card');
  assert.equal(shape(other.moves()[0].frames[0], undefined).left, -24, 'the same card on another tab counts only when that tab is open');
});

test('no growing out of something that cannot be seen, that was pressed long ago, or when less motion is wanted', () => {
  const none = (name, change, options, act = h => h.press('card')) => { const h = page(options); change(h); act(h); assert.equal(h.moves().length, 0, name); assert.ok(!h.el('modal').classList.contains('m-home'), name); assert.equal(h.open(), 'modal'); };
  for (const [name, top] of [['above the window', -150], ['below the window', 800]]) none(name, h => h.places.set(h.el('card'), { left: 100, top, width: 240, height: 150 }));
  none('beside the window', h => h.places.set(h.el('card'), { left: 1200, top: 300, width: 240, height: 150 }));
  none('in a folded part', h => h.el('card').classList.add('away'));
  none('less motion', () => {}, { reduced: true });
  none('the window is in the background', h => { h.document.visibilityState = 'hidden'; });
  none('pressed long before', h => { h.c.modalState = { editId: 'zzz' }; h.does.openEdit = () => h.el('modal').classList.add('open'); h.press('plain'); }, {}, h => { h.send('click', h.el('card')); h.wait(2001).show('modal'); });
  none('a key and no press', h => { h.does.openEdit = () => {}; h.press('card'); }, {}, h => { h.key('k', { ctrlKey: true }); h.show('modal'); });
  none('a key, although the keyboard is on a button', h => h.el('add').focus(), {}, h => { h.key('n'); h.show('modal'); });
});

test('closed while it opens and opened while it closes, it goes on from where it is', () => {
  const h = page().press('card'), half = { transform: 'matrix(.7, 0, 0, .7, -80, 20)', clipPath: 'inset(0px 0px 200px round 18px)' };
  h.looks.set(h.box(), half); h.shut('modal');
  assert.equal(h.moves()[0].state, 'idle', 'the first movement ends'); assert.deepEqual(h.moves()[1].frames[0], half); assert.equal(shape(h.moves()[1].frames[1]).left, 100);
  h.press('card');
  assert.equal(h.moves()[1].state, 'idle'); assert.deepEqual(h.moves()[2].frames, [half, REST]);
  h.moves()[2].finish(); h.shut('modal'); assert.deepEqual(h.moves()[3].frames[0], REST, 'but from its own place when it had arrived');
});

test('the small question on top of a dialog stays as it was', () => {
  const h = page().press('card'); h.show('uxp-modal');
  assert.equal(h.moves('uxp-modal').length, 0); assert.ok(!h.box('uxp-modal').hasAttribute('role')); assert.ok(!h.el('uxp-modal').classList.contains('m-home'));
});

test('on a phone it is a sheet: it starts to come up after the field has the cursor, and turns round where it is', () => {
  const h = page({ phone: true }).press('add'), [up] = h.moves();
  assert.deepEqual(h.said, ['asked for the cursor', 'moves'], 'an iPhone looks at that moment where the field is'); assert.equal(h.at(), 'm-topic');
  assert.deepEqual(up.frames, [{ transform: 'translateY(100%)' }, { transform: 'none' }]); assert.deepEqual(up.options, { duration: 320, easing: ENTER, fill: 'backwards' });
  assert.ok(!h.el('modal').classList.contains('m-home'));
  h.shut('modal'); assert.equal(up.playbackRate, -1, 'closed on its way up it turns round'); assert.equal(up.state, 'running');
  h.press('card'); assert.equal(up.playbackRate, 1, 'and round again'); assert.equal(h.moves().length, 1);
  up.finish(); h.shut('modal'); assert.equal(h.moves().length, 1, 'leaving is done by the style sheet');
  h.looks.set(h.box(), { transform: 'matrix(1, 0, 0, 1, 0, 300)' }); h.press('card'); assert.equal(h.moves().length, 1, 'and so is coming back while it leaves'); assert.equal(up.state, 'idle', 'nothing holds it back');
  h.looks.delete(h.box()); h.shut('modal').press('card'); assert.equal(h.moves().length, 2);
  assert.equal(page({ phone: true, reduced: true }).press('card').moves().length, 0, 'less motion: it is simply there');
});

test('the keyboard goes along into the dialog and back to what opened it', () => {
  const h = page().press('note'), box = h.box('note-modal');
  assert.ok(h.document.activeElement === box, 'the dialog itself: no keyboard opens on a phone'); assert.deepEqual(plain(box.lastFocus), { preventScroll: true });
  assert.deepEqual(['role', 'aria-modal', 'aria-labelledby', 'tabindex'].map(name => box.getAttribute(name)), ['dialog', 'true', 'note-modal-name', '-1']);
  assert.equal(h.el('note-modal-name').textContent, 'Add Note', 'and it has a name');
  h.shut('note-modal'); assert.equal(h.at(), 'note');
  h.press('add'); assert.equal(h.at(), 'm-topic', 'a field that has the cursor keeps it'); h.frame(8); assert.equal(h.at(), 'm-topic');
  h.shut('modal'); assert.equal(h.at(), 'add');
  h.el('m-priority').focus.call(h.el('note')); h.send('keydown', h.el('note'), { key: 'Enter' }); h.show('note-modal').shut('note-modal'); assert.equal(h.at(), 'note', 'also when it was opened with a key');
  h.press('card'); h.shut('modal'); assert.ok(h.document.activeElement === h.document.body, 'a card has no place for the keyboard');
});

test('it goes back to the same button when the page was drawn again in the meantime', () => {
  const h = page().press('note'), old = h.el('note'), drawn = old.cloneNode(); drawn.id = 'drawn'; old.replaceWith(drawn); h.shut('note-modal'); assert.equal(h.at(), 'drawn');
  const gone = page().press('note'); gone.el('note').remove(); gone.shut('note-modal'); assert.ok(gone.document.activeElement === gone.document.body, 'and to nothing when there is none any more');
});

test('a dialog that follows another one goes back to where that one came from', () => {
  const h = page(), next = h => { h.el('event-modal').querySelector('.save').focus(); h.does.after = () => { h.el('event-modal').classList.remove('open'); h.el('list-modal').classList.add('open'); }; h.el('event-modal').querySelector('.save').setAttribute('onclick', 'after()'); h.press(h.el('event-modal').querySelector('.save')); return h; };
  h.places.set(h.el('event'), { left: 100, top: 300, width: 200, height: 40 }); h.el('event').focus(); next(h.press('event')); assert.equal(h.open(), 'list-modal'); assert.ok(h.el('list-modal').classList.contains('m-home'), 'it comes out of the same button'); h.shut('list-modal'); assert.equal(h.at(), 'event');
  const drawn = page(); drawn.press('event'); next(drawn); const old = drawn.el('event'), again = old.cloneNode(); again.id = 'again'; old.replaceWith(again); drawn.shut('list-modal'); assert.equal(drawn.at(), 'again', 'also when the page was drawn again');
  const over = page().press('event'); over.el('event-modal').querySelector('.save').focus(); over.key('n'); over.show('list-modal'); over.shut('list-modal'); assert.equal(over.at(), 'save', 'one on top of another gives it back to that one'); over.shut('event-modal'); assert.equal(over.at(), 'event');
});

test('it does not go back to a field, nor away from where somebody put it since', () => {
  const h = page(); h.el('panel-boss').innerHTML += '<input id="search">'; h.el('search').focus(); h.key('n'); h.show('note-modal'); h.shut('note-modal');
  assert.ok(h.document.activeElement === h.document.body, 'on a phone a field would open the keyboard again');
  h.press('note'); h.el('add').focus(); h.shut('note-modal'); assert.equal(h.at(), 'add');
  const own = page(); own.box('note-modal').setAttribute('role', 'alertdialog'); own.press('note'); assert.ok(!own.box('note-modal').hasAttribute('aria-labelledby'), 'a dialog that says what it is is left as it is');
});

test('a cursor that the browser refuses is offered again for a few frames, until it is taken', () => {
  for (const [refuse, frame] of [[2, 1], [5, 2], [10, 5]]) {
    const h = page(); h.refuse = refuse; h.press('add'); assert.ok(h.document.activeElement !== h.el('m-topic'));
    h.frame(frame + 1); assert.equal(h.at(), 'm-topic', refuse + ' refusals');
    h.type('m-topic', 'x'); h.el('m-desc').focus(); h.frame(8); assert.equal(h.at(), 'm-desc', 'then it is left alone');
  }
  const never = page(); never.refuse = 1e6; never.press('add').frame(8); assert.equal(never.frames.length, 0, 'it gives up'); assert.ok(1e6 - never.refuse <= 16);
  const gone = page(); gone.refuse = 3; gone.press('add').shut('modal'); gone.refuse = 0; gone.frame(8); assert.ok(gone.document.activeElement !== gone.el('m-topic'));
  const box = page(); box.refuse = 1; box.press('add'); assert.ok(box.document.activeElement === box.box(), 'the dialog may have it for a moment'); box.frame(); assert.equal(box.at(), 'm-topic', 'the field gets it all the same');
  const two = page(); two.refuse = 2; two.press('note'); two.show('event-modal'); two.refuse = 0; two.frame(3); assert.ok(two.document.activeElement === two.box('event-modal'), 'the upper one of two'); assert.equal(two.box('note-modal').lastFocus, undefined, 'and never the other');
});

test('the Tab key goes round inside the dialog on top', () => {
  const h = page().press('card'), box = h.box(), stops = box.querySelectorAll('button,input,textarea,select'), tab = (el, shiftKey = false) => { h.document.activeElement = el; const event = h.key('Tab', { shiftKey }); return [event.defaultPrevented, stops.indexOf(h.document.activeElement)]; };
  assert.equal(stops.length, 6);
  assert.deepEqual(tab(stops[5]), [true, 0]); assert.deepEqual(tab(stops[0], true), [true, 5]); assert.deepEqual(tab(box, true), [true, 5]);
  assert.deepEqual(tab(h.document.body), [true, 0], 'from nowhere into the dialog, not into the page under it'); assert.deepEqual(tab(h.document.body, true), [true, 5]);
  for (const [el, shift] of [[stops[2], false], [stops[2], true], [stops[0], false], [stops[5], true], [box, false]]) assert.equal(tab(el, shift)[0], false, 'the rest is the browser\'s');
  h.box().querySelector('.save').disabled = true; assert.deepEqual(tab(stops[4]), [true, 0], 'a button that is off is no stop'); assert.equal(h.key('ArrowDown').defaultPrevented, false);
  for (const id of ['uxp-modal', 'cmdk']) { h.el(id).classList.add('open'); assert.equal(tab(h.document.body)[0], false, id + ' has its own keys'); h.el(id).classList.remove('open'); }
  for (const shift of [false, true]) assert.equal(tab(h.el('add'), shift)[0], false, 'nor when the keyboard is somewhere else, in the chat for example');
  h.shut('modal'); assert.equal(tab(h.document.body)[0], false);
});

const DOWN = Array.from({ length: 10 }, () => [0, 20]), SLOW = Array.from({ length: 10 }, () => [0, 9, 40]);
test('pulled down far enough or fast enough the sheet closes; anything else leaves it open', () => {
  const pull = (name, closes, steps, options = {}) => { const h = page({ phone: options.computer ? false : true }).press('card'); options.before?.(h); const head = h.box().querySelector(options.on || '.modal-header'); h.finger(head, steps, options); assert.equal(h.open(), closes ? '-' : 'modal', name); assert.ok(!h.el('modal').classList.contains('m-pull'), name); assert.equal(h.box().style.transform || '', '', name); return h; };
  pull('far', true, DOWN); pull('by its content', true, DOWN, { on: '#m-topic' }); pull('fast: 45 pixels in 48 ms', true, [[0, 15], [0, 15], [0, 15], [0, 15]]);
  pull('not far and slow', false, SLOW); pull('fast but only a touch', false, [[0, 14], [0, 14], [0, 14]]); pull('fast, then held still', false, [[0, 15], [0, 15], [0, 15], [0, 15]], { rest: 120 });
  pull('far, held still, let go', true, DOWN, { rest: 500 }); pull('far, and the thumb slips up a little', true, [...DOWN, [0, -3, 200]]); pull('fast on a busy phone that reports only two touches', true, [[0, 15], [0, 60, 80]]);
  pull('up again', false, [...DOWN, ...DOWN.map(() => [0, -19])]); pull('let go while moving up', false, [...DOWN, [0, -10], [0, -10], [0, -10]]); pull('the same slowly, on a phone that reports few touches', false, [...DOWN, [0, -5, 33], [0, -5, 33], [0, -5, 33], [0, -5, 33]], { rest: 33 });
  pull('interrupted by the phone', false, DOWN, { end: 'touchcancel' }); pull('two fingers', false, DOWN, { fingers: 2 });
  pull('sideways', false, [[20, 3], ...DOWN]); pull('up', false, [[0, -8], ...DOWN]);
  pull('the browser scrolls already', false, DOWN, { cancelable: false }); pull('its content is scrolled down', false, DOWN, { on: '#m-topic', before: h => { h.box().scrollTop = 40; } });
  pull('by the heading that does not matter', true, DOWN, { before: h => { h.box().scrollTop = 40; } });
  pull('a part of it is scrolled down', false, DOWN, { on: '#m-desc', before: h => { h.el('m-desc').scrollTop = 12; } });
  pull('in the field in use the finger moves the cursor', false, DOWN, { on: '#m-desc', before: h => h.el('m-desc').focus() });
  pull('on a computer', false, DOWN, { computer: true });
  const question = page({ phone: true }).show('uxp-modal'); question.finger(question.box('uxp-modal'), DOWN); assert.equal(question.open(), 'uxp-modal');
});

test('the sheet follows the finger from where the pull began, and nothing else moves', () => {
  const h = page({ phone: true }).press('card'), up = h.moves()[0], head = h.box().querySelector('.modal-header');
  const [start, first, ...more] = h.finger(head, [[0, 3], [0, 3], [0, 30], [0, 25], [0, -10]], { end: null });
  assert.equal(start.defaultPrevented, false); assert.equal(first.defaultPrevented, true, 'an iPhone must be told at the very first move'); assert.ok(more.every(event => event.defaultPrevented));
  assert.equal(up.state, 'finished', 'caught on its way up it is in its place at once');
  assert.equal(h.box().style.transform, 'translateY(45px)'); assert.ok(h.el('modal').classList.contains('m-pull'));
  h.send('touchstart', head, { touches: [{ clientX: 150, clientY: 111 }, { clientX: 250, clientY: 400 }] });
  assert.equal(h.box().style.transform, ''); assert.ok(!h.el('modal').classList.contains('m-pull'), 'a second finger: it goes back at once'); h.finger(head, [[0, 40]], { fingers: 2 }); assert.equal(h.open(), 'modal');
  h.send('touchstart', head, { touches: [{ clientX: 150, clientY: 60 }, { clientX: 250, clientY: 60 }] }); h.send('touchmove', head, { touches: [{ clientX: 150, clientY: 200 }] }); assert.ok(!h.el('modal').classList.contains('m-pull'), 'nor does one of two fingers pull it');
  h.finger(head, [[0, 20], [0, 30], [0, -90]], { end: null }); assert.equal(h.box().style.transform, 'translateY(0px)', 'never above its place'); h.send('touchend', head, { touches: [] });
  const side = h.finger(head, [[3, 1], [30, 4]]); assert.ok(side.every(event => !event.defaultPrevented), 'sideways is left to the browser');
  assert.ok(!h.listeners.some(l => l.type.startsWith('touch') && (l.on === h.document || l.on === h.c)), 'the page itself never waits for this');
  assert.deepEqual(h.listeners.filter(l => l.on === h.el('modal') && l.type.startsWith('touch')).map(l => [l.type, l.passive]), [['touchstart', true], ['touchmove', false], ['touchend', undefined], ['touchcancel', undefined]], 'once, however often it opens');
});

test('a pull never loses what was typed: a new task keeps its draft, anything else asks first', async () => {
  const pull = (h, id) => h.finger(h.box(id).querySelector('.modal-header'), DOWN), kept = h => JSON.parse(h.store.get('marcom_task_draft_v1_boss') || 'null')?.fields['m-topic'];
  const fresh = page({ phone: true }).press('add').type('m-topic', 'A poster'); fresh.document.activeElement = fresh.document.body; pull(fresh);
  assert.equal(fresh.open(), '-'); assert.equal(kept(fresh), 'A poster', 'although the half second before saving was not over'); assert.deepEqual(fresh.toasts, ['Draft kept. Press Add Task to restore it.']); assert.deepEqual(fresh.asked, []);
  const empty = page({ phone: true }).press('add'); pull(empty); assert.deepEqual([empty.open(), empty.toasts.length, empty.asked.length], ['-', 0, 0], 'nothing typed, nothing said');
  const only = page({ phone: true }).press('add'); only.send('change', only.el('m-priority')); pull(only); assert.deepEqual([only.open(), only.asked, only.toasts.length], ['modal', ['Discard this task?'], 0], 'no draft is kept of a priority alone, so it asks');
  const older = h => { h.store.set('marcom_task_draft_v1_boss', fresh.store.get('marcom_task_draft_v1_boss')); return h; }; /* a draft from before must not be taken for what was typed now */
  const card = older(page({ phone: true })).press('card').type('m-topic', 'Changed'); pull(card); assert.deepEqual([card.open(), card.asked, kept(card)], ['modal', ['Discard your changes?'], 'A poster']);
  card.reply(false); await tick(); assert.equal(card.open(), 'modal'); pull(card); assert.equal(card.asked.length, 2); card.reply(true); await tick(); assert.equal(card.open(), '-');
  const gone = older(page({ phone: true })).press('card').type('m-topic', 'Changed'); Object.assign(gone.c.modalState, { editId: null, gone: true }); gone.type('m-topic', 'Changed again'); pull(gone); assert.deepEqual([gone.open(), gone.asked, kept(gone)], ['modal', ['Discard your changes?'], 'A poster'], 'deleted while it was open: as any other card, and the draft from before stays');
  for (const [press, id, field, title] of [['note', 'note-modal', 'nm-content', 'Discard your changes?'], ['event', 'event-modal', 'ev-name', 'Discard this event?'], ['list', 'list-modal', 'list-name', 'Discard your changes?']]) {
    const h = page({ phone: true }).press(press); pull(h, id); assert.deepEqual([h.open(), h.asked.length], ['-', 0], id);
    h.press(press).type(field, 'x'); pull(h, id); assert.deepEqual([h.open(), h.asked], [id, [title]], 'asked once'); h.reply(true); await tick(); assert.equal(h.open(), '-');
  }
});

test('the sheet takes the part of the screen that the keyboard leaves', () => {
  const h = page({ phone: true }).press('add'), sheet = h.el('modal'), now = () => [sheet.style['--m-top'], sheet.style['--m-keys'], sheet.classList.contains('m-keys')], seen = () => h.said.splice(0).filter(Array.isArray).map(String);
  assert.deepEqual(now(), ['0px', '0px', false]); seen();
  h.keyboard(508.4); assert.deepEqual(now(), ['0px', '336px', true], 'it covers the page'); assert.deepEqual(seen(), ['into view,m-topic,nearest']);
  h.keyboard(508, 336); assert.deepEqual(now(), ['336px', '0px', true], 'or pushes it up'); h.keyboard(508, 120); assert.deepEqual(now(), ['120px', '216px', true]);
  h.keyboard(780); assert.deepEqual(now(), ['0px', '0px', false], 'the bars of the browser are no keyboard'); h.keyboard(422, 100, 2); assert.deepEqual(now(), ['0px', '0px', false], 'nor is a page made larger'); seen();
  h.document.activeElement = h.box(); h.keyboard(508); assert.deepEqual(seen(), [], 'only a field is brought back into view'); h.keyboard(844);
  h.show('uxp-modal').keyboard(508); assert.equal(h.el('uxp-modal').style['--m-keys'], '336px', 'the question stands above it too');
  const pc = page().press('add').keyboard(500); assert.equal(pc.el('modal').style['--m-keys'], '0px');
  const old = page({ phone: true }); old.c.visualViewport = undefined; vm.runInContext(dialogs, old.c); old.press('add'); assert.equal(old.open(), 'modal', 'a browser that does not tell');
});

test('a message stands above the buttons of a sheet, not on them', () => {
  const h = page({ phone: true }), at = () => h.el('uxp-toasts').style.bottom;
  h.api().placeToasts(); assert.equal(at(), ''); h.press('note'); assert.equal(at(), '84px'); h.keyboard(508); assert.equal(at(), '420px'); h.keyboard(844); assert.equal(at(), '84px'); h.shut('note-modal'); assert.equal(at(), '', 'and goes back to its place');
  h.show('settings-modal'); assert.equal(at(), '10px', 'the buttons of Team Settings are not at the bottom');
  /* Step 138: a low sheet, on a page 844 high: the message stands over it, where nothing is covered. */
  for (const [top, pushed, bottom] of [[494, 0, '360px'], [111, 0, '743px'], [110, 0, '84px'], [494, 400, '84px'], [494, 336, '360px']]) {
    const low = page({ phone: true }); Object.defineProperty(low.box('note-modal'), 'offsetTop', { value: top }); low.press('note'); if (pushed) low.keyboard(844 - pushed, pushed); assert.equal(low.el('uxp-toasts').style.bottom, bottom, top + ' ' + pushed);
  }
  /* On a computer, 800 high: only a long dialog reaches down to the messages. */
  for (const [top, height, bottom] of [[200, 400, ''], [60, 650, ''], [60, 651, '173px'], [20, 760, '104px']]) {
    const pc = page(), box = pc.box('note-modal'); Object.defineProperties(box, { offsetTop: { value: top }, offsetHeight: { value: height } }); pc.press('note'); assert.equal(pc.el('uxp-toasts').style.bottom, bottom, top + ' ' + height);
    pc.shut('note-modal'); assert.equal(pc.el('uxp-toasts').style.bottom, '');
  }
  const settings = page().show('settings-modal'); assert.equal(settings.el('uxp-toasts').style.bottom, '');
  const toast = between('function uiToast(', 'function deleteWithUndo('); assert.ok(toast.indexOf('host.appendChild(t);') < toast.indexOf('MarcomDialogs.placeToasts()'));
});

test('a new task asks for the cursor at once, inside the press, and again when it is refused; a found card is in its place before it opens', () => {
  const run = (refuse, dialogs = true) => { const said = [], field = { focus: options => { said.push('focus ' + plain(options).preventScroll); if (!refuse) c.document.activeElement = field; } }, any = { classList: { add: name => said.push(name) }, style: {} };
    const c = vm.createContext({ document: { activeElement: null, getElementById: id => id === 'm-topic' ? field : any }, autoGrowDesc() {}, tfSync() {}, MarcomDialogs: dialogs && { enter: (overlay, el) => said.push(overlay === any && el === field ? 'again' : 'wrong') } }); c.window = c;
    vm.runInContext('(()=>{const who="boss";' + between("  document.getElementById('modal').classList.add('open');\n  autoGrowDesc();\n  tfSync();\n  if(window.MarcomDraft)MarcomDraft.offer(who);", '\n}\nfunction openEdit(') + '})()', c); return said; };
  assert.deepEqual(run(false), ['open', 'focus true']); assert.deepEqual(run(true), ['open', 'focus true', 'again']); assert.deepEqual(run(true, null), ['open', 'focus true'], 'and without this file it still opens');
  const show = between('function showTask(', '\ndocument.addEventListener'); assert.match(show, /scrollIntoView\(\{behavior:opts\.open\?'instant':motionBehavior\(\),block:'center'\}\)/);
});

test('the style sheet: the page dims and the dialog moves each on its own, and the way home takes a little longer', () => {
  const rule = selector => { const at = block.indexOf('\n  ' + selector + '{'); assert.ok(at >= 0, selector); return block.slice(block.indexOf('{', at) + 1, block.indexOf('}', at)); };
  assert.match(rule('.modal-overlay:not(#uxp-modal)>.modal'), /opacity:0;transition:transform var\(--m-small\) var\(--m-leave\),opacity var\(--m-small\) var\(--m-leave\)/);
  assert.match(rule('.modal-overlay:not(#uxp-modal).open>.modal'), /opacity:1;.*opacity var\(--m-press\)/, 'solid almost at once');
  assert.match(rule('.modal-overlay.m-home:not(#uxp-modal):not(.open),.modal-overlay.m-home:not(#uxp-modal):not(.open)>.modal'), /^transition-duration:var\(--m-move\);$/, 'strong enough to win');
  assert.match(rule('.modal-overlay:not(#uxp-modal)'), /display var\(--m-small\) allow-discrete/);
  assert.match(block, /html\.dark \.modal-overlay>\.modal\{-webkit-backdrop-filter:none;backdrop-filter:none;\}/, 'the dark dialog is solid too: --surface is, since step 125');
  assert.match(css, /@media\(max-width:980px\)\{html:has\(\.modal-overlay\.open\)\{overflow:hidden;\}\}/); assert.match(css, /html\.uxp-drawer-lock\{overflow:hidden;\}/); assert.doesNotMatch(css, /(modal-overlay\.open\)|uxp-drawer-lock) body\{overflow/, 'locking the body too takes the heading of the page away');
});

test('the style sheet: on a phone a sheet from the bottom, its handle, its buttons above the keyboard in one row', () => {
  const phone = block.slice(block.indexOf('@media(max-width:600px){'));
  assert.match(phone, /align-items:flex-end;padding:calc\(env\(safe-area-inset-top,0px\) \+ var\(--m-top,0px\) \+ 20px\) 0 var\(--m-keys,0px\);/); assert.match(phone, /--m-blur:none!important/, 'nothing is blurred behind it: that is slow on a phone');
  assert.match(phone, /width:100%;max-width:none;max-height:100%;border-width:1px 0 0;border-radius:24px 24px 0 0;/); assert.match(phone, />\.modal-header\{touch-action:none;\}/); assert.match(phone, /\.modal-header::before\{content:"";position:absolute;left:50%;top:7px;width:40px;height:5px;/);
  assert.match(phone, />\.modal\{opacity:1;transform:translateY\(100%\);transition:transform var\(--m-move\) var\(--m-enter\);\}/); assert.match(phone, /\.open>\.modal\{transform:none;transition:transform var\(--m-large\) var\(--m-enter\);\}/);
  assert.match(phone, /@starting-style\{\.modal-overlay:not\(#uxp-modal\)\.open>\.modal\{opacity:1;transform:none;\}\}/, 'a field is in its last place when it gets the cursor'); assert.match(phone, /\.m-pull>\.modal\{transition:none;\}/);
  assert.match(phone, /#modal\.m-keys \.modal-footer\{display:flex;/); assert.match(phone, /#modal\.m-keys :is\(\.modal-delete,#modal-save-cal\)\{flex:0 0 44px!important;padding:0;gap:0;font-size:0;\}/); assert.match(phone, /:is\(input,select,textarea\)\{scroll-margin-top:26px;\}/);
  assert.match(html, /id="modal-delete"[^>]*aria-label="Delete this task"/, 'a button shown as an icon still has a name'); assert.match(html, /id="modal-save-cal"[^>]*>.*Save \+ Calendar<\/button>/);
});
