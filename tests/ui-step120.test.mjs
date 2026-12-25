/* Step 120: a person's tab opens in half the time or less. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css');
const styles = [html, css, read('assets/team-board.css'), read('assets/request-centre.css')];
const NAMES = ['overview', 'boss', 'dew', 'o', 'junior'];
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const script = between('const KEEPS_TABS=', 'function motionBehavior()');

/* The tab script with just enough of a page around it. Everything that waits is run by hand. */
function page({ keeps = true, active = 'boss', hiddenTabs = [] } = {}) {
  const log = [], timers = [], idles = [], observers = [], on = { window: {}, fonts: {} };
  const element = (id, ...classes) => {
    const set = new Set(classes), size = { getBoundingClientRect() { log.push('size ' + id); return {}; } };
    return { id, tabIndex: 0, attributes: {}, firstElementChild: size, scrollWidth: 0, clientWidth: 0,
      classList: { contains: c => set.has(c), add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)),
        toggle(c, f = !set.has(c)) { if (f) set.add(c); else set.delete(c); return f; }, forEach: f => [...set].forEach(f), [Symbol.iterator]: () => [...set][Symbol.iterator]() },
      get className() { return [...set].join(' '); },
      setAttribute(k, v) { this.attributes[k] = v; }, closest: () => null, getClientRects: () => hiddenTabs.includes(id) ? [] : [{}] };
  };
  const panels = NAMES.map(n => element('panel-' + n, 'tab-panel', 'tint-' + n, ...(n === active ? ['active'] : [])));
  const tabs = NAMES.map(n => element('tab-' + n, 'tab-btn', 'tint-' + n)), modal = element('modal', 'modal-overlay');
  const body = element('body', 'theme-' + active);
  const window = { innerWidth: 1440, CSS: { supports: () => keeps }, requestIdleCallback: f => idles.push(f), scrollTo() {},
    addEventListener: (name, f) => { on.window[name] = f; } };
  const document = { body, fonts: { addEventListener: (name, f) => { on.fonts[name] = f; } },
    getElementById: id => [...panels, ...tabs, modal].find(e => e.id === id),
    querySelectorAll: s => s === '.tab-btn' ? tabs : s === '.tab-panel' ? panels : s === '.tab-panel.kept' ? panels.filter(p => p.classList.contains('kept'))
      : s === '.tab-panel:not(.active)' ? panels.filter(p => !p.classList.contains('active')) : assert.fail(s) };
  const c = vm.createContext({ window, document, CSS: window.CSS, requestAnimationFrame: f => f(), clearTimeout: i => { timers[i - 1] = null; }, setTimeout: (f, ms) => timers.push({ f, ms }),
    MutationObserver: class { constructor(f) { this.f = f; observers.push(this); this.seen = []; } observe(el, opts) { this.seen.push([el.id, opts]); } takeRecords() { log.push('its own changes do not count'); } },
    drawStaleEvents: w => log.push('events ' + w) });
  vm.runInContext(script, c);
  const waiting = () => timers.filter(Boolean);
  return { c, log, panels, tabs, modal, body, window, observers, on, idles, waiting,
    kept: () => panels.filter(p => p.classList.contains('kept')).map(p => p.id.slice(6)),
    run() { const now = waiting(); timers.forEach((_, i) => { timers[i] = null; }); now.forEach(t => t.f()); }, idle() { const f = idles.shift(); if (f) f(); return !!f; } };
}

test('a hidden tab keeps its drawing but takes no room, and only the open one is shown', () => {
  assert.match(html, /\.tab-panel\{display:none;\}/, 'without the class a tab is hidden as before');
  assert.match(html, /\.tab-panel\.kept\{display:block;height:0;padding-block:0;overflow:hidden;content-visibility:hidden;\}/);
  assert.ok(html.indexOf('.tab-panel.active{display:block;') > html.indexOf('.tab-panel.kept{'), 'the open tab wins');
  assert.equal(css.match(/\.kept\b/), null);
});

test('leaving a tab keeps it and opening it lets it go; a browser that cannot do it never gets the class', () => {
  const p = page(); p.c.switchTab('dew');
  assert.deepEqual(p.kept(), ['boss']); p.c.switchTab('boss'); assert.deepEqual(p.kept(), ['dew']);
  p.c.switchTab('boss'); assert.deepEqual(p.kept(), ['dew'], 'pressing the open tab changes nothing');
  const old = page({ keeps: false });
  for (const n of ['dew', 'o', 'overview']) old.c.switchTab(n);
  assert.deepEqual(old.kept(), []);
  old.on.window.load(); old.c.tabsStale(); old.run();
  assert.deepEqual(old.kept(), []); assert.equal(old.waiting().length, 0); assert.equal(old.observers.length, 0);
});

test('hidden tabs are made ready one at a time, only in quiet moments, and only those a person can open', () => {
  const p = page({ hiddenTabs: ['tab-junior'] }); p.on.window.load();
  assert.deepEqual(p.waiting().map(t => t.ms), [500]); assert.deepEqual(p.kept(), []);
  p.run(); assert.deepEqual(p.kept(), [], 'nothing before the browser says it is idle');
  p.idle(); assert.deepEqual(p.kept(), ['overview']); assert.deepEqual(p.log, ['events overview', 'size panel-overview', 'its own changes do not count'], 'its events are brought up to date (step 127), and asking for a size works the tab out');
  p.c.switchTab('dew'); assert.equal(p.log.at(-1), 'events dew', 'a tab that is opened before that is brought up to date too'); const at = p.log.length;
  while (p.idle());
  assert.deepEqual(p.log.slice(at).filter(x => /^size/.test(x)), ['size panel-o'], 'the tab just opened is skipped, and so is one without a button');
  assert.ok(!p.kept().includes('junior') && !p.kept().includes('dew'));
});

test('work that changes a tab prepares it again once, after half a second without changes', () => {
  const p = page(); p.on.window.load(); p.run(); while (p.idle());
  assert.equal(p.observers.length, 1);
  assert.deepEqual(p.observers[0].seen.map(s => s[0]), NAMES.map(n => 'panel-' + n));
  for (const [, opts] of p.observers[0].seen) assert.equal(JSON.stringify(opts), '{"childList":true,"subtree":true}', 'only changed content counts, not a class that comes and goes');
  for (let i = 0; i < 5; i++) p.observers[0].f();
  assert.equal(p.waiting().length, 1);
});

test('letters that arrive late are paid for in a quiet moment, not at the next click', () => {
  const p = page(); p.on.window.load(); p.run();
  assert.ok(p.body.classList.contains('quiet-pass')); p.on.fonts.loadingdone(); p.run();
  assert.ok(!p.body.classList.contains('quiet-pass'), 'each preparation changes the body once');
  assert.match(html, /body\.quiet-pass\{outline-color:transparent;\}/, 'and the change cannot be seen');
});

test('a new theme, side column or width drops the kept drawings; a new height does not', () => {
  const p = page(); p.on.window.load(); p.run(); while (p.idle());
  assert.equal(p.kept().length, 4);
  p.on.window.resize(); assert.equal(p.kept().length, 4, 'the address bar of a phone changes the height only');
  p.window.innerWidth = 1180; p.on.window.resize(); assert.deepEqual(p.kept(), []); assert.equal(p.waiting().length, 1, 'and they are made ready again');
  assert.match(between('function toggleDark(from){', '\n}'), /tabsStale\(\);/);
  assert.match(between('  function applyCollapsed(v){', '\n  }'), /tabsStale\(\);/);
});

test("a person's colours stay on that person's tab, so a click never changes a colour name for the whole page", () => {
  for (const text of styles) assert.equal(text.match(/\.theme-(overview|boss|best|dew|o|junior)\b/), null, 'no rule waits for the open tab');
  assert.equal(html.match(/body\.theme-/), null);
  for (const n of NAMES) assert.match(html, new RegExp('\\n\\.tint-' + n + '\\{--accent:'));
  assert.match(html, /<div class="container tab-panel active tint-boss" id="panel-boss">/);
  assert.match(html, /'<div class="container tab-panel tint-'\+w\+'" id="panel-'\+w\+'">'/);
  assert.match(html, /<button class="tab-btn tint-boss a-boss a-active"[^>]*id="tab-boss">/);
  assert.match(html, /b\.className='tab-btn tint-'\+w;b\.id='tab-'\+w;/);
  assert.equal(html.match(/tab-(panel|btn)[^'"]*tint-overview/g).length, 2, 'the Overview and its button');
  /* A colour that somebody picked reaches the same places. */
  const picker = html.slice(html.indexOf('id="theme-picker-2026"'));
  assert.match(picker, /css\+='html:not\(\.dark\) \.tint-'\+w\+'\{--accent:/); assert.match(picker, /css\+='html\.dark \.tint-'\+w\+'\{--accent:/);
});

test('one page background for every tab', () => {
  assert.match(css, /html:not\(\.dark\) body:not\(\.request-mode\)\{background:var\(--canvas\)!important;\}/);
  assert.equal([...html.matchAll(/(?:^|[},\n])\s*html\.dark body\{([^}]*)\}/g)].filter(m => /background/.test(m[1])).length > 0, true);
});

test('a dialog takes the colour of the open tab as it opens, and nothing else about it changes', () => {
  const p = page();
  p.c.tintDialog('modal'); assert.equal(p.modal.className, 'modal-overlay tint-boss');
  p.c.switchTab('o'); assert.equal(p.modal.className, 'modal-overlay tint-boss', 'a closed dialog is left alone at a click');
  p.modal.classList.add('open'); p.c.tintDialog('modal'); assert.deepEqual(p.modal.className.split(' ').sort(), ['modal-overlay', 'open', 'tint-o']);
  assert.doesNotThrow(() => p.c.tintDialog('not-there'));
  assert.equal(html.match(/tintDialog\('modal'\);\n {2}document\.getElementById\('modal'\)\.classList\.add\('open'\);/g).length, 2, 'Add and Edit');
  assert.match(html, /function buildTplModal\(\)\{ if\(el\('tpl-modal'\)\)\{tintDialog\('tpl-modal'\);return;\}/);
});

test('a clock writes only words that changed, so hidden tabs stay ready', () => {
  const p = page(); let writes = 0, text = '09:41', inner = '';
  const el = { get textContent() { return text; }, set textContent(v) { text = v; writes++; }, get innerHTML() { return inner; }, set innerHTML(v) { inner = v; writes++; } };
  p.c.putText(el, '09:41'); assert.equal(writes, 0); p.c.putText(el, '09:42'); assert.equal(writes, 1); assert.equal(text, '09:42');
  p.c.putHTML(el, '<b>1</b>'); p.c.putHTML(el, '<b>1</b>'); assert.equal(writes, 2); p.c.putHTML(el, '<b>2</b>'); assert.equal(inner, '<b>2</b>');
  assert.doesNotThrow(() => { p.c.putText(null, 'x'); p.c.putHTML(undefined, 'x'); });
  assert.ok(html.match(/\bputText\(/g).length > 4 && html.match(/\bputHTML\(/g).length > 2);
});
