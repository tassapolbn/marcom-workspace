/* Step 167: names and positions, looked at once more. Who is meant stays the same person, also when a name goes from one to
   the other, when a form stands open meanwhile, or when two computers save at the same time. The app's own code runs here on
   small pages (team-page.mjs, director-page.mjs). Today is Thursday 17 December 2026, 10:00. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { between, html, people, plain } from './board-page.mjs';
import { asking } from './director-app.mjs';
import { dataOf, directorPage } from './director-page.mjs';
import { earlierNames } from './earlier-names.mjs';
import { sendBoardAction } from './team-board-fixture.mjs';
import { TEAM, standard, teamPage } from './team-page.mjs';

const need = createRequire(import.meta.url), { teamFrom } = need('../netlify/functions/lib/team.js'), { ACTIONS } = need('../netlify/functions/lib/board-actions.js'), { changes } = need('../assets/sheet-sync.js');
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const at = (day, time = '12:00') => Date.parse(day + 'T' + time + ':00'), stamp = (day, time) => ({ toDate: () => new Date(at(day, time)) }), HOUR = 36e5, DAY = 24 * HOUR;
const app = saved => vm.runInNewContext(earlierNames + ';({nameAt,nameWritten,giverOf,askerOf,keepNames})', { Date, MEMBER_ORDER: people, memberBefore: saved.before || {}, memberName: teamFrom(saved).nameOf });
/* What the database holds after these names were given: [who, name, same, when]. */
const team = (...given) => given.reduce((saved, [who, name, same, when]) => ({ ...saved, names: { ...saved.names, [who]: name }, before: { ...saved.before, [who]: [...(saved.before[who] || []), { name: saved.names[who], until: when, same }] } }), { names: { ...standard.names }, positions: standard.positions, before: {} });
const tell = (h, ...given) => { const saved = team(...given); h.doc(TEAM, { names: saved.names, before: saved.before }, 'merge'); return h; };
/* A card on somebody's own board (on this page h.put fills in a name). */
const add = (h, who, id, status, more) => { h.own[who].push({ id, topic: 'Task ' + id, status, ...more }); return h; };
/* What the form of a card writes; the database has it then. */
const save = async h => { const before = structuredClone(plain(h.find(h.c.modalState.editId) || {})); h.c.saveTask(); await h.settle(); const write = structuredClone(plain(h.writes.at(-1)[2])); h.answer(); return { before, write }; };
/* With the script that remembers how a form stood when it was opened. */
const drafts = h => { h.document.addEventListener = (type, fn) => h.document.body.addEventListener(type, fn); h.c.MutationObserver = class { observe() {} }; vm.runInContext(read('assets/ui-dialogs.js') + read('assets/task-draft.js'), h.c); return h; };
/* On 10 December Dew got the name Dada, and an hour later Eye the name Dew: both are the same people as before. */
const passed = [['dew', 'Dada', true, at('2026-12-10')], ['junior', 'Dew', true, at('2026-12-10', '13:00')]];

/* ---- The rule, in the app and on the server ---- */
test('the app and the server give a written name the same answer, whatever has happened to the names', () => {
  let seed = 7; const some = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, pool = ['Eye', 'Dew', 'Mint', 'Khun Ann', 'Ann', 'O', 'khun  mint', 'เมย์']; let moved = 0;
  for (let round = 0; round < 400; round++) {
    let when = at('2026-01-01'); const given = Array.from({ length: 1 + some(6) }, () => [people[some(4)], pool[some(pool.length)], !!some(2), when += some(3) ? some(90) * HOUR + 1 : 1]), saved = team(...given), here = app(saved), there = teamFrom(saved);
    for (const text of [...pool, 'Khun Eye', 'คุณ Dew', 'คุณเมย์', 'K. Dew', 'คุณากร', 'Boss', 'Miki', ' dew ', '']) for (const moment of [0, at('2025-06-01'), ...given.flatMap(g => [g[3] - 1, g[3], g[3] + 1]), when + 90 * DAY]) {
      const answer = here.nameWritten(text, moment); assert.equal(answer, there.nameWritten(text, moment), JSON.stringify([given, text, moment])); moved += answer !== text.trim();
      for (const w of people) assert.equal(here.nameAt(w, moment), there.nameAt(w, moment));
    }
  }
  assert.ok(moved > 5000, 'and often it is another one: ' + moved);
});

test('a name that has gone from one to the other still means the one who wrote it', () => {
  const saved = team(...passed); for (const t of [app(saved), teamFrom(saved)]) {
    assert.deepEqual([at('2026-12-01'), at('2026-12-10', '12:30'), at('2026-12-10', '13:01'), 0].map(when => t.nameWritten('Dew', when)), ['Dada', 'Dada', 'Dew', 'Dew']);
    assert.deepEqual([at('2026-12-01'), at('2026-12-11'), 0].map(when => t.nameWritten('Eye', when)), ['Dew', 'Dew', 'Dew'], 'also from an app that had not heard of it');
  }
});

test('somebody outside who had the name long before stays as written; within a day it is one of us, for clocks differ', () => {
  const saved = team(['junior', 'Mint', true, at('2026-12-10')], ['junior', 'Minty', true, at('2026-12-14')]);
  for (const t of [app(saved), teamFrom(saved)]) assert.deepEqual(['2026-05-04', at('2026-12-08'), at('2026-12-10', '11:59'), at('2026-12-12'), 0].map(when => t.nameWritten('Mint', when)), ['Mint', 'Mint', 'Minty', 'Minty', 'Minty']);
});

test('the one who was called that last is meant when nobody is any more', () => {
  const saved = team(['junior', 'Sky', true, at('2026-02-01')], ['junior', 'Eye', true, at('2026-03-01')], ['boss', 'Sky', true, at('2026-05-01')], ['boss', 'Ann', true, at('2026-06-01')]);
  for (const t of [app(saved), teamFrom(saved)]) assert.deepEqual([at('2026-02-15'), at('2026-05-15'), at('2026-09-01'), 0].map(when => t.nameWritten('Sky', when)), ['Eye', 'Ann', 'Ann', 'Ann']);
});

test('Khun in front of a name stays there, once; spaces make no difference', () => {
  const plainly = team(['dew', 'Dada', true, at('2026-12-10')]), politely = team(['dew', 'Khun Dada', true, at('2026-12-10')]), before = at('2026-12-01');
  for (const [saved, ways] of [[plainly, { 'Khun Dew': 'Khun Dada', 'khun  dew': 'khun  Dada', 'คุณDew': 'คุณDada', 'คุณ Dew': 'คุณ Dada', 'K. Dew': 'K. Dada', 'k.Dew': 'k.Dada', 'K Dew': 'K Dew', 'Dew': 'Dada', 'KhunDew': 'KhunDew', 'Khun': 'Khun', 'คุณ': 'คุณ', 'Khun Dewy': 'Khun Dewy', 'Khun Khun Dew': 'Khun Khun Dew' }], [politely, { 'Khun Dew': 'Khun Dada', 'คุณ Dew': 'Khun Dada', 'K. Dew': 'Khun Dada', Dew: 'Khun Dada' }],
    /* In คุณากร the letters คุณ are part of the name: a vowel stands behind them. */
    [team(['dew', 'คุณากร', true, at('2026-12-10')], ['o', 'ากร', true, at('2026-12-10')]), { 'คุณ Dew': 'คุณ คุณากร', 'Khun Dew': 'Khun คุณากร', 'คุณากร': 'คุณากร' }]])
    for (const t of [app(saved), teamFrom(saved)]) for (const [text, name] of Object.entries(ways)) assert.equal(t.nameWritten(text, before), name, text);
  const two = { names: { ...standard.names, dew: ' Anna  Lee ' }, before: { junior: [{ name: 'Mary  Ann', until: at('2026-12-10'), same: true }] } }, h = teamPage({ saved: two });
  assert.equal(h.c.memberName('dew'), 'Anna Lee'); assert.equal(teamFrom(two).nameOf('dew'), 'Anna Lee'); for (const t of [h.c, teamFrom(two)]) for (const text of ['Mary Ann', 'mary   ann']) assert.equal(t.nameWritten(text, before), 'Eye');
});

test('when the database says that nothing is set, the names kept on this device go; without a connection they stay', () => {
  const kept = JSON.stringify({ names: { dew: 'Dada' }, positions: { dew: 'Lead' }, before: { dew: [{ name: 'Dew', until: 5, same: true }] } }), h = teamPage({ saved: null, kept }); assert.deepEqual(h.names(), people.map(w => standard.names[w])); assert.deepEqual(JSON.parse(h.saved.bb_team), { names: {}, positions: {}, before: {} });
  const listener = between("  teamRef=db.collection('dept_settings').doc('team');", '  assetsRef=db.collection'); let hear; const off = teamPage({ kept, saved: standard });
  off.c.listen = (what, query, keep, draw) => { hear = d => { keep(d); draw(); }; }; vm.runInContext(listener, off.c); const names = () => off.names().join(); tell(off, ['dew', 'Dada', true, 5]); assert.equal(names(), 'Boss,Dada,O,Eye');
  hear({ exists: false, metadata: { fromCache: true }, data: () => undefined }); assert.equal(names(), 'Boss,Dada,O,Eye'); hear({ exists: false, metadata: { fromCache: false }, data: () => undefined }); assert.equal(names(), 'Boss,Dew,O,Eye');
});

/* ---- Who gave a card, in its form ---- */
test('a card that is saved for something else keeps who gave it, whoever has that name by now', async () => {
  for (const [who, design] of [['junior', false], ['dew', true]]) {
    const h = teamPage(); add(h, who, 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01', ...design && { dzType: 'Poster', dzRequestor: 'Eye' } }); tell(h, ...passed); const shown = () => h.text(h.draw().card('x', who).querySelector('.mb-assign')); assert.equal(shown(), 'Dew');
    h.c.openEdit(who, 'x'); const field = h.field(design ? 'm-dz-requestor' : 'm-assignedby'); assert.equal(field.value, 'Dew'); h.type(h.field('m-notes'), 'A note'); const { before, write } = await save(h); assert.equal(write.notes, 'A note'); assert.equal(shown(), 'Dew', 'not the one who had that name on the day of the card');
    assert.equal(write.assignedBy, 'Dew'); if (design) assert.equal(write.dzRequestor, 'Dew'); else assert.deepEqual(Object.keys(write.namedAt), ['assignedBy'], 'nobody has asked for a design');
    assert.deepEqual(changes({ ...before, topic: 'x' }, { ...before, ...write, topic: 'x' }, who)['assigned by' in changes(before, write, who) ? 'assigned by' : 'event owner'], 'Dew', 'and the row in the Google Sheet gets the name with it');
    tell(h, ...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(shown(), 'Daisy', 'it goes along with that person'); tell(h, ...passed, ['dew', 'Dora', true, at('2026-12-18')]); assert.equal(shown(), 'Dew');
    const saved = team(...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(teamFrom(saved).nameWritten(write.assignedBy, write.namedAt.assignedBy), 'Daisy');
  }
});

test('another day on the card changes nothing of who gave it', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); add(h, 'boss', 'y', 'pending', { assignedBy: 'Khun Miki', assignedDate: '2026-12-01' }); add(h, 'boss', 'z', 'pending', { assignedBy: 'Dew' }); tell(h, ...passed);
  const shown = id => h.text(h.draw().card(id).querySelector('.mb-assign')); assert.deepEqual(['x', 'y', 'z'].map(shown), ['Dada', 'Khun Miki', 'Dew'], 'without a day it is whoever is called that now');
  for (const [id, day] of [['x', '2026-12-16'], ['y', '2026-12-16'], ['z', '2026-12-02'], ['x', '']]) { h.c.openEdit('boss', id); h.field('m-assigned').value = day; const was = shown(id); await save(h); assert.equal(shown(id), was, id + day); }
  assert.ok(h.find('y').namedAt.assignedBy < at('2026-12-02'), 'the moment of somebody else is the day on which it was written');
});

test('a name typed there means whoever has it now', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); tell(h, ...passed); h.c.openEdit('boss', 'x'); assert.equal(h.field('m-assignedby').value, 'Dada'); h.type(h.field('m-assignedby'), 'Dew'); await save(h);
  const shown = () => h.text(h.draw().card('x').querySelector('.mb-assign')); assert.equal(shown(), 'Dew'); tell(h, ...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(shown(), 'Daisy'); assert.ok(h.find('x').assignedDate < '2026-12-10', 'though the card is older');
  h.c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), ' '); const { write } = await save(h); assert.equal(write.assignedBy, ''); assert.ok(!h.card('x').querySelector('.mb-assign'));
  /* On a new card too, and there without a day. */
  h.c.openAdd('boss'); h.type(h.field('m-topic'), 'New'); h.type(h.field('m-assignedby'), 'Dada'); h.c.saveTask(); const made = h.writes.at(-1)[2]; assert.equal(made.assignedBy, 'Dada'); assert.equal(made.namedAt.assignedBy, +new h.c.Date());
});

test('somebody who has left stays who gave it, also when another one is called that now, and on a copy', async () => {
  const left = [['junior', 'Mint', false, at('2026-12-10')], ['dew', 'Eye', true, at('2026-12-12')]], later = [...left, ['dew', 'Ivy', true, at('2026-12-18')]], h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01' }); tell(h, ...left);
  h.c.openEdit('boss', 'x'); await save(h); assert.equal(h.find('x').namedAt.assignedBy, at('2026-12-10'), 'the last moment in which that was the name'); h.c.duplicateTask('boss', 'x'); h.c.saveTask(); const copy = h.writes.at(-1)[2]; assert.equal(copy.assignedBy, 'Eye'); assert.equal(copy.namedAt.assignedBy, at('2026-12-10'));
  h.c.duplicateTask('boss', 'x'); h.type(h.field('m-assignedby'), 'Mint'); h.c.saveTask(); assert.equal(h.writes.at(-1)[2].namedAt.assignedBy, +new h.c.Date()); h.c.openAdd('boss'); assert.equal(h.c.modalState.copied, undefined, 'the next new card is no copy');
  tell(h, ...later); assert.equal(h.text(h.draw().card('x').querySelector('.mb-assign')), 'Eye'); assert.equal(h.c.giverOf(copy), 'Eye');
  /* The form of a design has one field for who gave it and who asked for it. */
  for (const given of [{ assignedBy: 'Eye' }, { dzRequestor: 'Eye' }]) { const d = teamPage({ open: 'dew' }); add(d, 'dew', 'd', 'pending', { dzType: 'Poster', assignedDate: '2026-12-01', ...given }); tell(d, ...left); d.c.openEdit('dew', 'd'); assert.equal(d.field('m-dz-requestor').value, 'Eye'); await save(d); assert.deepEqual(plain(d.find('d').namedAt), { assignedBy: at('2026-12-10'), dzRequestor: at('2026-12-10') }); tell(d, ...later); assert.deepEqual([d.c.giverOf(d.find('d')), d.c.askerOf(d.find('d'))], ['Eye', 'Eye']); }
});

test('the names in a form that stands open follow, unless somebody has changed them there', async () => {
  const h = drafts(teamPage()); add(h, 'boss', 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01' }); add(h, 'dew', 'd', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01', dzType: 'Poster' });
  h.c.openEdit('boss', 'x'); tell(h, passed[1]); assert.equal(h.field('m-assignedby').value, 'Dew'); assert.equal(h.dirty, 0, 'nobody has typed there'); h.type(h.field('m-assignedby'), 'Dew and Mai'); tell(h, ['junior', 'Mint', true, 5]); assert.equal(h.field('m-assignedby').value, 'Dew and Mai'); h.c.closeModal();
  h.c.openEdit('dew', 'd'); assert.equal(h.field('m-dz-requestor').value, 'Mint'); tell(h, ['junior', 'May', true, 5]); assert.equal(h.field('m-dz-requestor').value, 'May'); h.c.closeModal();
  /* After a save that was refused only what was typed is put back. */
  h.c.openEdit('boss', 'x'); tell(h, ['junior', 'Ploy', true, 5]); h.type(h.field('m-notes'), 'Typed'); h.refuse = 'unavailable'; h.c.saveTask(); await h.settle(); h.refuse = false; tell(h, ['junior', 'Pim', true, 5]); h.toasts.at(-1).action(); await h.settle(); assert.equal(h.field('m-notes').value, 'Typed'); assert.equal(h.field('m-assignedby').value, 'Pim');
  h.c.closeModal(); h.c.openAdd('boss'); h.type(h.field('m-assignedby'), 'Pim'); tell(h, ['junior', 'Eye', true, 5]); assert.equal(h.field('m-assignedby').value, 'Pim', 'a new card has only what is typed');
});

test('the page of the Director shows the same giver as the app', async () => {
  const cards = { a: { assignedBy: 'Dew', assignedDate: '2026-12-01' }, b: { assignedBy: 'Dew', assignedDate: '2026-12-01', namedAt: { assignedBy: at('2026-12-16') } }, c: { assignedBy: 'Khun Dew', assignedDate: '2026-12-16', namedAt: { assignedBy: at('2026-12-01') } }, d: { assignedBy: 'Khun Miki (Admissions)', assignedDate: '2026-12-16', namedAt: { assignedBy: at('2026-12-16') } }, e: {} };
  const page = await directorPage({ boss_tasks: Object.entries(cards).map(([id, card]) => ({ __id: id, topic: 'Card ' + id, status: 'pending', ...card })) }, { team: team(...passed) }), tasks = dataOf(page.body), h = tell(teamPage(), ...passed);
  for (const [id, name] of Object.entries({ a: 'Dada', b: 'Dew', c: 'Khun Dada', d: 'Khun Miki (Admissions)', e: '' })) { assert.equal(tasks.find(t => t.topic === 'Card ' + id).assignedBy || '', name, id); assert.equal(h.c.giverOf(cards[id]), name, id); }
});

/* ---- Waiting for whom ---- */
const waiting = (who, name, more) => ({ waitFor: name, waitWho: who, waitSince: '2026-12-08', ...more }), names = h => h.field('m-wait-picks').querySelectorAll('button');
test('an approval goes on when the name of the one who is asked changes while the card stands open', async () => {
  for (const same of [true, false]) {
    const h = tell(teamPage({ role: 'junior', open: 'junior' }), ['boss', 'Ann', true, 5]); add(h, 'junior', 'x', 'waiting', waiting('boss', 'Ann', { approval: { state: 'asked', of: 'boss', by: 'junior', on: '2026-12-08', round: 1, link: '', say: '', last: {}, log: [] } })).draw();
    h.c.openEdit('junior', 'x'); assert.equal(h.field('m-wait').value, 'Ann'); tell(h, ['boss', 'Ann', true, 5], ['boss', 'Anne', same, at('2026-12-17', '09:00')]); assert.equal(h.field('m-wait').value, 'Anne'); assert.equal(h.c.MarcomWait.byHand(), null, 'nobody has changed it there'); h.type(h.field('m-notes'), 'A note'); const { write } = await save(h);
    assert.equal(write.waitWho, 'boss'); assert.equal(write.waitFor, 'Anne'); assert.equal(write.waitSince, '2026-12-08', 'it is the same wait'); assert.equal(h.find('x').approval.state, 'asked'); assert.match(h.text(h.card('x', 'junior').querySelector('.tc-appr')), /Waiting for Anne\u2019s approval/);
  }
});

test('the buttons mean the place in the team, whatever the name is when they are pressed', () => {
  const h = teamPage(); add(h, 'boss', 'x', 'waiting', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); h.draw().c.MarcomWait.ask('boss', 'x'); const button = name => h.card('x').querySelectorAll('.tc-ask-name').find(b => h.text(b) === name), all = () => h.card('x').querySelectorAll('.tc-ask-name').map(h.text);
  assert.deepEqual(all(), ['Dew', 'The Director', 'O', 'Eye']); tell(h, ...passed); assert.deepEqual(all(), ['Dada', 'The Director', 'O', 'Dew'], 'an open question follows at once'); h.press(button('Dew')); assert.deepEqual(plain(h.writes.at(-1)[2]).waitWho, 'junior'); h.answer(); h.wait(2000); assert.equal(h.text(h.card('x').querySelector('.tc-wait-line b')), 'Waiting for Dew');
  h.c.MarcomWait.ask('boss', 'x'); assert.deepEqual(all(), ['Dew', 'Dada', 'The Director', 'O'], 'the last answer, then the one who gave the card'); assert.equal(button('Dew').getAttribute('aria-pressed'), 'true'); assert.equal(button('Dada').getAttribute('aria-pressed'), 'false'); h.press(button('Dada')); assert.equal(h.writes.at(-1)[2].waitWho, 'dew'); assert.equal(h.writes.at(-1)[2].waitSince, '2026-12-17', 'another wait');
  const does = h.card('x').querySelectorAll('.tc-ask-name'); assert.equal(new Set(does.map(b => b.getAttribute('onclick'))).size, does.length);
});

test('a typed name is whoever is called that now; then a name from before, and the words Director and Boss', () => {
  const typed = h => name => { add(h, 'boss', 'k' + name, 'waiting'); h.draw(); h.c.MarcomWait.ask('boss', 'k' + name); h.c.MarcomWait.answer(name); const { waitWho, waitFor } = h.writes.at(-1)[2]; h.answer(); return [waitWho, waitFor]; }, key = typed(tell(teamPage(), ...passed, ['boss', 'Ann', true, 9], ['o', 'Oat', false, 9]));
  assert.deepEqual(['dew', 'Eye', 'Dada', 'director', 'the  Director', 'boss', 'ann', 'O', 'junior', 'Khun Miki'].map(key), [['junior', 'Dew'], ['junior', 'Dew'], ['dew', 'Dada'], ['director', 'The Director'], ['director', 'The Director'], ['boss', 'Ann'], ['boss', 'Ann'], ['', 'O'], ['', 'junior'], ['', 'Khun Miki']], 'O has left: Oat is somebody new');
  assert.deepEqual(['Khun Dew', 'K. Eye', 'คุณDada', 'khun  oat', 'Khun O'].map(key), [['junior', 'Dew'], ['junior', 'Dew'], ['dew', 'Dada'], ['o', 'Oat'], ['', 'Khun O']], 'Khun in front makes nobody else of them');
  assert.deepEqual(['Boss', 'Ann'].map(typed(tell(teamPage(), ['boss', 'Ann', false, 9], ['o', 'Boss', false, 9]))), [['o', 'Boss'], ['boss', 'Ann']], 'somebody who is called Boss now comes before the word');
});

test('in the form too; and somebody outside with the name of one of us stays outside until another one is chosen', async () => {
  const h = tell(teamPage(), ...passed); add(h, 'boss', 'x', 'waiting', waiting('dew', 'Dada')); add(h, 'boss', 'y', 'waiting', waiting('', 'Dew')); h.draw(); const on = () => names(h).filter(b => b.getAttribute('aria-pressed') === 'true').map(h.text);
  h.c.openEdit('boss', 'x'); assert.deepEqual(on(), ['Dada']); h.press(names(h).find(b => h.text(b) === 'Dew')); assert.deepEqual(on(), ['Dew']); assert.equal(h.field('m-wait-since').value, '2026-12-17'); tell(h, ...passed, ['junior', 'Daisy', true, 9]); assert.equal(h.field('m-wait').value, 'Daisy'); assert.deepEqual(on(), ['Daisy']); let { write } = await save(h); assert.deepEqual([write.waitWho, write.waitFor], ['junior', 'Daisy']); tell(h, ...passed);
  h.c.openEdit('boss', 'y'); assert.equal(h.field('m-wait').value, 'Dew'); assert.deepEqual(on(), []); ({ write } = await save(h)); assert.deepEqual([write.waitWho, write.waitFor, write.waitSince], ['', 'Dew', '2026-12-08']); h.c.openEdit('boss', 'y'); h.press(names(h).find(b => h.text(b) === 'Dew')); ({ write } = await save(h)); assert.equal(write.waitWho, 'junior');
  for (const [typed, who] of [['Khun Miki', ''], ['dada', 'dew'], ['Eye', 'junior'], ['', '']]) { h.c.openEdit('boss', 'x'); h.type(h.field('m-wait'), typed); ({ write } = await save(h)); assert.equal(write.waitWho, who, typed); h.change('x', waiting('junior', 'Dew')); }
  h.c.openEdit('boss', 'y'); h.press(names(h).find(b => h.text(b) === 'Dew')); assert.equal(h.field('m-wait').value, '', 'pressed once more, it is let go'); h.type(h.field('m-wait'), 'The printer'); tell(h, ['junior', 'Mint', true, 5]); assert.equal(h.field('m-wait').value, 'The printer');
});

test('two people with one name, which Settings allow after a question, are still two', async () => {
  const h = tell(teamPage({ role: 'media', open: 'o' }), ['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6]); add(h, 'o', 'x', 'waiting', waiting('dew', 'Ann')); h.draw(); const keys = all => all.map(b => b.getAttribute('data-key')), on = all => keys(all.filter(b => b.getAttribute('aria-pressed') === 'true')), asked = () => h.card('x', 'o').querySelectorAll('.tc-ask-name'), { c } = h;
  c.MarcomWait.ask('o', 'x'); assert.deepEqual(keys(asked()), ['dew', 'boss', 'director', 'junior'], 'the one who is asked comes first'); assert.deepEqual(asked().map(h.text), ['Ann', 'Ann', 'The Director', 'Eye']); assert.deepEqual(on(asked()), ['dew']);
  h.press(asked()[1]); assert.deepEqual([h.writes.at(-1)[2].waitWho, h.writes.at(-1)[2].waitSince], ['boss', '2026-12-17'], 'the other one is another wait'); h.answer(); h.wait(2000);
  c.MarcomWait.ask('o', 'x'); h.press(asked().find(b => b.getAttribute('data-key') === 'dew')); assert.equal(h.writes.at(-1)[2].waitWho, 'dew'); h.change('x', waiting('boss', 'Ann')); h.wait(2000); c.openEdit('o', 'x'); const picks = () => names(h); assert.deepEqual(on(picks()), ['boss']);
  h.press(picks().find(b => b.getAttribute('data-key') === 'dew')); assert.deepEqual(on(picks()), ['dew']); assert.equal(h.field('m-wait').value, 'Ann'); let { write } = await save(h); assert.deepEqual([write.waitWho, write.waitSince], ['dew', '2026-12-17']);
  h.change('x', waiting('boss', 'Ann')); c.openEdit('o', 'x'); assert.equal(h.field('m-wait-since').value, '2026-12-08'); h.press(picks().find(b => b.getAttribute('data-key') === 'dew')); assert.equal(h.field('m-wait-since').value, '2026-12-17'); h.press(picks().find(b => b.getAttribute('data-key') === 'boss')); assert.equal(h.field('m-wait-since').value, '2026-12-08', 'and the old one has its day back');
});

/* ---- Two computers, and somebody who goes on typing ---- */
test('a position that another computer has changed in the meantime is not written over', async () => {
  const h = teamPage().open().put('positions', 'dew', 'Art Director').put('positions', 'o', 'Filmmaker'); h.doc(TEAM, { positions: { dew: 'Designer' } }, 'merge'); assert.equal(h.value('positions', 'dew'), 'Art Director'); await h.close();
  assert.equal(h.writes.length, 0, 'not even the rest'); assert.ok(h.isOpen()); assert.equal(h.says(), 'Graphic Designer has been changed to Designer in the meantime, on another computer. Please look at it once more.'); await h.close(); assert.deepEqual(h.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director', 'positions.o': 'Filmmaker' }]); assert.ok(!h.isOpen());
  /* Put back to what it was, it still is another one; the same as there is nothing to say. */
  const two = teamPage().open().put('positions', 'dew', 'Art Director'); two.doc(TEAM, { positions: { dew: 'Designer' } }, 'merge'); two.put('positions', 'dew', 'Graphic Designer'); await two.save(); assert.match(two.says(), /^Graphic Designer has been changed to Designer /); assert.equal(two.value('positions', 'dew'), 'Designer', 'the field shows what is saved'); two.put('positions', 'dew', 'Graphic Designer'); await two.save(); assert.deepEqual(two.writes.map(w => w[2]), [{ 'positions.dew': 'Graphic Designer' }]);
  const three = teamPage().open().put('positions', 'dew', 'Designer'); three.doc(TEAM, { positions: { dew: 'Designer' } }, 'merge'); await three.save(); assert.equal(three.says(), 'Nothing has been changed.'); three.put('positions', 'dew', 'Art Director'); three.doc(TEAM, { positions: { dew: 'Lead' } }, 'merge'); three.doc(TEAM, { positions: { dew: 'Designer' } }, 'merge'); three.put('positions', 'dew', 'Designer'); await three.save(); assert.equal(three.says(), 'Nothing has been changed.', 'and nothing has to be said of it'); three.put('positions', 'dew', 'Art Director'); await three.save(); assert.deepEqual(three.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }], 'it is as it was here');
  const four = teamPage().open().put('positions', 'dew', 'Art Director'); four.doc(TEAM, { positions: { dew: 'Designer' } }, 'merge'); four.open(); assert.equal(four.value('positions', 'dew'), 'Designer'); await four.save(); assert.equal(four.says(), 'Nothing has been changed.', 'opened again, it begins anew');
  /* The same saved there, and not heard of here yet. */
  const five = teamPage().open().put('positions', 'dew', 'Designer'); five.docs[TEAM] = { ...structuredClone(standard), positions: { dew: 'Designer' } }; await five.save(); assert.equal(five.writes.length, 0); assert.equal(five.toasts.at(-1).text, 'Names and positions saved'); assert.equal(five.toasts.at(-1).undo, undefined);
});

test('an Undo takes back what was written here, and nothing that another computer had saved already', async () => {
  const mint = (same, until = 7) => ({ names: { ...standard.names, junior: 'Mint' }, positions: standard.positions, before: { junior: [{ name: 'Eye', until, same }] } });
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.docs[TEAM] = mint(false); await h.save(); assert.equal(h.writes.length, 0); assert.equal(h.asks('junior'), '', 'the question is answered'); assert.equal(h.toasts.at(-1).text, 'Names and positions saved'); assert.equal(h.toasts.at(-1).undo, undefined, 'there is nothing to take back');
  const two = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); two.press(two.field('set-new-junior')); two.docs[TEAM] = mint(false); await two.save(); two.answer(); await two.undo(); assert.deepEqual(two.writes.map(w => w[2]), [{ 'positions.dew': 'Graphic Designer' }]); two.answer(); assert.deepEqual(two.names(), ['Boss', 'Dew', 'O', 'Mint']); assert.deepEqual(two.docs[TEAM].before.junior, mint(false).before.junior);
  const back = teamPage().open().put('names', 'junior', 'Mint'); back.press(back.field('set-same-junior')); await back.save(); back.answer(); await back.undo(); back.answer(); assert.deepEqual(back.docs[TEAM].before.junior, []); assert.deepEqual(back.names(), ['Boss', 'Dew', 'O', 'Eye']);
  /* Both have the same name for Eye, but not the same answer. */
  for (const [pressed, there, said] of [['set-new-junior', true, 'the same person'], ['set-same-junior', false, 'somebody new']]) { const o = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); o.press(o.field(pressed)); o.docs[TEAM] = mint(there); await o.save(); assert.equal(o.writes.length, 0); assert.equal(o.says(), 'Eye has been changed to Mint (' + said + ') in the meantime, on another computer. Please look at it once more.'); await o.save(); assert.deepEqual(o.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }], 'the answer there stays'); }
  /* The name is there again, and yet it has been another one in between. */
  const four = teamPage().open().put('names', 'junior', 'Mint'); four.press(four.field('set-new-junior')); await four.save(); four.answer(); const first = four.docs[TEAM].before.junior[0], more = [first, { name: 'Mint', until: first.until + 5, same: true }, { name: 'Nan', until: first.until + 9, same: true }]; four.doc(TEAM, { before: { junior: more } }, 'merge'); await four.undo(); assert.equal(four.writes.length, 0); assert.match(four.toasts.at(-1).text, /^Somebody has changed them .* nothing was put back\.$/); assert.deepEqual(four.docs[TEAM].before.junior, more);
});

test('what is typed while the save is on its way is not lost, and the window stays for it', async () => {
  /* The list of the database may hear of it before the save has its answer, or after. */
  for (const heard of ['before', 'after']) {
    const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-new-junior')); const { db } = h.c, run = db.runTransaction; let go; db.runTransaction = fn => run(fn).then(answer => { if (heard === 'before') h.answer(); return new Promise(done => { go = () => done(answer); }); });
    const closing = h.close(); await closing; h.type(h.field('set-positions-dew'), 'Art Director and'); h.type(h.field('set-names-junior'), 'Minty'); go(); await h.settle(); if (heard === 'after') h.answer(); db.runTransaction = run;
    assert.ok(h.isOpen(), heard); assert.equal(h.value('positions', 'dew'), 'Art Director and', 'and the word can go on'); assert.equal(h.value('names', 'junior'), 'Minty'); assert.equal(h.says(), 'What was typed since then is not saved yet.'); assert.equal(h.toasts.at(-1).text, 'Names and positions saved'); h.leave('names', 'junior'); assert.equal(h.asks('junior'), 'Minty was Mint until now. Who is it?'); assert.equal(h.chosen('junior'), '', 'that was said of Mint');
    h.press(h.field('set-same-junior')); await h.close(); assert.deepEqual(h.writes.map(w => [w[2]['names.junior'], w[2]['before.junior'].map(b => [b.name, b.same]), w[2]['positions.dew']]), [['Minty', [['Eye', false], ['Mint', true]], 'Art Director and']].map(x => JSON.parse(JSON.stringify(x)))); assert.ok(!h.isOpen());
  }
});

test('opened again before the answer is here, the fields show what has been saved then', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.refuse = 'unavailable'; await h.save(); const again = h.toasts.at(-1); h.c.closeSettings(); h.open(); assert.equal(h.value('names', 'junior'), 'Eye'); h.refuse = false; again.action(); await h.settle(); assert.equal(h.value('names', 'junior'), 'Mint', 'not Eye: that would be a change'); assert.equal(h.asks('junior'), ''); h.answer(); await h.save(); assert.equal(h.says(), 'Nothing has been changed.');
});

/* ---- The Director's requests ---- */
const asks = (action, value, more) => { const { label } = ACTIONS.find(a => a.id === action); return { action, actionLabel: label, value, sentence: (label + ' ' + value).trim(), createdAtIso: '2026-12-01T05:00:00.000Z', ...more }; };
test('a request shows who is meant by the right name: in the app and on the page of the Director', async () => {
  const h = tell(teamPage(), ...passed), { c } = h; Object.assign(c, { esc: c.escHtml, whyNot: () => ' (too late)' }); vm.runInContext(between('  function requestText(n){', '  /* Where its card is now') + 'this.requestText=requestText;', c);
  const list = [[asks('assign', 'Dew'), 'Please assign this task to Dada'], [asks('assign', 'Khun Dew'), 'Please assign this task to Khun Dada'], [asks('update', 'Eye'), 'Please give an update to Dew'], [asks('update', 'Dew', { createdAtIso: '2026-12-11T05:00:00.000Z' }), 'Please give an update to Dew'], [asks('assign', 'the Admissions team'), 'Please assign this task to the Admissions team'],
    [asks('assign', 'Dew', { sentence: 'Please ask Dew' }), 'Please ask Dew'], [asks('hold', ''), 'Please hold this task'], [{ sentence: 'Old one' }, 'Old one'], [{ actionLabel: 'Older' }, 'Older'], [{}, 'Request']];
  for (const [n, says] of list) assert.equal(c.requestText(n), says); assert.equal(c.requestText(asks('deadline', '2026-12-20')), 'Needs to be done by 20 Dec'); assert.equal(c.requestText({ ...asks('approve', ''), question: 'q' }), ACTIONS.find(a => a.id === 'approve').label + ' (too late)');
  const page = await directorPage({ junior_tasks: [asking({ __id: 'e', topic: 'Invitation' }, { by: 'junior', on: '2026-12-09' })] }, { team: team(...passed), notes: list.slice(0, 6).map(([n], i) => ({ __id: 'n' + i, status: 'new', taskKey: 'junior_tasks/e', owners: ['junior'], from: 'Khun Miki', note: 'Dew knows', ...n })) });
  const body = JSON.stringify(dataOf(page.body).find(t => t.topic === 'Invitation')); for (const [, says] of list.slice(0, 6)) assert.ok(body.includes(says), says); assert.ok(!body.includes('to Eye') && body.includes('Dew knows'), 'what was written by hand stays');
});

test('its copy in Team Chat goes along, with those it is for; nothing else in it is touched', async () => {
  const copy = async (action, value, note, saved = standard, topic = 'Film') => (await sendBoardAction({ collections: { event_tasks: [{ __id: 'a', topic, status: 'pending', assignees: ['boss', 'junior'] }] }, team: saved, body: { coll: 'event_tasks', docId: 'a', action, value, from: 'Eye', note } })).written.chat_messages[0];
  const h = teamPage(), { c, document } = h; c.firebase.firestore = Object.assign(() => null, c.firebase.firestore); document.body.appendChild(document.createElement('div')).innerHTML = '<div id="tc-messages"></div><div id="tc-presence"></div>';
  vm.runInContext('(function(){var msgs=[],open=true,seen=0,loaded=true,ref=null,unsub=null;' + between('  function driveViewUrl(u){', '  function boot(){ build(); watch();') + 'window.chat=function(list){msgs=list;presence={};render();};})();', c);
  const says = (m, more) => { c.chat([{ id: 'm', ...m, createdAt: stamp('2026-12-01'), ...more }]); return h.text(document.querySelector('.tc-bubble')); };
  const sent = [await copy('assign', 'Khun Dew', 'For the fair (for Eye, if possible)'), await copy('update', 'Eye', ''), await copy('comment', '', 'Ask Dew')]; for (const m of sent) assert.equal(says(m), m.text, 'nothing has changed yet'); tell(h, ...passed);
  assert.deepEqual(sent.map(m => says(m)), ['Eye asked on the Team Board: Film - Please assign this task to Khun Dada - "For the fair (for Eye, if possible)" (for Boss, Dew)', 'Eye asked on the Team Board: Film - Please give an update to Dew (for Boss, Dew)', sent[2].text.replace('(for Boss, Eye)', '(for Boss, Dew)')]); assert.ok(sent[2].text.endsWith(' - "Ask Dew" (for Boss, Eye)'));
  const named = await copy('hold', '', '', { ...standard, names: { ...standard.names, junior: 'Eye (Ann)' } }); tell(h, ['junior', 'Eye (Ann)', true, 5], ['junior', 'Mint', true, at('2026-12-10')]); assert.match(says(named), /\(for Boss, Mint\)$/, 'a name with brackets');
  assert.equal(says({ text: 'Film - Please assign this task to Eye (for Eye)', authorEmail: 'x@example.test', authorName: 'O', authorWs: 'o' }), 'Film - Please assign this task to Eye (for Eye)', 'somebody of the team has written that'); assert.equal(says({ ...sent[0], text: '', deleted: false }), '');
});

test('no example names anybody of the team', () => {
  for (const a of ACTIONS) assert.doesNotMatch(a.placeholder || '', /\b(Boss|Dew|Eye|O)\b/, a.id); assert.equal(ACTIONS.find(a => a.id === 'assign').placeholder, 'For example Khun Miki, or the Admissions team');
});

/* ---- The chat, what happened lately, and the public form ---- */
test('the chat keeps the place of somebody who reads further up when a name changes', () => {
  const h = teamPage(), { c, document } = h; c.firebase.firestore = Object.assign(() => null, c.firebase.firestore); document.body.appendChild(document.createElement('div')).innerHTML = '<div id="tc-messages"></div><div id="tc-presence"></div>'; const box = h.field('tc-messages'); Object.defineProperties(box, { scrollHeight: { value: 900, configurable: true }, clientHeight: { value: 300, configurable: true } });
  vm.runInContext('(function(){var msgs=[{id:"m",text:"Hello",authorName:"Eye",authorWs:"junior",createdAt:null}],open=true,seen=0,loaded=true,ref=null,unsub=null;' + between('  function driveViewUrl(u){', '  function boot(){ build(); watch();') + 'window.chat=render;})();', c);
  c.chat(); assert.equal(box.scrollTop, 900, 'a new message: at the end'); box.scrollTop = 120; tell(h, passed[1]); assert.equal(box.scrollTop, 120); assert.equal(h.text(document.querySelector('.tc-author')), 'Dew'); box.scrollTop = 570; tell(h, ['junior', 'Mint', true, 5]); assert.equal(box.scrollTop, 900, 'who was at the end is there again'); box.scrollTop = 120; c.chat(); assert.equal(box.scrollTop, 900);
});

test('the note of a new message says who wrote it, by the right name', () => {
  const told = []; class Note { constructor(title, more) { told.push([title, more.body]); } } Note.permission = 'granted'; const h = tell(teamPage(), ...passed), { c, document } = h; c.Notification = c.window.Notification = Note; document.hidden = true;
  const code = between('      if(!document.hidden && open) return; // already viewing the chat', '      n.onclick=function'); vm.runInContext('this.note=function(d){var open=false;' + code + '};', c); c.note({ authorName: 'Dew', authorWs: 'dew', createdAt: stamp('2026-12-01'), text: 'Hi' }); c.note({ authorName: 'Dew', authorWs: 'junior', createdAt: stamp('2026-12-10', '12:10'), type: 'gif' }); c.note({ authorName: 'Khun Miki (Team Board)', authorWs: '', text: 'x' }); c.note({ text: 'y' });
  assert.deepEqual(told, [['Dada \u00b7 Team Chat', 'Hi'], ['Dew \u00b7 Team Chat', 'Sent a GIF'], ['Khun Miki (Team Board) \u00b7 Team Chat', 'x'], ['Team member \u00b7 Team Chat', 'y']]);
});

test('a new task in the list of what happened lately says for whom it is, and nothing of who made it: nobody knows that', () => {
  const h = tell(teamPage(), ...passed, ['o', '<i>Oat</i>', false, at('2026-12-14')]), { c, document } = h, box = document.body.appendChild(document.createElement('div')); box.id = 'ov-activity'; const made = { topic: '<b>Film</b>', createdAt: stamp('2026-12-16'), lastEditedByName: 'Boss', createdBy: 'boss@example.test' };
  Object.assign(c, { esc: c.escHtml, MORDER: people, ovActAll: true, tsToDate: t => t && t.toDate(), topicOf: t => t.topic, tasksAnswered: () => true, tasksRefused: () => false, lOf: () => [], eOf: w => w === 'boss' ? [{ name: 'Fair', lastEditedByName: 'Eye', createdAt: stamp('2026-12-07') }] : [], tOf: w => w === 'junior' ? [made] : w === 'o' ? [{ ...made, topic: 'New', createdAt: stamp('2026-12-15', '09:00') }, { ...made, topic: 'Old', createdAt: stamp('2026-12-13') }] : w === 'dew' ? [{ ...made, topic: 'Shared', __src: 'event', assignees: ['dew', 'junior'], createdAt: stamp('2026-12-15') }] : [] });
  vm.runInContext(between('  function renderActivity(){', '  /* ---------- watermark deletion queue') + 'renderActivity();', c); assert.deepEqual(document.querySelectorAll('.ov-act-txt').map(h.text), ['New task for Dew: "<b>Film</b>"', 'New task for Dada, Dew: "Shared"', 'New task for <i>Oat</i>: "New"', 'New task for O: "Old"', 'New event "Fair"']); assert.deepEqual(document.querySelectorAll('.ov-act-txt')[1].querySelectorAll('b').map(h.text), ['Dada', 'Dew']);
});

test('the public form names the team, not a person: whoever fills it in has never heard of our names', () => {
  const part = between('    var sent=(rcLang()===\'th\')', '    root.innerHTML=brandHTML()'), says = lang => vm.runInNewContext(part + 'sent', { rcLang: () => lang, esc: s => s, LT: s => s, T: { short: 'design', ws: 'dew' }, d: { eventName: 'Fair' } });
  assert.equal(says('en'), 'Your design request for <b>Fair</b> has been sent to the MARCOM team.'); assert.match(says('th'), /ถูกส่งถึงทีมเรียบร้อยแล้ว$/); assert.doesNotMatch(between("    rcView='success';", "      +'<div class=\"rc-card rc-success\">'"), /nmW|memberName/);
});

test('when old event cards are moved over, the moment of a name counts as little as the last edit', () => {
  assert.match(html, /var APPS=\[[^\]]*'namedAt'\];/);
});
