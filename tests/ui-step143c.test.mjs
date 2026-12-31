/* Step 143, after the third look at round 3: "Refresh all" knows a card by the id it was made with. A card that went to another
   list has a new id, and its rows in the Google Sheet still answer to the first one: they are its own, and none of them is
   offered as the row of a deleted card. The Sheet part of index.html runs here against the real script of the Sheet
   (sheet-page.mjs). */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { fixture, page, plain, read, tick } from './sheet-page.mjs';

/* A page that knows the cards as the database has them. */
function knows(h) {
  const of = list => [...h.db].filter(([path]) => path.startsWith(list + '/')).map(([path, data]) => ({ id: path.split('/')[1], ...plain(data) }));
  Object.assign(h.w, { ownTasksOf: who => of(who + '_tasks'), loadedOf: () => true, eventTasksLoaded: true }); Object.defineProperty(h.w, 'eventTasks', { get: () => of('event_tasks').map(x => ({ __src: 'event', ...x })) }); return h;
}
/* The page of Boss with Settings open. h.said: the lines of Refresh all; h.no: ticks taken off, by their number. */
function settings(t) {
  const f = fixture(t), h = knows(page(body => h.answer ? h.answer(body) : f.post(body))), { w, db } = h, out = { set innerHTML(html) { h.said = html.replace(/<h4>/g, '\n# ').replace(/<label[^>]*><input[^>]*id="([^"]*)"[^>]*>/g, '\n[$1]').replace(/<div[^>]*>|<p>/g, '\n').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&gt;/g, '>').split('\n').map(x => x.trim()).filter(x => x && !/^(Apply|Cancel|ApplyCancel)$/.test(x)); }, set textContent(text) { h.said = [text]; } };
  Object.assign(w, { __cur: { role: 'admin' }, escHtml: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), sheetAskConflicts: async () => false });
  w.document.getElementById = id => id === 'sheet-refresh-out' ? out : /^sheet-refresh-(row|force)-/.test(id) ? { checked: !(h.no || []).includes(id) } : null;
  Object.assign(h, { f, check: async () => { await w.sheetRefreshAll(); return h.said; }, apply: async () => { await w.sheetRefreshApply(); return h.said; } });
  /* A card that stands in the Sheet already. */
  h.made = async (id, who, more) => { const c = h.card(id, who, more); await w.sheetSyncNew(who, id, c.task, c.ref); await tick(); return c; };
  /* What the form does with a card that goes onto another list; tell: the Sheet hears of it; by: the page on which that is done. */
  h.retype = async (from, to, more, { tell = true, stay = false, first = true, by = h } = {}) => {
    const { w } = by, [list, id] = from.split('/'), [into, next] = to.split('/'), src = name => name === 'event_tasks' ? { __src: 'event' } : {}, was = { ...plain(db.get(from)), ...src(list) }, now = { ...plain(db.get(from)), ...(first ? { firstId: db.get(from).firstId || id } : {}), ...more };
    db.set(to, now); if (!stay) db.delete(from); if (tell) await w.sheetSyncEdit(list === 'event_tasks' ? 'boss' : list.replace('_tasks', ''), next, was, { ...plain(now), ...src(into) }, into === 'event_tasks' ? w.eventTasksRef : w.refOf(into.replace('_tasks', '')));
    await tick(); h.calls.length = h.updates.length = 0;
  };
  /* The rows of the Sheet that belong to a card: [tab, row, status, the ids it carries]. */
  h.rows = title => [['Boss', 2, 3], ['Dew', 2, 5], ['O', 1, 4], ['Eye', 2, 3]].flatMap(([tab, name, status]) => f.sheets[tab].rows.flatMap((r, i) => (r.cells[name - 1] || {}).v === title ? [[tab, i + 1, r.cells[status - 1].v, r.metadata.map(m => m.value).join('+')]] : []));
  /* The rows that a card knows; late: also those that were put down under the id for which the Sheet was asked. */
  h.links = (path, late) => Object.fromEntries(Object.entries(db.get(path).sheetRows || {}).map(([who, link]) => [late ? who.replace(late + ':', '') : who, link.row]));
  return h;
}
const counts = said => Object.fromEntries(said.filter(x => / \d+$/.test(x) && !/row \d+$/.test(x)).map(x => [x.replace(/ \d+$/, ''), Number(x.match(/\d+$/)[0])]).filter(([, n]) => n));
const listed = said => said.filter(x => /^\[sheet-refresh-row/.test(x)).map(x => x.replace(/^\[[^\]]*\]\s*/, ''));

test('a card whose type was changed: its rows are its own, and there is nothing to do', async t => {
  for (const [from, to, who, more, change, tabs] of [
    ['boss_tasks/a', 'event_tasks/b', 'boss', {}, { assignees: ['boss', 'dew'] }, ['Boss', 'Dew']],
    ['event_tasks/a', 'boss_tasks/b', 'boss', { __src: 'event', assignees: ['boss'] }, { assignees: null }, ['Boss']],
    ['o_tasks/a', 'event_tasks/b', 'o', { status: 'in-progress' }, { assignees: ['o'], topic: 'Task a', dueDate: '2027-02-01' }, ['O']] ]) {
    const h = settings(t); await h.made('a', who, more); await h.retype(from, to, change); assert.deepEqual(h.rows('Task a').map(r => [r[0], r[3]]), tabs.map(tab => [tab, 'a']), from);
    const said = await h.check(); assert.deepEqual([counts(said), listed(said), said.includes('Everything already matches.')], [{ 'Already matching': tabs.length }, [], true]); assert.deepEqual(h.calls.map(c => c.action), ['sync', 'sweep']);
    assert.deepEqual(h.calls[0].cards.map(c => c.cardId), tabs.map(() => 'a')); assert.deepEqual([h.calls[1].check, h.calls[1].cardIds, h.calls[1].members], [true, [], undefined], 'the script is asked for every row that carries an id');
  }
});

test('the Sheet never heard of the change: then Refresh all brings its rows up to date, and the card gets their links under the id it has now', async t => {
  const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss', 'dew'], notes: 'New' }, { tell: false }); const [[, row]] = h.rows('Task a'); h.db.get('event_tasks/b').sheetRows = null;
  const said = await h.check(); assert.deepEqual([counts(said), listed(said)], [{ 'To add': 1, 'To update': 1 }, []]); assert.match((await h.apply())[0], /^Done: added 1, linked 0, updated 1, already matching 0, marked Canceled 0\./);
  assert.deepEqual(h.rows('Task a').map(r => [r[0], r[2], r[3]]), [['Boss', 'Not started', 'a'], ['Dew', 'Ready to do!', 'a']]); assert.deepEqual(h.updates.map(u => [u.collection, u.id]), [['event_tasks', 'b']]); assert.equal(h.links('event_tasks/b').boss, row); assert.deepEqual(Object.keys(h.links('event_tasks/b')), ['boss', 'dew']);
});

test('a card that was moved to somebody else\'s board: the row of the first person is offered as that of somebody who was taken off it, not as a deleted card', async t => {
  const h = settings(t); await h.made('a', 'dew'); await h.retype('dew_tasks/a', 'o_tasks/b', {}, { tell: false }); const said = await h.check(), [[, row, status]] = h.rows('Task a');
  assert.deepEqual([counts(said), listed(said), said.filter(x => /^# Rows/.test(x))], [{ 'To add': 1, 'Rows of people taken off a card': 1 }, ['Task a - Dew row ' + row + ', status "' + status + '" -> Cancel'], ['# Rows of people taken off a card']]);
  assert.match((await h.apply())[0], /added 1, linked 0, updated 0, already matching 0, marked Canceled 1\./); assert.deepEqual(h.rows('Task a').map(r => [r[0], r[2], r[3]]), [['Dew', 'Cancel', 'a'], ['O', 'Not started', 'a']]); assert.deepEqual(Object.keys(h.links('o_tasks/b')), ['dew', 'o'], 'the first one stays known, for the case that the card goes back');
  assert.equal(counts(await h.check())['Already matching'], 1); assert.match((await h.apply())[0], /^Done: added 0, linked 0, updated 0, already matching 1, marked Canceled 0\./, 'the second time nothing is left to do');
});

test('from the time before that, a row carries both ids: it stays, for the card stands in it', async t => {
  const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'], notes: 'New' }, { first: false });
  /* What the app did then: it wrote to the row by its number and title, and the script put the new id beside the first one. */
  assert.deepEqual(h.rows('Task a').map(r => [r[0], r[3]]), [['Boss', 'a+b']]); const all = await h.f.post({ action: 'sweep', check: true, cardIds: ['b'], members: { b: ['boss'] }, cancel: { boss: 'Canceled', dew: 'Cancel', o: 'CANCELLED', junior: 'Canceled' } }); assert.deepEqual(all.rows.map(r => [r.cardId, r.reason]), [['a', 'deleted']], 'the script itself would cancel it');
  const said = await h.check(); assert.deepEqual([counts(said), listed(said)], [{ 'Already matching': 1 }, []]); assert.equal(h.rows('Task a')[0][2], 'Not started');
  /* The row of a card that is really gone is still offered beside it, also when a living card has the same row on another tab. */
  await h.made('z', 'boss'); h.db.delete('boss_tasks/z'); await h.made('d', 'dew'); const next = await h.check(), [[, row]] = h.rows('Task z'); assert.equal(h.rows('Task d')[0][1], row); assert.deepEqual([counts(next), listed(next)], [{ 'Already matching': 2, 'Rows of deleted cards': 1 }, ['z - Boss row ' + row + ', status "Not started" -> Canceled']]);
  await h.apply(); assert.deepEqual([h.rows('Task a')[0][2], h.rows('Task z')[0][2]], ['Not started', 'Canceled']);
});

test('the same while other cards are still to be added above that row: a check counts those already, so a row is known by the ids it carries and not by its number', async t => {
  /* Dew's tab runs newest first: new rows go under the block at the top, and all that stands below the empty line moves down. */
  const h = settings(t); await h.made('z', 'dew'); await h.made('a', 'dew'); await h.retype('dew_tasks/a', 'event_tasks/b', { assignees: ['dew'], notes: 'New' }, { first: false }); h.f.put('Dew', 5, 1, ''); h.f.put('Dew', 5, 2, ''); assert.deepEqual([h.rows('Task z'), h.rows('Task a')], [[['Dew', 6, 'Ready to do!', 'z']], [['Dew', 7, 'Ready to do!', 'a+b']]]);
  h.db.delete('dew_tasks/z'); h.card('p', 'dew'); const said = await h.check(); assert.ok(said.includes('Task a - Dew, row 8: unchanged'), 'this is where it will be'); assert.deepEqual([counts(said), listed(said)], [{ 'To add': 1, 'Already matching': 1, 'Rows of deleted cards': 1 }, ['z - Dew row 6, status "Ready to do!" -> Cancel']]);
  assert.match((await h.apply())[0], /^Done: added 1, linked 0, updated 0, already matching 1, marked Canceled 1\./); assert.deepEqual(['p', 'z', 'a'].map(id => h.rows('Task ' + id)[0]), [['Dew', 5, 'Ready to do!', 'p'], ['Dew', 7, 'Cancel', 'z'], ['Dew', 8, 'Ready to do!', 'a+b']]);
  /* And the row of a deleted card is not taken for the one that a living card is going to stand in. */
  const n = settings(t); await n.made('a', 'dew'); await n.made('z', 'dew'); n.db.delete('dew_tasks/z'); n.f.put('Dew', 5, 1, ''); n.f.put('Dew', 5, 2, ''); n.card('p', 'dew'); assert.deepEqual([n.rows('Task z')[0][1], listed(await n.check())], [7, ['z - Dew row 7, status "Ready to do!" -> Cancel']]);
});

test('a finished card without links is not looked at, and its row stays all the same, also when it carries another id beside its own', async t => {
  const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'], notes: 'New' }, { first: false }); Object.assign(h.db.get('event_tasks/b'), { sheetRows: null, sheetRow: null, status: 'done', done: true });
  const said = await h.check(); assert.deepEqual([h.rows('Task a')[0][3], h.calls.map(c => c.action), counts(said), listed(said)], ['a+b', ['sweep'], {}, []]);
});

test('the old card could not be taken away yet: each of the two has rows of its own', async t => {
  const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'] }, { tell: false, stay: true }); const said = await h.check();
  assert.deepEqual(h.calls[0].cards.map(c => [c.cardId, c.who]), [['a', 'boss'], ['b', 'boss']]); assert.deepEqual([counts(said), listed(said)], [{ 'Already matching': 1, 'To add': 1 }, []]); await h.apply(); assert.deepEqual(h.rows('Task a').map(r => r[3]).sort(), ['a', 'b']);
  assert.notEqual(h.links('event_tasks/b').boss, h.links('boss_tasks/a').boss); assert.deepEqual(counts(await h.check()), { 'Already matching': 2 });
  /* From then on each one answers to its own, also when it is edited. */
  const was = { __src: 'event', ...plain(h.db.get('event_tasks/b')) }, now = { ...was, status: 'done', done: true }; assert.equal(was.firstId, null); assert.ok(!('firstId' in h.db.get('boss_tasks/a'))); await h.w.sheetSyncEdit('boss', 'b', was, now, h.w.eventTasksRef); await tick(); assert.deepEqual(h.rows('Task a').map(r => [r[3], r[2]]).sort(), [['a', 'Not started'], ['b', 'Completed']]);
  /* The other way round, where the new card is looked at first; and with other people, who are all known. */
  const w = settings(t); await w.made('a', 'boss', { __src: 'event', assignees: ['boss'] }); await w.retype('event_tasks/a', 'boss_tasks/b', { assignees: null }, { tell: false, stay: true }); assert.deepEqual(counts(await w.check()), { 'Already matching': 1, 'To add': 1 }); assert.deepEqual(w.calls[0].cards.map(c => c.cardId), ['b', 'a']);
  const x = settings(t); await x.made('a', 'dew'); await x.retype('dew_tasks/a', 'event_tasks/b', { assignees: ['o'] }, { tell: false, stay: true }); assert.deepEqual([counts(await x.check()), listed(x.said)], [{ 'Already matching': 1, 'To add': 1 }, []]); await x.made('z', 'boss'); x.db.delete('boss_tasks/z'); assert.equal(counts(await x.check())['Rows of deleted cards'], 1); await x.apply(); assert.deepEqual([x.calls.at(-1).action, x.calls.at(-1).cardIds, x.calls.at(-1).members], ['sweep', ['a', 'b'], { a: ['dew'], b: ['o'] }]);
});

test('the Sheet stops in the middle of it: the rows that were done are kept with the card, and so is that it answers to its own id', async t => {
  const h = settings(t); await h.made('a', 'boss'); for (let i = 0; i < 23; i++) h.card('p' + i, 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss', 'dew'], sheetRows: null }, { tell: false, stay: true }); await h.check(); let n = 0; h.answer = body => body.action === 'sync' && ++n === 2 ? { ok: false, error: 'busy' } : h.f.post(body);
  assert.match((await h.apply())[0], /^Stopped after 25 of 26 rows/); const row = h.rows('Task a').find(r => r[3] === 'b')[1]; assert.deepEqual([h.links('event_tasks/b'), h.db.get('event_tasks/b').firstId], [{ boss: row }, null]);
});

test('two cards that were made of one keep apart, too, and so do three', async t => {
  const h = settings(t); await h.made('a', 'boss'); const was = plain(h.db.get('boss_tasks/a')); for (const id of ['b', 'c', 'd']) h.db.set('event_tasks/' + id, { ...was, firstId: 'a', assignees: ['boss'] }); h.db.delete('boss_tasks/a'); h.calls.length = 0;
  await h.check(); assert.deepEqual(h.calls[0].cards.map(c => c.cardId), ['a', 'c', 'd']); await h.apply(); assert.deepEqual(h.rows('Task a').map(r => r[3]).sort(), ['a', 'c', 'd']); assert.deepEqual([counts(await h.check()), new Set(['b', 'c', 'd'].map(id => h.links('event_tasks/' + id).boss)).size], [{ 'Already matching': 3 }, 3]);
});

test('a card that changes its list while Boss reads the preview is not cancelled either', async t => {
  const h = settings(t); await h.made('a', 'boss'); await h.made('z', 'boss'); h.db.delete('boss_tasks/z'); h.db.get('boss_tasks/a').notes = 'New'; h.calls.length = 0; const said = await h.check(); assert.deepEqual(counts(said), { 'To update': 1, 'Rows of deleted cards': 1 });
  await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'] }, { tell: false }); h.errors.length = 0; const done = await h.apply(); assert.match(done[0], /marked Canceled 1\./); assert.deepEqual([h.rows('Task a')[0][2], h.rows('Task z')[0][2]], ['Not started', 'Canceled']); const sweep = h.calls.find(c => c.action === 'sweep' && !c.check); assert.deepEqual([sweep.cardIds.sort(), sweep.members.a, sweep.members.b], [['a', 'b'], ['boss'], ['boss']]);
});

test('a card that got rows of its own knows those only: the row of somebody who was taken off it before belongs to the other card', async t => {
  const h = settings(t); await h.made('a', 'boss', { __src: 'event', assignees: ['boss', 'dew'] }); const old = plain(h.db.get('event_tasks/a')); await h.retype('event_tasks/a', 'boss_tasks/b', { assignees: null, sheetRow: { member: 'dew', tab: 'Dew', row: 5, title: 'Task a' } }, { stay: true });
  assert.deepEqual(Object.keys(h.links('boss_tasks/b')), ['boss', 'dew']); await h.check(); await h.apply(); assert.deepEqual([Object.keys(h.links('boss_tasks/b')), h.db.get('boss_tasks/b').firstId, h.db.get('boss_tasks/b').sheetRow], [['boss'], null, null]);
  /* The old one goes, and the plan makes its card once more. */
  h.db.delete('event_tasks/a'); await h.made('a', 'boss', { __src: 'event', assignees: old.assignees }); const dew = () => h.rows('Task a').filter(r => r[0] === 'Dew').map(r => [r[2], r[3]]); await h.check(); await h.apply(); assert.deepEqual(dew(), [['Ready to do!', 'a']]);
  const was = plain(h.db.get('boss_tasks/b')); await h.w.sheetSyncEdit('boss', 'b', was, { ...was, notes: 'New' }, h.w.refOf('boss')); await tick(); assert.deepEqual(dew(), [['Ready to do!', 'a']]); assert.equal(h.rows('Task a').filter(r => r[0] === 'Boss').length, 2);
});

test('an answer of the Sheet that comes only after two cards were separated does not give one the rows of the other', async t => {
  const h = settings(t), wait = async () => { for (let i = 0; i < 6; i++) await tick(); }, dew = () => h.rows('Task a').concat(h.rows('New')).filter(r => r[0] === 'Dew').map(r => [r[2], r[3]]); await h.made('a', 'boss', { __src: 'event', assignees: ['boss', 'dew'] }); const old = plain(h.db.get('event_tasks/a'));
  /* On another computer it goes onto Boss's own board with a new title, the old one stays there by a mishap, and Google is slow with Dew's row. */
  let go; h.answer = async body => { const reply = await h.f.post(body); if (body.action === 'update' && body.who === 'dew' && !go) await new Promise(yes => { go = yes; }); return reply; };
  const moved = h.retype('event_tasks/a', 'boss_tasks/b', { assignees: null, topic: 'New' }, { stay: true, by: knows(page(body => h.answer(body), h.db)) }); await wait(); assert.ok(go); await h.check(); await h.apply(); const b = () => h.db.get('boss_tasks/b'); assert.deepEqual([Object.keys(h.links('boss_tasks/b')), b().firstId, dew()], [['boss'], null, [['Ready to do!', 'a']]]);
  const known = plain(b()); go(); await moved; await wait(); assert.deepEqual(plain(b()), known, 'nothing of the late answer is kept'); h.db.delete('event_tasks/a'); await h.made('a', 'boss', { __src: 'event', assignees: old.assignees });
  await h.w.sheetSyncEdit('boss', 'b', plain(b()), { ...plain(b()), notes: 'More' }, h.w.refOf('boss')); await wait(); assert.deepEqual(dew(), [['Ready to do!', 'a']]);
});

test('two answers of the Sheet for one card, that of this computer and that of another one, whichever comes first: the card knows all its rows', async t => {
  for (const late of [1, 2]) for (const down of [null, 'unavailable']) {
    const h = line(settings(t)), waits = [], wait = async () => { for (let i = 0; i < 6; i++) await tick(); }; await h.made('a', 'boss', { __src: 'event', assignees: ['boss'] }); const was = { __src: 'event', ...plain(h.db.get('event_tasks/a')) }, ref = h.w.eventTasksRef; h.answer = async body => { const reply = await h.f.post(body); await new Promise(yes => { waits.push(yes); }); return reply; };
    /* Dew comes in here, and right after that O on another computer, before Google has answered. */
    const one = h.w.sheetSyncEdit('boss', 'a', was, { ...was, assignees: ['boss', 'dew'] }, ref), there = page(body => h.answer(body), h.db), two = there.w.sheetSyncEdit('boss', 'a', { ...was, assignees: ['boss', 'dew'] }, { ...was, assignees: ['boss', 'dew', 'o'] }, there.w.eventTasksRef); await wait(); for (const [i, done] of late === 1 ? [[1, two], [0, one]] : [[0, one], [1, two]]) { const before = waits.length; if (done === one) h.down = down; /* the database cannot be asked when this one comes */ waits[i](); await wait(); for (let k = before; k < waits.length; k++) { waits[k](); await wait(); } await done; h.down = null; }
    const known = h.links('event_tasks/a', 'a'); assert.deepEqual([Object.keys(known).sort(), Object.keys(h.db.get('event_tasks/a').sheetRows).some(key => key.includes(':'))], [['boss', 'dew', 'o'], !!down && late === 1], late + ' ' + down);
  }
  /* A new title from a computer that has not heard of Dew yet: the row that was put down without a look at the card stays known. */
  const h = line(settings(t)), { ref } = await h.made('a', 'boss', { __src: 'event', assignees: ['boss'] }), was = { __src: 'event', ...plain(h.db.get('event_tasks/a')) }; h.down = 'unavailable'; await h.w.sheetSyncEdit('boss', 'a', was, { ...was, assignees: ['boss', 'dew'] }, ref); await tick(); h.down = null;
  assert.deepEqual(h.links('event_tasks/a'), { boss: 5, 'a:dew': 6 }); await h.w.sheetSyncEdit('boss', 'a', was, { ...was, topic: 'New' }, ref); await tick(); assert.deepEqual(h.links('event_tasks/a'), { boss: 5, dew: 6 });
});

/* ---- Codex's seventh look ---- */
/* The database cannot be asked for anything in one go: away() for as long as the connection is down. */
const line = h => { const db = h.w.firebase.firestore(); h.down = null; h.w.firebase = { firestore: () => ({ ...db, runTransaction: run => h.down ? Promise.reject(Object.assign(new Error('offline'), { code: h.down })) : db.runTransaction(run) }) }; return h; };
test('the connection is lost right after a row was added: the card gets its link all the same, beside those that it has, and its later changes reach the Sheet', async t => {
  for (const src of [{}, { __src: 'event' }]) {
    const h = line(settings(t)), list = src.__src ? 'event_tasks' : 'boss_tasks'; h.down = 'unavailable'; const c = await h.made('a', 'boss', { ...src, assignees: ['boss'], dueDate: '2027-02-01' }); assert.deepEqual([h.links(list + '/a', 'a'), h.errors, h.toasts], [{ boss: 5 }, [], []]);
    assert.deepEqual(h.updates.map(u => u.change), [{ 'sheetRows.a:boss': { tab: 'Boss', row: 5, title: 'Task a' }, ...(src.__src ? { lastEditedBy: 'editor', lastEditedAt: 'stamp' } : {}) }], 'only its own part is written');
    /* Dew comes in while it is still down: the row of Boss stays known. */
    if (src.__src) { const was = { ...src, ...plain(h.db.get('event_tasks/a')) }, now = { ...was, assignees: ['boss', 'dew'] }; h.db.get('event_tasks/a').assignees = now.assignees; await h.w.sheetSyncEdit('boss', 'a', was, now, c.ref); await tick(); assert.deepEqual(h.links('event_tasks/a', 'a'), { boss: 5, dew: 6 }); }
    h.down = null; const was = { ...src, ...plain(h.db.get(list + '/a')) }, now = { ...was, dueDate: '2027-02-08' }, status = () => h.f.cell('Boss', 5, 3).v;
    await h.w.sheetSyncCancel('boss', 'a', was); assert.equal(status(), 'Canceled'); await h.w.sheetSyncRestore('boss', 'a', was); assert.notEqual(status(), 'Canceled', 'deleted, and back by Undo');
    await h.w.sheetMoveMany([{ id: 'a', who: 'boss', ref: c.ref, before: was, after: now }]); assert.deepEqual([new Date(h.f.cell('Boss', 5, 4).v).getTime(), h.toasts], [Date.parse('2027-02-08T00:00:00+07:00'), []]);
    /* The next one that can look at the card first puts them down in the usual way. */
    const once = { ...src, ...plain(h.db.get(list + '/a')) }; h.calls.length = 0; await h.w.sheetSyncEdit('boss', 'a', once, { ...once, topic: 'New' }, c.ref); await tick(); assert.ok(h.calls.every(m => m.action === 'update'), 'nobody gets a second row'); assert.deepEqual(h.db.get(list + '/a').sheetRows, { boss: { tab: 'Boss', row: 5, title: 'New' }, ...(src.__src ? { dew: { tab: 'Dew', row: 6, title: 'New' } } : {}) });
  }
});
/* Codex's eighth look: the answer comes when two cards have been separated, here or on another computer, and the card cannot be looked at. */
test('rows that were put down without a look at the card are its own only as long as it answers to the id for which the Sheet was asked', async t => {
  const h = line(settings(t)), wait = async () => { for (let i = 0; i < 6; i++) await tick(); }, of = who => h.rows('Task a').concat(h.rows('New'), h.rows('Newest')).filter(r => r[0] === who).map(r => [r[2], r[3]]), b = () => plain(h.db.get('boss_tasks/b')), LATE = { tab: 'Dew', row: 5, title: 'New' };
  await h.made('a', 'boss', { __src: 'event', assignees: ['boss', 'dew'] }); let go; h.answer = async body => { const reply = await h.f.post(body); if (body.action === 'update' && body.who === 'boss' && !go) await new Promise(yes => { go = yes; }); return reply; };
  /* On another computer it goes onto Boss's own board with a new title, the old one stays there by a mishap, and Google is slow with the answer about Boss's row. */
  const there = line(knows(page(body => h.answer(body), h.db))), moved = h.retype('event_tasks/a', 'boss_tasks/b', { assignees: null, topic: 'New' }, { stay: true, by: there }); await wait(); assert.ok(go); await h.check(); await h.apply(); const own = b().sheetRows.boss; there.down = 'unavailable'; go(); await moved; await wait();
  assert.deepEqual([b().firstId, b().sheetRows.boss, Object.keys(b().sheetRows)], [null, own, ['boss', 'a:boss']], 'they came after the separation, and those of its own stay'); h.db.get('boss_tasks/b').sheetRows['a:dew'] = LATE; const rows = [of('Dew'), of('Boss').find(r => r[1] === 'a')];
  for (const step of ['sheetSyncCancel', 'sheetSyncRestore']) await h.w[step]('boss', 'b', b()); assert.deepEqual([of('Dew'), of('Boss').find(r => r[1] === 'a')], rows, 'the rows of the other card'); assert.equal(h.calls.at(-1).row, own.row);
  for (const change of [{ status: 'in-progress' }, { topic: 'Newest' }]) { const was = b(); Object.assign(h.db.get('boss_tasks/b'), change); await h.w.sheetSyncEdit('boss', 'b', was, { ...was, ...change }, h.w.refOf('boss')); await wait(); assert.deepEqual([of('Dew'), of('Boss').find(r => r[1] === 'a')], rows, JSON.stringify(change)); }
  assert.deepEqual([Object.keys(b().sheetRows), h.rows('Newest').map(r => r.slice(1))], [['boss'], [[own.row, 'In progress', 'b']]], 'its own row has heard of everything, and the late ones are off with that');
  const { linksOf, linkFor } = h.w.MarcomSheet, card = more => ({ sheetRows: { dew: { tab: 'Dew', row: 7 }, 'a:dew': LATE, 'a:o': LATE }, ...more });
  for (const [more, id, there] of [[{}, 'a', true], [{}, 'b', false], [{ firstId: 'a' }, 'b', true], [{ firstId: null }, 'b', false], [{ id: 'a' }, undefined, true], [{ id: 'b' }, undefined, false], [{ id: 'b', firstId: 'a' }, undefined, true]]) assert.deepEqual([linksOf(card(more), id).length, linkFor(card(more), 'dew', id).row, !!linkFor(card(more), 'o', id)], there ? [2, 5, true] : [1, 7, false], JSON.stringify([more, id]));
});
/* Codex's third look at step 144: the migration tool leaves an original beside its copy when somebody has worked on it, and both
   answer to the same rows. The Delete button of the page itself, with the real script of the Sheet. */
test('one of two cards that have the same rows is deleted: the rows stay and say what the other one says, and Undo leaves them so', async t => {
  const html = read('../index.html'), DELETE = html.slice(html.indexOf('function hasSheetLink('), html.indexOf('function duplicateTask('));
  for (const gone of ['dew_tasks/a', 'event_tasks/b', 'alone']) {
    const h = settings(t), { w, db } = h, c = await h.made('a', 'dew', { dueDate: '2027-02-01' }); if (gone !== 'alone') db.set('event_tasks/b', { ...plain(db.get('dew_tasks/a')), firstId: 'a', owner: 'dew', assignees: ['dew'] });
    /* Dew goes on with the original, and the Sheet hears of it. */
    const was = plain(db.get('dew_tasks/a')), more = { topic: 'By Dew', status: 'in-progress', dueDate: '2027-02-09' }; Object.assign(db.get('dew_tasks/a'), more); await w.sheetSyncEdit('dew', 'a', was, { ...was, ...more }, c.ref); await tick(); assert.deepEqual(h.rows('By Dew'), [['Dew', 6, 'In progress', 'a']]);
    let undo; Object.assign(w, { cardOn: (who, id) => [...w.eventTasks, ...w.ownTasksOf('dew')].find(x => x.id === id), isEventTask: x => !!x.__src, taskRef: x => x.__src ? w.eventTasksRef : w.refOf('dew'), taskAssignees: x => x.assignees || [], memberName: x => x, uiConfirm: async () => true, deleteWithUndo: async (ref, id, card, text, back) => { const path = ref.id + '/' + id, data = db.get(path); db.delete(path); undo = () => { db.set(path, data); back(Promise.resolve(true)); }; return card; } });
    vm.runInContext(DELETE, w); const [list, id] = (gone === 'alone' ? 'dew_tasks/a' : gone).split('/'); w.deleteTask('dew', id); for (let i = 0; i < 12; i++) await tick();
    /* What its row says: the original gone, it is as the copy has it, and the other way round. */
    const [title, day, off] = { 'dew_tasks/a': ['Task a', '01'], 'event_tasks/b': ['By Dew', '09'], alone: ['By Dew', '09', true] }[gone], row = () => h.rows(title).map(r => [r[0], r[1], /cancel/i.test(r[2]), new Date(h.f.cell('Dew', r[1], 4).v).toISOString()]), due = new Date('2027-02-' + day + 'T00:00:00+07:00').toISOString();
    assert.deepEqual([db.has(list + '/' + id), row(), h.errors, h.toasts], [false, [['Dew', 6, !!off, due]], [], []], gone);
    h.calls.length = 0; undo(); for (let i = 0; i < 12; i++) await tick(); assert.deepEqual([h.calls.length, row()], [off ? 1 : 0, [['Dew', 6, false, due]]], gone);
  }
});
/* Step 144: a shared card that was finished long ago keeps its day, so the card is handed to the stamp. */
test('the link of a shared card is stamped with the card it is written on, with and without a connection', async t => {
  for (const down of [null, 'unavailable']) { const h = line(settings(t)), kinds = []; h.w.stampEdit = card => { kinds.push(card && card.status); return {}; }; h.down = down; await h.made('a', 'boss', { __src: 'event', assignees: ['boss'], status: 'done' }); assert.deepEqual([kinds, h.links('event_tasks/a', 'a')], [['done'], { boss: 5 }], String(down)); }
});
test('and when the database refuses the link in the end, that is said and can be tried again; of a card that has gone nothing is said', async t => {
  const h = line(settings(t)), said = []; h.w.dbSaveFailed = (e, what, again, label) => said.push([e.message, what, again, label]); h.down = 'unavailable'; h.save = async () => { throw new Error('refused'); }; await h.made('a', 'boss'); await tick(); assert.deepEqual([said.map(x => [x[0], x[1], x[3]]), h.links('boss_tasks/a')], [[['refused', 'the link between a card and its row in the Google Sheet', 'Try again']], {}]);
  h.down = h.save = null; said[0][2](); await tick(); await tick(); await tick(); assert.deepEqual([h.links('boss_tasks/a'), said.length], [{ boss: 5 }, 1]);
  const gone = line(settings(t)); gone.w.dbSaveFailed = () => said.push('gone'); gone.down = 'unavailable'; gone.save = async () => { gone.db.clear(); }; await gone.made('a', 'boss'); await tick(); assert.equal(said.length, 1);
  /* What the server refuses at once is not tried a second time. */
  for (const code of ['permission-denied', 'not-found']) { const no = line(settings(t)); no.down = code; await no.made('a', 'boss'); assert.deepEqual([no.updates, no.errors.length], [[], 1], code); }
});
test('Refresh all goes on when the connection to the database fails for a moment: a card that keeps to its own id gets its rows as a whole', async t => {
  const h = line(settings(t)); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'], sheetRow: { member: 'boss', tab: 'Boss', row: 5, title: 'Task a' } }, { tell: false, stay: true }); await h.check(); h.updates.length = 0; h.down = 'unavailable'; const [done] = await h.apply(); await tick();
  assert.match(done, /^Done: added 1,/); const { change } = h.updates.find(u => u.id === 'b'); assert.deepEqual([Object.keys(change).sort(), change.firstId, change.sheetRow, Object.keys(change.sheetRows)], [['firstId', 'lastEditedAt', 'lastEditedBy', 'sheetRow', 'sheetRows'], null, null, ['boss']]);
});
test('a ticked row is cancelled though the card it was offered with is deleted while Boss reads the preview, and it counts once', async t => {
  for (const both of [true, false]) {
    const h = settings(t); await h.made('a', 'boss', both ? {} : { __src: 'event', assignees: ['boss', 'o'] }); if (both) await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'], notes: 'New' }, { first: false }); const path = both ? 'event_tasks/b' : 'event_tasks/a', row = () => h.rows('Task a').find(r => r[0] === 'Boss'); assert.equal(row()[3], both ? 'a+b' : 'a');
    h.db.get(path).assignees = ['o']; assert.deepEqual([counts(await h.check())['Rows of people taken off a card'], listed(h.said).length], [1, 1]); h.db.delete(path); assert.match((await h.apply())[0], /marked Canceled 1\. Differences left as they are: 0\.$/); assert.equal(row()[2], 'Canceled');
  }
});
test('a row that carries the ids of two deleted cards is one row: it is offered, unticked and counted once', async t => {
  const two = settings(t); for (const who of ['o', 'junior']) { await two.made(who + '1', who); two.db.delete(who + '_tasks/' + who + '1'); } assert.deepEqual(listed(await two.check()).map(x => x.split(' - ')[1].split(',')[0]), ['O row 7', 'Eye row 7'], 'the same number on two tabs is not one row');
  const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss'], notes: 'New' }, { first: false }); assert.equal(h.rows('Task a')[0][3], 'a+b'); h.db.delete('event_tasks/b'); const said = await h.check(); assert.deepEqual([counts(said)['Rows of deleted cards'], listed(said).length], [1, 1]);
  h.no = ['sheet-refresh-row-0']; assert.match((await h.apply())[0], /marked Canceled 0\./); assert.equal(h.rows('Task a')[0][2], 'Not started'); h.no = []; await h.check(); assert.match((await h.apply())[0], /marked Canceled 1\. Differences left as they are: 0\.$/); assert.equal(h.rows('Task a')[0][2], 'Canceled');
});

test('a row that has come to belong to a card again while Boss reads the preview is left alone, whichever id it was offered with', async t => {
  for (const known of [true, false]) {
    const h = settings(t); await h.made('a', 'boss'); await h.retype('boss_tasks/a', 'event_tasks/b', { assignees: ['boss', 'dew'], notes: 'New' }, { first: false }); await h.made('z', 'boss'); h.db.delete('boss_tasks/z'); const row = () => h.rows('Task a').find(r => r[0] === 'Boss'); assert.equal(row()[3], 'a+b');
    const card = h.db.get('event_tasks/b'), off = plain(card); card.assignees = ['dew']; await h.w.sheetSyncEdit('boss', 'b', { __src: 'event', ...off }, { __src: 'event', ...plain(card) }, h.w.eventTasksRef); await tick(); assert.equal(row()[2], 'Canceled');
    /* known: the row carries the living id already when the check is made; otherwise it gets it only afterwards. */
    const tags = h.f.sheets.Boss.rows[row()[1] - 1].metadata, late = known ? [] : tags.splice(1, 1); assert.deepEqual([counts(await h.check())['Rows of deleted cards'], counts(h.said)['Rows of people taken off a card']], known ? [1, 1] : [2, undefined]); tags.push(...late);
    const gone = plain(card); card.assignees = ['boss', 'dew']; await h.w.sheetSyncEdit('boss', 'b', { __src: 'event', ...gone }, { __src: 'event', ...plain(card) }, h.w.eventTasksRef); await tick(); assert.equal(row()[2], 'Not started');
    assert.match((await h.apply())[0], /marked Canceled 1\..* 1 row has changed in the meantime and was left alone\.$/); assert.deepEqual([row()[2], h.rows('Task z')[0][2]], ['Not started', 'Canceled'], String(known));
  }
});

test('with nothing ticked to cancel, the Sheet is not asked to cancel anything', async t => {
  const h = settings(t); await h.made('z', 'boss'); h.db.delete('boss_tasks/z'); h.card('p', 'boss'); await h.check(); h.no = ['sheet-refresh-row-0']; h.calls.length = 0; assert.match((await h.apply())[0], /^Done: added 1, .* marked Canceled 0\./); assert.deepEqual([h.calls.map(c => c.action), h.rows('Task z')[0][2]], [['sync'], 'Not started']);
});

test('what is still on its way to the Sheet comes before Refresh all: a card that was just deleted, the cards of a plan, and what is changed meanwhile', async t => {
  const h = settings(t), wait = async () => { for (let i = 0; i < 8; i++) await tick(); }, held = [], slow = on => { h.answer = on ? async body => { await new Promise(yes => held.push(yes)); return h.f.post(body); } : null; };
  /* An original and its copy, from the time before they kept apart: Dew's row carries both ids. The copy goes, and Google takes its time. */
  await h.made('a', 'dew'); await h.retype('dew_tasks/a', 'event_tasks/b', { assignees: ['dew'], notes: 'New' }, { first: false, stay: true }); assert.deepEqual(h.rows('Task a').map(r => [r[2], r[3]]), [['Ready to do!', 'a+b']]);
  const copy = { __src: 'event', ...plain(h.db.get('event_tasks/b')) }; h.db.delete('event_tasks/b'); slow(true); h.w.sheetSyncCancel('boss', 'b', copy); let said = h.check(); await wait(); assert.deepEqual([h.said, h.calls.map(c => c.action)], [['Waiting for the last changes to arrive in the sheet...'], ['update']]);
  /* While it waits, the cards of a plan are sent as well: a look first, and then the row. */
  const plan = h.w.sheetSyncMany([h.card('p', 'boss')]), sent = () => h.calls.map(c => [c.action, !!c.check, (c.cards || []).length]); held.shift()(); await wait(); assert.deepEqual([sent(), held.length], [[['update', false, 0], ['sync', true, 1]], 1]); slow(false); held.shift()(); await plan; said = await said;
  assert.deepEqual(sent(), [['update', false, 0], ['sync', true, 1], ['sync', false, 1], ['sync', true, 2], ['sweep', true, 0]]);
  assert.deepEqual([h.rows('Task a')[0][2], h.rows('Task p')[0][2]], ['Cancel', 'Not started']); assert.equal(counts(said)['To add'], undefined, 'the row of the plan is there'); assert.ok(said.some(x => /Cancel/.test(x) && /Ready to do!/.test(x)), 'and that the status differs is offered: ' + said.join(' | '));
  /* A second card is deleted while it waits for the first one. */
  const [c, d] = await Promise.all(['c', 'd'].map(async id => { await h.made(id, 'boss'); const card = plain(h.db.get('boss_tasks/' + id)); h.db.delete('boss_tasks/' + id); return card; })); h.calls.length = 0; slow(true);
  h.w.sheetSyncCancel('boss', 'c', c); said = h.check(); await wait(); h.w.sheetSyncCancel('boss', 'd', d); await wait(); held.shift()(); await wait(); assert.deepEqual(h.calls.map(x => x.action), ['update', 'update'], 'it waits for that one, too'); slow(false); held.shift()(); await said; assert.deepEqual(['c', 'd'].map(x => h.rows('Task ' + x)[0][2]), ['Canceled', 'Canceled']);
  /* With nothing on its way it does not wait. */
  h.calls.length = 0; await h.check(); assert.deepEqual(h.calls.map(c => c.action), ['sync', 'sweep']);
});

/* ---- Step 144: what the Sheet hears of one card ---- */
test('a tick and its Undo right after it: the Sheet hears of them one after the other, and every row of the card is back where it was', async t => {
  const h = settings(t), wait = async () => { for (let i = 0; i < 8; i++) await tick(); }; await h.made('a', 'boss', { __src: 'event', assignees: ['boss', 'o'], status: 'in-progress' }); await h.made('b', 'boss', { __src: 'event', assignees: ['boss'] }); const of = id => ({ __src: 'event', ...plain(h.db.get('event_tasks/' + id)) }), words = () => h.rows('Task a').map(r => [r[0], r[2]]), was = words(); h.calls.length = 0;
  /* Google takes its time with the first row only. */
  let go; h.answer = async body => { if (!go) await new Promise(yes => { go = yes; }); return h.f.post(body); };
  const open = of('a'), done = { ...open, status: 'done', done: true }, ref = h.w.eventTasksRef, tick1 = h.w.sheetSyncEdit('boss', 'a', open, done, ref), undo = h.w.sheetSyncEdit('boss', 'a', done, open, ref), other = h.w.sheetSyncEdit('boss', 'b', of('b'), { ...of('b'), notes: 'New' }, ref); await wait();
  assert.deepEqual(h.calls.map(c => [c.cardId, c.who]), [['a', 'boss'], ['b', 'boss']], 'another card does not wait'); await other; go(); await tick1; assert.deepEqual(words().map(r => r[1]), ['Completed', 'COMPLETED'].map((word, i) => words()[i][1]), 'the tick is through'); await undo; assert.deepEqual(words(), was);
  /* Three at once, and a fourth when the first is through: each waits for the one before it. */
  h.calls.length = 0; const held = []; h.answer = async body => { await new Promise(yes => held.push(yes)); return h.f.post(body); }; const send = (from, to) => h.w.sheetSyncEdit('boss', 'a', from, to, ref), line = [send(open, done), send(done, open), send(open, done)];
  for (let n = 1; n <= 8; n++) { await wait(); assert.equal(h.calls.length, n, 'one at a time'); if (n === 3) { line.push(send(done, open)); await wait(); assert.equal(h.calls.length, n, 'also one that comes later'); } held.shift()(); } await Promise.all(line); h.answer = null; assert.deepEqual(words(), was);
  /* After that nothing is left in the way: the next one is sent at once, and one that failed holds nobody up. */
  h.answer = null; h.calls.length = 0; const last = h.w.sheetSyncEdit('boss', 'a', open, done, ref); assert.equal(h.calls.length, 1, 'at once'); await last; h.w.sheetCall = () => { throw new Error('broken'); }; await h.w.sheetSyncEdit('boss', 'a', done, open, ref); h.w.sheetCall = async body => h.f.post(plain(body)); await h.w.sheetSyncEdit('boss', 'a', done, open, ref); assert.deepEqual(words(), was);
});
