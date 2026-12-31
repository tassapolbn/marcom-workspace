/* Step 139: the Director answers on the Team Board. The server keeps one answer for each question and refuses it on a card
   that does not ask; the page shows what waits for the Director and sends the answer; the app of the card's owner, or of
   Boss, puts it on the card. The real server functions (team-board-fixture.mjs), the page's own script and the app's own
   boards (board-page.mjs) run here on small pages. Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, html, plain } from './board-page.mjs';
import { miniDom } from './mini-dom.mjs';
import { boardActions, renderTeamBoard, sendBoardAction } from './team-board-fixture.mjs';

const link = 'https://drive.example/draft', { questionOf } = boardActions;
const lines = n => Array.from({ length: n }, (_, i) => ({ did: i % 2 ? 'changes' : 'asked', by: i % 2 ? 'director' : 'dew', on: '2026-12-10', round: 1, of: 'director' }));
/* A card on Dew's board that asks the Director, for the second time. */
const asking = (more = {}, approval = {}) => ({ __id: 'a', topic: 'Open Day brochure', status: 'waiting', waitWho: 'director', waitFor: 'The Director', waitSince: '2026-12-10', dueDate: '2026-12-20', ...more,
  approval: { state: 'asked', of: 'director', by: 'dew', on: '2026-12-10', round: 2, link, say: 'The cover only', last: {}, log: lines(3), ...approval } });
const without = (thing, ...names) => { const rest = { ...thing }; names.forEach(name => delete rest[name]); return rest; };

/* ---- The server ---- */
const send = (body = {}, { card = asking(), coll = 'dew_tasks', ...more } = {}) => sendBoardAction({ collections: { [coll]: card ? [card] : [] }, ...more,
  body: { coll, docId: 'a', action: 'approve', from: 'Khun Miki', question: '2.3', ...body } });

test('an answer is kept as a note for the owner of the card, and told in Team Chat; the card itself is not touched', async () => {
  const yes = await send({ value: 'x' }), { director_notes: [note], chat_messages: [chat] } = yes.written;
  assert.deepEqual([yes.statusCode, yes.body.ok, yes.body.sentence, yes.body.id], [200, true, 'Approved', 'answer_dew_tasks_a_2.3']);
  assert.deepEqual(Object.keys(yes.written).sort(), ['chat_messages', 'director_notes']); assert.equal(yes.written.director_notes.length, 1);
  assert.deepEqual(without(plain(note), 'createdAtIso'), { __id: 'answer_dew_tasks_a_2.3', action: 'approve', actionLabel: 'Approved', actionShort: 'Approved', sentence: 'Approved', value: '', note: '', from: 'Khun Miki',
    taskKey: 'dew_tasks/a', taskColl: 'dew_tasks', taskId: 'a', taskTopic: 'Open Day brochure', owners: ['dew'], status: 'new', source: 'team-board', question: '2.3', createdAt: 'server-timestamp' });
  assert.equal(chat.text, 'Khun Miki answered on the Team Board: Open Day brochure - Approved (for Dew)');

  const no = await send({ action: 'changes', note: ' 1. A larger logo\n2. The date\u0007 ' }, { card: asking({ assignees: ['o', 'junior'] }), coll: 'event_tasks' });
  assert.equal(no.statusCode, 200);
  assert.deepEqual([no.written.director_notes[0].sentence, no.written.director_notes[0].note, plain(no.written.director_notes[0].owners)], ['Changes wanted', '1. A larger logo\n2. The date', ['o', 'junior']], 'the lines of a list stay, other control characters do not');
  assert.equal(no.written.chat_messages[0].text, 'Khun Miki answered on the Team Board: Open Day brochure - Changes wanted - "1. A larger logo\n2. The date" (for O, Eye)');
  assert.equal((await send({ action: 'comment', note: 'Well done', question: '' }, { card: { __id: 'a', topic: 'Poster', status: 'pending' } })).written.chat_messages[0].text, 'Khun Miki asked on the Team Board: Poster - Other comment or instruction - "Well done" (for Dew)');
});

test('both answers need a name, and changes need a few words', async () => {
  for (const [body, words] of [[{ from: ' ' }, /add your name/], [{ action: 'changes' }, /^Please say in a few words what should change\.$/], [{ action: 'changes', note: ' \n ' }, /what should change/], [{ action: 'comment', note: '' }, /^Please write your comment\.$/]]) {
    const reply = await send(body); assert.equal(reply.statusCode, 400); assert.match(reply.body.error, words); assert.deepEqual(reply.written, {});
  }
});

test('only the question that was on the screen can be answered', async () => {
  const cards = { 'never asked': { __id: 'a', topic: 'Poster', status: 'waiting', waitWho: 'director' }, 'asks Boss': asking({ waitWho: 'boss' }, { of: 'boss' }), 'taken back': asking({ status: 'in-progress' }, { state: '' }),
    'went on without an answer': asking({ status: 'in-progress' }), 'waits for somebody else now': asking({ waitWho: '' }), 'asks Boss, and stands at the Director': asking({}, { of: 'boss' }), 'answered': asking({ status: 'in-progress' }, { state: 'approved' }),
    'approved, and waits for the Director again for something else': asking({}, { state: 'approved' }), 'taken back, and still waits': asking({}, { state: '' }),
    'a later round': asking({}, { round: 3 }), 'taken back and asked again': asking({}, { log: lines(5) }) };
  for (const [what, card] of Object.entries(cards)) for (const action of ['approve', 'changes']) {
    const reply = await send({ action, note: 'Larger' }, { card });
    assert.equal(reply.statusCode, 409, what); assert.match(reply.body.error, /does not ask for this approval any more\. Please refresh the board\./, what); assert.deepEqual(reply.written, {}, what);
  }
  assert.equal((await send({ question: '' })).statusCode, 409, 'an answer without its question');
  assert.equal((await send({ question: '' }, { card: { __id: 'a', topic: 'Poster', status: 'pending' } })).statusCode, 409, 'nor on a card that never asked');
  for (const status of ['done', 'canceled']) { const reply = await send({}, { card: asking({ status }) }); assert.equal(reply.statusCode, 409); assert.match(reply.body.error, /already closed/); }
  assert.equal((await send({}, { card: null })).statusCode, 404);
});

test('pressed twice it counts once; once the team has dealt with it, it can be sent again', async () => {
  const before = status => ({ notes: [{ __id: 'answer_dew_tasks_a_2.3', status, action: 'approve', question: '2.3' }] });
  for (const action of ['approve', 'changes']) { const again = await send({ action, note: 'Larger' }, before('new')); assert.equal(again.statusCode, 409); assert.match(again.body.error, /sent already/); assert.deepEqual(again.written, {}); }
  assert.equal((await send({}, before('done'))).statusCode, 200);
  assert.equal((await send({}, { notes: [{ __id: 'answer_o_tasks_a_2.3', status: 'new' }] })).statusCode, 200, 'the answer to another card');
});

test('the card is looked at again at the moment of saving', async () => {
  let looks = 0;
  const collections = { dew_tasks: { map: fn => [++looks > 1 ? asking({ status: 'in-progress' }, { state: '' }) : asking()].map(fn) } };
  const reply = await send({}, { collections }); assert.equal(looks, 2); assert.equal(reply.statusCode, 409); assert.match(reply.body.error, /does not ask/); assert.deepEqual(reply.written, {});
});

test('the limits of the page are the same as before', async () => {
  for (const more of [{ token: 'wrong' }, { token: '' }, { enabled: false }]) { const reply = await send({}, more); assert.equal(reply.statusCode, 403); assert.deepEqual(reply.written, {}); }
  assert.equal((await send({}, { method: 'GET' })).statusCode, 405);
  assert.equal((await send({ coll: 'dept_settings' })).statusCode, 400);
  const full = { notes: Array.from({ length: 12 }, (_, i) => ({ __id: 'n' + i, status: 'new', taskKey: 'dew_tasks/a' })) };
  assert.equal((await send({ action: 'prioritise' }, full)).statusCode, 429); assert.equal((await send({}, full)).statusCode, 200, 'an answer has its place on a card with many requests');
});

/* ---- What the server draws ---- */
const draw = async (collections, notes = [], now = '2026-12-17T03:00:00Z') => (await renderTeamBoard({ collections, notes, now })).body;
const dataOf = body => Object.values(JSON.parse(body.match(/<script id="board-data" type="application\/json">([\s\S]*?)<\/script>/)[1]));
const rowsOf = body => (body.match(/<article class="ask[\s\S]*?<\/article>/g) || []);
const textOf = piece => piece.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const answerOf = (card, more = {}) => ({ __id: 'n', status: 'new', action: 'approve', sentence: 'Approved', from: 'Khun Miki', note: '', taskKey: 'dew_tasks/a', taskColl: 'dew_tasks', taskId: 'a', taskTopic: card.topic, owners: ['dew'], question: questionOf(card), createdAtIso: '2026-12-16T19:00:00.000Z', ...more });

test('what waits for the Director stands first, the longest wait on top, before the filters', async () => {
  const body = await draw({ dew_tasks: [asking()], o_tasks: [asking({ __id: 'b', topic: 'Photo list', dueDate: '' }, { by: 'o', on: '2026-12-01', round: 1, say: '', link: '' })], event_tasks: [asking({ __id: 'c', topic: 'Banner', assignees: ['boss', 'dew'] }, { by: 'boss', on: '2026-12-15' })] });
  assert.ok(body.indexOf('class="updated"') < body.indexOf('class="asks"') && body.indexOf('class="asks"') < body.indexOf('id="board-toolbar"'));
  const rows = rowsOf(body); assert.equal(rows.length, 3);
  assert.equal(textOf(rows[0]), 'Photo list from O \u00b7 since 1 Dec 2026 Approve Ask for changes');
  assert.equal(textOf(rows[1]), 'Open Day brochure from Dew \u00b7 round 2 \u00b7 since 10 Dec 2026 \u00b7 due 20 Dec 2026 The cover only Open the draft \u2197 Approve Ask for changes');
  assert.match(textOf(rows[2]), /^Banner from Boss \u00b7 round 2 \u00b7 since 15 Dec 2026/);
  assert.match(body, /<h2 class="nm" id="asks-title">Waiting for your approval<\/h2>/); assert.match(body, /id="asks-count">3<\/div>/);
  /* The name opens the task, and its card on the board says that it waits. */
  const id = rows[1].match(/data-ask="(t\d+)"/)[1]; assert.ok(rows[1].includes('onclick="showDetail(\'' + id + '\')"'));
  assert.match(body.slice(body.indexOf('data-task-id="' + id + '"')).split('</button>')[0], /<span class="pill asks-you">Waiting for you<\/span>/); assert.equal((body.match(/pill asks-you/g) || []).length, 3);
  assert.match(body, /data-count="0">0<\/div><div class="l">Open requests/);
  const task = dataOf(body).find(t => t.docId === 'a'); assert.deepEqual(task.approval, { question: '2.3', sent: null });
});

test('nothing asks: the page is as it was; a card that asks Boss, or is finished, is not for the Director', async () => {
  for (const cards of [[], [{ __id: 'a', topic: 'Poster', status: 'waiting' }], [asking({ waitWho: 'boss' }, { of: 'boss' })], [asking({ status: 'done' })], [asking({ status: 'in-progress' }, { state: 'approved' })]]) {
    const body = await draw({ dew_tasks: cards }); assert.doesNotMatch(body, /class="ask|asks-title|asks-you/); assert.ok(dataOf(body).every(t => !('approval' in t)));
  }
});

test('what people typed stands there as plain text, and only an address of the web can be opened', async () => {
  const bad = '"><img src=x onerror=alert(1)>';
  const body = await draw({ dew_tasks: [asking({ topic: bad }, { by: bad, say: bad, last: { state: 'changes', of: 'director', at: '2026-12-09', note: bad } })] });
  assert.doesNotMatch(body, /<img src=x/); const [row] = rowsOf(body); assert.equal((row.match(/&lt;img src=x/g) || []).length, 4);
  assert.match(textOf(row), /You asked for changes on 9 Dec 2026: /);
  const linkOf = async address => (rowsOf(await draw({ dew_tasks: [asking({}, { link: address })] }))[0].match(/<a class="ask-link" href="([^"]*)" target="_blank" rel="noopener noreferrer">/) || [])[1];
  assert.equal(await linkOf('https://drive.example/a?b=1&c="2"'), 'https://drive.example/a?b=1&amp;c=%222%22'); assert.equal(await linkOf('http://drive.example/a'), 'http://drive.example/a'); assert.equal(await linkOf(' drive.example/a '), 'https://drive.example/a');
  for (const address of ['', null, 'javascript:alert(1)', 'data:text/html,x', 'file:///etc', 'https://', 'not a link']) assert.equal(await linkOf(address), undefined, String(address));
  const once = await draw({ dew_tasks: [asking({}, { last: { state: 'changes', of: 'boss', at: '2026-12-09', note: 'From Boss' } })], o_tasks: [asking({ __id: 'b' }, { last: { state: 'approved', of: 'director', at: '2026-12-09', note: '' } })] });
  assert.doesNotMatch(once, /You asked for changes/, 'what Boss had asked for, and an earlier yes');
});

test('an answer that is on its way takes the place of the buttons; it is no open request', async () => {
  const card = asking(), waits = asking({ __id: 'b', topic: 'Photo list' }, { on: '2026-12-16' });
  const body = await draw({ dew_tasks: [card, waits] }, [answerOf(card, { action: 'changes', sentence: 'Changes wanted', note: 'A larger <logo>', from: 'Khun <Miki>' })]);
  const rows = rowsOf(body); assert.match(textOf(rows[0]), /^Photo list/, 'what still waits stands above it');
  assert.match(rows[1], /class="ask sent"/); assert.doesNotMatch(rows[1], /data-answer|ask-link/);
  assert.match(textOf(rows[1]), /The cover only Changes wanted: A larger &lt;logo&gt; Sent by Khun &lt;Miki&gt; on 17 Dec 2026\. It reaches the card as soon as the team opens the workspace\.$/, 'the day in Bangkok, where it is 17 December already');
  assert.match(body, /id="asks-count">1<\/div>/); assert.equal((body.match(/pill asks-you/g) || []).length, 1); assert.match(body, /data-count="0">0<\/div><div class="l">Open requests/); assert.doesNotMatch(body, /request sent/);
  const task = dataOf(body).find(t => t.docId === 'a'); assert.deepEqual(task.requests, []); assert.equal(task.approval.sent.sentence, 'Changes wanted');
  assert.match(rowsOf(await draw({ dew_tasks: [card] }, [answerOf(card)]))[0], /<p class="ask-done"><b>Approved<\/b><\/p>/);
});

test('an answer that came too late is an open request like any other', async () => {
  const again = asking({}, { log: lines(5) }), late = answerOf(asking(), { sentence: 'Approved' }), body = await draw({ dew_tasks: [again] }, [late]);
  assert.match(rowsOf(body)[0], /data-answer="approve"/); assert.match(body, /1 request sent/); assert.match(body, /data-count="1">1<\/div><div class="l">Open requests/);
  assert.equal(dataOf(body)[0].requests.length, 1); assert.equal(dataOf(body)[0].approval.sent, null);
  assert.match(await draw({ dew_tasks: [again] }, [without(late, 'createdAtIso')]), /1 request sent/, 'without its day too');
  const gone = await draw({ dew_tasks: [asking({ status: 'in-progress' }, { state: '' })] }, [late]); assert.deepEqual(rowsOf(gone), []); assert.equal(dataOf(gone)[0].requests.length, 1);
});

/* ---- The page with its own script ---- */
const script = readFileSync(new URL('../assets/team-board.js', import.meta.url), 'utf8');
/* The posts go to the real endpoint; what it writes is there when the page is opened again. */
const directorPage = async (collections, { name = '', notes = [] } = {}) => {
  const body = await draw(collections, notes), dom = miniDom(), { document, Element } = dom, h = { document, notes, posts: [], saved: name ? { 'hs-board-viewer-name': name } : {}, broken: null };
  Object.assign(Element.prototype, { addEventListener(type, fn) { (this.heard ||= []).push([type, fn]); }, showModal() { this.open = true; }, close() { this.open = false; } });
  Object.defineProperty(Element.prototype, 'value', { get() { return this.now ?? this.getAttribute('value') ?? ''; }, set(value) { this.now = value; } });
  document.addEventListener = () => {};
  document.body.innerHTML = body.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  for (const id of ['board-data', 'board-config']) { const el = document.createElement('script'); el.id = id; el.textContent = body.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1]; document.body.appendChild(el); }
  const c = vm.createContext({ document, console, URL, localStorage: { getItem: key => h.saved[key] ?? null, setItem(key, value) { h.saved[key] = value; } }, setTimeout: fn => fn(), requestAnimationFrame: fn => fn(), matchMedia: () => ({ matches: true }),
    async fetch(address, options) {
      const sent = JSON.parse(options.body); h.posts.push({ address, ...sent });
      if (h.broken) throw new Error('offline');
      const reply = await sendBoardAction({ collections, notes: h.notes, body: sent }); h.notes.push(...(reply.written.director_notes || []));
      return { ok: reply.statusCode === 200, json: async () => reply.body };
    } });
  c.window = c; vm.runInContext(script, c);
  const fire = (el, type, more = {}) => { const event = { type, target: el, preventDefault() {}, ...more }; for (let at = el; at; at = at.parentNode) for (const [heard, fn] of at.heard || []) if (heard === type) fn.call(at, event); };
  return Object.assign(h, { c, fire, press(el) { fire(el, 'click'); return h; }, submit: async form => { fire(form, 'submit'); for (let i = 0; i < 5; i++) await new Promise(done => setImmediate(done)); },
    row: (n = 0) => document.querySelectorAll('.asks .ask')[n], show(id) { c.showDetail(id); return document.querySelector('#dv-inner'); }, idOf: el => el.dataset.ask, count: () => document.getElementById('asks-count').textContent,
    type(field, text) { field.value = text; fire(field, 'input'); return h; }, text: el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null });
};
const board = () => ({ dew_tasks: [asking(), { __id: 'z', topic: 'Poster', status: 'pending' }], o_tasks: [asking({ __id: 'b', topic: 'Photo list' }, { on: '2026-12-15', by: 'o' })] });

test('the first press on Approve asks for the name, the second one sends the answer, and the row says so', async () => {
  const h = await directorPage(board()), row = h.row(); h.press(row.querySelector('[data-answer="approve"]'));
  const form = row.querySelector('form'), name = form.querySelector('input'), yes = form.querySelector('[type="submit"]');
  assert.ok(row.classList.contains('asking')); assert.equal(h.text(yes), 'Yes, approve'); assert.ok(!form.querySelector('textarea')); assert.ok(h.document.activeElement === name); assert.equal(h.posts.length, 0);
  assert.ok(row.querySelector('.ask-link'), 'the draft stays within reach');
  await h.submit(form); assert.match(h.text(form.querySelector('.act-msg')), /add your name/); assert.equal(h.posts.length, 0); assert.ok(h.document.activeElement === name);
  name.value = ' Khun Miki '; const going = h.submit(form); assert.equal(yes.disabled, true, 'it cannot be pressed twice'); await going;
  assert.deepEqual(h.posts, [{ address: '/.netlify/functions/board-action', token: 'fixture-only', coll: 'dew_tasks', docId: 'a', action: 'approve', note: '', from: 'Khun Miki', question: '2.3' }]);
  assert.ok(row.classList.contains('sent') && !row.classList.contains('asking')); assert.ok(!row.querySelector('[data-answer]')); assert.deepEqual(row.querySelectorAll('.ask-acts p').map(h.text), ['Approved', 'Dew and the MARCOM Manager have been told.']);
  assert.ok(h.document.activeElement === row.querySelector('.ask-done'), 'and it is read out'); assert.equal(h.count(), '1'); assert.equal(h.saved['hs-board-viewer-name'], 'Khun Miki');
  assert.ok(!h.document.querySelector('[data-task-id="' + h.idOf(row) + '"] .asks-you')); assert.ok(h.document.querySelector('[data-task-id="' + h.idOf(h.row(1)) + '"] .asks-you'));
  /* The name is there for the next one: one press more is enough. */
  h.press(h.row(1).querySelector('[data-answer="approve"]')); assert.equal(h.row(1).querySelector('input').value, 'Khun Miki'); assert.ok(h.document.activeElement === h.row(1).querySelector('[type="submit"]'));
  await h.submit(h.row(1).querySelector('form')); assert.equal(h.posts.length, 2); assert.equal(h.posts[1].coll, 'o_tasks'); assert.equal(h.count(), '0');
  /* Opened again, both answers are still on their way. */
  const later = await directorPage(board(), { notes: h.notes }); assert.equal(later.count(), '0'); assert.equal(later.document.querySelectorAll('.asks .ask.sent').length, 2);
});

test('changes need a few words; what was typed is still there after a look at the task', async () => {
  const h = await directorPage(board(), { name: 'Khun Miki' }), row = h.row(); h.press(row.querySelector('[data-answer="changes"]'));
  const words = row.querySelector('textarea'); assert.ok(h.document.activeElement === words); assert.equal(h.text(row.querySelector('[type="submit"]')), 'Send');
  await h.submit(row.querySelector('form')); assert.equal(h.text(row.querySelector('.act-msg')), 'Please say in a few words what should change.'); assert.equal(h.posts.length, 0); assert.ok(h.document.activeElement === words);
  h.type(words, 'A larger logo'); h.press(row.querySelector('[data-back]'));
  assert.ok(!row.classList.contains('asking') && row.querySelector('[data-answer="approve"]')); assert.ok(h.document.activeElement === row.querySelector('[data-answer="changes"]'));
  /* The same question stands in the window of its task. */
  const inside = h.show(h.idOf(row)).querySelector('.ask'); assert.match(h.text(inside), /^Waiting for your approval ?from Dew \u00b7 round 2/); assert.match(h.text(inside), /The cover only/);
  h.press(inside.querySelector('[data-answer="changes"]')); assert.equal(inside.querySelector('textarea').value, 'A larger logo');
  h.type(inside.querySelector('textarea'), ' A larger logo, <please> '); await h.submit(inside.querySelector('form'));
  assert.equal(h.posts[0].note, 'A larger logo, <please>'); assert.equal(h.posts[0].action, 'changes');
  for (const place of [inside, row]) { assert.deepEqual(place.querySelectorAll('.ask-acts p').map(h.text), ['Changes wanted: A larger logo, <please>', 'Dew and the MARCOM Manager have been told.']); assert.ok(place.classList.contains('sent')); assert.ok(!place.querySelector('please')); }
  assert.ok(h.document.activeElement === inside.querySelector('.ask-done')); assert.equal(h.count(), '1');
  assert.ok(h.show(h.idOf(row)).querySelector('.ask.sent'), 'opened again it still says so');
  h.press(h.row(1).querySelector('[data-answer="changes"]')); assert.equal(h.row(1).querySelector('textarea').value, '', 'the words belong to their own card');
});

test('an answer that is refused, or finds no connection, says why and can be sent again', async () => {
  const collections = board(), h = await directorPage(collections, { name: 'Khun Miki' }), row = h.row(); h.press(row.querySelector('[data-answer="changes"]'));
  const form = row.querySelector('form'), message = form.querySelector('.act-msg'); h.type(form.querySelector('textarea'), 'Larger');
  h.broken = true; await h.submit(form); assert.equal(h.text(message), 'No connection. Please check your network and try again.'); assert.ok(message.classList.contains('bad')); assert.equal(form.querySelector('[type="submit"]').disabled, false);
  h.broken = false; collections.dew_tasks[0].approval.round = 3; await h.submit(form);
  assert.match(h.text(message), /does not ask for this approval any more/); assert.equal(form.querySelector('textarea').value, 'Larger'); assert.equal(h.count(), '2');
  collections.dew_tasks[0].approval.round = 2; await h.submit(form); assert.ok(row.classList.contains('sent')); assert.equal(h.notes.length, 1);
});

test('Escape leaves the form in the list; in the window of a task it closes the window', async () => {
  const h = await directorPage(board(), { name: 'Khun Miki' }), row = h.row(); h.press(row.querySelector('[data-answer="approve"]'));
  h.fire(row.querySelector('input'), 'keydown', { key: 'a' }); assert.ok(row.querySelector('form')); h.fire(row.querySelector('input'), 'keydown', { key: 'Escape' }); assert.ok(!row.querySelector('form'));
  const inside = h.show(h.idOf(row)).querySelector('.ask'); h.press(inside.querySelector('[data-answer="approve"]')); h.fire(inside.querySelector('input'), 'keydown', { key: 'Escape' }); assert.ok(inside.querySelector('form'));
});

test('the menu of requests does not offer the two answers, and a task that does not ask has none', async () => {
  const h = await directorPage(board()), offered = el => el.querySelector('select').options.map(o => o.getAttribute('value')).filter(Boolean);
  const inside = h.show(h.idOf(h.row())); assert.deepEqual(offered(inside), boardActions.ACTIONS.filter(a => !['approve', 'changes'].includes(a.id)).map(a => a.id));
  const poster = Object.entries(JSON.parse(h.document.getElementById('board-data').textContent)).find(([, t]) => t.topic === 'Poster')[0];
  assert.ok(!h.show(poster).querySelector('.ask')); assert.ok(offered(h.document.getElementById('dv-inner')).length);
});

/* ---- The app ---- */
const dirq = html.match(/<script id="dirq-script">([\s\S]*?)<\/script>/)[1];
/* The app of whoever has signed in, with the block of the Director's requests. notes: what the database holds of them. */
const app = (role, notes = {}) => {
  const h = boardPage({ role, open: role === 'admin' ? 'boss' : role, docs: Object.fromEntries(Object.entries(notes).map(([id, note]) => ['director_notes/' + id, note])) }), { c } = h;
  Object.assign(h, { sheet: [], mirror: [], said: () => h.toasts.map(t => t.text), hearNotes() { h.told({ docs: Object.entries(h.docs).filter(([path, data]) => path.startsWith('director_notes/') && data && data.status === 'new').map(([path, data]) => ({ id: path.split('/')[1], data: () => data })) }); return h; } });
  c.sheetSyncEdit = (who, id, before, after, list) => h.sheet.push({ who, id, before: plain(before), after: plain(after), list: list.list }); c.rcMirrorStatus = (id, status) => h.mirror.push([id, status]);
  c.renderBoss = () => h.draw(); c.stampEdit = () => ({ lastEditedBy: role + '@example.test' });
  c.firebase.firestore = Object.assign(() => ({ collection: name => ({ where: () => ({ onSnapshot(fn) { h.told = fn; } }), doc: id => c.db.collection(name).doc(id) }) }), c.firebase.firestore);
  c.answered = () => {}; vm.runInContext(dirq, c);
  return h;
};
/* A card that asks, as it was asked in the app, and the note of the Director's answer as the server writes it. */
const inApp = (h, who = 'dew', more = {}) => { const { __id, ...card } = asking({ dzStatus: who === 'dew' ? 'Review' : undefined, requestId: 'r1', ...more }); if (who === 'shared') h.share('a', card.status, ['o', 'junior'], card); else h.put(who, 'a', card.status, card); return h.draw(); };
const noteFor = (more = {}, coll = 'dew_tasks', owners = ['dew']) => without(answerOf(asking(), { taskKey: coll + '/a', taskColl: coll, owners, ...more }), '__id');
const changes = { action: 'changes', sentence: 'Changes wanted', note: 'A larger logo' };
const settle = async h => { for (let i = 0; i < 4; i++) await h.settle(); return h; };

test('the app puts the answer on the card and closes its note in the same moment; the Google Sheet and the request follow', async () => {
  for (const [role, who, coll, owners] of [['dew', 'dew', 'dew_tasks', ['dew']], ['admin', 'dew', 'dew_tasks', ['dew']], ['o', 'o', 'o_tasks', ['o']], ['junior', 'shared', 'event_tasks', ['o', 'junior']], ['admin', 'boss', 'boss_tasks', ['boss']]]) for (const no of [false, true]) {
    const h = inApp(app(role, { n1: noteFor(no ? changes : {}, coll, owners) }), who), what = role + ' ' + coll + (no ? ' changes' : ' yes'); await settle(h.hearNotes());
    assert.deepEqual(h.errors, [], what); assert.equal(h.writes.length, 2, what); const [[list, id, saved], [notes, note, closed]] = h.writes;
    assert.deepEqual([list, id, saved.status, saved.done, saved.lastEditedBy], [coll, 'a', 'in-progress', false, role + '@example.test'], what); assert.deepEqual([notes, note, closed], ['director_notes', 'n1', { status: 'done', handledBy: role + '@example.test', handledAt: 'now' }], what);
    assert.deepEqual(without(saved.approval, 'log'), { state: no ? 'changes' : 'approved', of: 'director', by: 'dew', on: '2026-12-10', round: 2, link, say: 'The cover only', at: '2026-12-17', name: 'Khun Miki', note: no ? 'A larger logo' : '' }, what);
    assert.deepEqual(saved.approval.log.at(-1), { did: no ? 'changes' : 'approved', by: 'director', on: '2026-12-17', round: 2, name: 'Khun Miki', note: no ? 'A larger logo' : '' }, what);
    assert.equal(saved.dzStatus, who === 'dew' ? no ? 'Revision Required' : 'Approved' : undefined, what); assert.equal(saved.dzRevisions, who === 'dew' && no ? 1 : undefined, what);
    assert.deepEqual(h.said(), [(no ? 'The Director asks for changes: ' : 'The Director has approved: ') + 'Open Day brochure'], what); assert.ok(!h.toasts[0].undo);
    assert.equal(h.sheet.length, 1, what); assert.deepEqual([h.sheet[0].who, h.sheet[0].id, h.sheet[0].list, h.sheet[0].before.status, h.sheet[0].after.status, h.sheet[0].before.__src], [owners[0], 'a', coll, 'waiting', 'in-progress', coll === 'event_tasks' ? 'event' : undefined], what);
    assert.deepEqual(h.mirror, [['r1', 'in-progress']], what);
    h.answer().hearNotes(); await settle(h); assert.equal(h.writes.length, 0, what + ': once'); assert.equal(h.find('a').status, 'in-progress');
    assert.match(h.text(h.card('a', who === 'shared' ? 'junior' : who)), no ? /Changes wanted: A larger logo/ : /Approved by the Director/, what);
  }
});

test('the answer is on the card and only that of the database was lost: the app that has put it there says so, and the Google Sheet and the request follow', async () => {
  const h = inApp(app('dew', { n1: noteFor(changes) })); h.lose(); await settle(h.hearNotes()); await settle(h);
  assert.deepEqual([h.said(), h.sheet.map(x => [x.before.status, x.after.status]), h.mirror, h.writes, h.find('a').status, h.docs['director_notes/n1'].status], [['The Director asks for changes: Open Day brochure'], [['waiting', 'in-progress']], [['r1', 'in-progress']], [], 'in-progress', 'done']);
});

test('an answer on its way to the card is not shown as a request; an ordinary request is, as before', async () => {
  const h = inApp(app('dew', { n1: noteFor(), n2: { status: 'new', taskColl: 'dew_tasks', taskId: 'a', taskKey: 'dew_tasks/a', taskTopic: 'Open Day brochure', sentence: 'Please prioritise this task', from: 'Khun Miki', owners: ['dew'] } }));
  let saves = 0; const run = h.c.db.runTransaction; h.c.db.runTransaction = fn => { saves++; return run(fn); };
  const seen = () => [h.c.dirqItems().map(x => x.t), h.card('a').querySelectorAll('.dirq-s').map(h.text)];
  h.hearNotes(); assert.deepEqual(plain(seen()), [['Please prioritise this task'], ['Please prioritise this task']]); await settle(h); h.answer().hearNotes(); assert.deepEqual(plain(seen()), [['Please prioritise this task'], ['Please prioritise this task']]);
  assert.equal(h.docs['director_notes/n1'].status, 'done'); assert.equal(h.docs['director_notes/n2'].status, 'new'); assert.equal(saves, 1, 'only the answer is put on the card');
});

test('an answer that came too late changes nothing and stays a request, so that its words are read', async () => {
  const late = { 'taken back': [{ status: 'in-progress' }, { state: '' }], 'asked again': [{}, { log: lines(5) }], 'a later round': [{}, { round: 3 }], 'finished': [{ status: 'done' }], 'asks Boss now': [{ waitWho: 'boss' }, { of: 'boss' }] };
  for (const [what, [more, approval]] of Object.entries(late)) {
    const h = app('dew', { n1: noteFor(changes) }), { __id, ...card } = asking(more, approval); h.put('dew', 'a', card.status, card).draw(); await settle(h.hearNotes());
    assert.equal(h.writes.length, 0, what); assert.deepEqual(h.said(), [], what); assert.deepEqual(h.errors, [], what);
    assert.deepEqual(plain(h.c.dirqItems().map(x => x.t)), ['Changes wanted (the card did not ask any more)'], what); if (what === 'finished') continue;
    assert.match(h.text(h.card('a')), /Changes wanted \(the card did not ask any more\).*Khun Miki.*A larger logo.*Mark as handled/, what);
    h.wait(300000); await settle(h.hearNotes()); assert.equal(h.writes.length, 0, what + ': it is not tried again');
  }
  const gone = app('dew', { n1: noteFor() }); gone.draw(); await settle(gone.hearNotes()); assert.equal(gone.writes.length, 0); assert.deepEqual(plain(gone.c.dirqItems().map(x => x.t)), ['Approved (the card did not ask any more)'], 'the card was deleted');
});

test('with several apps open it counts once, and nobody touches the card of somebody else', async () => {
  const second = inApp(app('admin', { n1: noteFor() })); second.hearNotes(); second.docs['director_notes/n1'] = { ...noteFor(), status: 'done' };
  await settle(second); assert.equal(second.writes.length, 0); assert.deepEqual(second.said(), []); assert.deepEqual(plain(second.c.dirqItems()), []); assert.equal(second.sheet.length, 0);
  for (const role of ['o', 'junior']) { const other = inApp(app(role, { n1: noteFor() })); await settle(other.hearNotes()); assert.equal(other.writes.length, 0, role); assert.deepEqual(plain(other.c.dirqItems()), []); }
  /* Two answers of the list, and the list again before the first is saved: each is saved once. */
  const h = inApp(app('dew', { n1: noteFor() })); h.hearNotes().hearNotes(); await settle(h); assert.equal(h.writes.length, 2);
});

test('an answer that could not be saved is shown, and tried again after a minute', async () => {
  const h = inApp(app('dew', { n1: noteFor() })); h.refuse = 'unavailable'; await settle(h.hearNotes());
  assert.deepEqual(plain(h.c.dirqItems().map(x => x.t)), ['Approved (not on the card yet)']); assert.match(h.text(h.card('a')), /Approved \(not on the card yet\)/); assert.equal(h.errors.length, 1); assert.deepEqual(h.said(), []);
  h.wait(59000); await settle(h); assert.equal(h.errors.length, 1); h.wait(1000); await settle(h); assert.equal(h.errors.length, 2, 'refused again'); assert.equal(h.c.dirqItems().length, 1);
  h.refuse = false; h.wait(60000); await settle(h); assert.equal(h.writes.length, 2); assert.deepEqual(h.said(), ['The Director has approved: Open Day brochure']); assert.deepEqual(plain(h.c.dirqItems()), []);
  h.answer().wait(600000); await settle(h); assert.equal(h.writes.length, 0);
});

test('the Google Sheet is told as soon as its settings are here; the card does not wait for them', async () => {
  let here; const h = inApp(app('dew', { n1: noteFor() })); h.c.sheetReady = new Promise(done => { here = done; }); await settle(h.hearNotes());
  assert.equal(h.writes.length, 2); assert.equal(h.sheet.length, 0); here(); await settle(h); assert.equal(h.sheet.length, 1);
  const block = between('<script id="sheet-script">', '</script>').replace('<script id="sheet-script">', '');
  for (const how of ['here', 'refused']) {
    let answer, refuse, ready = false; const c = vm.createContext({ console: { error() {} }, whenAuthed: fn => fn(), openSettings() {}, document: { readyState: 'complete', body: null, getElementById: () => null }, firebase: { firestore: () => ({ collection: () => ({ doc: () => ({ onSnapshot(next, fail) { answer = next; refuse = fail; } }) }) }) } });
    c.window = c; vm.runInContext(block, c); c.sheetReady.then(() => { ready = c.sheetConfigured(); }); await h.settle(); assert.equal(ready, false);
    if (how === 'here') answer({ exists: true, data: () => ({ url: 'https://script.google.com/macros/s/x/exec', secret: 's' }) }); else refuse(new Error('no'));
    await h.settle(); assert.equal(ready, how === 'here'); await c.sheetReady;
  }
});

test('a card that is new to its owner stays new, and a long name is short in the message', async () => {
  const h = inApp(app('dew', { n1: noteFor({ taskTopic: 'Open Day brochure for the parents of the coming school year' }) }), 'dew', { newFor: ['dew'] }); await settle(h.hearNotes());
  assert.ok(!('newFor' in h.writes[0][2])); assert.deepEqual(h.said(), ['The Director has approved: Open Day brochure for the parents of the\u2026']);
});

test('the app and the server name a question the same way', async () => {
  const h = app('dew'); h.put('dew', 'a', 'in-progress').draw(); const seen = [];
  for (let i = 0; i < 2; i++) {
    await h.c.MarcomApproval.ask('dew', 'a', 'director', link, ''); h.answer(); seen.push(questionOf(plain(h.find('a'))));
    if (!i) { await h.c.MarcomApproval.back('dew', 'a'); h.answer(); assert.equal(questionOf(plain(h.find('a'))), ''); }
  }
  assert.deepEqual(seen, ['1.1', '1.3']); h.toasts.length = 0;
  h.docs['director_notes/n1'] = noteFor({ question: seen[1] }); await settle(h.hearNotes()); assert.equal(h.answer().find('a').approval.state, 'approved');
  assert.equal(questionOf(null), ''); assert.equal(questionOf({}), '');
});

test('a reminder to the Director says where the answer can be given, while the link is on', () => {
  const words = (on, card = asking()) => { const h = boardPage({ role: 'dew', open: 'dew' }); h.c.tbShareOn = () => on; const { __id, ...rest } = card; h.put('dew', 'a', rest.status, rest).draw(); h.c.MarcomWait.remind('dew', 'a'); const en = h.field('remind-text').value; h.c.MarcomWait.speak('th'); return [en, h.field('remind-text').value]; };
  const [en, th] = words(true); assert.match(en, /The draft is here: https:\/\/drive\.example\/draft\n\nYou can answer on the Team Board, under \u201cWaiting for your approval\u201d\.\n\nThank you/); assert.match(th, /\n\nท่านสามารถแจ้งผลได้ที่ Team Board ใต้หัวข้อ \u201cWaiting for your approval\u201d\n\nขอขอบคุณ/);
  for (const text of [...words(false), ...words(true, asking({ waitWho: 'boss' }, { of: 'boss' })), ...words(true, { __id: 'a', status: 'waiting', waitWho: 'director', waitFor: 'The Director' })]) assert.doesNotMatch(text, /Team Board/);
  const share = between('<script id="tbshare-script">', '</script>').replace('<script id="tbshare-script">', '');
  for (const [cfg, on] of [[null, false], [{ token: 't', enabled: true }, true], [{ token: 't' }, true], [{ token: 't', enabled: false }, false], [{ enabled: true }, false]]) {
    const c = vm.createContext({ console, whenAuthed: fn => fn(), document: { readyState: 'complete', getElementById: () => null }, firebase: { firestore: () => ({ collection: () => ({ doc: () => ({ onSnapshot(next) { next({ exists: !!cfg, data: () => cfg }); } }) }) }) } }); c.window = c;
    vm.runInContext(share, c); assert.equal(c.tbShareOn(), on, JSON.stringify(cfg));
  }
});

test('white letters stand on a green and a navy that are deep enough, and every place to press is at least 40 px high', () => {
  const sheet = readFileSync(new URL('../assets/team-board.css', import.meta.url), 'utf8'), part = sheet.slice(sheet.indexOf('/* ===== Waiting for your approval'), sheet.indexOf('/* ===== Responsive ===== */'));
  const light = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  for (const name of ['.ask-yes{', '.ask-yes:hover{', '.ask-send:hover{']) { const color = part.split(name)[1].match(/background:(#[0-9a-f]{6})/)[1]; assert.ok(1.05 / (light(color) + .05) >= 4.5, name + color); }
  assert.match(part, /\.ask-yes,\.ask-no,\.ask-send\{min-height:44px;/); assert.match(part, /\.ask-link\{[^}]*min-height:44px;/); assert.match(sheet, /\.ask-link\{flex:1 1 100%;min-height:40px;/);
});
