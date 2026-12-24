/* Step 119: one set of timings for all motion. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const files = ['index.html', 'assets/workspace-ui.css', 'assets/team-board.css', 'assets/request-centre.css'];
const TOKENS = { '--m-press': '100ms', '--m-small': '160ms', '--m-move': '240ms', '--m-large': '320ms', '--m-fill': '600ms',
  '--m-enter': 'cubic-bezier(.2,.8,.2,1)', '--m-leave': 'cubic-bezier(.4,0,1,1)', '--m-spring': 'cubic-bezier(.34,1.36,.5,1)' };

/* Animations with a length of their own, and why. */
const OWN = {
  'boot-cover-slide': 'the loading bar runs until the app is ready', skel: 'placeholder shimmer, runs while loading', 'pm-skel': 'placeholder shimmer',
  gcalspin: 'spinner', 'pm-spin': 'spinner', wflash: 'highlight that fades after a widget was moved', uxpFlash: 'highlight that fades after a jump',
  uxpFall: 'confetti falls', 'tc-found': 'highlight on a card found by search', tcNewFlash: 'highlight on a new card', 'kb-count-tick': 'the count of a column', 'ui-shake': 'unsaved work warning',
};

/* Every transition and animation, with its file, line and selector. */
function declarations(name) {
  const text = read(name), list = [];
  for (const m of text.matchAll(/(?<![\w-])(transition|animation|transition-duration|animation-duration|transition-delay|animation-delay|transition-timing-function|animation-timing-function)\s*:\s*([^;}"']+)/g)) {
    const open = text.lastIndexOf('{', m.index), before = Math.max(text.lastIndexOf('}', open), text.lastIndexOf('{', open - 1), text.lastIndexOf(';', open));
    list.push({ prop: m[1], value: m[2].replace(/\s+/g, ' ').trim(), where: name + ':' + text.slice(0, m.index).split('\n').length + ' ' + text.slice(before + 1, open).trim().slice(-80) });
  }
  return list;
}
const all = files.flatMap(declarations);
const items = value => value.split(/,(?![^()]*\))/).map(x => x.trim());
const reset = value => /^(none|0s|\.001s|\.01ms|\.001ms)(!important)?$/.test(value);

test('the lengths and curves have one set of names, the same in the app and in Team Board', () => {
  for (const name of ['index.html', 'assets/team-board.css']) {
    const root = read(name).slice(read(name).indexOf(':root'));
    for (const [token, value] of Object.entries(TOKENS)) assert.equal(root.match(new RegExp(token + ':([^;]+);'))?.[1], value, name + ' ' + token);
  }
  for (const name of files) assert.doesNotMatch(read(name), /--(t-fast|t-med|dur|dur-lg|ease|ease-out|dialog-enter|dialog-exit|dialog-ease)\b/, name + ' has no older names left');
  assert.match(read('assets/ui-motion.js'), /timing = \{duration:240, easing:'cubic-bezier\(\.2,\.8,\.2,1\)'\}/, 'folding uses the move length');
});

test('no rule animates everything, and every change is named', () => {
  assert.ok(all.length > 150, 'the check sees the rules');
  const bad = all.filter(d => d.prop === 'transition' && items(d.value).some(x => /^all\b/.test(x) || /^[\d.]/.test(x))).map(d => d.where + ' => ' + d.value);
  assert.deepEqual(bad, []);
});

test('every length is one of the named ones', () => {
  const bad = [];
  for (const d of all) {
    if (reset(d.value)) continue;
    for (const item of items(d.value)) {
      if (Object.keys(OWN).some(name => item.startsWith(name + ' '))) continue;
      const raw = (item.match(/(?<![\w.-])\d*\.?\d+m?s\b/g) || []).filter(x => parseFloat(x) !== 0);
      if (raw.length) bad.push(d.where + ' => ' + item);
    }
  }
  assert.deepEqual(bad, [], 'use --m-press, --m-small, --m-move or --m-large');
});

test('every curve is one of the named ones; the pill of the tabs keeps its own spring', () => {
  const bad = [];
  for (const d of all) {
    if (reset(d.value)) continue;
    for (const item of items(d.value)) {
      if (Object.keys(OWN).some(name => item.startsWith(name + ' '))) continue;
      if (/tab-nav\.has-ind/.test(d.where)) continue;
      if (/\b(ease|ease-in|ease-out|ease-in-out)\b|cubic-bezier/.test(item)) bad.push(d.where + ' => ' + item);
    }
  }
  assert.deepEqual(bad, [], 'use --m-enter, --m-leave or --m-spring');
});

test('nothing but these known places animates a size, so a colour never moves the page', () => {
  const known = [/app-logo-mark/, /header-top/, /\.two-col$/, /-fill$/, /progress-bar/, /\.sub-nav,\.kb-filter-pills/, /\.kb-search/, /\.evhub-head/];
  const bad = all.filter(d => d.prop === 'transition' && items(d.value).some(x => /^(padding|margin|width|height|min-|max-|gap|font-size|flex|grid|top|left|right|bottom)/.test(x)) && !known.some(k => k.test(d.where))).map(d => d.where + ' => ' + d.value);
  assert.deepEqual(bad, []);
  const ctl = read('index.html').match(/--m-ctl:([^;]+);/)[1];
  assert.deepEqual(items(ctl).map(x => x.trim().split(' ')[0]), ['background-color', 'color', 'border-color', 'box-shadow', 'opacity', 'transform']);
});

test('timers that wait for a movement have its length', () => {
  const html = read('index.html');
  assert.match(html, /classList\.remove\('uxp-sb-leaving'\); applyCollapsed\(true\); \},160\);/, 'the side column leaves in 160ms');
  assert.match(html, /t\.classList\.add\('out'\); setTimeout\(kill,320\);/, 'a message fades in 320ms');
  assert.match(html, /\.uxp-toast\.out\{[^}]*transition:opacity var\(--m-large\)/);
});
