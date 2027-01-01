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
const app = saved => vm.runInNewContext(earlierNames + ';({nameAt,nameWritten,asWritten,giverOf,askerOf})', { Date, MEMBER_ORDER: people, memberBefore: saved.before || {}, memberName: teamFrom(saved).nameOf });
/* What the database holds after these names were given: [who, name, same, when]. */
const team = (...given) => given.reduce((saved, [who, name, same, when]) => ({ ...saved, names: { ...saved.names, [who]: name }, before: { ...saved.before, [who]: [...(saved.before[who] || []), { name: saved.names[who], until: when, same }] } }), { names: { ...standard.names }, positions: standard.positions, before: {} });
const tell = (h, ...given) => { const saved = team(...given); h.doc(TEAM, { names: saved.names, before: saved.before }, 'merge'); return h; };
/* A card on somebody's own board (on this page h.put fills in a name). */
const add = (h, who, id, status, more) => { h.own[who].push({ id, topic: 'Task ' + id, status, ...more }); return h; };
/* What the form of a card writes; the database has it then. */
const save = async h => { const before = structuredClone(plain(h.find(h.c.modalState.editId) || {})); h.c.saveTask(); await h.settle(); const write = structuredClone(plain(h.writes.at(-1)[2])); h.answer(); return { before, write }; };
/* With the script that remembers how a form stood when it was opened. */
const drafts = h => { h.document.addEventListener = (type, fn) => h.document.body.addEventListener(type, fn); h.c.MutationObserver = class { observe() {} }; vm.runInContext(read('assets/ui-dialogs.js') + read('assets/task-draft.js'), h.c); return h; };
/* By hand, as a browser tells it: where the cursor is, or what is marked, then the change, and the cursor behind it, or [from, to] of what is marked then. */
const byKey = (h, field, way, from, to, now, cursor) => { field.focus(); field.setSelectionRange(from, to); h.hear('beforeinput').forEach(fn => fn({ target: field, inputType: way })); field.value = now; field.setSelectionRange(...[cursor, cursor].flat().slice(0, 2)); h.hear('input').forEach(fn => fn({ target: field })); field.dispatchEvent(new h.c.Event('input', { bubbles: true })); };
/* A text in the place of the letters that are marked, all at once; without one they are deleted. */
const over = (h, field, text, from, to = from, way = text ? 'insertFromPaste' : 'deleteContentBackward') => byKey(h, field, way, from, to, field.value.slice(0, from) + text + field.value.slice(to), from + text.length);
/* Letter by letter: behind what stands there, in front of it (on the way "Dew" is "KDew" and "KhDew"), in the place of all of it, and the last ones taken off. */
const typeAt = (h, field, text, from, to) => [...text].forEach((letter, i) => over(h, field, letter, from + i, i ? from + i : to, 'insertText'));
const typeOn = (h, field, text) => typeAt(h, field, text, field.value.length), typeBefore = (h, field, text) => typeAt(h, field, text, 0), anew = (h, field, text) => typeAt(h, field, text, 0, field.value.length);
const rub = (h, field, times, at = field.value.length) => { for (let i = 0; i < times; i++, at--) byKey(h, field, 'deleteContentBackward', at, at, field.value.slice(0, at - 1) + field.value.slice(at), at - 1); };
/* Somebody goes on to something else: nobody types in a field any more. */
const away = h => { h.document.body.focus(); return h; };
/* Who gave a card, as it stands there. */
const giver = (h, id, who = 'boss') => h.text(h.draw().card(id, who).querySelector('.mb-assign'));
/* On 10 December Dew got the name Dada, and an hour later Eye the name Dew: both are the same people as before. */
const passed = [['dew', 'Dada', true, at('2026-12-10')], ['junior', 'Dew', true, at('2026-12-10', '13:00')]];

/* ---- The rule, in the app and on the server ---- */
test('the app and the server give a written name the same answer, whatever has happened to the names', () => {
  let seed = 7; const some = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, pool = ['Eye', 'Dew', 'Mint', 'Khun Ann', 'Ann', 'O', 'khun  mint', 'เมย์', 'Dew & O']; let moved = 0;
  for (let round = 0; round < 400; round++) {
    let when = at('2026-01-01'); const given = Array.from({ length: 1 + some(6) }, () => [people[some(4)], pool[some(pool.length)], !!some(2), when += some(3) ? some(90) * HOUR + 1 : 1]), saved = team(...given), here = app(saved), there = teamFrom(saved);
    for (const text of [...pool, 'Khun Eye', 'คุณ Dew', 'คุณเมย์', 'K. Dew', 'คุณากร', 'Boss', 'Miki', ' dew ', '', 'Dew, Eye', 'Khun Mint and Ann', 'เมย์และDew/O']) for (const moment of [0, at('2025-06-01'), ...given.flatMap(g => [g[3] - 1, g[3], g[3] + 1]), when + 90 * DAY]) {
      const w = some(3) ? [undefined, '', ...people][some(6)] : Array.from({ length: 1 + some(3) }, () => ({ who: ['', ...people][some(5)], at: moment + some(3) })), answer = here.nameWritten(text, moment, w); assert.equal(answer, there.nameWritten(text, moment, w), JSON.stringify([given, text, moment, w])); moved += answer !== text.trim();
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
  /* It makes nobody else of it: who was called "Khun Dew" once is not meant by it when another one is called Dew now. */
  const once = team(['dew', 'Khun Dew', true, at('2026-11-01')], ['dew', 'Dada', true, at('2026-11-10')], ['junior', 'Dew', true, at('2026-12-10')]); for (const t of [app(once), teamFrom(once)]) assert.deepEqual([at('2026-11-05'), at('2026-11-20'), at('2026-12-11'), 0].map(when => t.nameWritten('Khun Dew', when)), ['Dada', 'Dada', 'Khun Dew', 'Khun Dew']);
  assert.equal(app(once).asWritten('Khun Dew').who, 'junior'); assert.equal(app(once).asWritten('Dew', at('2026-11-05')).who, 'dew');
  const two = { names: { ...standard.names, dew: ' Anna  Lee ' }, before: { junior: [{ name: 'Mary  Ann', until: at('2026-12-10'), same: true }] } }, h = teamPage({ saved: two });
  assert.equal(h.c.memberName('dew'), 'Anna Lee'); assert.equal(teamFrom(two).nameOf('dew'), 'Anna Lee'); for (const t of [h.c, teamFrom(two)]) for (const text of ['Mary Ann', 'mary   ann']) assert.equal(t.nameWritten(text, before), 'Eye');
});

test('when the database says that nothing is set, the names kept on this device go; without a connection they stay', () => {
  const kept = JSON.stringify({ names: { dew: 'Dada' }, positions: { dew: 'Lead' }, before: { dew: [{ name: 'Dew', until: 5, same: true }] } }), h = teamPage({ saved: null, kept }); assert.deepEqual(h.names(), people.map(w => standard.names[w])); assert.deepEqual(JSON.parse(h.saved.bb_team), { names: {}, positions: {}, before: {} });
  const listener = between("  teamRef=db.collection('dept_settings').doc('team');", '  assetsRef=db.collection'); let hear; const off = teamPage({ kept, saved: standard });
  off.c.listen = (what, query, keep, draw) => { hear = d => { keep(d); draw(); }; }; vm.runInContext(listener, off.c); const names = () => off.names().join(); tell(off, ['dew', 'Dada', true, 5]); assert.equal(names(), 'Boss,Dada,O,Eye');
  hear({ exists: false, metadata: { fromCache: true }, data: () => undefined }); assert.equal(names(), 'Boss,Dada,O,Eye'); hear({ exists: false, metadata: { fromCache: false }, data: () => undefined }); assert.equal(names(), 'Boss,Dew,O,Eye');
});

test('and/or and with stand between two names as well, in the app and on the server', () => {
  const saved = team(['dew', 'Dada', true, at('2026-12-10')], ['junior', 'Mint', true, at('2026-12-10')]);
  for (const [text, now] of [['Dew and/or Eye', 'Dada and/or Mint'], ['Dew and / or Khun Eye', 'Dada and / or Khun Mint'], ['Dew, and/or Eye', 'Dada, and/or Mint'], ['Dew AND/OR O', 'Dada AND/OR O'], ['Dew with Eye', 'Dada with Mint'], ['Dew และ/หรือ Eye', 'Dada และ/หรือ Mint']]) assert.deepEqual([app(saved).nameWritten(text, '2026-12-01'), teamFrom(saved).nameWritten(text, '2026-12-01')], [now, now]);
});

test('several names go along one by one, with what stands between them', () => {
  const saved = team(...passed, ['o', 'Bo and Co', true, at('2026-12-10')]), before = at('2026-12-01'); for (const t of [app(saved), teamFrom(saved)])
    for (const [text, says] of Object.entries({ 'Dew, Eye': 'Dada, Dew', 'Khun Dew and Khun Eye': 'Khun Dada and Khun Dew', 'Dew & Mai': 'Dada & Mai', 'Dew/Eye;O': 'Dada/Dew;Bo and Co', 'Dew + Eye or O': 'Dada + Dew or Bo and Co', 'คุณDewและEye กับ O หรือ Mai': 'คุณDadaและDew กับ Bo and Co หรือ Mai', 'the Admissions team and Dew': 'the Admissions team and Dada', 'Dewey, Eyeland': 'Dewey, Eyeland', 'Dew,': 'Dada,', 'Finance and Accounting': 'Finance and Accounting', 'Dew the designer': 'Dew the designer', 'Dew, Eye, and O': 'Dada, Dew, and Bo and Co', 'Dew; or Eye': 'Dada; or Dew', 'Dew,AND  Eye': 'Dada,AND  Dew', 'Dew & Andy, Oreo': 'Dada & Andy, Oreo' })) assert.equal(t.nameWritten(text, before), says, text);
  for (const t of [app(saved), teamFrom(saved)]) { assert.equal(t.nameWritten('Bo and Co'), 'Bo and Co'); assert.equal(t.nameWritten('Dew, Eye', before, 'dew'), 'Dew, Eye', 'the name of one'); }
  const { asWritten } = app(saved), list = plain(asWritten('Dew, Khun Miki')), now = at('2026-12-31'); assert.deepEqual([list.name, list.here, list.who[0], list.who[1].who, Object.keys(list.who[1]), list.who.length], ['Dew, Khun Miki', false, { who: 'junior', at: at('2026-12-10', '13:00') + 1 }, '', ['who', 'at'], 2], 'each has its own'); assert.ok(list.at > now && list.who[1].at > now);
  /* An older app has put other names there, or what stands there is nothing that this app has written: still no page breaks. */
  for (const t of [app(saved), teamFrom(saved)]) { assert.equal(t.nameWritten('Dew', before, [{ who: 'junior', at: 1 }, { who: 'dew', at: 1 }]), 'Dada'); assert.equal(t.nameWritten('Dew, Eye and O', before, [{ who: 'dew', at: 1 }]), 'Dada, Dew and Bo and Co'); assert.equal(t.nameWritten('Dew, Eye', before, [null, {}]), 'Dada, Dew'); assert.equal(t.nameWritten('Dew, Eye', before, []), 'Dada, Dew'); }
});

test('a name that is nothing but a title is a name, and no name at all is nobody', () => {
  const saved = team(['o', 'K.', true, at('2026-12-10')], ['dew', 'คุณ', true, at('2026-12-11')]), here = app(saved), there = teamFrom(saved);
  for (const t of [here, there]) for (const [text, name] of [['', ''], ['K.', 'K.'], ['O', 'K.'], ['Dew', 'คุณ'], ['คุณ', 'คุณ'], [undefined, '']]) assert.equal(t.nameWritten(text, at('2026-12-01')), name, text);
  const since = team(['o', 'K.', true, at('2026-12-10')], ['o', 'Kai', true, at('2026-12-12')]); for (const t of [app(since), teamFrom(since)]) assert.deepEqual(['', 'K.'].map(text => t.nameWritten(text, at('2026-12-11'))), ['', 'Kai']);
  assert.equal(here.giverOf({ createdAt: at('2026-12-01') }), ''); assert.equal(here.asWritten('').who, '');
});

test('who is meant stays the same person, whatever is heard of the names later', () => {
  let seed = 11, others = 0, left = 0, lists = 0; const some = n => { seed = (seed * 48271) % 2147483647; return seed % n; }, pool = ['Eye', 'Dew', 'Mint', 'Khun Ann', 'Ann', 'O', 'เมย์'];
  for (let round = 0; round < 300; round++) {
    let when = at('2026-01-01'); const given = Array.from({ length: 2 + some(7) }, () => [people[some(4)], pool[some(pool.length)], !!some(3), when += some(3) ? some(90) * HOUR + 1 : 1]), later = app(team(...given)), there = teamFrom(team(...given));
    for (let heard = 0; heard <= given.length; heard++) {
      const saved = team(...given.slice(0, heard)), page = app(saved), several = [];
      for (const w of people) {
        const name = saved.names[w], typed = page.asWritten(name), { who, at } = typed; assert.ok(typed.here && page.asWritten(name).name === name); if (who !== w) { others++; continue; } /* two are called that */
        let now = name; for (const [place, called, same] of given.slice(heard)) if (place === w) { if (!same) { left++; break; } now = called; }
        const card = { assignedBy: name, meant: { assignedBy: { who, at } } }, again = later.asWritten(name, at, who), say = JSON.stringify([given, heard, w]); assert.equal(later.giverOf(card), now, say); assert.equal(there.nameWritten(name, at, who), now, say);
        /* And when its form is opened and saved once more. */
        assert.deepEqual(plain(later.asWritten(again.name, again.at, again.who)), plain(again), say); several.push([name, now]);
      }
      /* Several of them in one field: each stays who was meant. */
      const between = ['', ' and ', ', ', ' and/or ', '/', ' & ', ' และ ', ', or ', ' และ/หรือ ', ' with '][lists % 10] || ' + ', [were, are] = [0, 1].map(i => several.map(n => n[i]).join(between)), all = page.asWritten(were), then = later.asWritten(were, all.at, all.who), say = JSON.stringify([given, heard, were]); if (several.length < 2) continue;
      lists++; assert.equal(then.name, are, say); assert.equal(there.nameWritten(were, all.at, plain(all.who)), are, say); assert.deepEqual(plain(later.asWritten(then.name, then.at, then.who)), plain(then), say);
    }
  }
  assert.ok(others > 100 && left > 100 && lists > 1000, 'also with two of one name, with somebody who leaves, and with several in one field: ' + [others, left, lists]);
});

/* ---- Who gave a card, in its form ---- */
test('a card that is saved for something else keeps who gave it, whoever has that name by now', async () => {
  for (const [who, design] of [['junior', false], ['dew', true]]) {
    const h = teamPage(); add(h, who, 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01', ...design && { dzType: 'Poster', dzRequestor: 'Eye' } }); tell(h, ...passed); const shown = () => h.text(h.draw().card('x', who).querySelector('.mb-assign')); assert.equal(shown(), 'Dew');
    h.c.openEdit(who, 'x'); const field = h.field(design ? 'm-dz-requestor' : 'm-assignedby'); assert.equal(field.value, 'Dew'); h.type(h.field('m-notes'), 'A note'); const { before, write } = await save(h); assert.equal(write.notes, 'A note'); assert.equal(shown(), 'Dew', 'not the one who had that name on the day of the card');
    assert.equal(write.assignedBy, 'Dew'); if (design) assert.equal(write.dzRequestor, 'Dew'); else assert.deepEqual(Object.keys(write.meant), ['assignedBy'], 'nobody has asked for a design');
    assert.deepEqual(changes({ ...before, topic: 'x' }, { ...before, ...write, topic: 'x' }, who)['assigned by' in changes(before, write, who) ? 'assigned by' : 'event owner'], 'Dew', 'and the row in the Google Sheet gets the name with it');
    tell(h, ...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(shown(), 'Daisy', 'it goes along with that person'); tell(h, ...passed, ['dew', 'Dora', true, at('2026-12-18')]); assert.equal(shown(), 'Dew');
    const saved = team(...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(teamFrom(saved).nameWritten(write.assignedBy, write.meant.assignedBy.at, write.meant.assignedBy.who), 'Daisy');
  }
});

test('another day on the card changes nothing of who gave it', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); add(h, 'boss', 'y', 'pending', { assignedBy: 'Khun Miki', assignedDate: '2026-12-01' }); add(h, 'boss', 'z', 'pending', { assignedBy: 'Dew' }); tell(h, ...passed);
  const shown = id => h.text(h.draw().card(id).querySelector('.mb-assign')); assert.deepEqual(['x', 'y', 'z'].map(shown), ['Dada', 'Khun Miki', 'Dew'], 'without a day it is whoever is called that now');
  for (const [id, day] of [['x', '2026-12-16'], ['y', '2026-12-16'], ['z', '2026-12-02'], ['x', '']]) { h.c.openEdit('boss', id); h.field('m-assigned').value = day; const was = shown(id); await save(h); assert.equal(shown(id), was, id + day); }
  assert.equal(h.find('y').meant.assignedBy.who, ''); assert.ok(h.find('y').meant.assignedBy.at < at('2026-12-02'), 'the moment of somebody else is the day on which it was written');
});

test('a name typed there means whoever has it now', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); tell(h, ...passed); h.c.openEdit('boss', 'x'); assert.equal(h.field('m-assignedby').value, 'Dada'); h.type(h.field('m-assignedby'), 'Dew'); await save(h);
  const shown = () => h.text(h.draw().card('x').querySelector('.mb-assign')); assert.equal(shown(), 'Dew'); tell(h, ...passed, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(shown(), 'Daisy'); assert.ok(h.find('x').assignedDate < '2026-12-10', 'though the card is older');
  h.c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), ' '); const { write } = await save(h); assert.equal(write.assignedBy, ''); assert.ok(!h.card('x').querySelector('.mb-assign'));
  /* On a new card too, and there without a day. */
  h.c.openAdd('boss'); h.type(h.field('m-topic'), 'New'); h.type(h.field('m-assignedby'), 'Dada'); h.c.saveTask(); const made = h.writes.at(-1)[2]; assert.equal(made.assignedBy, 'Dada'); assert.deepEqual(plain(made.meant), { assignedBy: { who: 'dew', at: at('2026-12-10') + 1 } });
});

test('somebody who has left stays who gave it, also when another one is called that now, and on a copy', async () => {
  const left = [['junior', 'Mint', false, at('2026-12-10')], ['dew', 'Eye', true, at('2026-12-12')]], later = [...left, ['dew', 'Ivy', true, at('2026-12-18')]], h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01' }); tell(h, ...left);
  h.c.openEdit('boss', 'x'); await save(h); assert.deepEqual(plain(h.find('x').meant), { assignedBy: { who: 'junior', at: 1 } }, 'who was in that place from the start'); h.c.duplicateTask('boss', 'x'); h.c.saveTask(); const copy = h.writes.at(-1)[2]; assert.equal(copy.assignedBy, 'Eye'); assert.deepEqual(plain(copy.meant), { assignedBy: { who: 'junior', at: 1 } });
  h.c.duplicateTask('boss', 'x'); h.type(h.field('m-assignedby'), 'Mint'); h.c.saveTask(); assert.deepEqual(plain(h.writes.at(-1)[2].meant.assignedBy), { who: 'junior', at: at('2026-12-10') + 1 }, 'who came after'); h.c.openAdd('boss'); h.type(h.field('m-topic'), 'New'); h.type(h.field('m-assignedby'), 'Eye'); h.c.saveTask(); assert.equal(h.writes.at(-1)[2].meant.assignedBy.who, 'dew', 'the next new card is no copy');
  tell(h, ...later); assert.equal(h.text(h.draw().card('x').querySelector('.mb-assign')), 'Eye'); assert.equal(h.c.giverOf(copy), 'Eye');
  /* The form of a design has one field for who gave it and who asked for it. */
  for (const given of [{ assignedBy: 'Eye' }, { dzRequestor: 'Eye' }]) { const d = teamPage({ open: 'dew' }); add(d, 'dew', 'd', 'pending', { dzType: 'Poster', assignedDate: '2026-12-01', ...given }); tell(d, ...left); d.c.openEdit('dew', 'd'); assert.equal(d.field('m-dz-requestor').value, 'Eye'); await save(d); assert.deepEqual(plain(d.find('d').meant), { assignedBy: { who: 'junior', at: 1 }, dzRequestor: { who: 'junior', at: 1 } }); tell(d, ...later); assert.deepEqual([d.c.giverOf(d.find('d')), d.c.askerOf(d.find('d'))], ['Eye', 'Eye']); }
});

test('the names in a form that stands open follow, unless somebody has typed something else there', async () => {
  const h = drafts(teamPage()), all = [passed[1]], next = name => tell(h, ...(all.push(['junior', name, true, all.at(-1)[3] + HOUR]), all)), giverField = h.field('m-assignedby'), asker = h.field('m-dz-requestor');
  add(h, 'boss', 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01' }); add(h, 'dew', 'd', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01', dzType: 'Poster' });
  const byHand = () => Object.keys(plain(h.c.MarcomDraft.changes(h.c.modalState.first, h.c.MarcomDraft.take()).fields)); /* what somebody has changed there */
  h.c.openEdit('boss', 'x'); tell(h, ...all); assert.equal(giverField.value, 'Dew'); assert.equal(h.dirty, 0, 'nobody has typed there'); assert.deepEqual(byHand(), []); h.type(giverField, 'Mai'); next('Mint'); assert.equal(giverField.value, 'Mai'); away(h); next('Mia'); assert.equal(giverField.value, 'Mai'); assert.deepEqual(byHand(), ['m-assignedby']); h.c.closeModal();
  h.c.openEdit('dew', 'd'); assert.equal(asker.value, 'Mia'); next('May'); assert.equal(asker.value, 'May'); h.c.closeModal(); next('Max'); assert.equal(asker.value, 'May', 'and not behind a closed form');
  /* After a save that was refused only what was typed is put back. */
  h.c.openEdit('boss', 'x'); next('Ploy'); h.type(h.field('m-notes'), 'Typed'); h.refuse = 'unavailable'; h.c.saveTask(); await h.settle(); h.refuse = false; next('Pim'); h.toasts.at(-1).action(); await h.settle(); assert.equal(h.field('m-notes').value, 'Typed'); assert.equal(giverField.value, 'Pim'); assert.ok(!byHand().includes('m-assignedby'), 'nobody has touched it');
  /* One that is typed there means a person, too; but it does not change under the fingers. */
  h.c.closeModal(); h.c.openAdd('boss'); h.type(giverField, 'Pim'); next('Pam'); assert.equal(giverField.value, 'Pim'); away(h); next('Pum'); assert.equal(giverField.value, 'Pum'); let lines = 0; h.c.tfSummary = () => { lines++; }; next('Pom'); assert.ok(lines, 'and the line on the folded details is written anew');
  /* A name of one of us that somebody has typed over that of the card, and that has changed since, is still one that was typed. */
  h.c.closeModal(); h.c.openEdit('boss', 'x'); h.type(giverField, 'Dew'); away(h); tell(h, ...all, ['dew', 'Dada', true, all.at(-1)[3] + 9]); assert.equal(giverField.value, 'Dada'); assert.deepEqual(byHand(), ['m-assignedby']);
});

test('who was called that when it was typed is meant, in both forms, also by a page that saves later', async () => {
  for (const design of [false, true]) {
    const h = teamPage(), who = design ? 'dew' : 'boss', field = h.field(design ? 'm-dz-requestor' : 'm-assignedby'), { c } = h; add(h, who, 'x', 'pending', design && { dzType: 'Poster' });
    c.openEdit(who, 'x'); h.type(field, 'Dew'); tell(h, ...passed); assert.equal(field.value, 'Dew', 'somebody is still in the field'); const { write } = await save(h); assert.deepEqual([write.assignedBy, write[design ? 'dzRequestor' : 'assignedBy'], write.meant[design ? 'dzRequestor' : 'assignedBy'].who], ['Dada', 'Dada', 'dew'], 'the name of now is saved, for the Google Sheet too'); assert.equal((design ? c.askerOf : c.giverOf)(h.find('x')), 'Dada');
  }
  /* A name of somebody outside stays so, when one of us is called that later. */
  const h = teamPage(), { c } = h; add(h, 'boss', 'x', 'pending'); c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), 'Mai'); const { write } = await save(h); assert.deepEqual(plain(write.meant.assignedBy), { who: '', at: h.clock.now ? at('2026-12-17', '10:00') : write.meant.assignedBy.at }); assert.ok(Number.isFinite(write.meant.assignedBy.at));
  tell(h, ['o', 'Mai', true, at('2026-12-20')], ['o', 'Maya', true, at('2026-12-24')]); assert.equal(giver(h, 'x'), 'Mai');
  /* Two names mean two people, each by the name that both had at the same time. */
  const two = tell(teamPage(), ...passed.slice(0, 1)); add(two, 'boss', 'x', 'pending'); two.c.openEdit('boss', 'x'); two.type(two.field('m-assignedby'), 'Dada and Eye'); await save(two); tell(two, ...passed, ['dew', 'Dora', true, at('2026-12-18')]); assert.equal(giver(two, 'x'), 'Dora and Dew');
  /* One of the two has left, and the other one has had that name for a while: a note changes neither of them, also when this page hears of it all later. */
  const left = [['junior', 'Mint', false, at('2026-12-10')], ['dew', 'Eye', true, at('2026-12-12')], ['dew', 'Ivy', true, at('2026-12-14')]];
  for (const late of [false, true]) { const pair = teamPage(); add(pair, 'boss', 'x', 'pending', { assignedBy: 'Dew and Eye', createdAt: stamp('2026-12-01') }); if (!late) { tell(pair, ...left); assert.equal(giver(pair, 'x'), 'Ivy and Eye'); } pair.c.openEdit('boss', 'x'); pair.type(pair.field('m-notes'), 'A note'); const { write } = await save(pair); tell(pair, ...left); assert.equal(giver(pair, 'x'), 'Ivy and Eye');
    assert.deepEqual(write.meant.assignedBy.who.map(m => m.who), ['dew', 'junior']); assert.equal(teamFrom(team(...left)).nameWritten(write.assignedBy, write.meant.assignedBy.at, write.meant.assignedBy.who), 'Ivy and Eye'); tell(pair, ...left, ['dew', 'Iris', true, at('2026-12-18')]); assert.equal(giver(pair, 'x'), 'Iris and Eye');
    pair.c.duplicateTask('boss', 'x'); pair.c.saveTask(); assert.equal(pair.c.giverOf(pair.writes.at(-1)[2]), 'Iris and Eye', 'and so does a copy'); }
  /* A name from before that is typed means that person, also when another one gets it while the field is still in use. */
  for (const design of [false, true]) { const was = tell(teamPage(), passed[0]), who = design ? 'dew' : 'boss', field = was.field(design ? 'm-dz-requestor' : 'm-assignedby'); add(was, who, 'x', 'pending', design && { dzType: 'Poster' }); was.c.openEdit(who, 'x'); was.type(field, 'Dew'); tell(was, ...passed); assert.equal(field.value, 'Dew', 'it stays as it is typed'); const { write } = await save(was); assert.deepEqual([write.assignedBy, write.meant.assignedBy.who], ['Dada', 'dew'], 'the card, and the Google Sheet with it, get the name of now'); assert.equal(giver(was, 'x', who), 'Dada'); }
  /* An older app has put another name there and has left who was meant before: whoever is called that counts from the next save on. */
  const old = teamPage(); add(old, 'boss', 'x', 'pending', { assignedBy: 'Eye', meant: { assignedBy: { who: 'dew', at: 1 } } }); old.c.openEdit('boss', 'x'); await save(old); tell(old, ['junior', 'Mint', true, at('2026-12-18')]); assert.equal(giver(old, 'x'), 'Mint');
  /* A design that is saved as a plain card keeps who asked for it. */
  const plainly = teamPage(); add(plainly, 'dew', 'd', 'pending', { dzType: 'Poster', dzRequestor: 'Dew', assignedBy: 'Eye' }); plainly.c.openEdit('dew', 'd'); await save(plainly); plainly.c.openEdit('dew', 'd'); plainly.c.setTaskType('standard'); const saved = (await save(plainly)).write; assert.equal(saved.dzRequestor, undefined); assert.deepEqual([saved.meant.assignedBy.who, saved.meant.dzRequestor.who], ['dew', 'dew']);
});

test('a page that has not heard of the new names yet still saves the right person', async () => {
  for (const design of [false, true]) {
    const h = teamPage(), who = design ? 'dew' : 'boss', field = h.field(design ? 'm-dz-requestor' : 'm-assignedby'); for (const id of ['x', 'y']) add(h, who, id, 'pending', { assignedBy: id === 'x' ? 'Dew' : 'Mai', assignedDate: '2026-12-01', ...design && { dzType: 'Poster', dzRequestor: 'Dew' } });
    h.c.openEdit(who, 'x'); h.type(h.field('m-notes'), 'A note'); await save(h); h.c.openEdit(who, 'y'); h.type(field, 'Mai'); h.type(field, 'Eye'); await save(h); tell(h, ...passed); /* a week ago, as it turns out */
    assert.deepEqual([giver(h, 'x', who), giver(h, 'y', who)], ['Dada', 'Dew'], who); if (design) assert.deepEqual(['x', 'y'].map(id => h.c.askerOf(h.find(id))), ['Dada', 'Dew']);
  }
});

test('two who had one name for a while are told apart by their place', async () => {
  const saved = [['junior', 'Dew', true, at('2026-12-08')], ['dew', 'Dada', true, at('2026-12-10')]], h = teamPage(); tell(h, ...saved); add(h, 'boss', 'x', 'pending'); h.c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), 'Dew'); const { write } = await save(h);
  assert.deepEqual(plain(write.meant), { assignedBy: { who: 'junior', at: at('2026-12-08') + 1 } }); assert.equal(giver(h, 'x'), 'Dew', 'though both were called that on that day'); tell(h, ...saved, ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(giver(h, 'x'), 'Daisy');
  /* Also in a form that stands open: dew had that name already when the other one got it. */
  const open = teamPage(); add(open, 'boss', 'y', 'pending', { assignedBy: 'Dew', meant: { assignedBy: { who: 'dew', at: at('2026-12-08') + 1 } } }); tell(open, saved[0]); open.c.openEdit('boss', 'y'); tell(open, ['junior', 'Dew', true, at('2026-12-07')], ['dew', 'Dada', true, at('2026-12-10')]); assert.equal(open.field('m-assignedby').value, 'Dada');
  const other = teamPage(); add(other, 'boss', 'z', 'pending', { assignedBy: 'Dew', meant: { assignedBy: { who: 'junior', at: at('2026-12-08') + 1 } } }); tell(other, saved[0]); other.c.openEdit('boss', 'z'); tell(other, saved[0], ['junior', 'Daisy', true, at('2026-12-18')]); assert.equal(other.field('m-assignedby').value, 'Daisy');
});

test('who has sent a request stays as it was typed there, also when one of us is called the same', async () => {
  const sent = { requestId: 'r1', requestData: { reqName: 'Khun Eye' }, dzRequestor: 'Khun Eye', assignedBy: 'Khun Eye (Admissions)', dzType: 'Poster', createdAt: stamp('2026-12-01') };
  const h = tell(add(teamPage(), 'dew', 'x', 'pending', sent), ['junior', 'Mint', true, at('2026-12-10')]), { c } = h, asker = () => c.askerOf(h.find('x'));
  assert.equal(asker(), 'Khun Eye'); c.openEdit('dew', 'x'); assert.equal(h.field('m-dz-requestor').value, 'Khun Eye');
  h.field('m-notes').value = 'A note'; let { write } = await save(h); assert.deepEqual([write.dzRequestor, write.assignedBy, write.meant.dzRequestor.who, write.meant.assignedBy.who], ['Khun Eye', 'Khun Eye', 'guest', 'guest']);
  assert.deepEqual([asker(), c.giverOf(h.find('x'))], ['Khun Eye', 'Khun Eye'], 'after the save as well');
  /* A copy of it is no request any more, but that is still who has asked. */
  c.duplicateTask('dew', 'x'); ({ write } = await save(h)); assert.equal(write.requestId, undefined); assert.deepEqual([write.dzRequestor, write.meant.dzRequestor.who, c.askerOf(write)], ['Khun Eye', 'guest', 'Khun Eye']);
  /* Another name that is typed there is one of us as anywhere else. */
  c.openEdit('dew', 'x'); h.type(h.field('m-dz-requestor'), 'Mint'); away(h); ({ write } = await save(h)); assert.equal(write.meant.dzRequestor.who, 'junior'); tell(h, ['junior', 'Mint', true, at('2026-12-10')], ['junior', 'Minty', true, at('2026-12-17')]); assert.equal(asker(), 'Minty');
});

test('a copy that stands open follows too, and keeps who gave the card when there is no asker', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'waiting', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); h.c.duplicateTask('boss', 'x'); tell(h, ...passed); assert.equal(h.field('m-assignedby').value, 'Dada'); h.c.saveTask(); const made = h.writes.at(-1)[2]; assert.equal(made.assignedBy, 'Dada'); assert.deepEqual(plain(made.meant), { assignedBy: { who: 'dew', at: at('2026-12-10') + 1 } });
  /* A plain card on the board of the designer becomes a design by its status alone. */
  const d = teamPage({ open: 'dew' }); add(d, 'dew', 'p', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01', dzStatus: 'In Design' }); d.c.duplicateTask('dew', 'p'); assert.equal(d.c.modalState.taskType, 'role'); tell(d, ...passed); assert.equal(d.field('m-dz-requestor').value, 'Dew'); d.c.saveTask(); const design = d.writes.at(-1)[2]; assert.deepEqual([design.assignedBy, design.dzRequestor], ['Dew', 'Dew']); assert.equal(design.meant.dzRequestor.who, 'junior');
  add(d, 'dew', 'q', 'pending', { assignedBy: 'Mai', dzRequestor: 'Eye', assignedDate: '2026-12-01', dzType: 'Poster' }); for (const open of ['openEdit', 'duplicateTask']) { d.c[open]('dew', 'q'); assert.equal(d.field('m-dz-requestor').value, 'Dew', 'who asked comes first'); }
});

test('a draft, and what could not be saved, mean the same people by the names they have now', async () => {
  const on = h => names(h).filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.getAttribute('data-key')), fields = h => [h.field('m-assignedby').value, h.field('m-wait').value];
  const type = h => { h.type(h.field('m-topic'), 'Film'); h.type(h.field('m-assignedby'), 'Dew'); h.pick('m-status', 'waiting'); h.type(h.field('m-wait'), 'Dew'); };
  const told = async h => { assert.deepEqual(fields(h), ['Dada', 'Dada']); assert.deepEqual(on(h), ['dew']); h.c.saveTask(); await h.settle(); const made = h.writes.at(-1)[2]; assert.deepEqual([made.assignedBy, made.meant.assignedBy.who, made.waitWho, made.waitFor], ['Dada', 'dew', 'dew', 'Dada']); };
  for (const old of [false, true]) {
    const h = drafts(teamPage()); h.c.openAdd('boss'); type(h); h.wait(500); h.c.closeModal(); const draft = h.c.MarcomDraft.read('boss'); assert.ok(draft, 'it is kept');
    if (old) { delete draft.meant; delete draft.wait; draft.savedAt = at('2026-12-09'); } /* one from before this step has only the words, and its day */
    tell(h, ...passed); h.c.openAdd('boss'); h.c.MarcomDraft.restore(draft); await told(h);
  }
  /* A wait goes with the place, also in a draft from before this step: for whoever has come there since. */
  for (const old of [false, true]) { const g = drafts(teamPage()); g.c.openAdd('boss'); g.type(g.field('m-topic'), 'Film'); g.type(g.field('m-assignedby'), 'Eye'); g.pick('m-status', 'waiting'); g.type(g.field('m-wait'), 'Eye'); g.wait(500); g.c.closeModal(); const draft = g.c.MarcomDraft.read('boss'); if (old) { delete draft.meant; delete draft.wait; draft.savedAt = at('2026-12-09'); }
    tell(g, ['junior', 'Mint', false, at('2026-12-10')]); g.c.openAdd('boss'); g.c.MarcomDraft.restore(draft); assert.deepEqual(fields(g), ['Eye', 'Mint']); g.c.saveTask(); await g.settle(); const made = g.writes.at(-1)[2]; assert.deepEqual([made.waitWho, made.waitFor, made.assignedBy, made.meant.assignedBy.who], ['junior', 'Mint', 'Eye', 'junior'], String(old)); assert.equal(g.c.giverOf(made), 'Eye'); }
  /* Two names there are no place: they stay as they were typed. */
  const both = drafts(tell(teamPage(), ...passed)); both.c.openAdd('boss'); both.c.MarcomDraft.restore({ who: 'boss', savedAt: at('2026-12-09'), fields: { 'm-topic': 'Film', 'm-status': 'waiting', 'm-wait': 'Dew and Eye' } }); assert.deepEqual([both.field('m-wait').value, ...on(both)], ['Dew and Eye']); both.c.saveTask(); await both.settle(); assert.deepEqual([both.writes.at(-1)[2].waitWho, both.writes.at(-1)[2].waitFor], ['', 'Dew and Eye']);
  const h = drafts(teamPage()); add(h, 'boss', 'x', 'pending'); h.c.openEdit('boss', 'x'); type(h); h.refuse = 'unavailable'; h.c.saveTask(); await h.settle(); h.refuse = false; tell(h, ...passed); h.toasts.at(-1).action(); await h.settle(); await told(h);
  /* The other one of two with one name; and somebody outside who has the name of one of us. */
  const two = drafts(tell(teamPage({ role: 'media', open: 'o' }), ['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6])); two.c.openAdd('o'); two.type(two.field('m-topic'), 'Film'); two.pick('m-status', 'waiting'); two.press(names(two).find(b => b.getAttribute('data-key') === 'dew')); two.wait(500); two.c.closeModal(); two.c.openAdd('o'); two.c.MarcomDraft.restore(two.c.MarcomDraft.read('o')); assert.deepEqual(on(two), ['dew']);
  const out = drafts(tell(teamPage(), ...passed)); add(out, 'boss', 'y', 'waiting', waiting('', 'Dew')); out.c.openEdit('boss', 'y'); const first = out.c.modalState.first, typed = out.c.MarcomDraft.take(); assert.deepEqual(plain(typed.wait), { key: '', name: 'Dew' }); assert.equal(out.c.MarcomDraft.changes(first, typed).wait, undefined); out.c.openAdd('boss'); out.c.MarcomDraft.put(typed); assert.equal(out.field('m-wait').value, 'Dew'); assert.deepEqual(on(out), []);
  /* Nothing typed: nothing of it is put over what stands there. */
  out.c.openEdit('boss', 'y'); out.c.MarcomDraft.put({ who: 'boss', fields: { 'm-notes': 'A' } }); assert.deepEqual([out.field('m-wait').value, out.field('m-notes').value], ['Dew', 'A']);
});

test('what was written with a name that was taken back again shows the right one', async () => {
  for (const which of ['same', 'new']) {
    const h = teamPage(); add(h, 'boss', 'x', 'pending', { assignedBy: 'Eye', assignedDate: '2026-12-01' }); h.open().put('names', 'junior', 'Mint'); h.press(h.field('set-' + which + '-junior')); await h.save(); h.answer(); const { undo } = h.toasts.at(-1);
    h.clock.now = '2026-12-17T10:05:00'; h.c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), 'Mint'); await save(h); assert.equal(giver(h, 'x'), 'Mint'); h.clock.now = '2026-12-17T10:10:00'; undo(); await h.settle(); h.answer(); assert.equal(h.c.memberName('junior'), 'Eye');
    assert.equal(giver(h, 'x'), 'Eye', which); const message = stamp('2026-12-17', '10:05'), there = teamFrom(h.docs[TEAM]); assert.equal(h.c.nameWritten('Mint', message, 'junior'), 'Eye'); assert.equal(h.c.nameWritten('Mint', message), 'Eye'); assert.equal(there.nameWritten('Mint', +message.toDate()), 'Eye');
  }
});

test('one more name typed beside it, or a better spelling, changes nothing of who the others are', async () => {
  const server = (h, card, part) => teamFrom(h.docs[TEAM]).nameWritten(card[part], at('2026-12-17'), card.meant[part].who), oat = ['o', 'Oat', true, at('2026-12-18')], mint = ['junior', 'Mint', true, at('2026-12-10')];
  const sent = { requestId: 'r1', requestData: { reqName: 'Khun Eye' }, dzRequestor: 'Khun Eye', assignedBy: 'Khun Eye (Admissions)', dzType: 'Poster', createdAt: stamp('2026-12-01') };
  /* Somebody outside has sent a request, and one of us is called the same. */
  for (const [more, who, now] of [[' and O', ['guest', 'o'], 'Khun Eye and Oat'], [', Mai and/or Mint', ['guest', '', 'junior'], 'Khun Eye, Mai and/or Mint']]) {
    const h = tell(add(teamPage(), 'dew', 'x', 'pending', sent), mint); h.c.openEdit('dew', 'x'); typeOn(h, h.field('m-dz-requestor'), more); const { write } = await save(h);
    assert.deepEqual([write.dzRequestor, write.assignedBy], ['Khun Eye' + more, 'Khun Eye' + more]); for (const part of ['dzRequestor', 'assignedBy']) assert.deepEqual(write.meant[part].who.map(m => m.who), who, part);
    tell(h, mint, oat); const card = h.find('x'); assert.deepEqual([h.c.askerOf(card), h.c.giverOf(card), server(h, card, 'dzRequestor')], [now, now, now]);
  }
  /* The same one, spelt in another way; another one, when all of it is typed anew. Two from outside, and one of them is taken off. */
  const ends = async (card, type) => { const h = add(teamPage(), 'boss', 'x', 'pending', { createdAt: stamp('2026-12-01'), ...card }); h.c.openEdit('boss', 'x'); type(h, h.field('m-assignedby')); const { write } = await save(h); return [write.assignedBy, [...new Set([write.meant.assignedBy.who].flat().map(m => m.who || m))].join()]; }, asked = { requestId: 'r1', assignedBy: 'khun eye (Arts & Design)' };
  const big = (h, field) => { typeAt(h, field, 'E', 5, 6); typeAt(h, field, 'K', 0, 1); }, bare = (h, field) => rub(h, field, 16);
  for (const [text, ...steps] of [['Khun Eye (Arts & Design)', big], ['Khun Eye', big, bare], ['K. Eye', bare, big, (h, field) => typeAt(h, field, 'K.', 0, 4)], ['eye', (h, field) => over(h, field, '', 8, 24), (h, field) => over(h, field, '', 0, 5)]]) assert.deepEqual(await ends(asked, (h, field) => steps.forEach(step => step(h, field))), [text, 'guest'], text);
  assert.deepEqual(await ends(asked, (h, field) => anew(h, field, 'Eye')), ['Eye', 'junior']); assert.deepEqual(await ends({ requestId: 'r1', assignedBy: 'Khun Eye, Khun Dew' }, (h, field) => over(h, field, '', 0, 10)), ['Khun Dew', 'guest']);
  assert.deepEqual(await ends(asked, (h, field) => typeOn(h, field, ', O')), ['khun eye (Arts & Design), O', 'guest,o']);
  /* Somebody from outside who was typed there by hand, before one of us got that name; and a second one of the same name. */
  const mai = ['o', 'Mai', true, at('2026-12-15')], by = async (card, type, ...given) => { const h = tell(add(teamPage(), 'boss', 'x', 'pending', { createdAt: stamp('2026-12-01'), ...card }), ...given); h.c.openEdit('boss', 'x'); type(h, h.field('m-assignedby')); const { write } = await save(h); return [write.assignedBy, [write.meant.assignedBy.who].flat().map(m => m.who ?? m).join()]; };
  assert.deepEqual(await by({ assignedBy: 'Mai' }, (h, field) => typeOn(h, field, ', Dew'), mai), ['Mai, Dew', ',dew']); assert.deepEqual(await by({ assignedBy: 'mai' }, (h, field) => { typeAt(h, field, 'M', 0, 1); typeBefore(h, field, 'Khun '); }, mai), ['Khun Mai', '']); assert.deepEqual(await by({ assignedBy: 'Mai' }, (h, field) => typeBefore(h, field, 'Khun '), mai), ['Khun Mai', '']); assert.deepEqual(await by({ assignedBy: 'Mai' }, (h, field) => anew(h, field, 'Mai'), mai), ['Mai', 'o'], 'typed anew');
  assert.deepEqual(await by(asked, (h, field) => { big(h, field); bare(h, field); typeOn(h, field, ' and Eye'); }), ['Khun Eye and Eye', 'guest,junior']); assert.deepEqual(await by({}, (h, field) => { typeOn(h, field, 'Eye ('); rub(h, field, 2); }), ['Eye', 'junior'], 'begun with a note, and the note taken off');
  /* One of two of us with the same name. */
  const anns = [['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6]], second = { assignedBy: 'Ann', meant: { assignedBy: { who: 'dew', at: 7 } } }; assert.deepEqual(await by(second, (h, field) => over(h, field, 'Khun ', 0), ...anns), ['Khun Ann', 'dew']); assert.deepEqual(await by(second, (h, field) => typeBefore(h, field, 'Khun '), ...anns), ['Khun Ann', 'dew']); assert.deepEqual(await by(second, (h, field) => typeOn(h, field, ' + O'), ...anns), ['Ann + O', 'dew,o']);
  /* Somebody who has left, and the one of us who has that name now. */
  const left = tell(add(teamPage(), 'boss', 'x', 'pending', { assignedBy: 'Eye', meant: { assignedBy: { who: 'junior', at: 1 } } }), ['junior', 'Mint', false, at('2026-12-08')], ['dew', 'Eye', true, at('2026-12-10')]); left.c.openEdit('boss', 'x'); typeOn(left, left.field('m-assignedby'), ' & Eye'); assert.equal(left.field('m-assignedby').value, 'Eye & Eye');
  rub(left, left.field('m-assignedby'), 3); typeOn(left, left.field('m-assignedby'), 'O'); const { write } = await save(left); assert.deepEqual(write.meant.assignedBy.who.map(m => m.who), ['junior', 'o']); tell(left, ['junior', 'Mint', false, at('2026-12-08')], ['dew', 'Eye', true, at('2026-12-10')], ['dew', 'Ivy', true, at('2026-12-18')]); assert.equal(giver(left, 'x'), 'Eye & O');
  /* Typed before the names change, and typed on afterwards. */
  const on = teamPage(); on.c.openAdd('boss'); on.type(on.field('m-topic'), 'Film'); typeOn(on, on.field('m-assignedby'), 'Dew'); tell(on, ...passed); assert.equal(on.field('m-assignedby').value, 'Dew', 'not under the fingers'); typeOn(on, on.field('m-assignedby'), ', O'); on.c.saveTask(); await on.settle(); const made = on.writes.at(-1)[2]; assert.deepEqual([made.assignedBy, made.meant.assignedBy.who.map(m => m.who)], ['Dada, O', ['dew', 'o']]);
  /* One name that has a stroke in it, typed by itself; and a name that gets one while it stands there beside another. */
  const slash = tell(teamPage(), ['dew', 'Dew/Dada', true, 5]); slash.c.openAdd('boss'); slash.type(slash.field('m-topic'), 'Film'); typeOn(slash, slash.field('m-assignedby'), 'Dew/Dada'); slash.c.saveTask(); await slash.settle(); assert.deepEqual([slash.writes.at(-1)[2].assignedBy, slash.writes.at(-1)[2].meant.assignedBy.who], ['Dew/Dada', 'dew']);
  const beside = add(teamPage(), 'boss', 'x', 'pending', { assignedBy: 'Dew, Eye', assignedDate: '2026-12-01' }); beside.c.openEdit('boss', 'x'); tell(beside, ['dew', 'Bo and Co', true, at('2026-12-16')]); assert.equal(beside.field('m-assignedby').value, 'Bo and Co, Eye'); typeOn(beside, beside.field('m-assignedby'), ', O'); assert.equal((await save(beside)).write.assignedBy, 'Bo and Co, Eye, O');
});

test('a letter put right, or "Khun" in front of a name typed just now, makes nobody else of it', async () => {
  const mint = ['junior', 'Mint', true, at('2026-12-10')], mai = ['o', 'Mai', true, at('2026-12-15')], right = (h, field, i, letter) => { rub(h, field, 1, i + 1); typeAt(h, field, letter, i); };
  /* Who has sent a request, in both fields; our Eye is called Mint by now. */
  const sent = { requestId: 'r1', requestData: { reqName: 'Khun eye' }, dzRequestor: 'Khun eye', assignedBy: 'Khun eye', dzType: 'Poster', createdAt: stamp('2026-12-01') };
  for (const [who, part, field] of [['dew', 'dzRequestor', 'm-dz-requestor'], ['boss', 'assignedBy', 'm-assignedby']]) { const h = tell(add(teamPage(), who, 'x', 'pending', sent), mint); h.c.openEdit(who, 'x'); right(h, h.field(field), 5, 'E'); const { write } = await save(h); assert.deepEqual([write[part], write.meant[part].who], ['Khun Eye', 'guest'], part); }
  /* Somebody outside who is waited for, and one of us has that name by now. */
  const wait = tell(add(teamPage({ role: 'media', open: 'o' }), 'o', 'x', 'waiting', waiting('', 'MaI')), mai); wait.c.openEdit('o', 'x'); right(wait, wait.field('m-wait'), 2, 'i'); const { write: still } = await save(wait); assert.deepEqual([still.waitWho, still.waitFor, still.waitSince], ['', 'Mai', '2026-12-08']);
  /* Who is asked for an approval gets another name while the cursor stands in the field; or a note was behind the name while a letter of it was put right. */
  const ann = ['boss', 'Ann', true, 5], asks = { approval: { state: 'asked', of: 'boss', by: 'junior', on: '2026-12-08', round: 1, link: '', say: '', last: {}, log: [] } }, h = tell(add(teamPage({ role: 'junior', open: 'junior' }), 'junior', 'x', 'waiting', waiting('boss', 'Ann', asks)), ann), field = h.field('m-wait');
  h.c.openEdit('junior', 'x'); field.focus(); tell(h, ann, ['boss', 'Pam', true, at('2026-12-17', '09:00')]); assert.equal(field.value, 'Ann'); right(h, field, 2, 'n'); const { write } = await save(h); assert.deepEqual([write.waitWho, write.waitFor, write.waitSince], ['boss', 'Pam', '2026-12-08']); assert.equal(h.find('x').approval.state, 'asked');
  const small = tell(add(teamPage({ role: 'junior', open: 'junior' }), 'junior', 'x', 'waiting', waiting('boss', 'ann', asks)), ['boss', 'ann', true, 5]); small.c.openEdit('junior', 'x'); typeOn(small, small.field('m-wait'), ' (Manager)'); typeAt(small, small.field('m-wait'), 'A', 0, 1); rub(small, small.field('m-wait'), 10); assert.equal(small.field('m-wait').value, 'Ann'); const { write: kept } = await save(small); assert.deepEqual([kept.waitWho, kept.waitSince], ['boss', '2026-12-08']); assert.equal(small.find('x').approval.state, 'asked');
  /* Typed just now: Dew becomes Dada and Eye becomes Dew while the cursor is there. Every field with a name, and the question on a card. */
  for (const [id, who, name] of [['m-wait', w => [w.waitWho, w.waitFor], 'Dada'], ['m-assignedby', w => [w.meant.assignedBy.who, w.assignedBy], 'Khun Dada']]) for (const title of [true, false]) {
    const f = add(teamPage(), 'boss', 'x', 'waiting', waiting('', 'Printer', { assignedBy: 'Printer' })), box = f.field(id); f.c.openEdit('boss', 'x'); anew(f, box, 'Dew'); tell(f, ...passed); assert.equal(box.value, 'Dew'); if (title) typeBefore(f, box, 'Khun '); assert.deepEqual(who((await save(f)).write), ['dew', title ? name : 'Dada'], id);
  }
  for (const title of [true, false, 'anew']) { const q = add(teamPage(), 'boss', 'x', 'waiting', waiting('', 'Printer')); q.draw().c.MarcomWait.ask('boss', 'x'); const box = Object.assign(q.card('x').querySelector('.tc-ask input'), { value: '' }); typeOn(q, box, 'Dew'); tell(q, ...passed); if (title === 'anew') anew(q, box, 'Dew'); else if (title) typeBefore(q, box, 'Khun '); q.c.MarcomWait.save(q.card('x').querySelector('.tc-ask')); await q.settle(); const said = q.writes.at(-1)[2]; assert.deepEqual([said.waitWho, said.waitFor], title === 'anew' ? ['junior', 'Dew'] : ['dew', 'Dada'], 'on the card: ' + title); }
});

test('two of one name are told apart by where they stand; typed anew, a name is looked up anew', async () => {
  const given = async (card, type, ...names) => { const h = tell(add(teamPage(), 'boss', 'x', 'pending', { createdAt: stamp('2026-12-01'), ...card }), ...names); h.c.openEdit('boss', 'x'); type(h, h.field('m-assignedby')); const { write } = await save(h); return [h, write.assignedBy, [write.meant.assignedBy.who].flat().map(m => m.who ?? m).join()]; };
  const asked = { requestId: 'r1', assignedBy: 'Khun Eye' }, mint = ['junior', 'Mint', true, at('2026-12-18')];
  const [h, ...both] = await given(asked, (h, field) => typeOn(h, field, ' and Eye')); assert.deepEqual(both, ['Khun Eye and Eye', 'guest,junior']);
  h.c.openEdit('boss', 'x'); over(h, h.field('m-assignedby'), '', 0, 13); const { write } = await save(h); assert.deepEqual([write.assignedBy, write.meant.assignedBy.who], ['Eye', 'junior']); tell(h, mint); assert.equal(giver(h, 'x'), 'Mint', 'ours, by the name of now');
  for (const type of [typeBefore, (h, field, text) => over(h, field, text, 0)]) assert.deepEqual((await given(asked, (h, field) => type(h, field, 'Eye and '))).slice(1), ['Eye and Khun Eye', 'junior,guest']);
  /* The letters of another name are not those of this one; and what is cut out and written again is a new one. */
  const two = { requestId: 'r1', assignedBy: 'Khun O and Boss' }; assert.deepEqual((await given(two, (h, field) => { over(h, field, '', 0, 6); typeBefore(h, field, 'O'); })).slice(1), ['O and Boss', 'o,guest']); assert.deepEqual((await given(two, (h, field) => typeAt(h, field, 'o', 5, 6))).slice(1), ['Khun o and Boss', 'o,guest'], 'its only letter, typed again');
  assert.deepEqual((await given(asked, (h, field) => { rub(h, field, 3); typeOn(h, field, 'Eye'); })).slice(1), ['Khun Eye', 'junior'], '"Khun" alone is nobody');
  assert.deepEqual((await given({ requestId: 'r1', assignedBy: 'Khun Eye, Dew' }, (h, field) => { over(h, field, '', 8, 13); over(h, field, 'Dew, ', 0); })).slice(1), ['Dew, Khun Eye', 'dew,guest'], 'in the other order');
  for (const way of ['insertText', 'insertFromPaste']) assert.deepEqual((await given({ requestId: 'r1', assignedBy: 'Khun O' }, (h, field) => over(h, field, 'O', 5, 6, way))).slice(1), ['Khun O', 'o'], 'the very same letter: ' + way);
  const o = add(teamPage({ open: 'dew' }), 'dew', 'x', 'waiting', waiting('', 'Khun O')); o.c.openEdit('dew', 'x'); over(o, o.field('m-wait'), 'O', 5, 6, 'insertText'); assert.equal(plain(o.c.MarcomWait.inForm()).key, 'o');
  /* Enter changes nothing, also when the name is marked. */
  assert.deepEqual((await given(asked, (h, field) => { field.focus(); field.setSelectionRange(0, 8); h.hear('beforeinput').forEach(fn => fn({ target: field, inputType: 'insertLineBreak' })); })).slice(1), ['Khun Eye', 'guest']);
  /* A name that is nothing but a title; a name typed anew in front of a note; one of ours with "and" in the name; and the name of now changed into another one. */
  assert.deepEqual((await given({ requestId: 'r1', assignedBy: 'K.' }, (h, field) => typeOn(h, field, ', Dew'), ['o', 'K.', true, at('2026-12-15')])).slice(1), ['K., Dew', 'guest,dew']); assert.deepEqual((await given({ requestId: 'r1', assignedBy: 'Khun Eye (Arts)' }, (h, field) => typeAt(h, field, 'Eye', 5, 8))).slice(1), ['Khun Eye (Arts)', '']);
  const co = ['dew', 'Bo and Co', true, 5]; assert.deepEqual((await given({ assignedBy: 'Printer' }, (h, field) => { anew(h, field, 'Bo and Co'); tell(h, co, ['dew', 'Dada', true, at('2026-12-17', '09:00')]); typeBefore(h, field, 'Khun '); }, co)).slice(1), ['Khun Dada', 'dew']);
  assert.deepEqual((await given({ assignedBy: 'Dew', meant: { assignedBy: { who: 'dew', at: 1 } } }, (h, field) => { tell(h, ...passed); assert.equal(field.value, 'Dada'); typeAt(h, field, 'ew', 1, 4); })).slice(1), ['Dew', 'junior'], 'whoever is called that now');
  /* Undone, it is who it was. What the keyboard puts right by itself stays the same one, also a name of one letter. */
  const undo = (h, field, now, marked = now.length, way = 'historyUndo') => byKey(h, field, way, field.value.length, field.value.length, now, marked);
  /* On the way to a longer name, or to the same one, the old text stood there once more: what is marked afterwards says which of them it is. */
  const pam = ['dew', 'Pam', true, at('2026-12-15')], was = ['dew', 'Ann', true, 5], outside = { requestId: 'r1', assignedBy: 'Ann' }; for (const [steps, ...end] of [
    [(h, field) => { anew(h, field, 'Anna'); undo(h, field, 'Ann', [0, 3]); }, 'Ann', 'guest'], [(h, field) => { anew(h, field, 'Anna'); undo(h, field, 'Ann'); }, 'Pam', 'dew'], [(h, field) => { anew(h, field, 'Anna'); undo(h, field, 'Ann', [1, 2]); }, 'Ann', 'guest'],
    [(h, field) => { anew(h, field, 'Ann'); anew(h, field, 'Anna'); undo(h, field, 'Ann', [0, 3]); }, 'Pam', 'dew'], [(h, field) => { anew(h, field, 'Annx'); undo(h, field, 'Ann', [0, 3]); undo(h, field, 'Annx', 4, 'historyRedo'); rub(h, field, 1); }, 'Pam', 'dew']]) assert.deepEqual((await given(outside, steps, was, pam)).slice(1), end, String(steps));
  assert.deepEqual((await given(asked, (h, field) => { anew(h, field, 'Eye'); undo(h, field, 'Khun Eye'); })).slice(1), ['Khun Eye', 'guest']); assert.deepEqual((await given({ assignedBy: 'Dew', meant: { assignedBy: { who: 'dew', at: 1 } } }, (h, field) => { over(h, field, '', 0, 3); tell(h, ...passed); undo(h, field, 'Dew'); }, )).slice(1), ['Dada', 'dew']);
  for (const way of ['insertReplacementText', 'insertCompositionText']) assert.deepEqual((await given({ requestId: 'r1', assignedBy: 'khun o' }, (h, field) => byKey(h, field, way, 5, 6, 'khun O', 6))).slice(1), ['khun O', 'guest'], way);
  /* A change in one field says nothing of another one, and it is over once it has been read. */
  assert.deepEqual((await given(asked, (h, field) => { ['beforeinput', 'input'].forEach(type => h.hear(type).forEach(fn => fn({ target: h.field('m-topic'), inputType: 'insertText' }))); h.type(field, 'khun eye'); })).slice(1), ['khun eye', 'guest']);
  assert.deepEqual((await given({ assignedBy: 'Printer' }, (h, field) => { over(h, field, 'Dew', 0, 7); tell(h, ...passed); })).slice(1), ['Dada', 'dew']);
  /* One of us is chosen with the button, and then the name is written better: not the one from outside who stood there before. */
  const chosen = tell(add(teamPage({ role: 'media', open: 'o' }), 'o', 'x', 'waiting', waiting('', 'Mai')), ['dew', 'Mai', true, at('2026-12-15')]); chosen.c.openEdit('o', 'x'); chosen.press(names(chosen).find(b => b.getAttribute('data-key') === 'dew')); typeBefore(chosen, chosen.field('m-wait'), 'Khun '); assert.equal(plain(chosen.c.MarcomWait.inForm()).key, 'dew');
});

test('the page of the Director shows the same giver as the app', async () => {
  const both = (...day) => ({ ...stamp(...day), toMillis: () => at(...day) }); /* the app asks a time stamp for toDate, the server for toMillis */
  const cards = { a: { assignedBy: 'Dew', assignedDate: '2026-12-01' }, b: { assignedBy: 'Dew', assignedDate: '2026-12-01', meant: { assignedBy: { who: 'junior', at: at('2026-12-16') } } }, c: { assignedBy: 'Khun Dew', assignedDate: '2026-12-16', meant: { assignedBy: { who: 'dew', at: 1 } } }, d: { assignedBy: 'Khun Miki (Admissions)', assignedDate: '2026-12-16', meant: { assignedBy: { who: '', at: at('2026-12-16') } } }, e: {},
    /* Made on the day on which the name went from one to the other, before that and after it; and with two names. */
    f: { assignedBy: 'Dew', assignedDate: '2026-12-10', createdAt: both('2026-12-10', '09:00') }, g: { assignedBy: 'Dew', assignedDate: '2026-12-10', createdAt: both('2026-12-10', '15:00') }, h: { assignedBy: 'Dew and Khun Eye', assignedDate: '2026-12-01' },
    /* Somebody from outside has sent a request; and a copy of that card. */
    i: { assignedBy: 'Khun Dew', requestId: 'r1', createdAt: both('2026-12-01', '09:00') }, j: { assignedBy: 'Khun Dew', meant: { assignedBy: { who: 'guest', at: at('2026-12-01') } } },
    /* Two who had the same name, one after the other, and somebody from outside, each as they were meant. */
    n: { assignedBy: 'Dew and Dew, Mai', createdAt: both('2026-12-16', '09:00'), meant: { assignedBy: { at: at('2026-12-16'), who: [{ who: 'dew', at: 1 }, { who: 'junior', at: at('2026-12-16') }, { who: '', at: at('2026-12-16') }] } } } };
  const page = await directorPage({ boss_tasks: Object.entries(cards).map(([id, card]) => ({ __id: id, topic: 'Card ' + id, status: 'pending', ...card })) }, { team: team(...passed) }), tasks = dataOf(page.body), h = tell(teamPage(), ...passed);
  for (const [id, name] of Object.entries({ a: 'Dada', b: 'Dew', c: 'Khun Dada', d: 'Khun Miki (Admissions)', e: '', f: 'Dada', g: 'Dew', h: 'Dada and Khun Dew', i: 'Khun Dew', j: 'Khun Dew', n: 'Dada and Dew, Mai' })) { assert.equal(tasks.find(t => t.topic === 'Card ' + id).assignedBy || '', name, id); assert.equal(h.c.giverOf(cards[id]), name, id); }
  /* Two who had one name for a while; and one who has got another name since. */
  const names = [['junior', 'Dew', true, at('2026-12-08')], ['dew', 'Dada', true, at('2026-12-10')], ['junior', 'Daisy', true, at('2026-12-12')]], more = { k: ['junior', '2026-12-09', 'Daisy'], l: ['dew', '2026-12-09', 'Dada'], m: ['junior', '2026-12-11', 'Daisy'] };
  const later = dataOf((await directorPage({ boss_tasks: Object.entries(more).map(([id, [who, day]]) => ({ __id: id, topic: 'Card ' + id, status: 'pending', assignedBy: 'Dew', assignedDate: '2026-11-01', meant: { assignedBy: { who, at: at(day) } } })) }, { team: team(...names) })).body);
  for (const [id, [who, day, name]] of Object.entries(more)) { assert.equal(later.find(t => t.topic === 'Card ' + id).assignedBy, name, id); assert.equal(app(team(...names)).giverOf({ assignedBy: 'Dew', assignedDate: '2026-11-01', meant: { assignedBy: { who, at: at(day) } } }), name, id); }
});

/* ---- Waiting for whom ---- */
/* What somebody has changed in the form that stands open. */
const byHand = h => { const { fields, wait } = plain(h.c.MarcomDraft.changes(h.c.modalState.first, h.c.MarcomDraft.take())); return { ...fields, ...wait && { wait } }; };
const waiting = (who, name, more) => ({ waitFor: name, waitWho: who, waitSince: '2026-12-08', ...more }), names = h => h.field('m-wait-picks').querySelectorAll('button');
test('an approval goes on when the name of the one who is asked changes while the card stands open', async () => {
  for (const same of [true, false]) {
    const h = drafts(tell(teamPage({ role: 'junior', open: 'junior' }), ['boss', 'Ann', true, 5])); add(h, 'junior', 'x', 'waiting', waiting('boss', 'Ann', { approval: { state: 'asked', of: 'boss', by: 'junior', on: '2026-12-08', round: 1, link: '', say: '', last: {}, log: [] } })).draw();
    h.c.openEdit('junior', 'x'); assert.equal(h.field('m-wait').value, 'Ann'); tell(h, ['boss', 'Ann', true, 5], ['boss', 'Anne', same, at('2026-12-17', '09:00')]); assert.equal(h.field('m-wait').value, 'Anne'); assert.equal(h.c.MarcomWait.byHand(), null, 'nobody has changed it there'); assert.deepEqual(byHand(h), {}); h.type(h.field('m-notes'), 'A note'); const { write } = await save(h);
    assert.equal(write.waitWho, 'boss'); assert.equal(write.waitFor, 'Anne'); assert.equal(write.waitSince, '2026-12-08', 'it is the same wait'); assert.equal(h.find('x').approval.state, 'asked'); assert.match(h.text(h.card('x', 'junior').querySelector('.tc-appr')), /Waiting for Anne\u2019s approval/);
  }
});

test('what could not be saved comes back with who is meant, also when only the words or only the person was changed', async () => {
  const refused = async h => { h.refuse = 'unavailable'; h.c.saveTask(); await h.settle(); h.refuse = false; const { action } = h.toasts.at(-1); return async () => { action(); await h.settle(); }; }, asked = { approval: { state: 'asked', of: 'boss', by: 'junior', on: '2026-12-08', round: 1, link: '', say: '', last: {}, log: [] } };
  for (const same of [false, true]) {
    const h = drafts(teamPage({ role: 'junior', open: 'junior' })); add(h, 'junior', 'x', 'waiting', waiting('boss', 'Boss', asked)).draw(); h.c.openEdit('junior', 'x'); h.type(h.field('m-wait'), 'Khun Boss'); h.type(h.field('m-notes'), 'A note'); assert.deepEqual(byHand(h), { 'm-wait': 'Khun Boss', 'm-notes': 'A note', wait: { key: 'boss', name: '' } });
    const again = await refused(h); tell(h, ['boss', 'Ann', same, at('2026-12-17', '09:00')]); await again(); assert.equal(h.field('m-wait').value, 'Ann'); const { write } = await save(h); assert.deepEqual([write.waitWho, write.waitFor, write.waitSince, write.notes], ['boss', 'Ann', '2026-12-08', 'A note']); assert.equal(h.find('x').approval.state, 'asked', 'the approval goes on');
  }
  /* The earlier Eye gave the card. The name was typed there anew for the one who is called Eye now; or it was left alone. */
  const names = [['junior', 'Mint', false, at('2026-12-08')], ['dew', 'Eye', true, at('2026-12-10')]], ivy = ['dew', 'Ivy', true, at('2026-12-18')];
  for (const design of [false, true]) for (const typed of [true, false]) {
    const who = design ? 'dew' : 'boss', part = design ? 'dzRequestor' : 'assignedBy', field = design ? 'm-dz-requestor' : 'm-assignedby', meant = { who: 'junior', at: 1 }, h = drafts(tell(teamPage(), ...names)); add(h, who, 'x', 'pending', { assignedBy: 'Eye', meant: { assignedBy: meant, dzRequestor: meant }, ...design && { dzType: 'Poster', dzRequestor: 'Eye' } });
    h.c.openEdit(who, 'x'); if (typed) anew(h, h.field(field), 'Eye'); h.type(h.field('m-notes'), 'A note'); assert.deepEqual(byHand(h), { 'm-notes': 'A note', ...typed && { [field]: 'Eye' } }); const again = await refused(h);
    if (!typed) h.change('x', { [part]: 'O', meant: { [part]: { who: 'o', at: 1 } } }); await again(); const { write } = await save(h); assert.deepEqual([write[part], write.meant[part].who, write.notes], typed ? ['Eye', 'dew', 'A note'] : ['O', 'o', 'A note']);
    tell(h, ...names, ivy); assert.equal(design ? h.c.askerOf(h.find('x')) : h.c.giverOf(h.find('x')), typed ? 'Ivy' : 'O');
  }
  /* Another name for the same one is no change of it, nor is one from outside that was typed once more. */
  const h = drafts(teamPage()); add(h, 'boss', 'x', 'pending', { assignedBy: 'Dew and Mai', assignedDate: '2026-12-01' }); h.c.openEdit('boss', 'x'); tell(h, ...passed); assert.equal(h.field('m-assignedby').value, 'Dada and Mai'); assert.deepEqual(byHand(h), {}); typeOn(h, h.field('m-assignedby'), 's'); h.type(h.field('m-assignedby'), 'Dada and Mai'); assert.deepEqual(byHand(h), {});
});

test('the buttons mean the place in the team, whatever the name is when they are pressed', () => {
  const h = teamPage(); add(h, 'boss', 'x', 'waiting', { assignedBy: 'Dew', assignedDate: '2026-12-01' }); h.draw().c.MarcomWait.ask('boss', 'x'); const button = name => h.card('x').querySelectorAll('.tc-ask-name').find(b => h.text(b) === name), all = () => h.card('x').querySelectorAll('.tc-ask-name').map(h.text);
  assert.deepEqual(all(), ['Dew', 'The Director', 'O', 'Eye']); tell(h, ...passed); assert.deepEqual(all(), ['Dada', 'The Director', 'O', 'Dew'], 'an open question follows at once'); h.press(button('Dew')); assert.deepEqual(plain(h.writes.at(-1)[2]).waitWho, 'junior'); h.answer(); h.wait(2000); assert.equal(h.text(h.card('x').querySelector('.tc-wait-line b')), 'Waiting for Dew');
  h.c.MarcomWait.ask('boss', 'x'); assert.deepEqual(all(), ['Dew', 'Dada', 'The Director', 'O'], 'the last answer, then the one who gave the card'); assert.equal(button('Dew').getAttribute('aria-pressed'), 'true'); assert.equal(button('Dada').getAttribute('aria-pressed'), 'false'); h.press(button('Dada')); assert.equal(h.writes.at(-1)[2].waitWho, 'dew'); assert.equal(h.writes.at(-1)[2].waitSince, '2026-12-17', 'another wait');
  const does = h.card('x').querySelectorAll('.tc-ask-name'); assert.equal(new Set(does.map(b => b.getAttribute('onclick'))).size, does.length);
});

test('who has sent a request is offered as somebody from outside, also with the name of one of us', async () => {
  const sent = more => ({ requestId: 'r1', createdAt: stamp('2026-12-01'), ...more }), buttons = h => h.card('x', 'dew').querySelectorAll('.tc-ask-name'), mint = ['junior', 'Mint', true, at('2026-12-18')];
  const right = (h, said) => { assert.deepEqual([said.waitWho, said.waitFor], ['', 'Khun Eye (requester)']); tell(h, mint); assert.equal(h.text(h.draw().card('x', 'dew').querySelector('.tc-wait-line b')), 'Waiting for Khun Eye (requester)'); assert.deepEqual(plain(h.c.MarcomWait.forYou('junior')), [], 'nobody waits for our Eye'); };
  const card = sent({ dzType: 'Poster', dzRequestor: 'Khun Eye', assignedBy: 'Khun Eye (Admissions)', dzStatus: 'Brief Received' });
  const h = add(teamPage({ open: 'dew' }), 'dew', 'x', 'waiting', { ...card, waitFor: '', waitWho: '' }); h.draw().c.MarcomWait.ask('dew', 'x'); assert.deepEqual(buttons(h).map(h.text), ['Khun Eye (requester)', 'The Director', 'Boss', 'O', 'Eye']); h.press(buttons(h)[0]); await h.settle(); const said = h.writes.at(-1)[2]; h.answer(); h.wait(2000); right(h, said);
  /* Ours is the other button. */
  const ours = add(teamPage({ open: 'dew' }), 'dew', 'x', 'waiting', { ...card, waitFor: '', waitWho: '' }); ours.draw().c.MarcomWait.ask('dew', 'x'); ours.press(buttons(ours)[4]); await ours.settle(); assert.equal(ours.writes.at(-1)[2].waitWho, 'junior');
  for (const design of [true, false]) { const f = add(teamPage({ open: 'dew' }), 'dew', 'x', 'pending', design ? card : sent({ assignedBy: 'Khun Eye' })); f.c.openEdit('dew', 'x'); f.pick(design ? 'm-dz-status' : 'm-status', design ? 'Waiting for Brief' : 'waiting'); assert.deepEqual(names(f).map(f.text), ['Khun Eye (requester)', 'The Director', 'Boss', 'O', 'Eye']); f.press(names(f)[0]); assert.equal(f.field('m-wait').value, 'Khun Eye (requester)'); const { write } = await save(f); right(f, write); f.c.openEdit('dew', 'x'); assert.deepEqual(names(f).filter(b => b.getAttribute('aria-pressed') === 'true').map(f.text), ['Khun Eye (requester)']); }
  /* The others as before: with the office it is clear already, and nobody of us is called Miki. */
  for (const more of [{ assignedBy: 'Khun Eye (Admissions)' }, { dzRequestor: 'Khun Miki', assignedBy: 'Khun Miki (Admissions)' }]) { const o = add(teamPage({ open: 'dew' }), 'dew', 'x', 'waiting', sent(more)); o.draw().c.MarcomWait.ask('dew', 'x'); assert.equal(o.text(buttons(o)[0]), more.dzRequestor || more.assignedBy); o.press(buttons(o)[0]); await o.settle(); assert.equal(o.writes.at(-1)[2].waitWho, ''); }
  /* In the same way somebody outside who was typed by hand, and one of us who has left, when another one is called that now. Otherwise by the name alone. */
  const gone = ['dew', 'Dada', false, at('2026-12-10')], took = ['junior', 'Dew', true, at('2026-12-10', '13:00')], first = async (card, ...given) => { const h = add(tell(teamPage(), ...given), 'boss', 'x', 'waiting', { createdAt: stamp('2026-12-01'), ...card }); h.draw().c.MarcomWait.ask('boss', 'x'); const all = h.card('x').querySelectorAll('.tc-ask-name'), says = all.map(h.text); h.press(all[0]); await h.settle(); return [says, h.writes.at(-1)[2].waitWho, h.writes.at(-1)[2].waitFor]; };
  assert.deepEqual(await first({ assignedBy: 'Mai' }, ['o', 'Mai', true, at('2026-12-15')]), [['Mai (requester)', 'The Director', 'Dew', 'Mai', 'Eye'], '', 'Mai (requester)']); assert.deepEqual(await first({ assignedBy: 'Dew' }, gone, took), [['Dew (requester)', 'The Director', 'Dada', 'O', 'Dew'], '', 'Dew (requester)']); assert.deepEqual(await first({ assignedBy: 'Dew' }, gone), [['Dew', 'The Director', 'Dada', 'O', 'Eye'], '', 'Dew']);
  /* One who asked and is no guest is one of us, as ever. */
  const us = add(teamPage({ open: 'dew' }), 'dew', 'x', 'waiting', { assignedBy: 'Khun Eye', createdAt: stamp('2026-12-01') }); us.draw().c.MarcomWait.ask('dew', 'x'); assert.deepEqual(buttons(us).map(us.text), ['Eye', 'The Director', 'Boss', 'O']);
});

test('an answer that could not be saved still means the same one when it is tried again', async () => {
  const changed = [passed[0], ['junior', 'Dew', true, at('2026-12-10', '13:00')]], ask = h => { h.draw().c.MarcomWait.ask('boss', 'x'); return h.card('x').querySelectorAll('.tc-ask-name'); }, field = h => h.card('x').querySelector('.tc-ask input');
  const ways = { save: h => h.c.MarcomWait.save(h.card('x').querySelector('.tc-ask')), 'by going on': h => h.c.MarcomWait.ask('boss', 'y'), 'by the form': h => h.c.openEdit('boss', 'x'), 'by a tick': h => h.c.toggleTaskDone('boss', 'x') };
  for (const [name, way] of Object.entries(ways)) for (const typed of [false, true]) {
    const h = add(add(teamPage(), 'boss', 'x', 'waiting'), 'boss', 'y', 'waiting'); h.refuse = 'unavailable'; const buttons = ask(h); if (typed) { h.type(field(h), 'Dew'); h.c.MarcomWait.save(h.card('x').querySelector('.tc-ask')); } else h.press(buttons.find(b => h.text(b) === 'Dew')); await h.settle(); h.refuse = false; away(h); assert.equal(field(h).value, 'Dew', 'the answer stands there again');
    tell(h, ...changed); assert.equal(field(h).value, 'Dada', name + ': it shows who is meant'); way(h); await h.settle(); const said = h.writes.map(w => w[2]).filter(w => w.waitWho !== undefined).at(-1); assert.deepEqual([said.waitWho, said.waitFor], ['dew', 'Dada'], name + typed);
  }
  /* It can be refused after the change, too. */
  const late = add(teamPage(), 'boss', 'x', 'waiting'); late.refuse = 'unavailable'; late.press(ask(late).find(b => late.text(b) === 'Dew')); tell(late, ...changed); await late.settle(); late.refuse = false; assert.equal(field(late).value, 'Dada'); late.c.MarcomWait.save(late.card('x').querySelector('.tc-ask')); await late.settle(); assert.equal(late.writes.at(-1)[2].waitWho, 'dew');
  /* Somebody from outside stays so, when one of us is called that by then: the button, and what was typed. */
  const two = add(add(teamPage(), 'boss', 'x', 'waiting'), 'boss', 'y', 'waiting', waiting('', 'Mai')), mai = () => two.card('x').querySelectorAll('.tc-ask-name').filter(b => two.text(b) === 'Mai'); ask(two); tell(two, ['o', 'Mai', true, at('2026-12-17', '09:00')]); assert.deepEqual(mai().map(b => b.getAttribute('data-key')), ['', 'o']); two.press(mai()[0]); await two.settle(); assert.deepEqual([two.writes.at(-1)[2].waitWho, two.writes.at(-1)[2].waitFor], ['', 'Mai']);
  for (const [name, way] of Object.entries(ways)) { const out = add(add(teamPage(), 'boss', 'x', 'waiting'), 'boss', 'y', 'waiting'); ask(out); out.type(field(out), 'Mai'); tell(out, ['o', 'Mai', true, at('2026-12-17', '09:00')]); way(out); const shown = out.field('m-wait').value; await out.settle(); const said = out.writes.map(w => w[2]).filter(w => w.waitWho !== undefined).at(-1); assert.deepEqual([said.waitWho, said.waitFor], ['', 'Mai'], name); if (name !== 'by the form') continue; assert.equal(shown, 'Mai'); assert.equal(plain(out.c.MarcomWait.inForm()).key, '', 'nobody of ours in the form either'); }
  /* An approval was asked for meanwhile: the note says who was typed there, by the name of now. */
  const note = add(teamPage(), 'boss', 'x', 'waiting'); ask(note); note.type(field(note), 'Dew'); tell(note, ...changed); note.change('x', { approval: { state: 'asked', by: 'boss', of: 'director', at: at('2026-12-17', '09:30'), on: '2026-12-17', round: 1 }, waitFor: 'The Director', waitWho: 'director', waitSince: '2026-12-17' }); note.c.toggleTaskDone('boss', 'x'); await note.settle(); assert.match(note.toasts.map(t => t.text).join(), /“Dada” was not saved/); assert.ok(note.writes.every(w => w[2].waitWho === undefined));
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
  /* One of us who was typed there, and is called otherwise since, was typed all the same. */
  const d = drafts(tell(teamPage(), ...passed)); add(d, 'boss', 'x', 'waiting', waiting('dew', 'Dada')); d.c.openEdit('boss', 'x'); d.type(d.field('m-wait'), 'Dew'); away(d); tell(d, ...passed, ['junior', 'Daisy', true, at('2026-12-17', '09:00')]); assert.equal(d.field('m-wait').value, 'Daisy'); assert.deepEqual(byHand(d), { 'm-wait': 'Daisy', wait: { key: 'junior', name: '' }, 'm-wait-since': '2026-12-17' });
});

test('a name that is being typed is left alone when the names change, and means the same person', async () => {
  const h = teamPage(); add(h, 'boss', 'x', 'waiting', waiting('', 'The printer')); h.c.openEdit('boss', 'x'); h.type(h.field('m-assignedby'), 'Dew'); h.type(h.field('m-wait'), 'Dew'); tell(h, ...passed); assert.deepEqual([h.field('m-assignedby').value, h.field('m-wait').value], ['Dada', 'Dew']); h.field('m-assignedby').focus(); const { write } = await save(h); assert.deepEqual([write.waitWho, write.waitFor, write.meant.assignedBy.who], ['dew', 'Dada', 'dew']);
  /* Also when it is written better after that. */
  for (const write of ['Khun Dew', null]) { const f = add(teamPage(), 'boss', 'x', 'waiting', waiting('dew', 'Dew')); f.c.openEdit('boss', 'x'); const field = f.field('m-wait'); field.focus(); tell(f, ...passed); assert.equal(field.value, 'Dew'); if (write) f.type(field, write); else typeBefore(f, field, 'Khun '); assert.equal(f.field('m-wait-since').value, '2026-12-08'); const { write: w } = await save(f); assert.deepEqual([w.waitWho, w.waitFor, w.waitSince], ['dew', 'Dada', '2026-12-08']); }
  /* The question on a card: who was typed there is waited for. */
  const q = teamPage(); add(q, 'boss', 'x', 'waiting'); q.draw(); for (const [typed, who, name] of [['Dew', 'dew', 'Dada'], ['Eye', 'junior', 'Dew'], ['Khun Miki', '', 'Khun Miki']]) {
    q.doc(TEAM, { names: standard.names, before: { dew: [], junior: [] } }, 'merge'); q.c.MarcomWait.ask('boss', 'x'); q.type(q.card('x').querySelector('.tc-ask input'), typed); tell(q, ...passed); q.c.MarcomWait.save(q.card('x').querySelector('.tc-ask')); await q.settle(); const said = q.writes.at(-1)[2]; assert.deepEqual([said.waitWho, said.waitFor], [who, name], typed); q.answer(); q.wait(2000);
  }
});

test('one of us who is called like the one outside who was waited for is another wait, from today', async () => {
  const world = () => add(tell(teamPage(), ['o', 'Mai', true, at('2026-12-15')]), 'boss', 'x', 'waiting', waiting('', 'Mai', { waitSince: '2026-12-01' })), h = world(), key = (all, who) => all.find(b => b.getAttribute('data-key') === who); h.draw().c.MarcomWait.ask('boss', 'x'); const on = () => h.card('x').querySelectorAll('.tc-ask-name');
  const button = key(on(), 'o'); assert.deepEqual([h.text(button), button.getAttribute('aria-pressed')], ['Mai', 'false'], 'it is another one who is waited for'); h.press(button); await h.settle(); const said = h.writes.at(-1)[2]; assert.deepEqual([said.waitWho, said.waitFor, said.waitSince], ['o', 'Mai', '2026-12-17']);
  const f = world(), day = () => f.field('m-wait-since').value, press = () => f.press(key(names(f), 'o')); f.c.openEdit('boss', 'x'); assert.equal(day(), '2026-12-01'); press(); assert.deepEqual([f.field('m-wait').value, day()], ['Mai', '2026-12-17']); press(); assert.deepEqual([f.field('m-wait').value, day()], ['', '2026-12-01'], 'let go, the old one has its day back'); press(); const { write } = await save(f); assert.deepEqual([write.waitWho, write.waitSince], ['o', '2026-12-17']);
  /* Nobody has chosen anybody: the one outside is waited for as before. */
  const calm = world(); calm.c.openEdit('boss', 'x'); calm.type(calm.field('m-notes'), 'A note'); const { write: same } = await save(calm); assert.deepEqual([same.waitWho, same.waitFor, same.waitSince], ['', 'Mai', '2026-12-01']);
});

test('who is waited for stays the same one when only the spelling is put right in the form', async () => {
  const mai = ['o', 'Mai', true, at('2026-12-15')], anns = [['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6]], ends = async (wait, given, type, more = h => h) => { const h = more(add(tell(teamPage({ role: 'media', open: 'o' }), ...given), 'o', 'x', 'waiting', wait)); h.c.openEdit('o', 'x'); type(h, h.field('m-wait')); const { write } = await save(h); assert.equal(write.waitSince, same ? '2026-12-08' : '2026-12-17'); return [write.waitWho, write.waitFor]; }; let same = true;
  const eye = waiting('', 'Khun Eye (requester)'), cut = (h, field) => rub(h, field, ' (requester)'.length), front = (h, field) => typeBefore(h, field, 'Khun '), note = (h, field) => { typeOn(h, field, ' (film)'); rub(h, field, 7); };
  for (const [wait, given, type, now, other] of [[waiting('', 'mai'), [mai], (h, field) => typeAt(h, field, 'M', 0, 1), ['', 'Mai']], [waiting('', 'Mai'), [mai], (h, field) => over(h, field, 'Khun ', 0), ['', 'Khun Mai']], [waiting('', 'Mai'), [mai], front, ['', 'Khun Mai']], [waiting('', 'Mai'), [mai], note, ['', 'Mai']], [waiting('dew', 'Ann'), anns, (h, field) => over(h, field, 'Khun ', 0), ['dew', 'Ann']], [waiting('dew', 'Ann'), anns, front, ['dew', 'Ann']], [waiting('dew', 'Ann'), anns, note, ['dew', 'Ann']], [eye, [], cut, ['', 'Khun Eye'], true], [waiting('junior', 'Eye'), [], (h, field) => typeOn(h, field, ' (Events)'), ['', 'Eye (Events)'], true]]) same = !other, assert.deepEqual(await ends(wait, given, type), now, JSON.stringify(wait));
  /* The name has changed while the form stood open, and then it is written better: one of two who are called that. */
  const f = add(tell(teamPage(), anns[0]), 'boss', 'x', 'waiting', waiting('dew', 'Dew')); f.c.openEdit('boss', 'x'); tell(f, ...anns); assert.equal(f.field('m-wait').value, 'Ann'); front(f, f.field('m-wait')); assert.equal(plain(f.c.MarcomWait.inForm()).key, 'dew');
  same = false; /* Typed anew it is one of us as anywhere else, also when a note was begun behind the name and taken off again. */
  for (const wait of [waiting('', 'Mai'), waiting('', 'The printer')]) assert.deepEqual(await ends(wait, [mai], (h, field) => anew(h, field, 'Mai')), ['o', 'Mai']); assert.deepEqual(await ends(waiting('', 'The printer'), [], (h, field) => { anew(h, field, 'Eye ('); rub(h, field, 2); }), ['junior', 'Eye']);
  /* Also one who comes out of a draft, and one that was chosen with a button. */
  const draft = drafts(tell(teamPage(), mai)); draft.c.openAdd('boss'); draft.c.MarcomDraft.restore({ who: 'boss', savedAt: at('2026-12-16'), fields: { 'm-topic': 'Film', 'm-status': 'waiting', 'm-wait': 'mai' }, wait: { key: '', name: 'mai' } }); typeAt(draft, draft.field('m-wait'), 'M', 0, 1); assert.equal(plain(draft.c.MarcomWait.inForm()).key, '');
  const sent = add(teamPage({ open: 'dew' }), 'dew', 'x', 'pending', { requestId: 'r1', assignedBy: 'Khun Eye', createdAt: stamp('2026-12-01') }); sent.c.openEdit('dew', 'x'); sent.pick('m-status', 'waiting'); sent.press(names(sent)[0]); cut(sent, sent.field('m-wait')); assert.deepEqual(plain(sent.c.MarcomWait.inForm()), { key: '', name: 'Khun Eye' });
});

test('two people with one name, which Settings allow after a question, are still two', async () => {
  const h = tell(teamPage({ role: 'media', open: 'o' }), ['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6]); add(h, 'o', 'x', 'waiting', waiting('dew', 'Ann')); h.draw(); const keys = all => all.map(b => b.getAttribute('data-key')), on = all => keys(all.filter(b => b.getAttribute('aria-pressed') === 'true')), asked = () => h.card('x', 'o').querySelectorAll('.tc-ask-name'), { c } = h;
  c.MarcomWait.ask('o', 'x'); assert.deepEqual(keys(asked()), ['dew', 'boss', 'director', 'junior'], 'the one who is asked comes first'); assert.deepEqual(asked().map(h.text), ['Ann', 'Ann', 'The Director', 'Eye']); assert.deepEqual(on(asked()), ['dew']);
  /* Who gave the card comes before the other one of that name, on the card and in the form. */
  const gave = tell(teamPage({ role: 'media', open: 'o' }), ['boss', 'Ann', true, 5], ['dew', 'Ann', true, 6]); add(gave, 'o', 'x', 'waiting', { assignedBy: 'Ann', meant: { assignedBy: { who: 'dew', at: 7 } } }); gave.draw().c.MarcomWait.ask('o', 'x'); assert.deepEqual(keys(gave.card('x', 'o').querySelectorAll('.tc-ask-name')), ['dew', 'director', 'boss', 'junior']); gave.c.openEdit('o', 'x'); assert.deepEqual(keys(names(gave)), ['dew', 'director', 'boss', 'junior']);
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
  const back = teamPage().open().put('names', 'junior', 'Mint'); back.press(back.field('set-same-junior')); await back.save(); back.answer(); await back.undo(); back.answer(); assert.deepEqual(back.docs[TEAM].before.junior.map(b => [b.name, b.same]), [['Eye', true], ['Mint', true]]); assert.deepEqual(back.names(), ['Boss', 'Dew', 'O', 'Eye']);
  /* Both have the same name for Eye, but not the same answer. */
  for (const [pressed, there, said] of [['set-new-junior', true, 'the same person'], ['set-same-junior', false, 'somebody new']]) { const o = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); o.press(o.field(pressed)); o.docs[TEAM] = mint(there); await o.save(); assert.equal(o.writes.length, 0); assert.equal(o.says(), 'Eye has been changed to Mint (' + said + ') in the meantime, on another computer. Please look at it once more.'); await o.save(); assert.deepEqual(o.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }], 'the answer there stays'); }
  /* The name is there again, and yet it has been another one in between. */
  const four = teamPage().open().put('names', 'junior', 'Mint'); four.press(four.field('set-new-junior')); await four.save(); four.answer(); const first = four.docs[TEAM].before.junior[0], more = [first, { name: 'Mint', until: first.until + 5, same: true }, { name: 'Nan', until: first.until + 9, same: true }]; four.doc(TEAM, { before: { junior: more } }, 'merge'); await four.undo(); assert.equal(four.writes.length, 0); assert.match(four.toasts.at(-1).text, /^Somebody has changed them .* nothing was put back\.$/); assert.deepEqual(four.docs[TEAM].before.junior, more);
});

test('while it is being saved nothing can be changed there; afterwards it can, also when it was refused', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-new-junior')); const { db } = h.c, run = db.runTransaction; let go;
  db.runTransaction = fn => new Promise((yes, no) => { go = allowed => { if (allowed) run(fn).then(yes, no); else no(Object.assign(new Error('no'), { code: 'unavailable' })); return h.settle(); }; });
  const locked = () => people.flatMap(w => [...['names', 'positions'].map(part => h.field('set-' + part + '-' + w).readOnly), ...['same', 'new'].map(which => h.field('set-' + which + '-' + w).disabled)]), all = on => Array(16).fill(on);
  assert.deepEqual(locked(), all(false)); await h.close(); assert.deepEqual(locked(), all(true)); assert.equal(h.text(h.field('set-team-save')), 'Saving...'); h.c.closeSettings(); h.open(); assert.deepEqual(locked(), all(true), 'also when the window is opened anew'); assert.equal(h.text(h.field('set-team-save')), 'Saving...');
  await go(false); assert.deepEqual(locked(), all(false)); assert.match(h.toasts.at(-1).text, /^Could not save the names and positions/); h.toasts.at(-1).action(); await h.settle(); assert.deepEqual(locked(), all(true)); await go(true); assert.deepEqual(locked(), all(false)); h.answer(); assert.deepEqual([h.names()[3], h.positions()[1]], ['Mint', 'Art Director']); assert.deepEqual([h.value('names', 'junior'), h.value('positions', 'dew'), h.asks('junior')], ['Mint', 'Art Director', '']);
});

test('the same name with another answer to "Who is it?" is said, also when it is heard of before the save', async () => {
  const there = same => ({ names: { junior: 'Mint' }, before: { junior: [{ name: 'Eye', until: 7, same }] } });
  for (const [pressed, same, said] of [['new', true, 'the same person'], ['same', false, 'somebody new']]) {
    const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-' + pressed + '-junior')); h.doc(TEAM, there(same), 'merge'); assert.equal(h.asks('junior'), 'Mint was Eye until now. Who is it?'); assert.equal(h.chosen('junior'), pressed); await h.save();
    assert.equal(h.writes.length, 0); assert.equal(h.says(), 'Eye has been changed to Mint (' + said + ') in the meantime, on another computer. Please look at it once more.'); assert.equal(h.asks('junior'), ''); await h.save(); assert.deepEqual(h.writes.map(w => w[2]), [{ 'positions.dew': 'Art Director' }], 'the answer there stays');
    /* The same answer, or none yet: there is nothing to say. */
    for (const mine of [same ? 'same' : 'new', '']) { const o = teamPage().open().put('names', 'junior', 'Mint'); if (mine) o.press(o.field('set-' + mine + '-junior')); o.doc(TEAM, there(same), 'merge'); assert.equal(o.asks('junior'), ''); await o.save(); assert.equal(o.says(), 'Nothing has been changed.'); }
  }
  /* It is the same name also when it is written in capitals there. */
  const big = teamPage().open().put('names', 'junior', 'Mint'); big.press(big.field('set-new-junior')); big.doc(TEAM, { names: { junior: 'MINT' }, before: { junior: [{ name: 'Eye', until: 7, same: true }] } }, 'merge'); assert.equal(big.asks('junior'), 'Mint was Eye until now. Who is it?'); assert.equal(big.chosen('junior'), 'new'); await big.save(); assert.equal(big.writes.length, 0);
  assert.equal(big.says(), 'Eye has been changed to MINT (the same person) in the meantime, on another computer. Please look at it once more.'); await big.save(); big.answer(); assert.deepEqual(big.docs[TEAM].before.junior.map(b => [b.name, b.same]), [['Eye', true], ['MINT', true]]); assert.equal(big.docs[TEAM].names.junior, 'Mint');
  /* Nor is another spelling written over the one there without a word, when the answers are the same; and a second press does it. */
  for (const same of [true, false]) { const two = teamPage().open().put('names', 'junior', 'MINT'); two.press(two.field('set-' + (same ? 'same' : 'new') + '-junior')); two.doc(TEAM, there(same), 'merge'); await two.save(); assert.equal(two.writes.length, 0); assert.equal(two.says(), 'Eye has been changed to Mint (' + (same ? 'the same person' : 'somebody new') + ') in the meantime, on another computer. Please look at it once more.'); await two.save(); two.answer(); assert.equal(two.docs[TEAM].names.junior, 'MINT'); assert.deepEqual(two.docs[TEAM].before.junior.map(b => [b.name, b.same]), [['Eye', same], ['Mint', true]]); }
  /* Where nothing was typed, the field goes along: with the name, and with another spelling of it. Of a position nothing is said but what it is. */
  const calm = teamPage().open().put('positions', 'dew', 'ART DIRECTOR'); calm.doc(TEAM, { names: { junior: 'EYE' }, positions: { dew: 'Art Director' }, before: { dew: [{ name: 'Di', until: 7, same: false }], junior: [{ name: 'Eye', until: 7, same: true }] } }, 'merge'); assert.equal(calm.value('names', 'junior'), 'EYE'); await calm.save(); assert.equal(calm.writes.length, 0);
  assert.equal(calm.says(), 'Graphic Designer has been changed to Art Director in the meantime, on another computer. Please look at it once more.'); await calm.save(); assert.deepEqual(calm.writes.map(w => w[2]), [{ 'positions.dew': 'ART DIRECTOR' }]);
  /* Another name altogether there: the question here is a new one. */
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-same-junior')); h.doc(TEAM, { names: { junior: 'Minty' }, before: { junior: [{ name: 'Eye', until: 7, same: false }] } }, 'merge'); assert.equal(h.asks('junior'), 'Mint was Minty until now. Who is it?'); assert.equal(h.chosen('junior'), '');
});

test('what another computer saves while something is being typed is said before it is written over', async () => {
  const there = same => ({ names: { junior: 'Mint' }, before: { junior: [{ name: 'Eye', until: 7, same }] } }), box = (h, part, who) => h.field('set-' + part + '-' + who), words = (from, to) => from + ' has been changed to ' + to + ' in the meantime, on another computer. Please look at it once more.';
  for (const same of [true, false]) {
    const h = teamPage().open(); h.type(box(h, 'names', 'junior'), 'MIN'); h.doc(TEAM, there(same), 'merge'); assert.equal(h.value('names', 'junior'), 'MIN', 'not under the fingers'); h.type(box(h, 'names', 'junior'), 'MINT'); await h.leave('names', 'junior').save();
    assert.equal(h.writes.length, 0); assert.equal(h.says(), words('Eye', 'Mint (' + (same ? 'the same person' : 'somebody new') + ')')); assert.equal(h.value('names', 'junior'), 'MINT'); assert.equal(h.asks('junior'), ''); await h.save(); h.answer(); assert.equal(h.docs[TEAM].names.junior, 'MINT'); assert.deepEqual(h.docs[TEAM].before.junior.map(b => [b.name, b.same]), [['Eye', same], ['Mint', true]]);
  }
  /* A position in the same way, whatever it has become in the end. */
  for (const last of ['Art Lead', 'Graphic Designer']) { const h = teamPage().open(); h.type(box(h, 'positions', 'dew'), 'Art'); h.doc(TEAM, { positions: { dew: 'Art Director' } }, 'merge'); h.type(box(h, 'positions', 'dew'), last); await h.leave('positions', 'dew').save(); assert.equal(h.writes.length, 0); assert.equal(h.says(), words('Graphic Designer', 'Art Director')); }
  /* Typed to the end it is the same as there: nothing is asked, said or written. Changed twice there: from the first one to the last one. Changed back there: nothing has happened. */
  const calm = teamPage().open(); calm.type(box(calm, 'names', 'junior'), 'Min'); calm.type(box(calm, 'positions', 'dew'), 'Art'); calm.doc(TEAM, { ...there(true), positions: { dew: 'Art Director' } }, 'merge'); calm.put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); assert.equal(calm.asks('junior'), ''); await calm.save(); assert.equal(calm.says(), 'Nothing has been changed.'); calm.put('positions', 'dew', 'Art Lead'); await calm.save(); assert.deepEqual(calm.writes.map(w => w[2]), [{ 'positions.dew': 'Art Lead' }], 'and nothing of it is left over');
  const after = teamPage().open(); after.type(box(after, 'names', 'junior'), 'Min'); after.doc(TEAM, there(true), 'merge'); await after.put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Lead').save(); assert.equal(after.writes.length, 1); after.answer(); await after.put('names', 'junior', 'MINT').save(); after.answer(); assert.equal(after.docs[TEAM].names.junior, 'MINT', 'nor after a save');
  const twice = teamPage().open(); twice.type(box(twice, 'positions', 'dew'), 'Art'); for (const dew of ['Designer', 'Art Director']) twice.doc(TEAM, { positions: { dew } }, 'merge'); twice.put('positions', 'dew', 'Art Lead'); await twice.save(); assert.equal(twice.says(), words('Graphic Designer', 'Art Director'));
  const back = teamPage().open(); back.type(box(back, 'positions', 'dew'), 'Art'); for (const dew of ['Designer', 'Graphic Designer']) back.doc(TEAM, { positions: { dew } }, 'merge'); back.put('positions', 'dew', 'Art Lead'); await back.save(); assert.deepEqual(back.writes.map(w => w[2]), [{ 'positions.dew': 'Art Lead' }]);
  /* Another name than the one there: the question has it, and an answer that was given about the earlier one is asked for again. */
  const other = teamPage().open().put('names', 'junior', 'Mia'); other.press(other.field('set-new-junior')); other.type(box(other, 'names', 'junior'), 'Mi'); other.doc(TEAM, there(true), 'merge'); other.type(box(other, 'names', 'junior'), 'Mia'); await other.leave('names', 'junior').save(); assert.equal(other.writes.length, 0); assert.deepEqual([other.says(), other.asks('junior'), other.chosen('junior')], ['Please choose who Mia is.', 'Mia was Mint until now. Who is it?', '']);
});

test('opened again before the answer is here, the fields show what has been saved then', async () => {
  const h = teamPage().open().put('names', 'junior', 'Mint'); h.press(h.field('set-new-junior')); h.refuse = 'unavailable'; await h.save(); const again = h.toasts.at(-1); h.c.closeSettings(); h.open(); assert.equal(h.value('names', 'junior'), 'Eye'); h.refuse = false; again.action(); await h.settle(); assert.equal(h.value('names', 'junior'), 'Mint', 'not Eye: that would be a change'); assert.equal(h.asks('junior'), ''); h.answer(); await h.save(); assert.equal(h.says(), 'Nothing has been changed.');
});

test('"Try again" saves what stands in the form by then; without the form, what was to be saved', async () => {
  const failed = async (which = 'same') => { const h = teamPage().open().put('names', 'junior', 'Mint').put('positions', 'dew', 'Art Director'); h.press(h.field('set-' + which + '-junior')); h.refuse = 'unavailable'; await h.save(); h.refuse = false; return Object.assign(h, { again: async () => { h.toasts.at(-1).action(); await h.settle(); h.answer(); return [h.names()[3], (h.docs[TEAM].before || {}).junior?.at(-1).same, h.positions()[1]]; } }); };
  assert.deepEqual(await (await failed()).again(), ['Mint', true, 'Art Director'], 'nothing else is there');
  const other = await failed(); other.press(other.field('set-new-junior')); assert.deepEqual(await other.again(), ['Mint', false, 'Art Director'], 'the answer was corrected'); assert.equal(other.asks('junior'), '');
  const name = await failed(); name.put('names', 'junior', 'Minty').press(name.field('set-new-junior')); assert.deepEqual(await name.again(), ['Minty', false, 'Art Director'], 'and the name');
  const none = await failed(); none.put('names', 'junior', 'Eye').put('positions', 'dew', 'Graphic Designer'); assert.deepEqual(await none.again(), ['Eye', undefined, standard.positions.dew]); assert.equal(none.writes.length, 0); assert.equal(none.says(), 'Nothing has been changed.');
  const spelt = await failed('new'); spelt.put('names', 'junior', 'Mintt'); assert.equal(spelt.chosen('junior'), 'new', 'the answer stands there for the name as it is corrected'); assert.deepEqual(await spelt.again(), ['Mintt', false, 'Art Director']);
  const open = await failed(); open.put('names', 'junior', 'Eye').put('names', 'junior', 'Mia'); assert.deepEqual(await open.again(), ['Eye', undefined, standard.positions.dew]); assert.equal(open.says(), 'Please choose who Mia is.', 'without an answer it is asked');
  /* Closed, or opened anew with nothing typed: as it was. Opened anew and something typed: that, and the rest as it was. */
  const shut = await failed(); shut.c.closeSettings(); assert.deepEqual(await shut.again(), ['Mint', true, 'Art Director']); const left = await failed(); left.put('names', 'o', 'Oat').c.closeSettings(); assert.deepEqual(await left.again(), ['Mint', true, 'Art Director'], 'what was typed since, and left behind, is not asked about'); assert.equal(left.names()[2], 'O'); const anew = await failed(); anew.c.closeSettings(); anew.open(); assert.deepEqual(await anew.again(), ['Mint', true, 'Art Director']);
  const typed = await failed(); typed.c.closeSettings(); typed.open().put('names', 'junior', 'Mia').press(typed.field('set-new-junior')); assert.deepEqual(await typed.again(), ['Mia', false, 'Art Director']);
  const more = await failed(); more.c.closeSettings(); more.open().put('positions', 'o', 'Filmmaker'); assert.deepEqual(await more.again(), ['Mint', true, 'Art Director']); assert.equal(more.positions()[2], 'Filmmaker', 'what was typed there since goes along');
  const asked = await failed(); asked.c.closeSettings(); asked.open().put('names', 'junior', 'Mint'); await asked.again(); assert.equal(asked.writes.length, 0); assert.equal(asked.says(), 'Please choose who Mint is.', 'typed there again, it is asked again');
  /* Opened anew after another computer has been first: nothing is written over what the form shows now without a word. */
  const over = await failed(); over.c.closeSettings(); over.doc(TEAM, { names: { junior: 'Nan' }, before: { junior: [{ name: 'Eye', until: 7, same: false }] } }, 'merge'); over.open(); assert.equal(over.value('names', 'junior'), 'Nan'); await over.again(); assert.equal(over.writes.length, 0); assert.equal(over.says(), 'Eye has been changed to Nan in the meantime, on another computer. Please look at it once more.');
  assert.deepEqual([over.value('names', 'junior'), over.asks('junior'), over.chosen('junior')], ['Mint', 'Mint was Nan until now. Who is it?', '']);
  /* Another computer has been first, and the form is closed: that is said where it can be read. */
  for (const closed of [true, false]) { const late = await failed(), toasts = late.toasts.length; if (closed) late.c.closeSettings(); late.docs[TEAM] = { names: { ...standard.names, junior: 'Nan' }, positions: standard.positions }; await late.again(); assert.equal(late.writes.length, 0); const words = 'Eye has been changed to Nan in the meantime, on another computer. Please look at it once more.'; assert.equal(closed ? late.toasts.at(-1).text : late.says(), words); assert.equal(late.toasts.length, toasts + closed); }
});

/* ---- The Director's requests ---- */
const asks = (action, value, more) => { const { label } = ACTIONS.find(a => a.id === action); return { action, actionLabel: label, value, sentence: (label + ' ' + value).trim(), createdAtIso: '2026-12-01T05:00:00.000Z', ...more }; };
test('a request shows who is meant by the right name: in the app and on the page of the Director', async () => {
  const h = tell(teamPage(), ...passed), { c } = h; Object.assign(c, { esc: c.escHtml, whyNot: () => ' (too late)' }); vm.runInContext(between('  function requestText(n){', '  /* Where its card is now') + 'this.requestText=requestText;', c);
  const list = [[asks('assign', 'Dew'), 'Please assign this task to Dada'], [asks('assign', 'Khun Dew'), 'Please assign this task to Khun Dada'], [asks('assign', 'Dew, Eye'), 'Please assign this task to Dada, Dew'], [asks('update', 'Khun Dew and Khun Eye'), 'Please give an update to Khun Dada and Khun Dew'], [asks('update', 'Eye'), 'Please give an update to Dew'], [asks('update', 'Dew', { createdAtIso: '2026-12-11T05:00:00.000Z' }), 'Please give an update to Dew'], [asks('assign', 'the Admissions team'), 'Please assign this task to the Admissions team'],
    [asks('assign', 'Dew', { sentence: 'Please ask Dew' }), 'Please ask Dew'], [asks('hold', ''), 'Please hold this task'], [{ sentence: 'Old one' }, 'Old one'], [{ actionLabel: 'Older' }, 'Older'], [{}, 'Request']];
  for (const [n, says] of list) assert.equal(c.requestText(n), says); assert.equal(c.requestText(asks('deadline', '2026-12-20')), 'Needs to be done by 20 Dec'); assert.equal(c.requestText({ ...asks('approve', ''), question: 'q' }), ACTIONS.find(a => a.id === 'approve').label + ' (too late)');
  const page = await directorPage({ junior_tasks: [asking({ __id: 'e', topic: 'Invitation' }, { by: 'junior', on: '2026-12-09' })] }, { team: team(...passed), notes: list.slice(0, 8).map(([n], i) => ({ __id: 'n' + i, status: 'new', taskKey: 'junior_tasks/e', owners: ['junior'], from: 'Khun Miki', note: 'Dew knows', ...n })) });
  const body = JSON.stringify(dataOf(page.body).find(t => t.topic === 'Invitation')); for (const [, says] of list.slice(0, 8)) assert.ok(body.includes(says), says); assert.ok(!body.includes('to Eye') && body.includes('Dew knows'), 'what was written by hand stays');
});

test('its copy in Team Chat goes along, with those it is for; nothing else in it is touched', async () => {
  const copy = async (action, value, note, saved = standard, topic = 'Film') => (await sendBoardAction({ collections: { event_tasks: [{ __id: 'a', topic, status: 'pending', assignees: ['boss', 'junior'] }] }, team: saved, body: { coll: 'event_tasks', docId: 'a', action, value, from: 'Eye', note } })).written.chat_messages[0];
  const h = teamPage(), { c, document } = h; c.firebase.firestore = Object.assign(() => null, c.firebase.firestore); document.body.appendChild(document.createElement('div')).innerHTML = '<div id="tc-messages"></div><div id="tc-presence"></div>';
  vm.runInContext('(function(){var msgs=[],open=true,seen=0,loaded=true,ref=null,unsub=null;' + between('  function driveViewUrl(u){', '  function boot(){ build(); watch();') + 'window.chat=function(list){msgs=list;presence={};render();};})();', c);
  const says = (m, more) => { c.chat([{ id: 'm', ...m, createdAt: stamp('2026-12-01'), ...more }]); return h.text(document.querySelector('.tc-bubble')); };
  const two = await copy('assign', 'Dew & Eye', ''), sent = [await copy('assign', 'Khun Dew', 'For the fair (for Eye, if possible)'), await copy('update', 'Eye', ''), await copy('comment', '', 'Ask Dew')]; for (const m of sent) assert.equal(says(m), m.text, 'nothing has changed yet'); tell(h, ...passed); assert.equal(says(two), 'Eye asked on the Team Board: Film - Please assign this task to Dada & Dew (for Boss, Dew)');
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

test('a new task in the list of what happened lately says for whom it is, and nothing of who made it: nobody knows that. It goes with the place', () => {
  const h = tell(teamPage(), ...passed, ['o', '<i>Oat</i>', false, at('2026-12-14')]), { c, document } = h, box = document.body.appendChild(document.createElement('div')); box.id = 'ov-activity'; const made = { topic: '<b>Film</b>', createdAt: stamp('2026-12-16'), lastEditedByName: 'Boss', createdBy: 'boss@example.test' };
  Object.assign(c, { esc: c.escHtml, MORDER: people, ovActAll: true, tsToDate: t => t && t.toDate(), topicOf: t => t.topic, tasksAnswered: () => true, tasksRefused: () => false, lOf: () => [], eOf: w => w === 'boss' ? [{ name: 'Fair', lastEditedByName: 'Eye', createdAt: stamp('2026-12-07') }] : [], tOf: w => w === 'junior' ? [made] : w === 'o' ? [{ ...made, topic: 'New', createdAt: stamp('2026-12-15', '09:00') }, { ...made, topic: 'Old', createdAt: stamp('2026-12-13') }] : w === 'dew' ? [{ ...made, topic: 'Shared', __src: 'event', assignees: ['dew', 'junior'], createdAt: stamp('2026-12-15') }] : [] });
  vm.runInContext(between('  function renderActivity(){', '  /* ---------- watermark deletion queue') + 'renderActivity();', c); assert.deepEqual(document.querySelectorAll('.ov-act-txt').map(h.text), ['New task for Dew: "<b>Film</b>"', 'New task for Dada, Dew: "Shared"', 'New task for <i>Oat</i>: "New"', 'New task for <i>Oat</i>: "Old"', 'New event "Fair"']); assert.deepEqual(document.querySelectorAll('.ov-act-txt')[1].querySelectorAll('b').map(h.text), ['Dada', 'Dew']);
});

test('the public form names the team, not a person: whoever fills it in has never heard of our names', () => {
  const part = between('    var sent=(rcLang()===\'th\')', '    root.innerHTML=brandHTML()'), says = lang => vm.runInNewContext(part + 'sent', { rcLang: () => lang, esc: s => s, LT: s => s, T: { short: 'design', ws: 'dew' }, d: { eventName: 'Fair' } });
  assert.equal(says('en'), 'Your design request for <b>Fair</b> has been sent to the MARCOM team.'); assert.match(says('th'), /ถูกส่งถึงทีมเรียบร้อยแล้ว$/); assert.doesNotMatch(between("    rcView='success';", "      +'<div class=\"rc-card rc-success\">'"), /nmW|memberName/);
});

test('when old event cards are moved over, who is meant by a name counts as little as the last edit', () => {
  assert.match(html, /var APPS=\[[^\]]*'meant'\];/);
});
