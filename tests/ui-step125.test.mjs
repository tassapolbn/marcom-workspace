/* Step 125: the new look. The numbers and the ring beside a name run with the app's own code;
   the colours are measured from the values in the style sheets. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { loading } from './loading.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const html = read('index.html'), css = read('assets/workspace-ui.css'), request = read('assets/request-centre.css');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const at = css.indexOf('/* Step 125:'), next = css.indexOf('/* Step 126:');
const block = css.slice(at, next < 0 ? undefined : next);
assert.ok(at > 0, 'the block is there');
const media = query => { const a = block.indexOf('@media' + query + '{'); assert.ok(a >= 0, query); return block.slice(a, block.indexOf('\n}', a)); };
const rule = (selector, where = block) => { const a = where.indexOf(selector + '{'); assert.ok(a >= 0, selector); return where.slice(a + selector.length + 1, where.indexOf('}', a)); };
const px = (body, name) => Number(body.match(new RegExp('(?:^|;)' + name + ':(-?\\d+)px'))[1]);
const tokens = body => Object.fromEntries([...body.matchAll(/(--[\w-]+):([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
const channel = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = hex => [1, 3, 5].reduce((sum, i, k) => sum + channel(parseInt(hex.slice(i, i + 2), 16)) * [0.2126, 0.7152, 0.0722][k], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('the ring beside a name shows how much of the work is done, for the eye and for a screen reader', () => {
  const run = (counts, who = 'dew', ring = true) => {
    const avatar = {}, part = { parentNode: avatar, style: { setProperty(k, v) { this[k] = v; } }, setAttribute(k, v) { this[k] = v; } };
    const shown = {}, from = {}, prefix = who === 'boss' ? 'bs-' : who + '-s-';
    ['total', 'soon', 'done'].forEach((name, i) => { from[prefix + name] = { textContent: ' ' + counts[i] + ' ' }; });
    const head = { querySelector: s => s === '.mh-ring' ? (ring ? part : null) : (shown[s] = shown[s] || {}) };
    const c = vm.createContext({ window: {}, putText: (el, v) => { el.textContent = v; },
      document: { querySelector: s => s === '#panel-' + who + ' .member-head' ? head : null, getElementById: id => from[id] || null } });
    vm.runInContext(loading + between('window.headCounts=function(w){', '  function pad(n)'), c); c.window.headCounts(who);
    return { share: part.style['--done'], words: part['aria-label'], title: avatar.title, numbers: Object.values(shown).map(x => x.textContent) };
  };
  assert.deepEqual(run([6, 5, 2]), { share: 0.25, words: '2 of 8 tasks done', title: '2 of 8 tasks done', numbers: ['6', '5', '2'] }, 'due soon is part of active, not a third pile');
  assert.equal(run([6, 5, 2], 'boss').share, 0.25);
  assert.deepEqual([run([0, 0, 0]).share, run([0, 0, 0]).words], [0, '0 of 0 tasks done'], 'an empty board');
  assert.equal(run([0, 0, 3]).share, 1);
  run([1, 1, 1], 'dew', false);

  const ring = html.match(/var RING='([^']+)'/)[1];
  assert.equal((ring.match(/<circle/g) || []).length, 2); assert.match(ring, /role="img"/);
  const r = Number(ring.match(/ r="(\d+)"/)[1]), length = Number(rule('.mh-ring .mh-part').match(/stroke-dasharray:([\d.]+)px/)[1]);
  assert.ok(Math.abs(length - 2 * Math.PI * r) < 0.2, 'the line is as long as the circle, so a full ring closes');
  assert.match(rule('.mh-ring .mh-part'), new RegExp('stroke-dashoffset:calc\\(' + length + 'px\\*\\(1 - var\\(--done,0\\)\\)\\);opacity:calc\\(var\\(--done,0\\)\\*999\\)'), 'and nothing done shows no dot');
  const half = Number(ring.match(/viewBox="0 0 (\d+)/)[1]) / 2;
  assert.equal(px(rule('.mh-ring'), 'margin'), -half);
  assert.ok(half + px(rule('.member-head .member-avatar'), 'width') / 2 <= half * 2, 'it goes round the picture');
  assert.match(between('  function ensureHeads(){', '\n  }\n'), /if\(!head\.querySelector\('\.mh-ring'\)\) head\.querySelector\('\.member-avatar'\)\.insertAdjacentHTML\('beforeend',RING\);/);
});

test('the done number beside a name counts what the Done column shows: the last seven days', () => {
  const now = Date.now(), ago = days => ({ status: 'done', done: true, doneAt: { toMillis: () => now - days * 864e5, toDate: () => new Date(now - days * 864e5) } });
  const tasks = [ago(0), ago(3), ago(20), ago(400), { status: 'pending' }, { status: 'canceled' }];
  const c = vm.createContext({ Date, Math, tasks, all: tasks, t: tasks });
  vm.runInContext(between('const DONE_ARCHIVE_DAYS', 'function isAutoArchived(') + between('function isAutoArchived(', '\n'), c);
  const lines = [between("  set(who+'-s-done',", ';').replace(/^.*?,/, '').replace(/\)$/, ''), between("  document.getElementById('bs-done').textContent=", ';').replace(/^.*?textContent=/, '')];
  for (const line of lines) assert.equal(vm.runInContext(line, c), 2, line);
  assert.match(html, /data-f="done" title="Show tasks finished in the last 7 days"/);
  assert.equal(vm.runInContext('DONE_ARCHIVE_DAYS', c), 7, 'the words say seven');
});

test('the name of an event is written as it is, never as code', () => {
  const c = vm.createContext({ escHtml: text => String(text).replace(/</g, '&lt;'), evOkClr: () => false });
  vm.runInContext(between('function evLabelHTML(', '/* The event is found by its id'), c);
  const label = c.evLabelHTML('Fair <img src=x>', '');
  assert.match(label, /Fair &lt;img src=x><\/span>$/); assert.doesNotMatch(label, /style="background|<img/, 'no colour, the quiet label');
});

test('letters and quiet letters read on every ground, and the dark grounds are solid', () => {
  const light = tokens(rule('html:not(.dark)')), dark = tokens(rule('html.dark'));
  for (const [name, set] of [['light', { '--surface': '#ffffff', ...light }], ['dark', dark]]) {
    for (const ground of ['--canvas', '--bg', '--tray', '--row', '--row-over', '--surface', '--surface-3']) {
      assert.match(set[ground], /^#[0-9a-f]{6}$/, name + ' ' + ground + ' is solid');
      for (const ink of ['--text', '--muted']) assert.ok(ratio(set[ink], set[ground]) >= 4.5, name + ': ' + ink + ' on ' + ground + ' is ' + ratio(set[ink], set[ground]).toFixed(2));
    }
  }
  assert.match(dark['--surface-2'], /^#[0-9a-f]{6}$/);
  assert.ok(ratio(dark['--surface'], dark['--canvas']) > ratio(dark['--tray'], dark['--canvas']) && ratio(dark['--tray'], dark['--canvas']) > 1, 'page, area and card each a little lighter');
  assert.match(block, /html\.dark \.kb-col-body \.task-card,html\.dark \.task-card:is\(\.tc-pending,\.tc-in-progress,\.tc-waiting,\.tc-on-hold,\.tc-done,\.tc-canceled\)\{background:var\(--surface\);\}/);
  assert.match(block, /html\.dark :is\([^)]*\.kb-col,[^)]*\.modal-header\)\{-webkit-backdrop-filter:none;backdrop-filter:none;\}/, 'no blur behind solid cards: it is slow');
});

test('the daylight belongs to the page only: the header, the cards and the request form have none', () => {
  const days = [...block.matchAll(/([^{}\n]+)\{[^}]*radial-gradient/g)].map(m => m[1].trim());
  assert.deepEqual(days, ['html:not(.dark) body:not(.request-mode)', 'html.dark body:not(.request-mode)']);
  const lights = [...block.matchAll(/radial-gradient\(\d+% (\d+)px at \d+% (\d+)px,.*?,0\)\)( 0 0\/100% (\d+)px no-repeat)?/g)];
  assert.equal(lights.length, 4);
  for (const [text, radius, centre, , size] of lights) assert.equal(Number(size), Number(radius) + Number(centre), 'a light is drawn as far as it shows and no further (the whole page took 25 times longer): ' + text);
  assert.doesNotMatch(block, /\.app-header|\.app-top/, 'the header stays flat navy');
  assert.match(rule('.tab-panel .member-head,.tab-panel .member-head:has(+[id$="-myday"]>.myday)'), /--who:var\(--accent-ink\);[^}]*linear-gradient\(100deg,color-mix\(in oklab,var\(--accent\) 17%,var\(--surface\)\),var\(--surface\) 62%\)/, 'a wash of the person\'s own colour');
});

test('every open status has an area of its own on a tablet and a computer, under the light of a carried card', () => {
  const wide = media('(min-width:601px)'), tray = rule('.kb-col:not([data-status="done"],[data-status="canceled"])::after', wide);
  assert.match(tray, /position:absolute;inset:0;z-index:-2;[^}]*background:var\(--tray\);/);
  assert.equal(block.split('.kb-col:not([data-status="done"],[data-status="canceled"])::after{').length, 2, 'none on a phone, where the width is for the words');
  assert.match(css, /\.kanban-board,[^{]*\{isolation:isolate;\}/); assert.match(css, /\.m-leaving\{[^}]*z-index:-1/, 'a card on its way out passes above the area');
  assert.match(html, /\n\.kb-col,\.kb-col\[data-status\]\{background:transparent!important;/, 'the column itself is see-through, or it would hide the area');
  assert.match(css, /\.kb-col\.kb-over\{background:transparent!important;/, 'also under a carried card');
  assert.match(block, /\.kb-col:is\(\[data-status="done"\],\[data-status="canceled"\]\)>\.kb-col-head\{[^}]*color-mix\(in oklab,var\(--c\) 11%,var\(--surface\)\)/, 'Done and Canceled are shelves in their own colour');
});

test('a tick is 28px to see and 44px to press under a finger, and the words line up beside it', () => {
  const small = rule('.task-card .task-check'), size = px(small, 'width');
  assert.equal(size, 28); assert.equal(px(small, 'height'), size);
  const touch = rule('.task-card .task-head .task-check', media('(max-width:640px),(pointer:coarse)'));
  assert.equal(px(touch, 'width'), 44); assert.equal(px(touch, 'height'), 44);
  const edge = Number(touch.match(/border:(\d+)px solid transparent!important/)[1]);
  assert.equal(44 - 2 * edge, size, 'what shows is the same circle'); assert.equal(px(touch, 'margin'), -edge, 'and it takes no more room');
  assert.match(touch, /background-clip:padding-box;box-shadow:inset 0 0 0 2px var\(--hs-ring\)/);
  assert.equal(px(rule('.task-card'), '--tc-name-inset'), size + px(rule('.task-card .task-head'), 'gap'));
  assert.match(rule('.task-card :is(.role-row,.role-actions)'), /margin-left:var\(--tc-name-inset\)/, 'the extra controls of Dew and O too');
  assert.match(rule('.task-card .task-check:not(.checked,:hover)'), /border-color:var\(--hs-ring\)/, 'a finished tick keeps its green');
});

test('the heading of a person fits: numbers in one row, the colour button at their side, the role left out on a phone', () => {
  assert.match(rule('.member-head .member-head-stats'), /flex:0 0 auto;flex-wrap:nowrap;margin-left:auto/);
  assert.match(rule('.member-head .member-head-extra'), /flex:0 0 auto;margin:0/, 'an old rule gives it a whole row on a tablet');
  assert.match(rule('.member-head .mh-stat i'), /display:none/);
  const phone = block.slice(block.indexOf('@media(max-width:600px){\n  .tab-panel .member-head'));
  assert.match(phone, /\.member-head \.member-role\{display:none;\}/);
  assert.match(phone, /\.member-head \.mh-stat,\.member-head \.mh-stat\+\.mh-stat\{min-height:44px;/);
});

test('beside open widgets on a small computer the four areas stand two by two', () => {
  assert.match(media('(min-width:981px) and (max-width:1240px)'), /body:not\(\.uxp-sb-collapsed\) \.two-col :is\(\.kanban-board,[^)]*\.kb-col-body[^)]*\)\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);\}/);
});

test('the public request form looks the same in both themes, and the box for a link has the most room', () => {
  const own = tokens(rule('html body.request-mode #rc-root ', request)), dark = tokens(css.slice(css.indexOf('html.dark{ --hs-btn-line'), css.indexOf('}', css.indexOf('html.dark{ --hs-btn-line'))));
  assert.ok(Object.keys(dark).length >= 3);
  for (const name of [...Object.keys(dark), '--field', '--field-border', '--surface', '--text', '--muted', '--border']) assert.ok(own[name], name + ' is its own: the app opens in the dark theme for a first visit');
  assert.ok(ratio(own['--hs-btn-line'], '#ffffff') >= 1.8, 'the frame of a field shows on the white card');
  assert.match(block, /html\.dark body:not\(\.request-mode\) :is\(input\[type="date"\][^)]*\)\{color-scheme:dark;\}/, 'a white calendar mark would not show there');
  for (const m of request.matchAll(/html\.dark ([^{]*)\{/g)) assert.match(m[1], /^body:not\(\.request-mode\) /, m[0]);
  const row = between('return \'<div class="rc-link-row">', "}).join('')");
  assert.equal((row.match(/<input class="form-input"/g) || []).length, 2); assert.doesNotMatch(row, /style=/, 'an inline size lost to the width of the first box');
  const [first, link] = [html.match(/\.rc-link-row \.form-input\{flex:1 1 0;min-width:0;\}/), html.match(/\.rc-link-row \.form-input\+\.form-input\{flex-grow:([\d.]+);\}/)];
  assert.ok(first && Number(link[1]) > 1);
  assert.match(request.slice(request.indexOf('@media(max-width:640px)')), /\.rc-link-row \{flex-wrap:wrap;\}\s*body\.request-mode #rc-root \.rc-link-row \.form-input:first-child \{flex:1 1 100%;\}/);
});
