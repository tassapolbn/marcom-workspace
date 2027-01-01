/* Step 164: one place for names and positions. Boss changes them in Team Settings; only what was changed is saved, two
   computers never write over each other, and a name that is another one now is asked about: the same person, or somebody new? */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { css, html, people, plain } from './board-page.mjs';
import { TEAM, standard, team, teamPage } from './team-page.mjs';

const block = css.slice(css.indexOf('/* Step 164:')), noDoc = { saved: null };
const all = part => people.map(who => standard[part][who]);

test('Team Settings show the name and the position of each person, with the dot in the colour of the person', () => {
  const h = teamPage().open(); assert.ok(h.isOpen());
  for (const who of people) { assert.equal(h.value('names', who), standard.names[who]); assert.equal(h.value('positions', who), standard.positions[who]); const row = h.field('set-row-' + who); assert.equal(row.getAttribute('aria-label'), standard.names[who]); assert.deepEqual(row.querySelectorAll('.form-label').map(h.text), ['Name', 'Position']);
    assert.equal(row.querySelector('.set-dot').getAttribute('style'), 'background:var(--member-' + who + ');'); assert.equal(h.asks(who), ''); }
  assert.deepEqual(['names', 'positions'].map(part => h.field('set-' + part + '-dew').getAttribute('maxlength')), ['24', '60']); assert.equal(h.says(), '');
  for (const label of h.field('set-team').querySelectorAll('label')) assert.ok(h.field(label.getAttribute('for')), label.getAttribute('for'));
});

test('without anything saved, and for what is missing or empty, the standard ones stand there', () => {
  for (const saved of [null, {}, { names: {}, positions: {} }, { names: { dew: '', junior: '  ' }, positions: { dew: ' ', o: '' } }]) { const h = teamPage({ saved }).open(); assert.deepEqual(h.names(), all('names')); assert.deepEqual(h.positions(), all('positions')); assert.equal(h.value('positions', 'boss'), 'Marcom Manager'); assert.equal(h.value('names', 'junior'), 'Eye'); }
});

test('the heads of the tabs take the name and the position from there', () => {
  const h = teamPage({ saved: { names: { ...standard.names, junior: 'Mint' }, positions: { junior: 'Events Coordinator' } } }); h.c.applyMemberNames();
  assert.equal(h.text(h.field('junior-headname')), 'Mint'); assert.equal(h.text(h.field('junior-headrole')), 'Events Coordinator'); assert.equal(h.text(h.field('boss-headrole')), 'Marcom Manager');
  h.doc(TEAM, { positions: { boss: 'Head of Marcom' } }, 'merge'); assert.equal(h.text(h.field('boss-headrole')), 'Head of Marcom');
  assert.equal((html.match(/Marcom manager|MARCOM Manager/g) || []).length, 0, 'one spelling'); assert.equal((html.match(/'Graphic Designer'|>Graphic Designer</g) || []).length, 1, 'one place');
  assert.equal((html.match(/<div class="member-role"><span data-does="(boss|'\+w\+')"><\/span><\/div>/g) || []).length, 2, 'the heads'); assert.match(html, /role=w==='overview'\?'The whole team':memberRole\(w\)/, 'the search too');
});

test('a changed position is saved on its own, without a question', async () => {
  const h = teamPage().open().put('positions', 'dew', '  Art   Director '); assert.equal(h.asks('dew'), ''); await h.save();
  assert.deepEqual(h.writes, [['dept_settings', 'team', { 'positions.dew': 'Art Director' }]]); assert.equal(h.toasts.at(-1).text, 'Names and positions saved');
  h.answer(); assert.deepEqual(h.positions(), ['Marcom Manager', 'Art Director', 'Photographer & Video Editor', 'Junior Events Coordinator']); assert.equal(h.value('positions', 'dew'), 'Art Director'); assert.ok(h.isOpen(), 'the window stays');
});

test('another name is asked about: the same person, or somebody new', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); assert.equal(h.asks('junior'), 'Mint was Eye until now. Who is it?'); assert.equal(h.chosen('junior'), ''); assert.equal(h.hint('junior'), '');
  for (const who of ['boss', 'dew', 'o']) assert.equal(h.asks(who), '');
  await h.save(); assert.equal(h.writes.length, 0); assert.equal(h.says(), 'Please choose who Mint is.'); assert.equal(h.document.activeElement.id, 'set-same-junior'); assert.equal(h.value('names', 'junior'), 'Mint');
  h.press(h.field('set-same-junior')); assert.equal(h.chosen('junior'), 'same'); assert.equal(h.hint('junior'), 'Old messages, ticks and approvals show the new name too.'); assert.equal(h.says(), '');
  const on = () => ['same', 'new'].map(which => h.field('set-' + which + '-junior').classList.contains('on')); assert.deepEqual(on(), [true, false]);
  h.press(h.field('set-new-junior')); assert.deepEqual(on(), [false, true]); assert.equal(h.chosen('junior'), 'new'); assert.equal(h.hint('junior'), 'Old messages, ticks and approvals keep the name Eye. Everything from now on says Mint.');
  await h.save(); const [[list, id, change]] = h.writes, until = new h.c.Date().getTime(); assert.equal(list + '/' + id, TEAM);
  assert.deepEqual(change, { 'names.junior': 'Mint', 'before.junior': [{ name: 'Eye', until, same: false }] });
  h.answer(); assert.deepEqual(h.names(), ['Boss', 'Dew', 'O', 'Mint']); assert.equal(h.asks('junior'), ''); assert.equal(h.field('set-row-junior').getAttribute('aria-label'), 'Mint'); assert.deepEqual(plain(h.c.memberName('junior')), 'Mint');
});

test('the same person with another name, and two people in one go', async () => {
  const h = teamPage().open().put('names', 'junior', 'Eve').put('names', 'dew', 'Dewi').put('positions', 'o', 'Videographer'); h.press(h.field('set-same-junior')); await h.save();
  assert.equal(h.writes.length, 0, 'Dewi is still open'); assert.equal(h.says(), 'Please choose who Dewi is.'); assert.equal(h.document.activeElement.id, 'set-same-dew'); assert.equal(h.chosen('junior'), 'same', 'what was said stays');
  h.press(h.field('set-new-dew')); await h.save(); const until = new h.c.Date().getTime();
  assert.deepEqual(h.writes.map(w => w[2]), [{ 'names.dew': 'Dewi', 'before.dew': [{ name: 'Dew', until, same: false }], 'positions.o': 'Videographer', 'names.junior': 'Eve', 'before.junior': [{ name: 'Eye', until, same: true }] }]);
});

test('a name that is only written otherwise is the same person, without a question', async () => {
  const h = teamPage().open().put('names', 'junior', 'EYE'); assert.equal(h.asks('junior'), ''); await h.save();
  assert.deepEqual(h.writes.map(w => [w[2]['names.junior'], w[2]['before.junior'][0].same]), [['EYE', true]]);
});

test('the question comes once the field is left, and not under a press', () => {
  const h = teamPage().open(), field = h.field('set-names-junior'); h.type(field, 'Mi'); assert.equal(h.asks('junior'), '', 'while the name is being typed nothing moves');
  h.c.MarcomUI.press = true; h.leave('names', 'junior'); assert.equal(h.asks('junior'), '', 'not between a press and its click'); h.c.MarcomUI.press = false; h.leave('names', 'junior'); assert.equal(h.asks('junior'), 'Mi was Eye until now. Who is it?');
  h.press(h.field('set-new-junior')); h.type(field, 'Mint'); assert.equal(h.asks('junior'), 'Mint was Eye until now. Who is it?', 'it goes along'); assert.equal(h.chosen('junior'), 'new'); assert.match(h.hint('junior'), /now on says Mint\./);
  h.type(field, 'Eye'); assert.equal(h.asks('junior'), '', 'the old name again'); h.type(field, 'Min'); h.leave('names', 'junior'); assert.equal(h.chosen('junior'), '', 'what was said then does not count any more');
  assert.match(team, /onchange="MarcomUI\.afterPress\(MarcomTeam\.left\)"/);
});

test('an empty field gives the standard one back', async () => {
  const h = teamPage({ saved: { names: { ...standard.names, junior: 'Mint' }, positions: { junior: 'Events Coordinator' } } }).open(); assert.equal(h.value('names', 'junior'), 'Mint');
  h.type(h.field('set-positions-junior'), ''); assert.equal(h.value('positions', 'junior'), '', 'while it is being typed it stays empty'); h.leave('positions', 'junior'); assert.equal(h.value('positions', 'junior'), 'Junior Events Coordinator'); h.put('names', 'junior', '   '); assert.equal(h.asks('junior'), 'Eye was Mint until now. Who is it?'); h.press(h.field('set-new-junior')); await h.save(); h.answer();
  assert.equal(h.c.memberName('junior'), 'Eye'); assert.equal(h.c.memberRole('junior'), 'Junior Events Coordinator'); assert.equal(h.value('names', 'junior'), 'Eye', 'it stands in the field'); assert.equal(h.value('positions', 'junior'), 'Junior Events Coordinator');
});

test('nothing changed is said, and nothing is written', async () => {
  const h = teamPage().open(); await h.save(); assert.equal(h.says(), 'Nothing has been changed.'); assert.equal(h.writes.length, 0); assert.equal(h.toasts.length, 0); assert.ok(h.isOpen());
  h.type(h.field('set-names-dew'), 'Dewi'); assert.equal(h.says(), '', 'it goes as soon as something is typed');
  const two = teamPage({ saved: { names: { ...standard.names, dew: 'Khun  Dew ' } } }).open(); assert.equal(two.value('names', 'dew'), 'Khun Dew'); await two.save(); assert.equal(two.writes.length, 0, 'two blanks from before are no change');
  two.put('positions', 'dew', 'Art Director').put('names', 'dew', 'Dew'); two.press(two.field('set-same-dew')); await two.save(); assert.deepEqual(two.writes.map(w => w[2]['names.dew']), ['Dew'], 'and do not stand in the way');
});

test('the same name twice is asked about', async () => {
  const h = teamPage().open().put('names', 'o', 'dew'); h.press(h.field('set-new-o')); h.yes = false; await h.save();
  assert.deepEqual(h.questions.map(q => [q.title, q.okLabel, q.cancelLabel]), [['Two people with one name', 'Save anyway', 'Back']]); assert.match(h.questions[0].message, /^Two people would be called Dew\. /); assert.equal(h.writes.length, 0); assert.equal(h.value('names', 'o'), 'dew');
  h.yes = true; await h.save(); assert.deepEqual(h.writes.map(w => w[2]['names.o']), ['dew']); h.answer();
  h.put('positions', 'boss', 'Head of Marcom'); await h.save(); assert.equal(h.questions.length, 2, 'not again for something else'); assert.equal(h.writes.length, 1);
});

test('the form follows what somebody else saves, and what is typed stays', async () => {
  const h = teamPage().open().put('positions', 'dew', 'Art Director'); h.doc(TEAM, { positions: { dew: 'Designer', o: 'Videographer' }, names: { o: 'Oh' } }, 'merge');
  assert.equal(h.value('positions', 'o'), 'Videographer'); assert.equal(h.value('names', 'o'), 'Oh'); assert.equal(h.value('positions', 'dew'), 'Art Director'); assert.equal(h.field('set-row-o').getAttribute('aria-label'), 'Oh');
  await h.save(); assert.equal(h.writes.length, 0, 'not over what somebody else has saved (step 167)'); assert.equal(h.says(), 'Graphic Designer has been changed to Designer in the meantime, on another computer. Please look at it once more.');
  await h.save(); assert.deepEqual(h.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }], 'nothing of the others is written'); h.answer(); h.doc(TEAM, { positions: { dew: 'Lead Designer' } }, 'merge'); assert.equal(h.value('positions', 'dew'), 'Lead Designer', 'saved, the field follows again');
  h.put('names', 'junior', 'Mint'); h.doc(TEAM, { names: { junior: 'Min' } }, 'merge'); assert.equal(h.asks('junior'), 'Mint was Min until now. Who is it?'); h.doc(TEAM, { names: { junior: 'Mint' } }, 'merge'); assert.equal(h.asks('junior'), '', 'the other computer has saved the same');
});

test('what was changed on another computer in the meantime is not written over', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-new-junior')); h.docs[TEAM] = { names: { ...standard.names, junior: 'Nan' } }; /* this page has not heard of it */
  await h.save(); assert.equal(h.writes.length, 0, 'not even the rest'); assert.equal(h.says(), 'Eye has been changed to Nan in the meantime, on another computer. Please look at it once more.'); assert.equal(h.toasts.length, 0); assert.equal(h.value('names', 'junior'), 'Mint');
  await h.close(); assert.ok(h.isOpen(), 'the window stays for it');
  h.doc(TEAM, {}, 'merge'); assert.equal(h.asks('junior'), 'Mint was Nan until now. Who is it?'); assert.equal(h.chosen('junior'), '', 'that was said of Eye'); await h.save(); assert.equal(h.writes.length, 0); h.press(h.field('set-same-junior')); await h.save(); assert.deepEqual(h.writes.map(w => [w[2]['before.junior'][0].name, w[2]['before.junior'][0].same, w[2]['positions.dew']]), [['Nan', true, 'Art Director']]);
});

test('what another computer has saved already counts as saved, and the rest goes out', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-new-junior')); h.docs[TEAM] = { names: { ...standard.names, junior: 'Mint' }, before: { junior: [{ name: 'Eye', until: 7, same: false }] } };
  await h.save(); assert.deepEqual(h.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }]); assert.equal(h.says(), ''); assert.equal(h.toasts.at(-1).text, 'Names and positions saved');
});

test('before the names have come from the database nothing is saved', async () => {
  const h = teamPage().open().put('positions', 'dew', 'Art Director'); h.c.answers = {}; await h.save(); assert.equal(h.writes.length, 0); assert.match(h.toasts.at(-1).text, /The names and positions/); await h.close(); assert.ok(h.isOpen());
});

test('a refused save is said, what was typed stays, and it can be tried again', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.refuse = 'permission-denied'; await h.save();
  const said = h.toasts.at(-1); assert.match(said.text, /^Could not save the names and positions/); assert.equal(said.actionLabel, 'Try again'); assert.equal(h.value('names', 'junior'), 'Mint'); assert.equal(h.chosen('junior'), 'new'); assert.deepEqual(h.names(), all('names')); assert.ok(h.isOpen());
  assert.equal(h.field('set-team-save').getAttribute('aria-busy'), 'false'); assert.match(h.text(h.field('set-team-save')), /^Save names and positions$/);
  h.refuse = false; said.action(); await h.settle(); assert.equal(h.writes.length, 1); assert.equal(h.toasts.at(-1).text, 'Names and positions saved');
});

test('one save at a time, and the button says so', async () => {
  const h = teamPage().open().put('positions', 'dew', 'Art Director'); let go, asked = 0; h.c.db.runTransaction = () => new Promise(done => { go = done; asked++; }); h.press(h.field('set-team-save')); h.press(h.field('set-team-save')); await h.settle();
  assert.equal(h.text(h.field('set-team-save')), 'Saving...'); assert.equal(h.field('set-team-save').getAttribute('aria-busy'), 'true'); await h.close(); assert.ok(h.isOpen(), 'the other button waits too'); assert.equal(asked, 1); go({ made: [], late: null }); await h.settle(); assert.equal(h.toasts.length, 1); assert.equal(h.text(h.field('set-team-save')), 'Save names and positions');
});

test('one Undo puts everything back, and the name from in between stays known: somebody may have written it down', async () => {
  const before = [{ name: 'Old', until: 5, same: false }], h = teamPage({ saved: { names: standard.names, before: { junior: before } } }).open().put('names', 'junior', 'Mint').put('positions', 'junior', 'Events Coordinator'); h.press(h.field('set-new-junior')); await h.save(); h.answer();
  assert.deepEqual(h.docs[TEAM].before.junior.map(b => b.name), ['Old', 'Eye'], 'the oldest first'); const then = h.docs[TEAM].before.junior[1].until; h.clock.now = '2026-12-17T10:05:00'; await h.undo(); h.answer(); assert.equal(h.toasts.at(-1).text, 'The names and positions are back');
  assert.deepEqual([h.c.memberName('junior'), h.c.memberRole('junior')], ['Eye', 'Junior Events Coordinator']); assert.deepEqual(h.docs[TEAM].before.junior, [...before, { name: 'Eye', until: then, same: true }, { name: 'Mint', until: then + 3e5, same: true }], 'the same person all the time'); assert.equal(h.value('names', 'junior'), 'Eye');
});

test('an Undo writes over nothing that has come since, and can be tried again', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); await h.save(); h.answer(); const saved = h.toasts.at(-1); h.doc(TEAM, { names: { junior: 'Nan' } }, 'merge'); saved.undo(); await h.settle();
  assert.equal(h.writes.length, 0); assert.equal(h.toasts.at(-1).text, 'Somebody has changed them in the meantime, on another computer, so nothing was put back.'); assert.equal(h.c.memberName('junior'), 'Nan');
  h.doc(TEAM, { names: { junior: 'Mint' } }, 'merge'); h.refuse = 'unavailable'; saved.undo(); await h.settle(); assert.match(h.toasts.at(-1).text, /^Could not save the names and positions/); h.refuse = false; h.toasts.at(-1).action(); await h.settle(); h.answer(); assert.equal(h.c.memberName('junior'), 'Eye');
});

test('the very first save, when the database has nothing yet', async () => {
  const h = teamPage(noDoc).open().put('names', 'junior', 'Mint').put('positions', 'boss', 'Head of Marcom'); h.press(h.field('set-same-junior')); await h.save(); const until = new h.c.Date().getTime();
  assert.deepEqual(h.writes, [['dept_settings', 'team', { positions: { boss: 'Head of Marcom' }, names: { junior: 'Mint' }, before: { junior: [{ name: 'Eye', until, same: true }] } }, 'set']]); h.answer(); assert.deepEqual(h.names(), ['Boss', 'Dew', 'O', 'Mint']);
});

test('when only the answer gets lost, it counts once', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.lose(); await h.save(); await h.settle(); assert.equal(h.writes.length, 0, 'the second time it is found there'); assert.deepEqual(h.docs[TEAM].before.junior.map(b => b.name), ['Eye']); assert.deepEqual(h.toasts.map(t => t.text), ['Names and positions saved']);
});

test('twenty earlier names are kept, the latest ones', async () => {
  const many = Array.from({ length: 20 }, (_, i) => ({ name: 'N' + i, until: i, same: true })), h = teamPage({ saved: { names: standard.names, before: { dew: many } } }).open().put('names', 'dew', 'Dewi'); h.press(h.field('set-same-dew')); await h.save();
  const kept = h.writes[0][2]['before.dew']; assert.equal(kept.length, 20); assert.deepEqual([kept[0].name, kept[19].name], ['N1', 'Dew']);
});

test('the button at the end saves what is typed above too, and closes only then', async () => {
  const h = teamPage().open(); await h.close(); assert.ok(!h.isOpen(), 'nothing to save'); assert.equal(h.writes.length, 0);
  h.open(); assert.equal(h.says(), ''); h.put('names', 'junior', 'Mint'); await h.close(); assert.ok(h.isOpen(), 'the question stands'); assert.equal(h.document.activeElement.id, 'set-same-junior');
  h.press(h.field('set-same-junior')); h.refuse = 'unavailable'; await h.close(); assert.ok(h.isOpen(), 'refused'); h.refuse = false; await h.close(); assert.equal(h.writes.length, 1); assert.ok(!h.isOpen());
  assert.match(html, /id="set-save-names"[^>]*onclick="saveSettings\(\)"><i class="ti ti-check"><\/i> Save &amp; Close</); assert.match(html, /Saved with \u201cSave &amp; Close\u201d at the end\./); assert.match(html, /var _saveS=window\.saveSettings;/);
});

test('opened again, the fields show what is saved', () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.c.closeSettings(); h.open(); assert.equal(h.value('names', 'junior'), 'Eye'); assert.equal(h.asks('junior'), ''); h.put('names', 'junior', 'Mint'); assert.equal(h.chosen('junior'), '', 'asked anew');
  assert.equal(h.field('set-team').querySelectorAll('.tm-row').length, 4);
});

test('only Boss has the form; a name is shown as plain text', () => {
  const o = teamPage({ role: 'o', open: 'o' }).open(); assert.equal(o.field('set-team').children.length, 0); assert.equal(o.field('set-admin-only').style.display, 'none'); o.doc(TEAM, { names: { junior: 'Mint' } }, 'merge'); assert.equal(o.text(o.field('junior-headname')), 'Mint', 'everybody hears of it');
  const odd = '<b>"O\'Neil"</b> & Co', h = teamPage().open().put('names', 'o', odd).put('positions', 'o', odd); assert.equal(h.asks('o'), odd + ' was O until now. Who is it?'); assert.equal(h.field('set-who-o').querySelectorAll('b').length, 1);
  h.doc(TEAM, { names: { o: odd }, positions: { o: odd } }, 'merge'); for (const id of ['o-headname', 'o-headrole', 'o-tablabel']) { assert.equal(h.text(h.field(id)), odd); assert.equal(h.field(id).children.length, 0); }
});

test('the looks: two columns on a computer, one on a phone, and a long name wraps', () => {
  assert.match(block, /\.tm-row\{display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,3fr\);/); assert.match(block, /@media\(max-width:600px\)\{\s*\.tm-row\{grid-template-columns:minmax\(0,1fr\);\}/);
  assert.match(block, /\.tm-who\[hidden\]\{display:none;\}/); for (const part of ['\\.tm-who>b', '\\.tm-who>p', '#set-team-msg']) assert.match(block, new RegExp(part + '\\{[^}]*overflow-wrap:anywhere;'));
  assert.ok(html.indexOf('src="assets/once.js"') > 0 && html.indexOf('src="assets/once.js"') < html.indexOf('src="assets/team.js"')); assert.doesNotMatch(team, /innerHTML[^;]*memberName/);
});
