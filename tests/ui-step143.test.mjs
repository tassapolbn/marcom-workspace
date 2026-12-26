/* Step 143, the check of round 3: what it has found on the way. The app writes no long dash anywhere that somebody reads,
   and a name in the banner of a read-only board is shown as plain text. */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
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
