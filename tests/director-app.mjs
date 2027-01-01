/* The app of whoever has signed in, with the block of the Director's requests out of index.html, on the boards of board-page.mjs:
   for the tests of what comes from the Team Board. */
import vm from 'node:vm';
import { boardPage, html, plain } from './board-page.mjs';
import { boardActions } from './team-board-fixture.mjs';

export const link = 'https://drive.example/draft';
export const lines = n => Array.from({ length: n }, (_, i) => ({ did: i % 2 ? 'changes' : 'asked', by: i % 2 ? 'director' : 'dew', on: '2026-12-10', round: 1, of: 'director' }));
/* A card on Dew's board that asks the Director, for the second time. */
export const asking = (more = {}, approval = {}) => ({ __id: 'a', topic: 'Open Day brochure', status: 'waiting', waitWho: 'director', waitFor: 'The Director', waitSince: '2026-12-10', dueDate: '2026-12-20', ...more,
  approval: { state: 'asked', of: 'director', by: 'dew', on: '2026-12-10', round: 2, link, say: 'The cover only', last: {}, log: lines(3), ...approval } });
export const without = (thing, ...names) => { const rest = { ...thing }; names.forEach(name => delete rest[name]); return rest; };
export const answerOf = (card, more = {}) => ({ __id: 'n', status: 'new', action: 'approve', sentence: 'Approved', from: 'Khun Miki', note: '', taskKey: 'dew_tasks/a', taskColl: 'dew_tasks', taskId: 'a', taskTopic: card.topic, owners: ['dew'], question: boardActions.questionOf(card), createdAtIso: '2026-12-16T19:00:00.000Z', ...more });

const dirq = html.match(/<script id="dirq-script">([\s\S]*?)<\/script>/)[1];
/* The app of whoever has signed in, with the block of the Director's requests. notes: what the database holds of them. */
export const app = (role, notes = {}) => {
  const h = boardPage({ role, open: role === 'admin' ? 'boss' : role, docs: Object.fromEntries(Object.entries(notes).map(([id, note]) => ['director_notes/' + id, note])) }), { c } = h;
  Object.assign(h, { sheet: [], mirror: [], said: () => h.toasts.map(t => t.text), hearNotes() { h.told({ docs: Object.entries(h.docs).filter(([path, data]) => path.startsWith('director_notes/') && data && data.status === 'new').map(([path, data]) => ({ id: path.split('/')[1], data: () => data })) }); return h; } });
  c.sheetSyncEdit = (who, id, before, after, list) => h.sheet.push({ who, id, before: plain(before), after: plain(after), list: list.list }); c.rcMirrorStatus = (id, status) => h.mirror.push([id, status]);
  c.renderBoss = () => h.draw(); c.stampEdit = () => ({ lastEditedBy: role + '@example.test' });
  c.firebase.firestore = Object.assign(() => ({ collection: name => ({ where: () => ({ onSnapshot(fn) { h.told = fn; } }), doc: id => c.db.collection(name).doc(id) }) }), c.firebase.firestore);
  c.answered = () => {}; vm.runInContext(dirq, c);
  return h;
};
/* A card that asks, as it was asked in the app, and the note of the Director's answer as the server writes it. */
export const inApp = (h, who = 'dew', more = {}) => { const { __id, ...card } = asking({ dzStatus: who === 'dew' ? 'Review' : undefined, requestId: 'r1', ...more }); if (who === 'shared') h.share('a', card.status, ['o', 'junior'], card); else h.put(who, 'a', card.status, card); return h.draw(); };
export const noteFor = (more = {}, coll = 'dew_tasks', owners = ['dew']) => without(answerOf(asking(), { taskKey: coll + '/a', taskColl: coll, owners, ...more }), '__id');
export const changes = { action: 'changes', sentence: 'Changes wanted', note: 'A larger logo' };
export const settle = async h => { for (let i = 0; i < 4; i++) await h.settle(); return h; };
