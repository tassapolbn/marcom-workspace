/* Step 165: another name or position is right everywhere at once, for everybody who has the app open: no page to load again,
   nothing lost that somebody is typing, and no name or position written into the app's own sentences. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { between, css, html, people, plain } from './board-page.mjs';
import { TEAM, standard, teamPage } from './team-page.mjs';

const block = css.slice(css.indexOf('/* Step 165:')), MINT = { names: { ...standard.names, junior: 'Mint' }, positions: { junior: 'Events Coordinator' } };
const ALL = ['boards', 'overview', 'nameschanged'], odd = 'M\'Neil "Q" <b>&</b>';

test('another name or position is drawn everywhere at once, and the rest of the app hears of it once', () => {
  const h = teamPage({ more: 1 }); h.share('s1', 'pending', ['dew', 'junior']).draw(); assert.deepEqual(h.drawn, [], 'the names were the standard ones: nothing to draw again');
  assert.deepEqual(h.card('s1', 'junior').querySelectorAll('.mb-who').map(h.text), ['D', 'E']);
  h.doc(TEAM, MINT, 'merge'); assert.deepEqual(h.drawn.splice(0), ALL); assert.equal(h.text(h.field('junior-tablabel')), 'Mint'); assert.equal(h.text(h.field('junior-headname')), 'Mint'); assert.equal(h.text(h.field('junior-headrole')), 'Events Coordinator');
  assert.deepEqual(h.card('s1', 'junior').querySelectorAll('.mb-who').map(h.text), ['D', 'M']);
  h.doc(TEAM, { names: { junior: 'เมย์' } }, 'merge'); assert.deepEqual(h.drawn.splice(0), ALL); assert.deepEqual(h.card('s1', 'junior').querySelectorAll('.mb-who').map(h.text), ['D', 'ม'], 'the letter of a Thai name is its first consonant');
  h.doc(TEAM, { positions: { boss: 'Head of Marcom' } }, 'merge'); assert.deepEqual(h.drawn.splice(0), ALL); h.doc(TEAM, { before: { junior: [{ name: 'Eye', until: 1, same: false }] } }, 'merge'); assert.deepEqual(h.drawn.splice(0), ALL, 'older entries may show another name now');
  assert.match(html, /window\.renderOverview=function\(\)\{var r=_ro\.apply\(this,arguments\);try\{evbRender\(\);\}/, 'the board of the events comes with the Overview');
});

test('the document holds more than the names: a new menu week or lunch time draws nothing again', () => {
  const h = teamPage({ saved: MINT }); h.drawn.length = 0;
  h.doc(TEAM, { menuWeek: 3, lunch: { start: '12:00' } }, 'merge'); assert.deepEqual(h.drawn, []); h.doc(TEAM, { names: { junior: ' Mint ' } }, 'merge'); assert.deepEqual(h.drawn, [], 'the same name');
});

test('a name follows also where a text is drawn only once, and the choice made there stays', () => {
  const h = teamPage(), box = h.document.body.appendChild(h.document.createElement('div'));
  box.innerHTML = '<p>Paste ' + h.c.nameHTML('dew') + '’s address</p><select id="who">' + people.map(w => '<option value="' + w + '" data-called="' + w + '">' + h.c.memberName(w) + '</option>').join('') + '</select>';
  h.field('who').value = 'junior'; h.doc(TEAM, { names: { dew: odd, junior: 'Mint' } }, 'merge');
  assert.equal(h.text(box.querySelector('p')), 'Paste ' + odd + '’s address'); assert.equal(box.querySelectorAll('b').length, 0, 'always plain text'); assert.deepEqual(box.querySelectorAll('option').map(h.text), ['Boss', odd, 'O', 'Mint']); assert.equal(h.field('who').value, 'junior');
  assert.equal(h.c.nameHTML('dew'), '<span data-called="dew">' + h.c.escHtml(odd) + '</span>'); assert.equal(h.text(h.field('ask-boss')), 'Ask Boss'); h.doc(TEAM, { names: { boss: 'Khun Ann' } }, 'merge'); assert.equal(h.text(h.field('ask-boss')), 'Ask Khun Ann');
});

test('a search that stands open is drawn again with the same line chosen; a closed one is not', () => {
  const h = teamPage(), box = h.field('cmdk-overlay'); let lines = ['new', 'overview', 'boss', 'o', 'dark']; const drawn = () => { h.c.cmdkItems = lines.map(key => ({ key })); }; drawn(); Object.assign(h.c, { cmdkSel: 3, renderCmdk() { h.drawn.push('search'); drawn(); h.c.cmdkSel = 0; }, setCmdkSel: at => { h.c.cmdkSel = at; h.drawn.push('line ' + at); } });
  h.doc(TEAM, { names: { o: 'Oat' } }, 'merge'); assert.ok(!h.drawn.includes('search')); h.drawn.length = 0;
  box.classList.add('open'); h.doc(TEAM, { names: { o: 'Otto' } }, 'merge'); assert.deepEqual(h.drawn, ['boards', 'overview', 'search', 'line 3', 'nameschanged']);
  /* Step 167: the same line, wherever it stands now; the first one when it is not found any more. */
  const line = (now, name) => { lines = now; h.doc(TEAM, { names: { o: name } }, 'merge'); return h.c.cmdkSel; }; assert.equal(line(['new', 'o', 'dark'], 'Ott'), 1); assert.equal(line(['new', 'dark'], 'May'), 0); assert.equal(line([], 'Mo'), 0); assert.equal(line(['new', 'o'], 'Otto'), 0);
  assert.match(html, /cmdkRow\(i,a\.icon,a\.cls,escHtml\(a\.title\),escHtml\(a\.sub\),''\)/, 'its lines show a name as plain text');
});

test('this device keeps the names, so that the app opens with the right ones', () => {
  const h = teamPage({ saved: MINT }); assert.deepEqual(JSON.parse(h.saved.bb_team), { names: MINT.names, positions: MINT.positions, before: {} });
  const next = teamPage({ saved: MINT, kept: h.saved.bb_team }); assert.deepEqual(next.drawn, [], 'what the database says is known already'); assert.deepEqual(next.names(), ['Boss', 'Dew', 'O', 'Mint']);
  const other = teamPage({ saved: { ...MINT, names: { ...MINT.names, junior: 'May' } }, kept: h.saved.bb_team }); assert.deepEqual(other.drawn, ALL); assert.equal(other.c.memberName('junior'), 'May', 'the database is right, not the device'); assert.equal(JSON.parse(other.saved.bb_team).names.junior, 'May');
});

test('before the database answers the kept ones stand there; a broken memory does no harm', () => {
  const start = kept => { const c = vm.createContext({ MEMBER_ORDER: people, localStorage: { getItem(key) { assert.equal(key, 'bb_team'); if (kept instanceof Error) throw kept; return kept; } }, document: {} }); vm.runInContext(between('const MEMBERS={', 'let teamRef=') + between('function memberName(w)', 'function renderMember(who){') + ';this.all=()=>MEMBER_ORDER.map(w=>[memberName(w),memberRole(w)]);', c); return plain(c.all()); };
  const usual = people.map(w => [standard.names[w], standard.positions[w]]); assert.deepEqual(start(JSON.stringify(MINT))[3], ['Mint', 'Events Coordinator']);
  for (const kept of [null, '', '{', 'null', '5', '"x"', '[]', '{"names":5,"positions":"x"}', '{"names":null}', new Error('blocked')]) assert.deepEqual(start(kept), usual, String(kept));
  assert.equal(start('{"names":{"dew":7}}')[1][0], '7');
});

test('no room on the device: the names are right all the same', () => {
  const h = teamPage(); h.c.localStorage.setItem = () => { throw new Error('full'); }; h.doc(TEAM, MINT, 'merge'); assert.deepEqual(h.drawn, ALL); assert.equal(h.c.memberName('junior'), 'Mint'); assert.deepEqual(h.errors, []);
});

/* The accounts: who may sign in, and the label of the own account in the header. */
function accounts({ cur = { role: 'admin', email: 'boss@example.test' }, saved = MINT } = {}) {
  const h = teamPage({ saved, role: cur && cur.role !== 'admin' && cur.workspace || 'admin' }), { c, document } = h; document.body.appendChild(document.createElement('div')).className = 'header-right';
  Object.assign(c, { el: id => document.getElementById(id), esc: c.escHtml, cur, __cur: cur, FS: () => null, ROLE_WS: vm.runInNewContext('(' + /var ROLE_WS=(\{[^}]*\})/.exec(html)[1] + ')') });
  vm.runInContext(between('  /* An account stands for a place of the team', '  window.usersSave='), c);
  return Object.assign(h, { list(...users) { c.usersCache = users; c.renderUsers(); return document.querySelectorAll('.user-rl').map(row => h.text(row).replace('&middot;', '·')); }, tag: () => document.querySelector('.auth-banner-role') });
}

test('the list of accounts and the choice beside it say who it is, with the position', () => {
  const h = accounts(); h.c.injectUsersPanel(); const pick = h.field('u-role');
  assert.deepEqual(pick.options.map(o => [o.value, h.text(o)]), [['admin', 'Boss, Marcom Manager (full access)'], ['designer', 'Dew, Graphic Designer'], ['media', 'O, Photographer & Video Editor'], ['junior', 'Mint, Events Coordinator']]); assert.ok(!pick.getAttribute('style'), 'as wide as the field above it');
  const users = [{ id: 'a@x.test', role: 'admin' }, { id: 'b@x.test', role: 'designer', workspace: 'dew' }, { id: 'c@x.test', role: 'designer', workspace: 'junior', disabled: true }, { id: 'd@x.test', role: 'media' }, { id: 'e@x.test', role: 'guest' }, { id: 'f@x.test' }];
  assert.deepEqual(h.list(...users), ['Boss, Marcom Manager (full access)', 'Dew, Graphic Designer', 'Mint, Events Coordinator · disabled', 'O, Photographer & Video Editor', 'guest', '?']);
  pick.value = 'media'; h.field('u-email').value = 'new@x.test'; h.doc(TEAM, { names: { o: odd }, positions: { o: 'Film <i>maker</i>' } }, 'merge');
  assert.equal(pick.value, 'media', 'what was chosen stays'); assert.equal(h.field('u-email').value, 'new@x.test'); assert.equal(h.text(pick.options[2]), odd + ', Film <i>maker</i>'); assert.equal(h.text(h.document.querySelectorAll('.user-rl')[3]), odd + ', Film <i>maker</i>'); assert.equal(h.field('users-list').querySelectorAll('b,i:not(.ti)').length, 0);
});

test('the label of the own account says the position, in the header and in the menu of the phone', () => {
  for (const [cur, before, after] of [[{ role: 'admin', email: 'boss@example.test' }, 'Marcom Manager', 'Head of Marcom'], [{ role: 'junior', workspace: 'junior', email: 'j@example.test' }, 'Events Coordinator', 'Events & Media'], [{ role: 'guest', email: 'g@example.test' }, 'guest', 'guest']]) {
    const h = accounts({ cur }); h.c.buildBanner(); assert.equal(h.text(h.tag()), before); assert.equal(h.tag().getAttribute('title'), before); h.doc(TEAM, { positions: { boss: 'Head of Marcom', junior: 'Events & Media' } }, 'merge'); assert.equal(h.text(h.tag()), after); assert.equal(h.document.querySelectorAll('.auth-banner').length, 1); }
  const signedOut = accounts({ cur: null }); signedOut.doc(TEAM, { names: { o: 'Oat' } }, 'merge'); assert.equal(signedOut.tag(), null);
  assert.match(html, /w=myBoardKey\(\),does=memberRole\(w\)\|\|me\.role\|\|'';/); assert.match(html, /\(does\?'<small'\+\(MEMBERS\[w\]\?' data-does="'\+w\+'"':''\)\+'>'\+esc\(does\)\+'<\/small>':''\)/); assert.ok(!/Designer:|'Admin'|'Designer'|uxp-mi-role/.test(html + css), 'the words of the access are gone');
});

test('the title of the window, the bell, the chat and the line on the calendars follow by themselves', () => {
  const h = teamPage(), { c, document } = h, said = []; c.evOpenTab = () => c.tab; c.badge = () => said.push('bell'); c.tab = 'junior'; c.isAdmin = () => true;
  document.body.appendChild(document.createElement('div')).innerHTML = '<div id="tc-presence"></div><div id="gcs-team"></div><input id="gcs-url">'; h.field('gcs-url').value = 'https://typed';
  Object.assign(c, { esc: c.escHtml, mo: () => people, presence: { junior: 1 }, isOnline: Boolean, seenText: p => p ? 'online' : 'away', mn: w => c.memberName(w), render: () => said.push('messages'), myWs: () => 'boss', avlMissing: () => [c.memberName('junior')], gcsConfigured: () => true });
  vm.runInContext(between('  function uxpTitle(t){', '  /* Esc closes any open legacy modal') + between('  function renderPresence(){', '  function watchPresence(){') + "  window.addEventListener('nameschanged',function(){ render(true); renderPresence(); });" + between('  function paintTeam(w){', '  function inject(){\n    var body=document.querySelector(\'#settings-modal .modal-body\');\n    if(!body||document.getElementById(\'gcs-cfg\'))'), c);
  h.doc(TEAM, MINT, 'merge'); assert.equal(document.title, 'Mint · MARCOM Workspace'); assert.deepEqual(said, ['bell', 'messages']); assert.deepEqual(h.field('tc-presence').querySelectorAll('.tc-pres').map(h.text), ['Boss', 'Dew', 'O', 'Mint']);
  assert.equal(h.text(h.field('gcs-team')), 'Not connected yet: Mint. Each person connects their own calendar here.'); assert.equal(h.field('gcs-url').value, 'https://typed', 'only the line is drawn again');
  c.tab = ''; h.doc(TEAM, { names: { junior: 'May' } }, 'merge'); assert.equal(document.title, 'Overview · MARCOM Workspace'); assert.equal((html.match(/function\(\)\{ render\(true\); renderPresence\(\); \}/g) || []).length, 1);
});

test('the announcements, the templates and the accounts hear it too', () => {
  for (const part of ["window.addEventListener('nameschanged',function(){ buildAuthorOptions(); renderAnnouncements(); });", "window.addEventListener('nameschanged',function(){ renderAll(); });"]) assert.equal(html.split(part).length, 2, part);
  assert.equal(html.split("addEventListener('nameschanged'").length - 1, 8, 'who keeps a name of its own'); assert.match(html, /window\.addEventListener\('authchanged',buildAuthorOptions\);/);
});

test('no name and no position is written into the app: it always asks who is meant', () => {
  const bare = text => text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/^[ \t]*\/\/.*$/gm, ''), known = [
    /^\s*(boss|dew|o|junior):\{role:'/, /The tabs there keep their names \(Boss, Dew, O and Eye\)/, /^\s*var TABS = \{boss:'Boss', dew:'Dew', o:'O', junior:'Eye'\};/ /* the tabs of the Google Sheet */,
    /let chatSender=|s==='Boss'\?' sel-boss'/ /* the chat of before, which is not shown */, /steps:\['Venue'/ /* a kind of supplier */];
  const found = ['index.html', ...readdirSync(new URL('../assets/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'assets/' + f)].flatMap(f => bare(readFileSync(new URL('../' + f, import.meta.url), 'utf8')).split('\n')
    .filter(line => /\b(Boss|Dew|Eye|Marcom Manager|MARCOM Manager|Graphic Designer|Photographer|Junior Events)\b|\(O or |'O'|>O</.test(line) && !known.some(k => k.test(line))).map(line => f + ': ' + line.trim().slice(0, 140)));
  assert.deepEqual(found, []);
});

test('names and positions of any length keep their place', () => {
  assert.match(block, /\.member-head \.member-name\{min-width:0;flex-shrink:1;overflow-wrap:anywhere;\}/); assert.match(block, /\.auth-banner-role\{min-width:44px;max-width:170px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;\}/);
  assert.match(block, /\.auth-banner>\.auth-banner-role\{flex-shrink:99;\}/, 'in a narrow header the position gives way first'); assert.match(block, /\.app-logo,\.header-right>\*,\.auth-banner>\*\{flex-shrink:0;\}/);
});
