/* Step 166: what was written earlier shows the right name for its day: the later one as long as it is the same person, its
   own once somebody new has come. And the Director's page takes names and positions from Team Settings as well. The app's
   own code runs here on small pages (team-page.mjs, director-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import vm from 'node:vm';
import { between, html, people, plain } from './board-page.mjs';
import { asking, lines } from './director-app.mjs';
import { dataOf, directorPage, draw } from './director-page.mjs';
import { earlierNames } from './earlier-names.mjs';
import { sendBoardAction } from './team-board-fixture.mjs';
import { TEAM, standard, teamPage } from './team-page.mjs';

const { teamFrom, initialOf } = createRequire(import.meta.url)('../netlify/functions/lib/team.js');
const at = (day, time = '12:00') => Date.parse(day + 'T' + time + ':00'), stamp = (day, time) => ({ toDate: () => new Date(at(day, time)) });
/* On 10 December, at noon, Eye got the name Mint and Boss the name Ann: the same people, or somebody new. */
const since = (same, day = '2026-12-10') => ({ names: { ...standard.names, junior: 'Mint', boss: 'Ann' }, positions: standard.positions, before: { junior: [{ name: 'Eye', until: at(day), same }], boss: [{ name: 'Boss', until: at(day), same }] } });
/* A card on somebody's own board (on this page h.put fills in a name). */
const add = (h, who, id, status, more) => { h.own[who].push({ id, topic: 'Task ' + id, status, ...more }); return h; };
const odd = 'M\'Neil "Q" <b>&</b>', near = text => text.replace(/\u00a0/g, ' ');
const own = (saved, more) => vm.runInNewContext(earlierNames + ';({nameAt,nameWritten,giverOf})', { MEMBER_ORDER: people, memberBefore: saved.before, memberName: teamFrom(saved).nameOf, ...more });

/* ---- The rule, in the app and on the server ---- */
test('a day gives the name of that day, a written name says itself who it was; app and server answer alike', () => {
  /* Eye went, Mint came, was called Minty later and went, and Ploy is there now. Dew was called Dewi for a while. */
  const saved = { names: { ...standard.names, junior: 'Ploy' }, before: { dew: [{ name: 'Dew', until: at('2026-02-01'), same: true }, { name: 'Dewi', until: at('2026-05-01'), same: true }],
    junior: [{ name: 'Eye', until: at('2026-03-10'), same: false }, { name: 'Mint', until: at('2026-06-10'), same: true }, { name: 'Minty', until: at('2026-09-10'), same: false }] } };
  const both = [own(saved), teamFrom(saved)], days = { '2026-01-01': 'Eye', '2026-03-09': 'Eye', '2026-03-10': 'Minty', '2026-06-09': 'Minty', '2026-06-10': 'Minty', '2026-09-09': 'Minty', '2026-09-10': 'Ploy', '2026-12-17': 'Ploy' };
  for (const t of both) {
    for (const [day, name] of Object.entries(days)) assert.equal(t.nameAt('junior', day), name, day + ', and on the day of a change it is the new one');
    for (const nothing of ['', undefined, null]) assert.equal(t.nameAt('junior', nothing), 'Ploy'); for (const day of Object.keys(days)) { assert.equal(t.nameAt('dew', day), 'Dew'); assert.equal(t.nameAt('o', day), 'O'); }
    for (const [text, name] of [['Eye', 'Eye'], ['Mint', 'Minty'], [' mint ', 'Minty'], ['Minty', 'Minty'], ['Ploy', 'Ploy'], ['ploy', 'ploy'], ['Dewi', 'Dew'], ['Dew', 'Dew'], ['Khun Miki', 'Khun Miki'], ['Khun Mint', 'Khun Minty'], ['Khun Ploy', 'Khun Ploy'], ['', ''], [null, ''], [undefined, ''], [7, '7']])
      for (const day of ['2026-04-01', '2026-12-01', '']) assert.equal(t.nameWritten(text, day), name, text + ', ' + day + ': also from an app that had not heard of the new name yet');
  }
});

test('two people who had the same name are told apart by the moment', () => {
  /* Eye was called Mint and went; the one who has come is called Eye, too. */
  const saved = { names: { junior: 'Eye' }, before: { junior: [{ name: 'Eye', until: at('2026-03-10'), same: true }, { name: 'Mint', until: at('2026-06-10'), same: false }] } };
  for (const t of [own(saved), teamFrom(saved)]) assert.deepEqual(['2026-03-01', '2026-03-11', '2026-07-01', ''].map(day => t.nameWritten('Eye', day)), ['Mint', 'Mint', 'Eye', 'Eye'], 'the day after, from an app that had not heard of it');
  /* Mint was called Eye until March; since June it is the name of Dew. */
  const given = { names: { ...standard.names, junior: 'Mint', dew: 'Eye' }, before: { dew: [{ name: 'Dew', until: at('2026-06-10'), same: true }], junior: [{ name: 'Eye', until: at('2026-03-10'), same: true }] } };
  for (const t of [own(given), teamFrom(given)]) assert.deepEqual(['2026-02-01', '2026-07-01'].map(day => t.nameWritten('Eye', day)), ['Mint', 'Eye']);
  /* A name that one place has now and another one had before. */
  const moved = { names: { ...standard.names, junior: 'Dew', dew: 'Dada' }, before: { dew: [{ name: 'Dew', until: at('2026-03-10'), same: true }], junior: [{ name: 'Eye', until: at('2026-06-10'), same: false }] } }, app = own(moved);
  for (const t of [app, teamFrom(moved)]) assert.deepEqual(['2026-03-01', '2026-07-01', ''].map(day => t.nameWritten('Dew', day)), ['Dada', 'Dew', 'Dew']);
  assert.equal(app.nameWritten('Dew', '2026-03-01', 'junior'), 'Dew', 'only that place is meant'); assert.equal(app.nameWritten('Dew', '2026-07-01', 'dew'), 'Dada'); assert.equal(app.nameWritten('Eye', '2026-03-01', 'o'), 'Eye');
});

test('a moment may be a time stamp of the database, a date, a number or a full date in words; what is no moment means now', () => {
  const app = own(since(false)), before = at('2026-12-10', '11:59'), after = at('2026-12-10', '12:01');
  for (const as of [x => x, x => new Date(x), x => new Date(x).toISOString(), x => ({ toDate: () => new Date(x) })]) { assert.equal(app.nameAt('junior', as(before)), 'Eye'); assert.equal(app.nameAt('junior', as(after)), 'Mint'); }
  for (const none of [0, NaN, 'soon', {}, { seconds: 1 }]) { assert.equal(app.nameAt('junior', none), 'Mint'); assert.equal(app.nameWritten('Eye', none), 'Eye'); } assert.equal(own(since(true)).nameWritten('Eye', 0), 'Mint');
});

test('nothing is known of earlier names, or something else stands there: the name of today', () => {
  for (const before of [undefined, null, {}, 5, { junior: 5 }, { junior: null }, { junior: 'Eye' }, { junior: [] }]) {
    const saved = { names: { junior: 'Mint' }, before }; for (const t of [own(saved), teamFrom(saved)]) { assert.equal(t.nameAt('junior', '2020-01-01'), 'Mint'); assert.equal(t.nameWritten('Eye', '2020-01-01'), 'Eye'); }
  }
});

test('as Boss answers in Settings, so it stands on everything from before', async () => {
  for (const [who, old] of [['same', 'Mint'], ['new', 'Eye']]) {
    const h = add(teamPage(), 'junior', 'x', 'in-progress', { assignedBy: 'Eye', checks: { a: { text: 'Brief', place: 1, done: true, by: 'junior', on: '2026-12-16' } } }); h.draw(); h.press(h.card('x', 'junior').querySelector('.tc-checks-head')); h.open().put('names', 'junior', 'Mint');
    const said = { same: 'Old messages, ticks and approvals show the new name too.', new: 'Old messages, ticks and approvals keep the name Eye. Everything from now on says Mint.' }[who];
    h.c.MarcomTeam.pick('junior', who); assert.equal(h.hint('junior'), said); await h.save(); h.answer(); const tick = () => near(h.text(h.card('x', 'junior').querySelector('.tc-step small')));
    assert.equal(tick(), old + ', 16 Dec'); assert.equal(h.text(h.card('x', 'junior').querySelector('.mb-assign')), old); assert.equal(h.c.nameAt('junior', '2026-12-17'), 'Mint', 'today it is the new one in any case');
    await h.undo(); h.answer(); h.draw(); assert.equal(tick(), 'Eye, 16 Dec', 'and the Undo takes that along'); assert.deepEqual(h.docs[TEAM].before.junior.map(b => [b.name, b.same]), [['Eye', true], ['Mint', true]]);
  }
});

/* ---- On the cards ---- */
test('a tick says who it was on that day', () => {
  const steps = { a: { text: 'Brief', place: 1, done: true, by: 'junior', on: '2026-12-09' }, b: { text: 'Draft', place: 2, done: true, by: 'junior', on: '2026-12-10' }, c: { text: 'Proof', place: 3, done: true, by: 'junior', on: '2026-12-17' }, d: { text: 'Print', place: 4, done: true, by: 'Somebody', on: '2026-12-09' }, e: { text: 'Send', place: 5, done: true, by: 'junior' } };
  for (const same of [true, false]) {
    const h = add(teamPage({ saved: since(same) }), 'boss', 'x', 'in-progress', { checks: steps }).draw(); h.press(h.card('x').querySelector('.tc-checks-head')); const old = same ? 'Mint' : 'Eye';
    assert.deepEqual(h.card('x').querySelectorAll('.tc-step small').map(el => near(h.text(el))), [old + ', 9 Dec', 'Mint, 10 Dec', 'Mint, today', 'Somebody, 9 Dec', 'Mint']);
  }
});

const asked = (by, on, round = 1) => ({ did: 'asked', by, on, round, of: 'boss', say: '' });
const answered = (state, on, day, log) => ({ status: 'in-progress', approval: { state, of: 'boss', by: 'junior', on, round: 1, link: '', say: '', at: day, name: '', note: state === 'changes' ? 'A larger logo' : '', log } });
test('an approval keeps who asked and who answered; who it waits for is whoever is there now', () => {
  for (const same of [true, false]) {
    const h = teamPage({ saved: since(same) }), [boss, eye] = same ? ['Ann', 'Mint'] : ['Boss', 'Eye'], line = id => h.card(id, 'junior').querySelector('.tc-appr'), says = id => [...line(id).querySelector('.tc-wait-line').querySelectorAll('b,small')].map(el => near(h.text(el))), said = id => line(id).querySelectorAll('.ap-said li').map(el => near(h.text(el)));
    add(h, 'junior', 'yes', 'in-progress', answered('approved', '2026-12-08', '2026-12-09', [asked('junior', '2026-12-08'), { did: 'approved', by: 'boss', on: '2026-12-09', round: 1 }]));
    add(h, 'junior', 'no', 'in-progress', answered('changes', '2026-12-08', '2026-12-09', [asked('junior', '2026-12-08'), { did: 'changes', by: 'boss', on: '2026-12-09', round: 1, note: 'A larger logo' }]));
    add(h, 'junior', 'open', 'waiting', { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-09', approval: { state: 'asked', of: 'boss', by: 'junior', on: '2026-12-09', round: 1, link: '', say: '', last: {}, log: [asked('junior', '2026-12-09')] } });
    add(h, 'junior', 'late', 'in-progress', answered('approved', '2026-12-09', '2026-12-14', [asked('junior', '2026-12-09'), { did: 'approved', by: 'boss', on: '2026-12-14', round: 1 }])).draw();
    assert.deepEqual(says('yes'), ['Approved by ' + boss + ', 9 Dec']); assert.deepEqual(said('yes'), ['8 Dec: ' + eye + ' asked ' + boss + ', round 1', '9 Dec: ' + boss + ' approved, round 1']);
    assert.deepEqual(says('no'), ['Changes wanted: A larger logo', boss + ', 9 Dec']); assert.deepEqual(says('late'), ['Approved by Ann, 14 Dec']); assert.deepEqual(said('late'), ['9 Dec: ' + eye + ' asked ' + boss + ', round 1', '14 Dec: Ann approved, round 1']);
    assert.equal(says('open')[0], 'Waiting for your approval'); assert.match(says('open')[1], new RegExp('^from ' + eye + ', ')); assert.deepEqual(said('open'), ['9 Dec: ' + eye + ' asked ' + boss + ', round 1']);
    const other = teamPage({ saved: since(same), role: 'junior', open: 'junior' }); other.own.junior.push(...h.own.junior); other.draw(); assert.equal(near(other.text(other.card('open', 'junior').querySelector('.tc-appr .tc-wait-line b'))), 'Waiting for Ann\u2019s approval', 'the one who is there now has to answer');
  }
});

test('the bell, and what comes too late, say who it was', () => {
  for (const same of [true, false]) {
    const saved = since(same), h = teamPage({ saved: { ...saved, before: { ...saved.before, boss: [{ name: 'Boss', until: at('2026-12-17', '09:00'), same }] } }, role: 'junior', open: 'junior' }), boss = same ? 'Ann' : 'Boss';
    add(h, 'junior', 'yes', 'in-progress', answered('approved', '2026-12-15', '2026-12-16', [])); add(h, 'junior', 'no', 'in-progress', answered('changes', '2026-12-15', '2026-12-16', [])); h.find('no').approval.note = ''; h.draw();
    assert.deepEqual(plain(h.c.MarcomApproval.bellItems('junior').map(i => near(i.s))), ['by ' + boss + ', 16 Dec', 'from ' + boss]);
  }
  for (const words of ["theOne(a.of, a.at) + ' has approved it already.'", "theOne(a.of, a.at) + ' has asked for changes already.'"]) assert.equal(readFileSync(new URL('../assets/approval.js', import.meta.url), 'utf8').split(words).length, 2);
});

test('who gave a task goes along on the card, in the search, in the form and in what is copied out', () => {
  for (const same of [true, false]) {
    const old = same ? 'Ann' : 'Boss', h = teamPage({ saved: since(same) }), given = { assignedBy: 'Boss', assignedDate: '2026-12-01' };
    add(h, 'boss', 'x', 'pending', given); add(h, 'boss', 'y', 'pending', { assignedBy: 'Khun Miki' }); add(h, 'dew', 'd', 'pending', { dzType: 'Poster', dzBrand: 'Hampton', dzRequestor: 'Boss', ...given }); add(h, 'o', 's', 'done', given); h.draw();
    assert.deepEqual(['x', 'y'].map(id => h.text(h.card(id).querySelector('.mb-assign'))), [old, 'Khun Miki']);
    assert.deepEqual(['ann', 'boss', 'miki'].map(word => h.own.boss.filter(t => h.c.kbSearchPass(t, word)).map(t => t.id).join()), same ? ['x', '', 'y'] : ['', 'x', 'y'], 'the search finds what the card shows');
    h.c.openEdit('boss', 'x'); assert.equal(h.field('m-assignedby').value, old); h.c.closeModal(); h.c.duplicateTask('boss', 'x'); assert.equal(h.field('m-assignedby').value, old, 'and a copy of it'); h.c.closeModal();
    assert.deepEqual(h.card('d', 'dew').querySelectorAll('.mb-assign').map(h.text), [old, old], 'who gave it, and who asked for the design'); h.document.body.appendChild(h.document.createElement('div')).innerHTML = '<div id="dew-review-body"></div>'; h.find('d').dzStatus = 'Review'; vm.runInContext(between('function renderDewWidgets(){', '\n}') + '\n}', h.c); h.c.renderDewWidgets(); assert.equal(h.text(h.document.querySelector('.wf-sub')), 'Hampton \u00b7 ' + old);
    add(h, 'dew', 'e', 'pending', { dzType: 'Poster', ...given }); h.c.openEdit('dew', 'e'); assert.equal(h.field('m-dz-requestor').value, old, 'nobody has asked for it: who gave it'); h.c.closeModal(); h.c.openEdit('dew', 'd'); assert.equal(h.field('m-dz-requestor').value, old); h.c.closeModal(); h.c.duplicateTask('dew', 'd'); assert.equal(h.field('m-dz-requestor').value, old); h.c.closeModal(); h.c.openEdit('boss', 'y'); assert.equal(h.field('m-assignedby').value, 'Khun Miki'); h.c.closeModal();
    const { c } = h; Object.assign(c, { line: (label, value) => value ? label + ': ' + value : '', nm: c.memberName, labelOfStatus: s => s, fdt: d => d }); vm.runInContext(between('  window.taskCalendarPayload=', '\n  };') + '\n  };', c);
    const text = c.taskCalendarPayload(h.find('d'), 'dew').notes; assert.match(text, new RegExp('Requested by: ' + old + '\\n')); assert.match(text, new RegExp('Requestor: ' + old));
    h.document.body.appendChild(h.document.createElement('div')).innerHTML = '<textarea id="story-text"></textarea><div id="story-modal"></div>'; vm.runInContext(between('function openStoryEmail(', 'function closeStoryEmail('), c); c.openStoryEmail('s'); assert.match(h.field('story-text').value, new RegExp('^Dear ' + old + ',')); h.find('s').assignedBy = ' '; c.openStoryEmail('s'); assert.match(h.field('story-text').value, /^Dear \[Name\],/);
  }
});

test('a wait goes with the place: it is found under the name of today, and who gave the job is offered by the right name', () => {
  const h = teamPage({ saved: since(true) }); add(h, 'boss', 'x', 'waiting', { waitFor: 'Eye', waitWho: 'junior', waitSince: '2026-12-01' }); add(h, 'boss', 'y', 'waiting', { waitFor: 'the printer', waitSince: '2026-12-01' }); add(h, 'dew', 'z', 'waiting', { assignedBy: 'Boss', assignedDate: '2026-12-01' }); h.draw();
  assert.match(h.text(h.card('x').querySelector('.tc-wait')), /Mint/); assert.deepEqual(['mint', 'eye', 'printer'].map(word => h.own.boss.filter(t => h.c.kbSearchPass(t, word)).map(t => t.id).join()), ['x', '', 'y']);
  Object.assign(h.c, { MORDER: people, tOf: w => h.own[w], eOf: () => [], nOf: () => [], lkOf: () => [], topicOf: t => t.topic, nm: h.c.memberName, fdt: d => d }); vm.runInContext(between('  function marcomFind(q){', '  /* ---------- master render'), h.c);
  assert.deepEqual(['mint', 'eye', 'printer'].map(word => h.c.marcomFind(word).map(r => r.id).join()), ['x', '', 'y'], 'in the search of the whole app too');
  h.c.MarcomWait.ask('dew', 'z'); const names = h.card('z', 'dew').querySelectorAll('.tc-ask-name').map(h.text); assert.equal(names[0], 'Ann', 'who gave the job comes first'); assert.ok(!names.includes('Boss') && !names.includes('Eye'), names.join());
  h.doc(TEAM, { names: { junior: 'Ploy' }, before: { junior: [...since(true).before.junior, { name: 'Mint', until: at('2026-12-16'), same: true }] } }, 'merge'); add(h, 'dew', 'v', 'waiting', { dzRequestor: 'Mint', assignedBy: 'Boss', assignedDate: '2026-12-11' }); h.draw(); h.c.MarcomWait.ask('dew', 'v'); assert.equal(h.text(h.card('v', 'dew').querySelector('.tc-ask-name')), 'Ploy', 'who asked for a design');
});

test('the last edit says who it was, and follows while the window of the card is open', () => {
  const h = teamPage({ saved: since(true) }), { c, document } = h; document.body.appendChild(document.createElement('div')).innerHTML = '<div id="m-evt-stamp"></div>';
  vm.runInContext('(function(){' + between('  if(window.__evtInit)return;', '  /* ---------- Overview: the shared Event Board') + '})();', c); const says = () => near(h.text(h.field('m-evt-stamp'))), edited = (name, day) => ({ lastEditedBy: 'eye@example.test', lastEditedByName: name, lastEditedAt: { toDate: () => new c.Date(at(day)) } });
  c.evtFill(edited('Eye', '2026-12-09'), 'junior'); assert.equal(says(), 'Last edited by Mint \u00b7 9 Dec 12:00'); h.doc(TEAM, since(false), 'merge'); assert.equal(says(), 'Last edited by Eye \u00b7 9 Dec 12:00');
  h.doc(TEAM, { names: { junior: odd } }, 'merge'); c.evtFill(edited(odd, '2026-12-16'), 'junior'); assert.equal(says(), 'Last edited by ' + odd + ' \u00b7 16 Dec 12:00'); assert.equal(h.field('m-evt-stamp').querySelectorAll('b').length, 0);
  c.evtFill(edited('', '2026-12-09')); assert.match(says(), /^Last edited by eye /); c.evtFill(null); assert.equal(says(), ''); assert.equal(h.field('m-evt-stamp').style.display, 'none'); h.doc(TEAM, { names: { o: 'Oat' } }, 'merge'); assert.equal(says(), '');
});

/* ---- Chat, announcements, requests, and what happened lately ---- */
test('the chat names who wrote and who has read it, by their day', () => {
  for (const same of [true, false]) {
    const h = teamPage({ saved: since(same) }), { c, document } = h; c.firebase.firestore = Object.assign(() => null, c.firebase.firestore); document.body.appendChild(document.createElement('div')).innerHTML = '<div id="tc-messages"></div><div id="tc-presence"></div>';
    vm.runInContext('(function(){var msgs=[],open=true,seen=0,loaded=true,ref=null,unsub=null;' + between('  function driveViewUrl(u){', '  function boot(){ build(); watch();') + 'window.chat=function(list,who){msgs=list;presence=who||{};render();};})();', c);
    const wrote = () => document.querySelectorAll('.tc-author').map(h.text), one = (authorName, day, authorWs = 'junior') => ({ id: 'm' + day, text: 'Hello', authorName, authorWs, authorEmail: 'x@example.test', createdAt: day && stamp(day) }), old = same ? 'Mint' : 'Eye';
    c.chat([one('Eye', '2026-12-09'), one('Mint', '2026-12-11'), one('Eye', '2026-12-10', 'junior'), one('Eye', '2026-12-09', undefined), one('Khun Miki (Team Board)', '2026-12-09', ''), one('', '2026-12-09', ''), one(odd, '2026-12-16')]);
    assert.deepEqual(wrote(), [old, 'Mint', old, old, 'Khun Miki (Team Board)', 'Member', odd]); assert.equal(document.querySelectorAll('#tc-messages b').length, 0, 'always plain text');
    const mine = { ...one('Ann', '2026-12-09', 'boss'), authorEmail: 'admin@example.test' }, read = (junior, dew) => { c.chat([mine], { junior: { email: 'e@x.test', lastReadAt: stamp(junior) }, dew: { email: 'd@x.test', lastReadAt: stamp(dew) } }); return h.text(document.querySelector('.tc-receipt')); };
    assert.equal(read('2026-12-09', '2026-12-08'), 'Read by ' + old); assert.equal(read('2026-12-16', '2026-12-16'), 'Read by Dew, Mint', 'somebody new has read it by now');
    c.chat([one('Eye', '2026-12-09')]); h.doc(TEAM, since(!same), 'merge'); assert.deepEqual(wrote(), [same ? 'Eye' : 'Mint'], 'an open chat follows at once');
  }
});

test('an announcement keeps its author, and follows at once', () => {
  const h = teamPage({ saved: since(true) }), { c, document } = h; document.body.appendChild(document.createElement('div')).innerHTML = '<div id="ov-ann-card"><div id="ov-ann-list"></div><b id="ov-ann-asname"></b></div>';
  Object.assign(c, { esc: c.escHtml, nm: c.memberName, annItems: [{ id: 'a', text: 'Hello', author: 'Boss', createdAt: '2026-12-09T05:00:00.000Z' }, { id: 'b', text: 'Hi', author: 'Ann', createdAt: '2026-12-11T05:00:00.000Z' }, { id: 'c', text: 'Ho', createdAt: '' }] }); c.answers.announcements = true;
  vm.runInContext(between('  function annAuthorName(){', '  function saveAnn(items){'), c); c.ovAnnShowAll(); const by = () => document.querySelectorAll('.ov-ann-meta').map(el => h.text(el).split(' \u00b7 ')[0]); assert.deepEqual(by(), ['Ann', 'Ann', 'Team']);
  h.doc(TEAM, since(false), 'merge'); assert.deepEqual(by(), ['Ann', 'Boss', 'Team']); h.doc(TEAM, { names: { boss: odd }, before: { boss: [{ name: 'Boss', until: at('2026-12-10'), same: true }] } }, 'merge'); assert.deepEqual(by(), ['Ann', odd, 'Team']); assert.equal(document.querySelectorAll('.ov-ann-meta b').length, 0); assert.equal(h.text(h.field('ov-ann-asname')), odd);
});

test('the wishes for the app keep who wrote them, and follow at once', () => {
  const h = teamPage({ saved: since(true) }), { c, document } = h, items = [{ id: 'a', text: 'A dark mode', authorName: 'Eye', authorEmail: 'e@x.test', createdAt: stamp('2026-12-09') }, { id: 'b', text: 'More', authorName: 'Dew', createdAt: stamp('2026-12-09') }, { id: 'c', text: 'Less', createdAt: stamp('2026-12-09') }];
  document.readyState = 'complete'; c.firebase.firestore = Object.assign(() => ({ collection: () => ({ orderBy: () => ({ onSnapshot(fn) { fn({ docs: items.map(({ id, ...data }) => ({ id, data: () => data })) }); } }) }) }), c.firebase.firestore); vm.runInContext(between('<script id="trq-script">', '</script>').replace('<script id="trq-script">', ''), c);
  const by = () => document.querySelectorAll('.trq-foot').map(el => h.text(el).split(/ ?(?:&middot;|\u00b7)/)[0]); assert.deepEqual(by(), ['Mint', 'Dew', 'Member']); h.doc(TEAM, since(false), 'merge'); assert.deepEqual(by(), ['Eye', 'Dew', 'Member']);
});

test('what happened lately says who was there on that day; a task goes with the place', () => {
  for (const same of [true, false]) {
    const h = teamPage({ saved: since(same) }), { c, document } = h, box = document.body.appendChild(document.createElement('div')); box.id = 'ov-activity'; const old = same ? 'Mint' : 'Eye';
    Object.assign(c, { esc: c.escHtml, MORDER: people, ovActAll: true, isEventTask: t => !!t.assignees, taskAssignees: t => t.assignees, tsToDate: t => t && t.toDate(), topicOf: t => t.topic, tasksAnswered: () => true, tasksRefused: () => false, tOf: w => w === 'junior' ? [{ topic: 'A', createdAt: stamp('2026-12-09') }, { topic: 'B', createdAt: stamp('2026-12-12') }] : [], lOf: w => w === 'junior' ? [{ type: 'taken', createdAt: stamp('2026-12-08') }] : [], eOf: w => w === 'boss' ? [{ name: 'Fair', lastEditedByName: 'Eye', createdAt: stamp('2026-12-07') }, { name: 'Trip', createdAt: stamp('2026-12-06') }] : [] });
    vm.runInContext(between('  function renderActivity(){', '  /* ---------- watermark deletion queue') + 'renderActivity();', c); assert.deepEqual(document.querySelectorAll('.ov-act-txt').map(h.text), ['New task for Mint: "B"', 'New task for Mint: "A"', old + ' logged leave taken', 'New event "Fair"', 'New event "Trip"']);
  }
});

/* ---- The Director's page ---- */
const cards = () => ({ dew_tasks: [asking()], junior_tasks: [asking({ __id: 'e', topic: 'Invitation', assignedBy: 'Boss', assignedDate: '2026-12-01' }, { by: 'junior', on: '2026-12-09' }), { __id: 'p', topic: 'Poster', status: 'pending', assignedBy: 'Khun Miki' }], event_tasks: [{ __id: 's', topic: 'Film', status: 'pending', assignees: ['boss', 'junior'] }] });
const heads = h => h.document.querySelectorAll('#grid-member .mcard .hd').map(el => [h.text(el.querySelector('.av')), h.text(el.querySelector('.nm')), h.text(el.querySelector('.rl'))]);
test('the page of the Director takes names and positions from Team Settings', async () => {
  const usual = people.map(w => [standard.names[w][0], standard.names[w], standard.positions[w]]), team = { names: { boss: 'Ann', dew: 'เดวิกา', o: ' ', junior: 'Mint' }, positions: { boss: 'Head of Marcom', junior: 'Events Coordinator', o: '' } };
  for (const none of [{}, { names: {}, positions: {} }, { names: standard.names }, null, new Error('no')]) { const { error } = console, told = []; console.error = (...a) => told.push(a); try { assert.deepEqual(heads(await directorPage(cards(), { team: none })), usual, String(none)); } finally { console.error = error; } assert.equal(told.length, none instanceof Error ? 1 : 0, 'nothing set is no fault'); }
  const h = await directorPage(cards(), { team }); assert.deepEqual(heads(h), [['A', 'Ann', 'Head of Marcom'], ['ด', 'เดวิกา', 'Graphic Designer'], ['O', 'O', 'Photographer & Video Editor'], ['M', 'Mint', 'Events Coordinator']]);
  assert.deepEqual(h.document.querySelectorAll('#board-member option').map(h.text).slice(-4), ['Ann', 'เดวิกา', 'O', 'Mint']); assert.deepEqual(h.document.querySelectorAll('[data-group="shared"] .whopill').map(h.text), ['Ann', 'Mint']);
  assert.match(readFileSync(new URL('../assets/team-board.css', import.meta.url), 'utf8'), /\n\.rl\{[^}]*overflow-wrap:anywhere/, 'a long word does not run out of its card');
  assert.match(h.text(h.document.querySelector('.foot')), /reach the owner and the Head of Marcom \u00b7/); assert.ok(!/MARCOM Manager|Marcom Manager/.test(h.document.body.textContent));
});

test('its sentences name the position too: in the window of a task, after a request and after an answer', async () => {
  const h = await directorPage(cards(), { name: 'Khun Miki', team: { names: { junior: 'Mint' }, positions: { boss: 'Head of <i>Marcom</i>' } } }), id = h.document.querySelectorAll('[data-task-id]').find(el => /Poster/.test(el.textContent)).dataset.taskId, box = h.show(id);
  assert.equal(h.text(box.querySelector('.dv-act-n')), 'This does not change the task. The owner and the Head of <i>Marcom</i> are notified and apply it.'); assert.equal(h.text(box.querySelector('.who')), 'Mint');
  box.querySelector('#act-action').value = 'comment'; h.type(box.querySelector('#act-note'), 'Well done'); await h.submit(box.querySelector('#dv-act')); assert.match(h.text(box.querySelector('.dv-act-ok')), /Mint and the Head of <i>Marcom<\/i> have been notified\.$/); assert.equal(box.querySelectorAll('i').length, 0, 'always plain text');
  const row = h.document.querySelectorAll('.asks .ask').find(el => /Invitation/.test(el.textContent)); h.press(row.querySelector('[data-answer="approve"]')); await h.submit(row.querySelector('form')); assert.equal(h.text(row.querySelectorAll('.ask-when').at(-1)), 'Mint and the Head of <i>Marcom</i> have been told.');
});

test('who asked, and who gave the task, by their day; everything as plain text', async () => {
  for (const same of [true, false]) {
    const h = await directorPage(cards(), { team: since(same) }), row = h.document.querySelectorAll('.asks .ask').find(el => /Invitation/.test(el.textContent)); assert.match(h.text(row.querySelector('.ask-when')), new RegExp('^from ' + (same ? 'Mint' : 'Eye') + ' \u00b7 round 2 \u00b7 since 9 Dec 2026'));
    const gave = topic => dataOf(h.body).find(t => t.topic === topic).assignedBy; assert.equal(gave('Invitation'), same ? 'Ann' : 'Boss'); assert.equal(gave('Poster'), 'Khun Miki'); assert.equal(gave('Film'), ''); assert.equal(dataOf(h.body).find(t => t.topic === 'Invitation').who, 'Mint', 'the work is with whoever is there now');
  }
  const body = await draw(cards(), [], { names: { junior: odd, boss: odd }, positions: { junior: odd, boss: odd } }); assert.ok(!body.includes('<b>&</b>')); assert.ok((body.match(/M&#39;Neil &quot;Q&quot; &lt;b&gt;&amp;&lt;\/b&gt;/g) || []).length > 9); assert.equal(JSON.parse(body.match(/<script id="board-config" type="application\/json">([\s\S]*?)<\/script>/)[1]).manager, odd); assert.match(await draw(cards(), [], { names: { dew: '<i>Q' } }), /<div class="av">&lt;<\/div>/);
});

test('what the Director asks is told in Team Chat with the names of today', async () => {
  const told = async team => (await sendBoardAction({ collections: { event_tasks: [{ __id: 'a', topic: 'Film', status: 'pending', assignees: ['boss', 'junior'] }] }, team, body: { coll: 'event_tasks', docId: 'a', action: 'comment', from: 'Khun Miki', note: 'Well done' } })).written.chat_messages[0].text;
  assert.match(await told(since(false)), /\(for Ann, Mint\)$/); const { error } = console, seen = []; console.error = (...a) => seen.push(a); try { assert.match(await told(new Error('no')), /\(for Boss, Eye\)$/); } finally { console.error = error; } assert.equal(seen.length, 1); assert.match(await told(null), /\(for Boss, Eye\)$/);
});

test('the letter of a name is the same in the app and on that page', () => {
  const app = vm.runInNewContext('(' + between('function initialOf(name){', '\n') + ')'); for (const name of ['Mint', 'mint', ' eye', 'เมย์', 'โอ๊ต', 'ไหม', 'นิด', '\u{1F338}Flower', 'Élise', '', null, 'เ']) assert.equal(initialOf(name), app(name), String(name)); assert.equal(initialOf('เมย์'), 'ม');
  assert.match(html, /netlify\/functions\/lib\/team\.js answers in the same way/);
});
