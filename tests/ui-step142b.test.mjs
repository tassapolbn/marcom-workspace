/* Step 142: the cards of an event that moved along take their rows in the Google Sheet and their entries in the Google
   Calendar with them. The Sheet part of index.html runs here against the real script of the Sheet (sheet-page.mjs), the
   calendar part against a calendar that belongs to the test. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { earlierNames } from './earlier-names.mjs';
import { fixture, page, plain, read, tick } from './sheet-page.mjs';

const html = read('../index.html');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const day = date => new Date(date + 'T00:00:00+07:00');
const steps = h => h.calls.map(c => [c.action, c.check, c.cards ? c.cards.length : c.who]);

/* Cards of an event that stand in the Sheet already, and what became of them. */
async function sheet(t, list, change, options = {}) {
  const f = fixture(t, options), h = page((body, n) => h.answer ? h.answer(body, n) : f.post(body)), cards = list.map(([id, who, more]) => h.card(id, who, { __src: 'event', ...more }));
  const sent = await h.w.sheetSyncMany(cards); assert.equal(sent.length, cards.length); await tick();
  h.asked = []; h.yes = true; h.w.sheetAskConflicts = async (tab, row, conflicts) => { h.asked.push([tab, row, plain(conflicts)]); return h.yes; };
  const known = await Promise.all(cards.map(async c => ({ ...(await c.ref.doc(c.id).get()).data(), __src: c.task.__src })));
  const moved = cards.map((c, i) => ({ id: c.id, who: c.who, ref: c.ref, before: known[i], after: { ...known[i], ...change(known[i], i) } }));
  for (const name of ['calls', 'updates', 'toasts', 'errors', 'reads']) h[name].length = 0;
  const back = done => done.map(c => ({ ...c, before: c.after, after: c.before }));
  return { f, h, moved, back, row: (i, member) => known[i].sheetRows[member].row, move: list => h.w.sheetMoveMany(list || moved) };
}
const later = { dueDate: '2027-02-08' };

test('three cards on four tabs take one look and one message, and only their dates are written', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { assignees: ['boss', 'dew'], dueDate: '2027-02-01' }], ['b', 'o', { assignees: ['o'], dueDate: '2027-02-02', mdTaken: '2027-02-03' }], ['c', 'junior', { assignees: ['junior'], dueDate: '2027-02-01' }]],
    (c, i) => i === 1 ? { dueDate: '2027-02-09', mdTaken: '2027-02-10' } : later);
  await move(); assert.deepEqual(steps(h), [['sync', true, 4], ['sync', false, 4]]);
  assert.deepEqual(h.calls[0].cards.map(c => [c.cardId, c.who, c.values, c.force]), [['a', 'boss', { 'due date': { date: '2027-02-01' } }, undefined], ['a', 'dew', { 'due date': { date: '2027-02-01' } }, undefined], ['b', 'o', { date: { date: '2027-02-03' }, 'due date': { date: '2027-02-02' } }, undefined], ['c', 'junior', { 'due date': { date: '2027-02-01' } }, undefined]], 'first what the sheet should still have');
  assert.deepEqual(h.calls[1].cards.map(c => [c.values, c.force]), [[{ 'due date': { date: '2027-02-08' } }, ['due date']], [{ 'due date': { date: '2027-02-08' } }, ['due date']], [{ date: { date: '2027-02-10' }, 'due date': { date: '2027-02-09' } }, ['date', 'due date']], [{ 'due date': { date: '2027-02-08' } }, ['due date']]]);
  assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('Dew', row(0, 'dew'), 4).v, f.cell('O', row(1, 'o'), 5).v, f.cell('O', row(1, 'o'), 6).v, f.cell('Eye', row(2, 'junior'), 5).v], [day('2027-02-08'), day('2027-02-08'), day('2027-02-10'), day('2027-02-09'), day('2027-02-08')]);
  assert.deepEqual([h.toasts, h.errors, h.asked, h.updates], [[], [], [], []]);
});

test('a date that somebody has typed into the sheet is asked about, and the other rows go as they should', async t => {
  for (const yes of [true, false]) {
    const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later);
    f.cell('Boss', row(0, 'boss'), 4).v = day('2027-02-05'); h.yes = yes; await move();
    assert.deepEqual(h.asked, [['Boss', row(0, 'boss'), [{ key: 'due date', sheet: '2027-02-05', card: '2027-02-08' }]]]); assert.deepEqual(steps(h).slice(0, 3), [['sync', true, 2], ['sync', false, 1], ['update', undefined, 'boss']]);
    assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('Boss', row(1, 'boss'), 4).v], [day(yes ? '2027-02-08' : '2027-02-05'), day('2027-02-08')]); assert.deepEqual([h.errors, h.toasts.length], [[], 1]);
  }
});

test('of a card with two rows only the one that was changed by hand is asked about, and each of them once', async t => {
  const both = [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss', 'dew'] }], ['b', 'dew', { dueDate: '2027-02-01', assignees: ['dew'] }]], one = await sheet(t, both, () => later); one.h.yes = false;
  one.f.cell('Dew', one.row(0, 'dew'), 4).v = day('2027-02-05'); await one.move(); assert.deepEqual(one.h.asked.map(a => a[0]), ['Dew']); assert.deepEqual([one.f.cell('Boss', one.row(0, 'boss'), 4).v, one.f.cell('Dew', one.row(0, 'dew'), 4).v, one.f.cell('Dew', one.row(1, 'dew'), 4).v], [day('2027-02-08'), day('2027-02-05'), day('2027-02-08')]);
  const two = await sheet(t, both, () => later); for (const [tab, who] of [['Boss', 'boss'], ['Dew', 'dew']]) two.f.cell(tab, two.row(0, who), 4).v = day('2027-02-05'); two.h.yes = false; await two.move(); assert.deepEqual(two.h.asked.map(a => a[0]), ['Boss', 'Dew']); assert.deepEqual(two.f.cell('Boss', two.row(0, 'boss'), 4).v, day('2027-02-05'));
});

test('a date that was emptied by hand gets the new one in the same message, unless another one of its row was changed', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'o', { dueDate: '2027-02-01', mdTaken: '2027-02-03', assignees: ['o'] }]], (c, i) => i ? { ...later, mdTaken: '2027-02-10' } : later);
  f.cell('Boss', row(0, 'boss'), 4).v = ''; f.cell('O', row(1, 'o'), 5).v = ''; f.cell('O', row(1, 'o'), 6).v = day('2027-02-05'); h.yes = false; await move();
  assert.deepEqual(steps(h), [['sync', true, 2], ['sync', false, 1], ['update', undefined, 'o']]); assert.deepEqual(h.asked.map(a => a[2].map(c => c.key)), [['due date']]); assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('O', row(1, 'o'), 5).v, f.cell('O', row(1, 'o'), 6).v], [day('2027-02-08'), day('2027-02-10'), day('2027-02-05')]);
});

const missing = tab => [[`The cards were moved, but 1 row in the Google Sheet (${tab}) was not changed: not found there.`, { duration: 9000 }]];
test('a row that was deleted by hand does not come back, and it is said that it was not found', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'dew', { dueDate: '2027-02-01', assignees: ['dew'] }]], () => later), used = f.sheets.Boss.getLastRow();
  f.sheets.Boss.rows.splice(row(0, 'boss') - 1, 1); await move(); assert.equal(f.sheets.Boss.getLastRow(), used - 1); assert.equal(f.cell('Dew', row(1, 'dew'), 4).v.getTime(), day('2027-02-08').getTime()); assert.deepEqual([h.toasts, h.errors, steps(h)], [missing('Boss'), [], [['sync', true, 2], ['sync', false, 1], ['update', undefined, 'boss']]]);
});

test('the row of a deleted one is not taken for that of another card, though both have the same title', async t => {
  for (const old of [false, true]) {
    const { f, h, moved, move, row } = await sheet(t, [['a', 'boss', { topic: 'Poster', dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'boss', { topic: 'Poster', dueDate: '2027-02-01', assignees: ['boss'] }]], () => later), at = row(0, 'boss'), other = f.cell('Boss', row(1, 'boss'), 4);
    if (old) h.answer = body => body.action === 'sync' ? { ok: false, error: 'unknown action' } : f.post(body);
    f.sheets.Boss.rows.splice(at - 1, 1); await move([moved[0]]);
    assert.deepEqual([other.v, h.toasts, h.errors, h.asked], [day('2027-02-01'), missing('Boss'), [], []], old ? 'with an older script as well' : 'nothing of it was written');
  }
});

test('somebody who does not have the card any more keeps what stands in the old row, also when another one is asked about', async t => {
  const { f, h, moved, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss', 'dew'] }]], () => later), status = f.cell('Dew', row(0, 'dew'), 3);
  moved[0].before.assignees = moved[0].after.assignees = ['boss']; status.v = 'Completed'; f.cell('Boss', row(0, 'boss'), 4).v = day('2027-02-05'); h.yes = false; await move();
  assert.deepEqual([h.asked.map(a => a[0]), status.v, f.cell('Dew', row(0, 'dew'), 4).v], [['Boss'], 'Completed', day('2027-02-01')]); assert.deepEqual(h.calls.map(c => c.who || c.cards.map(x => x.who)), [['boss'], 'boss']); assert.deepEqual([h.calls[1].row, h.calls[1].title], [undefined, undefined], 'a row is found by its card alone');
});

test('the settings of the Sheet come later than the cards: the rows wait for them', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later); let ready, set = false; h.w.sheetReady = new Promise(yes => { ready = yes; }); h.w.sheetConfigured = () => set;
  const done = move(); for (let i = 0; i < 5; i++) await tick(); assert.deepEqual(h.calls, []); set = true; ready(); await done; assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, h.toasts], [day('2027-02-08'), []]);
});

test('Undo waits for its turn and puts the old dates back', async t => {
  const { f, h, moved, back, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'dew', { dueDate: '2027-02-02', assignees: ['dew'] }]], () => later);
  const first = move(), second = move(back(moved)); await first; assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('Dew', row(1, 'dew'), 4).v], [day('2027-02-08'), day('2027-02-08')]);
  await second; assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('Dew', row(1, 'dew'), 4).v], [day('2027-02-01'), day('2027-02-02')]); assert.deepEqual([h.toasts, h.errors, h.maxCalls], [[], [], 1]);
});

test('more than thirty rows go in portions, one after the other', async t => {
  const { f, h, move, row } = await sheet(t, Array.from({ length: 41 }, (_, i) => ['c' + i, 'boss', { dueDate: '2027-02-01', assignees: i ? ['boss'] : ['boss', 'junior'] }]), () => later);
  await move(); assert.deepEqual(steps(h), [['sync', true, 30], ['sync', false, 30], ['sync', true, 12], ['sync', false, 12]]); assert.equal(h.maxCalls, 1); for (const i of [0, 28, 29, 40]) assert.deepEqual(f.cell('Boss', row(i, 'boss'), 4).v, day('2027-02-08'));
});

test('only cards with a row are told, only for those who still have the card, and only when something of theirs changed', async t => {
  const { h, moved, move } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss', 'dew'] }], ['b', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['c', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['d', 'boss', { dueDate: '2027-02-01', mdTaken: '2027-02-01', assignees: ['boss'] }]], () => later);
  moved[0].before.assignees = moved[0].after.assignees = ['dew']; delete moved[1].before.sheetRows; moved[2].after = { ...moved[2].before }; moved[3].after = { ...moved[3].before, mdTaken: '2027-02-08' };
  await move(); assert.deepEqual(h.calls[0].cards.map(c => [c.cardId, c.who]), [['a', 'dew']], "the day of a shoot stands on O's tab only"); h.calls.length = 0;
  await move(moved.slice(1)); assert.deepEqual(h.calls, []); h.w.sheetConfigured = () => false; await move(); assert.deepEqual([h.calls, h.toasts, h.errors], [[], [], []]);
});

test('without an answer it is said once, with the tabs, and the next one goes on', async t => {
  const { h, move } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss', 'dew'] }], ['b', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later);
  h.answer = () => ({ ok: false, error: 'network error' }); await move(); assert.equal(h.calls.length, 1); assert.equal(h.toasts.length, 1); assert.equal(h.toasts[0][0], 'The cards were moved, but 3 rows in the Google Sheet (Boss, Dew) were not changed: ' + h.w.sheetReason({ ok: false, error: 'network error' }) + '.');
  h.toasts.length = 0; await move([{ ...(await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later)).moved[0] }]); assert.match(h.toasts[0][0], /^The cards were moved, but 1 row in the Google Sheet \(Boss\) was not changed: /);
  h.answer = () => { throw new Error('gone'); }; await move(); assert.equal(h.errors.length, 1); h.answer = null; h.errors.length = 0; h.calls.length = 0; await move(); assert.equal(h.calls.length, 2); assert.deepEqual(h.errors, []);
});

test('when the look went well but the message did not, that is said too', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later); h.answer = body => body.check ? f.post(body) : { ok: false, error: 'busy' }; await move(); assert.match(h.toasts[0][0], /but 1 row in the Google Sheet \(Boss\) was not changed/); assert.deepEqual(f.cell('Boss', row(0, 'boss'), 4).v, day('2027-02-01'));
});

test('an older script of the Sheet gets the rows one by one, and what fails there is said once', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'dew', { dueDate: '2027-02-01', assignees: ['dew'] }]], () => later), older = body => body.action === 'sync' ? { ok: false, error: 'unknown action' } : f.post(body);
  h.answer = older; await move(); assert.deepEqual(steps(h), [['sync', true, 2], ['update', undefined, 'boss'], ['update', undefined, 'dew']]); assert.deepEqual([f.cell('Boss', row(0, 'boss'), 4).v, f.cell('Dew', row(1, 'dew'), 4).v], [day('2027-02-08'), day('2027-02-08')]); assert.deepEqual(h.toasts, []);
  h.answer = body => body.action === 'update' ? { ok: false, error: 'busy' } : older(body); await move(); assert.equal(h.toasts.length, 1, 'not one message for each row'); assert.match(h.toasts[0][0], /but 2 rows in the Google Sheet \(Boss, Dew\) were not changed: /);
});

test('a row that could not be written goes by itself', async t => {
  const { f, h, move, row } = await sheet(t, [['a', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }], ['b', 'boss', { dueDate: '2027-02-01', assignees: ['boss'] }]], () => later);
  h.answer = body => { const res = f.post(body); if (body.action === 'sync' && !body.check) res.results[0] = { cardId: 'a', who: 'boss', result: 'error', error: 'write failed' }; return res; };
  await move(); assert.deepEqual(steps(h), [['sync', true, 2], ['sync', false, 2], ['update', undefined, 'boss']]); assert.equal(h.calls[2].cardId, 'a'); assert.deepEqual(f.cell('Boss', row(0, 'boss'), 4).v, day('2027-02-08')); assert.deepEqual(h.toasts, []);
});

/* ---- The Google Calendar ---- */
/* mine: whose calendars are connected on this page; answer(who, message): what the calendar says. h.now: the cards as the
   database has them, which is asked when it is their turn and moves them; h.cut: without a connection it says nothing. */
function calendar(answer = () => ({ ok: true, eventId: 'x' }), mine = ['boss', 'o']) {
  const h = { calls: [], toasts: [], errors: [], open: 0, most: 0, now: {}, cut: false };
  const ref = { doc: id => ({ id, async get() { if (h.cut) throw new Error('offline'); return { exists: id in h.now, data: () => ({ ...h.now[id] }) }; } }) };
  const db = { async runTransaction(fn) { if (h.cut) throw Object.assign(new Error('offline'), { code: 'unavailable' }); const out = [], res = await fn({ get: async doc => ({ exists: doc.id in h.now, data: () => ({ ...h.now[doc.id] }) }), update: (doc, change) => out.push([doc.id, plain(change)]) }); out.forEach(([id, change]) => Object.assign(h.now[id], change)); return res; } };
  const c = vm.createContext({ db, Date, MEMBER_ORDER: ['boss'], memberName: () => 'Boss', line: () => '', nm: w => w, labelOfStatus: () => '', fdt: d => d, taskAssignees: t => t.assignees || [], gcsConfigured: w => mine.includes(w), gcsTargetWs: w => mine.includes(w) ? w : mine.includes('boss') ? 'boss' : '', uiToast: text => h.toasts.push(text), uiConfirm: question => h.toasts.push(question.title), taskRef: () => ref, twinOf: () => null, UNDO: 0, hold: async () => {}, setTimeout: fn => setImmediate(fn), stampEdit: () => ({}), console: { error: (...e) => h.errors.push(e.join(' ')) },
    async call(who, message) { h.calls.push([who, plain(message)]); h.most = Math.max(h.most, ++h.open); await tick(); h.open--; return answer(who, message); } });
  c.window = c; vm.runInContext(earlierNames + between('  window.taskCalendarPayload=', '\n  };') + '\n  };\n' + between('  function payloadFor(task,taskId,who){', '  /* Live availability for the Overview.') + between('  var moving=', '  /* As long as an Undo is offered'), c); h.c = c;
  h.move = (...cards) => c.gcsMoveMany(cards.map(([id, who, before, change]) => { const was = { topic: 'Task ' + id, ...h.now[id], ...before }; h.now[id] = { ...was, ...change }; return { id, who, ref, before: was, after: { ...was, ...change } }; }));
  h.sent = () => h.calls.map(([, m]) => [m.taskId, m.date]);
  return h;
}
const linked = { gcalEventId: 'e1', gcalOwner: 'o', calendarAddedAt: 'then' };
test('entries move with their cards, one after the other, and nothing is said when all went well', async () => {
  const h = calendar(); await h.move(['a', 'boss', { ...linked, dueDate: '2027-02-01' }, later], ['b', 'boss', { dueDate: '2027-02-01' }, later], ['c', 'boss', { ...linked, gcalEventId: 'e3', gcalOwner: '', dueDate: '2027-02-05', mdTaken: '2027-02-03', mdStart: '09:00', mdEnd: '11:00', mdLocation: 'Hall' }, { mdTaken: '2027-02-10' }], ['d', 'boss', { ...linked, dueDate: '2027-02-05', mdTaken: '2026-12-01' }, later]);
  assert.deepEqual(h.calls, [['o', { action: 'update', taskId: 'a', eventId: 'e1', date: '2027-02-08', startTime: '', endTime: '' }], ['boss', { action: 'update', taskId: 'c', eventId: 'e3', date: '2027-02-10', startTime: '09:00', endTime: '11:00' }]], 'one that is in no calendar, and one of a shoot that has been, stay; a title or a place written there by hand is not sent for');
  assert.deepEqual([h.toasts, h.most], [[], 1]);
});

test('Undo pressed while the calendar is still slow: its entries end on their old day', async () => {
  let first; const h = calendar((who, m) => m.taskId === 'a' && !first ? new Promise(yes => { first = () => yes({ ok: true }); }) : { ok: true }), a = { ...linked, dueDate: '2027-02-01' }, back = { dueDate: '2027-02-01' };
  const moved = h.move(['a', 'boss', a, later], ['b', 'boss', a, later]); await tick(); assert.deepEqual(h.sent(), [['a', '2027-02-08']]);
  const undone = h.move(['a', 'boss', { ...a, ...later }, back], ['b', 'boss', { ...a, ...later }, back]); for (let i = 0; i < 5; i++) await tick(); assert.equal(h.calls.length, 1, 'one after the other');
  first(); await moved; await undone; assert.deepEqual(h.sent().slice(1), [['a', '2027-02-01'], ['b', '2027-02-01'], ['a', '2027-02-01'], ['b', '2027-02-01']], 'the first one sees by itself that its card has another day by now'); assert.deepEqual([h.most, h.toasts], [1, []]);
});

test('a card that is given a third day, its old one, or none, or is deleted while it waits for its turn: the calendar gets what is true then', async () => {
  let first; const h = calendar((who, m) => m.taskId === 'a' ? new Promise(yes => { first = () => yes({ ok: true }); }) : { ok: true }), card = { ...linked, dueDate: '2027-02-01' }, done = h.move(...['a', 'b', 'c', 'd', 'e', 'f'].map(id => [id, 'boss', card, later])); for (let i = 0; i < 3; i++) await tick();
  h.now.b = { ...h.now.b, dueDate: '2027-03-03' }; delete h.now.c; h.now.d = { ...h.now.d, mdStart: '14:00' }; h.now.e = { ...h.now.e, dueDate: '' }; h.now.f = { ...h.now.f, dueDate: '2027-02-01' }; first(); await done;
  assert.deepEqual(h.calls.map(([, m]) => [m.taskId, m.date, m.startTime]), [['a', '2027-02-08', ''], ['b', '2027-03-03', ''], ['d', '2027-02-08', '14:00'], ['e', '2027-02-08', ''], ['f', '2027-02-01', '']]); assert.deepEqual(h.toasts, []);
});

test('when the database cannot be asked, the entries go to the day to which their cards were moved', async () => {
  const h = calendar((who, m) => ({ ok: true, eventId: m.eventId })); h.cut = true; await h.move(['a', 'boss', { ...linked, dueDate: '2027-02-01' }, later], ['b', 'boss', { ...linked, dueDate: '2027-02-02' }, { dueDate: '2027-02-09' }]); assert.deepEqual(h.sent(), [['a', '2027-02-08'], ['b', '2027-02-09']]); assert.deepEqual([h.toasts, h.errors], [[], []]);
});

test('an entry that is just being made moves along, too, as soon as it is there', async () => {
  for (const made of [true, false]) {
    let done; const h = calendar(), card = { dueDate: '2027-02-01' }; h.c.inTurn('a', () => new Promise(yes => { done = yes; })); const moved = h.move(['a', 'boss', { ...card, gcalOwner: 'o', calendarAskedAt: new Date().toISOString(), calendarAskedDay: '2027-02-01' }, later], ['b', 'boss', card, later]); for (let i = 0; i < 5; i++) await tick(); assert.deepEqual(h.calls, []);
    Object.assign(h.now.a, { gcalOwner: null, calendarAskedAt: null, calendarAskedDay: null }, made ? linked : null); done(); await moved; assert.deepEqual([h.calls.map(([who, m]) => [who, m.taskId, m.eventId, m.date]), h.toasts], [made ? [['o', 'a', 'e1', '2027-02-08']] : [], []]);
  }
});

const UNSAVED = '"Task a" is in the calendar, but the link between the card and its entry could not be saved. Please press the calendar button on the card once more.';
test('the event moves while the entry of a card is being made: it ends on the new day, also when the database cannot be asked any more', async () => {
  const start = async answer => { let go; const h = calendar((who, m) => m.action === 'create' && !go ? new Promise(yes => { go = value => yes(value); }) : answer(m)), card = { topic: 'Task a', dueDate: '2027-02-01' }; h.now.a = { ...card }; const wait = async () => { for (let i = 0; i < 5; i++) await tick(); }, made = h.c.gcsPut('boss', 'a', card); await wait(); const moved = h.move(['a', 'boss', card, later]); await wait(); assert.deepEqual(h.sent(), [['a', '2027-02-01']]); h.go = async (value, cut) => { h.cut = cut; go(value); await made; await moved; return h.calls.map(([, m]) => [m.action, m.eventId, m.date]).slice(1); }; return h; };
  const h = await start(m => ({ ok: true, eventId: m.eventId })); assert.deepEqual([await h.go({ ok: true, eventId: 'g1' }, false), h.toasts, h.now.a.gcalEventId], [[['update', 'g1', '2027-02-08'], ['update', 'g1', '2027-02-08']], ['Added to the calendar', 'Calendar event updated'], 'g1'], 'the one who made it sees that it has moved, and so does the one who moves it');
  const cut = await start(() => ({ ok: true, eventId: 'g1' })); assert.deepEqual([await cut.go({ ok: true, eventId: 'g1' }, true), cut.toasts], [[['update', '', '2027-02-08']], [UNSAVED, UNSAVED]], 'without the link it is found by its mark'); assert.ok(cut.now.a.calendarAskedAt, 'and that is what the card still says');
  /* Nobody knows whether it was made: it is looked for. */
  const lost = { ok: false, lost: true, error: 'network' }; let times = 0; const there = await start(m => times++ ? { ok: true, eventId: 'g1' } : lost); assert.deepEqual([await there.go(lost, false), there.toasts], [[['update', undefined, '2027-02-01'], ['update', '', '2027-02-08']], ['No clear answer from the calendar']]);
  const none = await start(() => ({ ok: false, error: 'not found' })); assert.deepEqual([await none.go(lost, false), none.toasts], [[['update', undefined, '2027-02-01'], ['update', '', '2027-02-08']], ['No clear answer from the calendar', '1 of these cards may still be on the old day in the Google Calendar. Please look there, and move it by hand.']], 'it may still come, onto the old day');
});

test('when something breaks on the way, the next ones go all the same', async () => {
  const two = calendar((who, m) => { if (m.taskId === 'a') throw new Error('broken'); return { ok: true }; }), due = { ...linked, dueDate: '2027-02-01' }; await two.move(['a', 'boss', due, later], ['b', 'boss', due, later]); assert.deepEqual([two.sent().length, two.errors.length, two.toasts], [2, 1, ['1 of these cards may still be on the old day in the Google Calendar. Please look there, and move it by hand.']]);
  const h = calendar(() => { throw new Error('broken'); }), card = { ...linked, dueDate: '2027-02-01' }; await h.move(['a', 'boss', card, later]); assert.equal(h.errors.length, 1); await h.move(['b', 'boss', card, later]); assert.deepEqual(h.sent(), [['a', '2027-02-08'], ['b', '2027-02-08']]);
});

test('entries that stayed on the old day are said once', async () => {
  const refused = calendar(who => ({ ok: false, error: 'wrong secret' })); await refused.move(['a', 'boss', { ...linked, dueDate: '2027-02-01' }, later], ['b', 'boss', { ...linked, dueDate: '2027-02-01' }, later]); assert.deepEqual(refused.toasts, ['2 of these cards may still be on the old day in the Google Calendar. Please look there, and move them by hand.']);
  const byHand = calendar(() => ({ ok: false, error: 'not found' })); await byHand.move(['a', 'boss', { calendarAddedAt: 'then', dueDate: '2027-02-01' }, later], ['b', 'boss', { ...linked, dueDate: '2027-02-01' }, later]); assert.deepEqual(byHand.toasts, ['1 of these cards may still be on the old day in the Google Calendar. Please look there, and move it by hand.'], 'one that was taken out of the calendar by hand is on no wrong day');
  const none = calendar(undefined, []); await none.move(['a', 'boss', { ...linked, gcalOwner: '', dueDate: '2027-02-01' }, later]); assert.deepEqual([none.calls, none.toasts.length], [[], 1]);
  const lost = calendar(() => undefined); await lost.move(['a', 'boss', { ...linked, dueDate: '2027-02-01' }, later]); assert.equal(lost.toasts.length, 1);
});

test('an entry for which Google has lost its answer moves along: it is looked for where it was asked for, and from then on the card knows it', async () => {
  const asked = { gcalOwner: 'o', calendarAskedAt: new Date().toISOString(), dueDate: '2027-02-01' }, none = { ok: false, error: 'not found' }, STAYED = ['1 of these cards may still be on the old day in the Google Calendar. Please look there, and move it by hand.'];
  for (const cut of [false, true]) { const h = calendar(() => ({ ok: true, eventId: 'late' })); h.cut = cut; await h.move(['a', 'boss', asked, later]); await tick(); assert.deepEqual([h.calls, h.toasts, h.now.a.gcalEventId, h.now.a.gcalOwner, h.now.a.calendarAskedAt], [[['o', { action: 'update', taskId: 'a', eventId: '', date: '2027-02-08', startTime: '', endTime: '' }]], ...(cut ? [[UNSAVED], undefined, 'o', asked.calendarAskedAt] : [[], 'late', 'o', null])]); }
  const early = calendar(() => none); await early.move(['a', 'boss', asked, later]); assert.deepEqual([early.calls[0][0], early.toasts, 'gcalEventId' in early.now.a], ['o', STAYED, false]);
  const past = calendar(() => none); await past.move(['a', 'boss', { ...asked, calendarAskedAt: '2026-12-01T10:00:00.000Z' }, later]); assert.deepEqual([past.calls.length, past.toasts], [1, []], 'by now it is certain that there is none');
  /* An old entry was taken out by hand, and the answer about the new one was lost. */
  const again = calendar(() => ({ ok: true, eventId: 'new' })); await again.move(['a', 'boss', { ...asked, gcalEventId: 'old' }, later]); await tick(); assert.equal(again.now.a.gcalEventId, 'new'); const not = calendar(() => none); await not.move(['a', 'boss', { ...asked, gcalEventId: 'old' }, later]); assert.deepEqual(not.toasts, STAYED);
  /* A card that knows its entry is not written again, whatever the script says of the id. */
  for (const said of [{ eventId: 'e1' }, {}]) { const h = calendar(() => ({ ok: true, ...said })); await h.move(['a', 'boss', { ...linked, dueDate: '2027-02-01' }, later]); await tick(); assert.deepEqual([h.now.a.calendarAddedAt, h.now.a.gcalEventId, h.errors.length], ['then', 'e1', 0]); }
  /* The link is refused: it has moved all the same, and nothing else is said. */
  const no = calendar(() => ({ ok: true, eventId: 'late' })); const moved = no.move(['a', 'boss', asked, later]); Object.freeze(no.now.a); await moved; await tick(); assert.deepEqual([no.sent(), no.toasts, no.errors.length], [[['a', '2027-02-08']], [UNSAVED], 1]);
});

test("an entry in the calendar of a colleague that is not connected here is not looked for in one's own", async () => {
  const h = calendar(() => ({ ok: false, error: 'not found' }), ['dew']); await h.move(['a', 'dew', { ...linked, dueDate: '2027-02-01' }, later]); assert.deepEqual([h.calls, h.toasts.length], [[], 1]);
});
