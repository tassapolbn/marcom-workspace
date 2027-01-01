/* Step 172: the lists change in place, as they do when another answer comes from the database. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { boardPage, plain } from './board-page.mjs';

const page = (more = {}) => boardPage({ role: 'o' }).put('boss', 'p', 'pending', { project: true, ...more });
const ids = (h, project = h.find('p')) => Array.from(h.c.MarcomProjects.parts(project), part => part.card.id);
const part = { projectId: 'p' };

test('each part stands once, even a shared one on two tabs or on none', () => {
  const h = page().put('dew', 'a', 'pending', part).put('o', 'b', 'waiting', part).put('junior', 'c', 'done', part)
    .share('d', 'in-progress', ['dew', 'o'], part).share('e', 'on-hold', ['junior', 'boss'], part).share('f', 'canceled', [], part)
    .put('boss', 'g', 'pending', { projectId: 'another' });
  const p = h.c.MarcomProjects, parts = p.parts(h.find('p'));
  assert.deepEqual(Array.from(parts, ({ who, card, people, state }) => [card.id, who, [...people], state]), [
    ['a', 'dew', ['dew'], 'todo'], ['b', 'o', ['o'], 'busy'], ['c', 'junior', ['junior'], 'done'],
    ['d', 'o', ['dew', 'o'], 'busy'], ['e', 'junior', ['junior', 'boss'], 'busy'], ['f', '', [], 'out']
  ]);
  for (const at of parts) {
    assert.equal(at.card, h.find(at.card.id));
    assert.deepEqual(plain(p.of(at.card)), { who: 'boss', card: h.find('p') });
  }
});

test('find looks on the shared list first, then on the own lists in team order', () => {
  const moved = { project: true, firstId: 'p' };
  const h = page().put('dew', 'next', 'pending', moved).share('shared', 'pending', ['dew', 'o'], moved), p = h.c.MarcomProjects;
  assert.deepEqual(plain(p.find('p')), { who: 'o', card: h.find('shared') });
  h.c.__cur = { role: 'admin' };
  assert.equal(p.find('p').who, 'dew');
  h.change('shared', { assignees: [] });
  assert.equal(p.find('p').who, '');
  h.c.eventTasks.pop();
  assert.equal(p.find('p').who, 'boss');
  h.own.boss.pop();
  assert.equal(p.find('p').who, 'dew');
});

test('named parts lead, then time added, time made and key settle ties across lists', () => {
  const h = page({ projectOrder: ['z', 'gone', 'y', 'z'] });
  const same = { ...part, projectAt: 10 };
  h.put('boss', 'y', 'done', part).put('dew', 'z', 'pending', { ...part, projectAt: 30 })
    .put('dew', 'c', 'pending', { ...same, createdAt: { toMillis: () => 2 } })
    .put('o', 'b', 'pending', { ...same, createdAt: 2 }).put('junior', 'd', 'pending', { ...same, createdAt: 1 })
    .share('a', 'pending', ['o'], { ...part, projectAt: 20 }).share('x', 'pending', [], part);
  assert.deepEqual(ids(h), ['z', 'y', 'x', 'd', 'b', 'c', 'a']);
});

test('progress keeps old work and leaves canceled parts out of the count', () => {
  const h = page(), progress = () => plain(h.c.MarcomProjects.progress(h.find('p')));
  const empty = { all: 0, done: 0, states: [], full: false };
  assert.deepEqual(progress(), { ...empty, text: 'No parts yet' });
  h.share('b', 'canceled', ['dew'], part);
  assert.deepEqual(progress(), { ...empty, text: 'All parts are canceled' });
  h.put('o', 'a', 'done', { ...part, doneOn: '2025-01-01' }).put('dew', 'c', 'waiting', part).put('boss', 'd', 'pending', part);
  assert.ok(h.c.isAutoArchived(h.find('a')));
  assert.deepEqual(progress(), { all: 3, done: 1, states: ['done', 'busy', 'todo'], full: false, text: '1 of 3 done' });
  h.change('c', { status: 'done' }).change('d', { status: 'done' });
  assert.deepEqual(progress(), { all: 3, done: 3, states: ['done', 'done', 'done'], full: true, text: '3 of 3 done' });
});

test('switching a project off and on leaves its parts and their order alone', () => {
  const h = page({ projectOrder: ['b', 'a'] }).put('o', 'a', 'pending', part).share('b', 'done', ['dew'], { ...part, projectAt: 5 });
  const p = h.c.MarcomProjects, before = plain(p.parts(h.find('p')));
  assert.deepEqual(plain(p.off()), { project: false });
  h.change('p', p.off());
  assert.deepEqual(ids(h), []);
  assert.equal(p.find('p'), null);
  assert.equal(p.of(h.find('a')), null);
  assert.deepEqual(before.map(at => h.find(at.card.id)), before.map(at => at.card));
  assert.deepEqual(plain(p.on()), { project: true });
  h.change('p', p.on());
  assert.deepEqual(plain(p.parts(h.find('p'))), before);
  assert.equal(p.of(h.find('a')).card, h.find('p'));
});

test('a deleted project comes back with its parts, and a part can be deleted too', () => {
  const h = page().put('dew', 'a', 'pending', part), p = h.c.MarcomProjects;
  const project = h.own.boss.pop();
  assert.equal(p.find('p'), null);
  assert.equal(p.of(h.find('a')), null);
  h.own.boss.push(project);
  assert.equal(p.of(h.find('a')).card, project);
  assert.deepEqual(ids(h), ['a']);
  h.own.dew.pop();
  assert.deepEqual(ids(h), []);
});

test('the first id keeps the project and a moved part in its place', () => {
  const h = page({ projectOrder: ['z'] }).put('o', 'a', 'pending', part).put('dew', 'z', 'pending', part), p = h.c.MarcomProjects;
  h.own.junior.push({ ...h.own.boss.pop(), id: 'new', firstId: 'p' });
  assert.deepEqual(plain(p.of(h.find('z'))), { who: 'junior', card: h.find('new') });
  assert.equal(p.find('new'), null);
  assert.deepEqual(ids(h, h.find('new')), ['z', 'a']);
  h.own.o.push({ ...h.own.dew.pop(), id: 'moved', firstId: 'z' });
  assert.deepEqual(ids(h, h.find('new')), ['moved', 'a']);
  assert.equal(p.parts(h.find('new'))[0].who, 'o');
  assert.equal(p.of(h.find('moved')).card, h.find('new'));
});

test('a project cannot itself be a part', () => {
  const h = page().put('o', 'a', 'pending', part), p = h.c.MarcomProjects;
  assert.deepEqual(ids(h), ['a']);
  h.change('a', p.on());
  assert.deepEqual(ids(h), []);
  assert.equal(p.of(h.find('a')), null);
  assert.equal(p.find('a').card, h.find('a'));
});

test('Boss and the owner may change an own card, the whole team a shared one', () => {
  const h = page().put('o', 'a', 'pending', part).share('b', 'pending', ['dew'], part), p = h.c.MarcomProjects;
  const [own, shared] = p.parts(h.find('p'));
  assert.equal(p.may(own), true);
  h.c.__cur = { role: 'member', workspace: 'junior' };
  assert.equal(p.may(own), false);
  assert.equal(p.may(shared), true);
  h.c.__cur = { role: 'admin' };
  assert.equal(p.may(own), true);
  assert.equal(p.may(shared), true);
  for (const user of [{ role: 'member' }, null]) {
    h.c.__cur = user;
    assert.equal(p.may(own), false);
    assert.equal(p.may(shared), false);
  }
});

test('old cards and odd field values do no harm', () => {
  const h = page({ projectOrder: 'x' }).put('dew', 'old').put('o', 'a', 'pending', { ...part, project: 'yes', projectAt: '5' })
    .put('o', 'x', 'pending', { ...part, projectAt: 1 });
  const p = h.c.MarcomProjects, old = h.find('old');
  assert.equal(p.keyOf(null), '');
  assert.equal(p.keyOf(old), 'old');
  assert.equal(p.stateOf(old), 'todo');
  assert.equal(p.of(old), null);
  assert.equal(p.isProject(old), false);
  assert.equal(p.isProject(h.find('a')), false);
  assert.deepEqual(ids(h, old), []);
  assert.deepEqual(ids(h), ['a', 'x']);
});

test('the fields to save use the first id, the page clock and a separate list of distinct keys', () => {
  const h = boardPage(), p = h.c.MarcomProjects, keys = ['b', 'a', 'b', 'c'];
  const fields = p.order(keys);
  assert.deepEqual(keys, ['b', 'a', 'b', 'c']);
  keys.pop();
  assert.deepEqual(plain(fields), { projectOrder: ['b', 'a', 'c'] });
  assert.deepEqual(plain(p.into({ id: 'new', firstId: 'p' })), { projectId: 'p', projectAt: h.c.Date.now() });
  assert.deepEqual(plain(p.out()), { projectId: '' });
  assert.deepEqual(h.writes, []);
});
