/* Step 163: the colour of a tab is saved, or it is said that it was not. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
const between = (from, to) => { const start = html.indexOf(from), end = html.indexOf(to, start); assert.ok(start >= 0 && end > start, from); return html.slice(start, end); };
const picker = between('<script id="theme-picker-2026">', '</script>');

/* The real saving of a colour, and the database refuses it (or does not answer). */
async function refused(who, tab, code = 'permission-denied') {
  const said = [], failed = [], written = [];
  const c = vm.createContext({ memberName: w => ({ boss: 'Bea', dew: 'Dada', o: 'O', junior: 'Eye' })[w], uiToast: text => said.push(text), dbErrIsPerm: e => e.code === 'permission-denied',
    dbSaveFailed: (e, what) => failed.push([e.code, what]), apply() {}, paintSwatches() {}, chosen: {},
    getDb: () => ({ collection: name => ({ doc: id => ({ set: data => { written.push([name, id, { ...data }]); return Promise.reject({ code }); } }) }) }) });
  c.window = c; if (who !== undefined) c.__cur = who;
  vm.runInContext(picker.slice(picker.indexOf('  function save('), picker.indexOf('  function subscribe(')), c);
  c.save(tab, { color: '#12A97C' }); await new Promise(done => setImmediate(done));
  return { said, failed, written };
}
const o = { role: 'media', workspace: 'o' };

test('a colour that was refused says so: on the own tab as every other saving does', async () => {
  for (const who of [{ role: 'designer', workspace: 'dew' }, { role: 'admin', workspace: 'boss' }]) {
    const h = await refused(who, 'dew');
    assert.deepEqual(h, { said: [], failed: [['permission-denied', 'the colour of this tab']], written: [['dew_settings', 'theme', { color: '#12A97C' }]] });
  }
});

test('on the tab of somebody else it says who can change it, with the names of today', async () => {
  for (const who of [o, { role: 'junior', workspace: 'junior' }]) assert.deepEqual((await refused(who, 'dew')).said, ['Only Dada and Bea can change the colour of this tab.']);
  const boss = await refused(o, 'boss'); assert.deepEqual([boss.said, boss.failed], [['Only Bea can change the colour of this tab.'], []]);
});

test('without a connection, or before it is known who is here, it is said as for every other saving', async () => {
  for (const [who, code] of [[o, 'unavailable'], [undefined, 'permission-denied'], [null, 'permission-denied']]) {
    const h = await refused(who, 'dew', code); assert.deepEqual([h.said, h.failed], [[], [[code, 'the colour of this tab']]]);
  }
});

test('only a colour is taken for a colour', () => {
  const heard = {}, c = vm.createContext({ WS: ['dew', 'o'], chosen: { dew: '#111111' }, apply() {}, paintSwatches() {}, getDb: () => ({ collection: name => ({ doc: () => ({ onSnapshot: fn => { heard[name] = fn; } }) }) }) });
  vm.runInContext(picker.slice(picker.indexOf('  function subscribe('), picker.indexOf('  function paintSwatches(')), c); c.subscribe();
  const now = color => { heard.dew_settings({ exists: true, data: () => ({ color }) }); return c.chosen.dew; };
  assert.deepEqual([now('#12A97C'), now('#abcdef')], ['#12A97C', '#abcdef']);
  for (const other of [['#12A97C'], 'red', '#12A97', '#12A97C;', '#12A97C"', ' #12A97C', 'url(x)', 7, true, {}, [], null, undefined, '']) { now('#12A97C'); assert.equal(now(other), undefined, JSON.stringify(other)); }
  now('#12A97C'); heard.dew_settings({ exists: false }); assert.equal(c.chosen.dew, undefined);
});

test('a card has the id of its document, whatever stands in its fields', () => {
  const c = vm.createContext({}); vm.runInContext(html.match(/^function docsOf\(.*$/m)[0], c);
  const list = docs => JSON.parse(JSON.stringify(c.docsOf({ docs: docs.map(([id, data]) => ({ id, data: () => data })) }, { __src: 'own' })));
  assert.deepEqual(list([['a1', { topic: 'One' }], ['rec_x_2026-12-24', { topic: 'Two', id: 'other', __src: 'event' }]]), [{ topic: 'One', __src: 'own', id: 'a1' }, { topic: 'Two', __src: 'own', id: 'rec_x_2026-12-24' }]);
  assert.deepEqual(list([["a'b", {}], ['a"b', {}], ['a<b', {}], ['a>b', {}], ['a&b', {}], ['a\\b', {}], ['a\nb', {}], ['a\rb', {}], ['a\u2028b', {}], ['plan-1_2', {}], ['Plan 1.2', {}]]).map(t => t.id), ['plan-1_2', 'Plan 1.2']);
});

test('what is no text is shown as plain text too', () => {
  const c = vm.createContext({}); vm.runInContext(html.match(/^function escHtml\(.*$/m)[0], c);
  assert.deepEqual([['<b>'], 5, 0, null, undefined, false, '', { toString: 'x' }, 'a&b "c" \'d\''].map(c.escHtml), ['&lt;b&gt;', '5', '', '', '', '', '', '', 'a&amp;b &quot;c&quot; &#39;d&#39;']);
});

test('the rules work out the workspace once for a list of the own tab, and name every list', () => {
  const block = name => { const start = rules.indexOf('function ' + name), end = rules.indexOf('\n    }', start); assert.ok(start >= 0 && end > start, name); return rules.slice(start, end); };
  assert.equal(block('ws()').match(/roleVal\(\)/g).length, 1); assert.doesNotMatch(block('ws()'), /isAdmin\(\)/);
  const owns = block('ownsCollection'); assert.equal(owns.match(/ws\(\)/g).length, 1);
  assert.deepEqual([...owns.matchAll(/c == mine \+ '_(\w+)'/g)].map(m => m[1]), ['tasks', 'links', 'notes', 'events', 'sick', 'lieu', 'assets', 'settings', 'templates']);
  assert.match(rules, /role == 'admin'\s+\? 'admin'\s+: role == 'designer'\s+\? 'dew'\s+: role == 'media'\s+\? 'o'\s+: role == 'junior'\s+\? 'junior'\s+: 'none';/);
});
