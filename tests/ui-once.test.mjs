/* What is saved in one go counts once, also when only the answer of the database gets lost and it asks for the same once more:
   assets/once.js by itself, and what the tools make of it. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../assets/once.js', import.meta.url), 'utf8');

/* A small database as strict as the real one: a moment is kept as one of its own kind, the moment of the saving is filled in by
   itself, and what is deleted is gone. plan: what happens to the next savings. A function: somebody else is quicker, and does that;
   {lost}: it arrives, but its answer does not, and then that happens. h.runs: how often the step was asked. */
class Field { constructor(what) { this.what = what; } isEqual(other) { return this.what === other.what; } static delete() { return new Field('delete'); } static serverTimestamp() { return new Field('time'); } }
class Stamp { constructor(ms) { this.ms = ms; } toMillis() { return this.ms; } }
const kept = x => x instanceof Field ? new Stamp(5) : Object.prototype.toString.call(x) === '[object Date]' ? new Stamp(+x) : x instanceof Stamp ? new Stamp(x.ms) : Array.isArray(x) ? x.map(kept) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([name, v]) => [name, kept(v)])) : x;
function base(docs, ...plan) {
  const h = { docs: Object.fromEntries(Object.entries(docs).map(([id, data]) => [id, kept(data)])), runs: 0, saved: 0 }, doc = id => ({ id });
  const commit = out => { h.saved++; for (const [how, { id }, data, more] of out) {
    if (how === 'delete') { delete h.docs[id]; continue; }
    const next = how === 'set' && !more.merge ? {} : { ...h.docs[id] }; for (const [name, value] of Object.entries(data)) {
      const names = how === 'update' ? name.split('.') : [name], last = names.pop(), at = names.reduce((into, part) => into[part] = { ...into[part] }, next); /* "a.b" is the part b of a */
      if (value instanceof Field && value.what === 'delete') delete at[last]; else at[last] = kept(value);
    } h.docs[id] = next;
  } };
  const db = { async runTransaction(fn) {
    for (;;) {
      const out = [], result = await fn({ get: async ref => { assert.equal(out.length, 0, 'all is read before anything is written'); const data = h.docs[ref.id]; return { exists: !!data, data: () => data && kept(data) }; }, set: (...a) => out.push(['set', ...a]), update: (...a) => out.push(['update', ...a]), delete: ref => out.push(['delete', ref]) }), now = plan.shift();
      if (typeof now === 'function') { now(h.docs); continue; }
      commit(out); if (!now) return result; now.lost(h.docs);
    }
  } };
  const timers = [], c = vm.createContext({ db, navigator: { onLine: true }, setTimeout: (fn, ms) => timers.push([fn, ms]), firebase: { firestore: { FieldValue: Field } } }); c.window = c; vm.runInContext(code, c);
  return Object.assign(h, { doc, db, c, timers, save: step => c.MarcomOnce.save(turn => { h.runs++; return step(turn); }) });
}
/* One that takes a card and says what it was. */
const take = h => h.save(turn => turn.get(h.doc('a')).then(card => { if (!card.exists || card.data().status !== 'new') return 'too late'; turn.update(h.doc('a'), { status: 'mine', at: Field.serverTimestamp(), old: Field.delete(), done: new Date(7), more: { list: ['x', { y: 1 }], since: new Date(9) } }); return 'it was ' + card.data().status; }));
const NEW = { a: { status: 'new', old: 1, title: 'Poster' } }, LOST = { lost() {} };

test('it is saved and answered: the step is asked once, and its answer is given', async () => {
  const h = base(NEW); assert.deepEqual([await take(h), h.runs, h.saved, h.docs.a.status, 'old' in h.docs.a], ['it was new', 1, 1, 'mine', false]);
});

test('only the answer got lost: the step is not asked again, and what it answered counts', async () => {
  const h = base(NEW, LOST); assert.deepEqual([await take(h), h.runs, h.docs.a.status], ['it was new', 1, 'mine']);
  const often = base(NEW, LOST, LOST, LOST); assert.deepEqual([await take(often), often.runs], ['it was new', 1], 'however often it gets lost');
  const all = base({ a: { n: 1 }, b: { n: 2 } }, LOST), out = await all.save(turn => Promise.all(['a', 'b'].map(id => turn.get(all.doc(id)))).then(docs => { turn.delete(all.doc('a')); turn.set(all.doc('c'), { n: 3, at: Field.serverTimestamp() }); turn.set(all.doc('b'), { m: 4 }, { merge: true }); return docs.map(doc => doc.exists); }));
  assert.deepEqual([out, all.runs, Object.keys(all.docs), all.docs.b], [[true, true], 1, ['b', 'c'], { n: 2, m: 4 }], 'a new one, one that is gone and a change of one are all known again');
});

test('somebody else was quicker: the step looks at what is there by then', async () => {
  const h = base(NEW, docs => { docs.a.status = 'theirs'; }); assert.deepEqual([await take(h), h.runs, h.docs.a.status], ['too late', 2, 'theirs']);
  const other = base(NEW, docs => { docs.a.title = 'Flyer'; }); assert.deepEqual([await take(other), other.runs, other.docs.a.status, other.docs.a.title], ['it was new', 2, 'mine', 'Flyer']);
  /* It had nothing to write the first time: that is no proof that anything has arrived. */
  const none = base({ a: { status: 'theirs' } }, docs => { docs.a.status = 'new'; }); assert.deepEqual([await take(none), none.runs, none.docs.a.status], ['it was new', 2, 'mine']);
  /* The answer of the last run counts, not that of the one before. */
  const both = base({ a: { status: 'new', n: 1 } }, docs => { docs.a.n = 2; }, LOST), n = await both.save(turn => turn.get(both.doc('a')).then(card => { turn.update(both.doc('a'), { status: 'mine' }); return card.data().n; })); assert.deepEqual([n, both.runs], [2, 2]);
});

test('it has arrived only when everything is as it was written', async () => {
  const other = { status: 'theirs', at: undefined, old: 1, done: new Stamp(8), more: { list: ['x', { y: 1 }, 'z'], since: new Stamp(9) } };
  for (const [name, value] of Object.entries(other)) {
    const h = base(NEW, { lost(docs) { if (value === undefined) delete docs.a[name]; else docs.a[name] = value; } }); assert.deepEqual([await take(h), h.runs], ['too late', 2], name);
  }
  const more = base(NEW, { lost(docs) { docs.a.title = 'Flyer'; } }); assert.deepEqual([await take(more), more.runs, more.docs.a.title], ['it was new', 1, 'Flyer'], 'what it has not written does not matter');
  const none = base({ a: { n: 1 } }, { lost(docs) { delete docs.a.n; } }); let asked = 0; await none.save(turn => turn.get(none.doc('a')).then(() => { asked++; turn.update(none.doc('a'), { n: null }); })); assert.equal(asked, 1, 'empty, or not there at all: that is the same');
  const carry = (h, asked = []) => h.save(turn => turn.get(h.doc('a')).then(card => { asked.push(card.exists); if (card.exists) { turn.delete(h.doc('a')); turn.set(h.doc('b'), { n: 1 }); } return asked; }));
  assert.deepEqual(await carry(base({ a: { n: 1 } }, LOST)), [true]);
  assert.deepEqual(await carry(base({ a: { n: 1 } }, { lost(docs) { docs.a = { n: 1 }; } })), [true, true], 'one that was deleted is there again');
  assert.deepEqual(await carry(base({ a: { n: 1 } }, { lost(docs) { delete docs.b; } })), [true, false], 'one that was made has gone');
});

test('a part of a document, "a.b", has arrived when that part is as it was written, and not before', async () => {
  const LISTS = { a: { lists: { x: { name: 'X' }, y: { name: 'Y' } } } }, change = h => h.save(turn => turn.get(h.doc('a')).then(doc => { turn.update(h.doc('a'), { 'lists.x': Field.delete(), 'lists.y': { name: 'New' } }); return Object.keys(doc.data().lists).join(); }));
  const lost = base(LISTS, LOST); assert.deepEqual([await change(lost), lost.runs], ['x,y', 1]); assert.deepEqual(lost.docs.a, { lists: { y: { name: 'New' } } });
  const quick = base(LISTS, docs => { docs.a.lists.z = { name: 'Z' }; }); assert.deepEqual([await change(quick), quick.runs, quick.saved], ['x,y,z', 2, 1]); assert.deepEqual(quick.docs.a, { lists: { y: { name: 'New' }, z: { name: 'Z' } } }, 'one that is only to be taken away is not taken for gone');
  const only = base(LISTS, docs => { docs.a.lists.z = { name: 'Z' }; }), off = await only.save(turn => turn.get(only.doc('a')).then(() => { turn.update(only.doc('a'), { 'lists.x': Field.delete() }); return 'off'; })); assert.deepEqual([off, only.runs], ['off', 2]); assert.deepEqual(Object.keys(only.docs.a.lists), ['y', 'z']);
});

test('what this page has changed before, and what is still on its way on another road, goes first', async () => {
  const later = () => new Promise(done => setImmediate(done)), h = base(NEW); let arrive; h.db.waitForPendingWrites = () => new Promise(done => { arrive = done; });
  const saving = take(h); await later(); assert.equal(h.runs, 0, 'it waits'); h.docs.a.title = 'Flyer'; arrive(); assert.deepEqual([await saving, h.runs, h.docs.a.title, h.docs.a.status], ['it was new', 1, 'Flyer', 'mine']);
  const slow = base(NEW); slow.db.waitForPendingWrites = () => new Promise(() => {}); const going = take(slow); await later(); assert.deepEqual([slow.runs, slow.timers.map(([, ms]) => ms)], [0, [10000]]); slow.timers[0][0](); assert.equal(await going, 'it was new', 'after ten seconds nobody waits any more');
  const out = base(NEW); out.db.waitForPendingWrites = () => Promise.reject(new Error('somebody else has signed in')); assert.equal(await take(out), 'it was new');
  const off = base(NEW); off.c.navigator.onLine = false; off.db.waitForPendingWrites = () => assert.fail('without a connection it is tried at once, so that it is said soon'); assert.equal(await take(off), 'it was new');
});

test('what the step refuses, and what the database refuses, is handed on', async () => {
  const h = base(NEW), late = { late: true }; await assert.rejects(() => h.save(() => Promise.reject(late)), e => e === late); assert.equal(h.saved, 0);
  const c = vm.createContext({ db: { runTransaction: () => Promise.reject(late) }, firebase: { firestore: { FieldValue: Field } } }); c.window = c; vm.runInContext(code, c); await assert.rejects(() => c.MarcomOnce.save(() => Promise.resolve()), e => e === late);
});
