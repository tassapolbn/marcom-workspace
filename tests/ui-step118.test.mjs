/* Step 118: the seven small faults (plan 16, finding 5). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../assets/workspace-ui.css', import.meta.url), 'utf8');
const start = css.indexOf('/* Step 118: seven small faults put right. */');
const next = css.indexOf('/* Step 119', start);
const block = css.slice(start, next < 0 ? undefined : next);
const slice = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };

test('the round picture in a heading is round on a phone', () => {
  assert.match(css, /\.member-head \.member-avatar\{flex:0 0 36px;width:36px!important;height:36px!important;font-size:17px!important;\}/);
});

test('the text of the Notes search starts after its icon', () => {
  const icon = html.match(/\.notes-search-wrap i\{position:absolute;left:(\d+)px;[^}]*font-size:(\d+)px;\}/);
  const pad = Number(block.match(/html body \.notes-search-wrap \.notes-search\{padding-left:(\d+)px!important;\}/)[1]);
  assert.ok(pad >= Number(icon[1]) + Number(icon[2]) + 8, 'at least 8px between icon and text');
  assert.equal((html.match(/class="notes-search"/g) || []).length, (html.match(/class="notes-search-wrap"/g) || []).length, 'every Notes search has the icon');
});

test('a dialog keeps its buttons in view, on a solid ground, except Team Settings and very low screens', () => {
  assert.match(block, /\.modal-overlay:not\(#settings-modal\)>\.modal>\.modal-footer\{position:sticky;bottom:0;z-index:2;background:var\(--surface\);\}/);
  assert.match(block, /html\.dark \.modal-overlay>\.modal>\.modal-header\{background:var\(--surface\);\}/);
  assert.match(block, /@media\(max-height:480px\)\{[^@]*\.modal-overlay:not\(#settings-modal\)>\.modal>\.modal-footer\{position:static;\}/);
  assert.match(block, /\.modal-overlay>\.modal\{scroll-padding:76px 0 132px;\}/, 'a field reached with the Tab key is not left under them');
  assert.match(slice('function saveSettings(){', '\n}'), /MarcomTeam\.save\(\)/, 'the button of Team Settings saves the names, the positions and the hours, not the rest');
});

test('the task dialog has two rows of buttons on a phone, for a new and for a saved task', () => {
  const footer = slice('<div class="modal-footer">', '</div>\n  </div>');
  const order = ['id="modal-delete"', '>Cancel<', 'id="modal-save"', 'id="modal-save-cal"'].map(x => footer.indexOf(x));
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'Delete comes before Save + Calendar in the markup');
  assert.match(css, /#modal \.modal-footer\{display:grid;grid-template-columns:auto minmax\(0,1fr\);gap:8px;/);
  assert.match(css, /#modal #modal-save-cal\{grid-column:1\/-1;/, 'new task: the whole second row');
  assert.match(css, /#modal \.modal-delete\{grid-column:1;grid-row:2;/, 'saved task: Delete under Cancel');
  assert.match(css, /#modal \.modal-delete:not\(\[hidden\]\)~#modal-save-cal\{grid-column:2;\}/, 'saved task: beside Delete');
});

/* The real watcher with a fake page. */
function page({ phone = true, height = 844, bottom = 152, observer = true } = {}) {
  const listeners = {}, made = [], queue = [];
  const row = name => { const set = new Set(); return { name, classList: { toggle: (k, on) => on ? set.add(k) : set.delete(k), remove: k => set.delete(k), contains: k => set.has(k) } }; };
  const rows = ['sub-nav', 'kb-search'].map(row), mq = { matches: phone, addEventListener: (t, f) => { listeners.mq = f; } };
  const win = {
    innerHeight: height, matchMedia: () => mq, addEventListener: (t, f) => { listeners[t] = f; },
    requestAnimationFrame: f => queue.push(f), getComputedStyle: () => ({ bottom: bottom + 'px' }),
  };
  if (observer) win.IntersectionObserver = class { constructor(cb, o) { this.cb = cb; this.margin = o.rootMargin; this.seen = []; made.push(this); } observe(x) { this.seen.push(x); } disconnect() { this.off = true; } };
  const document = {
    getElementById: id => id === 'quickadd-fab' ? { offsetHeight: 52 } : null,
    querySelectorAll: s => s === '.fab-near' ? rows.filter(r => r.classList.contains('fab-near')) : rows,
  };
  vm.runInContext(slice('/* Step 118: while those two buttons', 'function uiToast(msg,opts){'), vm.createContext({ window: win, document }));
  return { rows, made, listeners, win, mq, run: () => { while (queue.length) queue.shift()(); }, waiting: () => queue.length };
}

test('rows beside the round buttons end before them, only while they are beside them', () => {
  const p = page();
  p.listeners.load(); p.run();
  assert.equal(p.made.length, 1);
  assert.equal(p.made[0].margin, '-632px 0px -78px 0px', '8px above "+" to 8px below Team Chat');
  assert.deepEqual(p.made[0].seen.map(r => r.name), ['sub-nav', 'kb-search']);
  p.made[0].cb([{ target: p.rows[0], isIntersecting: true }]);
  assert.ok(p.rows[0].classList.contains('fab-near'));
  p.made[0].cb([{ target: p.rows[0], isIntersecting: false }]);
  assert.ok(!p.rows[0].classList.contains('fab-near'));
});

test('a new size starts again once per frame, and wide screens or old browsers do nothing', () => {
  const p = page();
  p.listeners.load(); p.run();
  p.made[0].cb([{ target: p.rows[1], isIntersecting: true }]);
  p.listeners.resize(); p.listeners.resize(); p.listeners.resize();
  assert.equal(p.waiting(), 1, 'one frame for many changes of size');
  p.run();
  assert.ok(p.made[0].off && p.made.length === 2);
  assert.ok(!p.rows[1].classList.contains('fab-near'), 'the old mark is cleared');
  p.mq.matches = false; p.listeners.mq(); p.run();
  assert.ok(p.made[1].off && p.made.length === 2, 'wider than a phone: nothing is watched');
  for (const other of [page({ phone: false }), page({ observer: false })]) { other.listeners.load(); other.run(); assert.equal(other.made.length, 0); }
});

test('the rows get their full width back when the buttons slide away, and keep still with Reduce Motion', () => {
  const near = [...block.matchAll(/([^{}]*\.fab-near[^{}]*)\{/g)].map(m => m[1].trim());
  assert.ok(near.length >= 6);
  for (const selector of near) assert.match(selector, /^body:not\(\.fab-away\) \.tab-panel /, selector);
  assert.match(block, /\(\.sub-nav,\.kb-filter-pills\)\.fab-near\{\s*margin-right:70px;/, '14px from the edge, 52px wide, 4px of air');
  assert.match(block, /@media\(max-width:600px\) and \(prefers-reduced-motion:reduce\)\{\s*\.tab-panel :is\(\.sub-nav,\.kb-filter-pills,\.kb-search,\.evhub-head\)\{transition:none;\}/);
});

test('the search shortcut is written the way the keyboard has it', () => {
  const code = slice('function hasAppleKeys(n)', 'nameSearchKeys(document);');
  const names = navigator => {
    const el = o => Object.assign({ children: [], title: '' }, o);
    const list = [el({ title: 'Search and commands (Ctrl K)', children: [1], textContent: 'Search Ctrl K' }), el({ textContent: 'Ctrl K' }), el({ textContent: ' (Ctrl K)' })];
    const c = vm.createContext({ navigator, root: { querySelectorAll: () => list } });
    vm.runInContext(code + 'nameSearchKeys(root);', c);
    return [list[0].title, list[1].textContent, list[2].textContent];
  };
  const plain = ['Search and commands (Ctrl K)', 'Ctrl K', ' (Ctrl K)'], mac = ['Search and commands (⌘K)', '⌘K', ' (⌘K)'];
  for (const n of [{ platform: 'Win32' }, { platform: 'Linux x86_64' }, { platform: '' }, {}, { userAgentData: { platform: 'Windows' }, platform: 'Win32' }, { userAgentData: { platform: 'Android' }, platform: 'Linux armv81' }]) assert.deepEqual(names(n), plain, JSON.stringify(n));
  for (const n of [{ platform: 'MacIntel' }, { platform: 'iPhone' }, { platform: 'iPad' }, { userAgentData: { platform: 'macOS' }, platform: 'MacIntel' }]) assert.deepEqual(names(n), mac, JSON.stringify(n));
  assert.match(html, /<span>Search<\/span><kbd>Ctrl K<\/kbd><\/button>/, 'the page itself says Ctrl K');
  assert.match(slice('function morePanel(){', 'window.uxpMoreToggle='), /nameSearchKeys\(p\);\s*return p;/);
});

test('the first widgets of Dew and O are drawn like the others', () => {
  assert.match(css, /html body \.tab-panel \.side-col>\.widget:hover,\s*html body \.tab-panel \.side-col>\[id\$="-role-extra"\]>\.widget,\s*html body \.tab-panel \.side-col>\[id\$="-role-extra"\]>\.widget:hover\{background:transparent!important;border:0!important;border-top:1px solid/);
  assert.match(block, /\.tab-panel \.side-col>\[id\$="-role-extra"\] \.widget-empty\{padding:0;text-align:left;\}/);
});

test('each dot in Team Settings has the colour the person has everywhere else', () => {
  const team = readFileSync(new URL('../assets/team.js', import.meta.url), 'utf8');
  assert.match(team, /class="set-dot" style="background:var\(--member-' \+ who \+ '\);"/);
  assert.match(team, /MEMBER_ORDER\.map\(rowHTML\)/, 'one row for each person, drawn in tests/ui-step164.test.mjs');
});
