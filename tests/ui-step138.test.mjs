/* Step 138: the approval in the app: on the card, in the two questions, first in Today, on the Overview and on the
   bell. The app's own boards run here with waiting.js and approval.js on a small page (board-page.mjs). Today is
   Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, people, plain } from './board-page.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const block = css.slice(css.indexOf('/* Step 138: the approval.')).split(/\/\* Step 139:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const nasty = '<img src="x" onerror="alert(1)"> & "co"', link = 'https://drive.example/draft', words = 'The cover only, please.';
const near = text => text.replace(/\u00a0/g, ' '), same = (a, b, what) => assert.ok(a === b, what);
const asked = (by, on, round = 1, of = 'boss') => ({ did: 'asked', by, on, round, of }), did = (what, on, round = 1, note = '', by = 'boss', name = '') => ({ did: what, by, on, round, name, note });
/* What stands on a card that asks since that day; that has an answer. */
const question = (of, by, on, more) => ({ status: 'waiting', waitFor: of === 'boss' ? 'Boss' : 'The Director', waitWho: of, waitSince: on,
  approval: { state: 'asked', of, by, on, round: 1, link, say: words, last: {}, was: { status: 'in-progress', dzStatus: 'In Progress', waitFor: '', waitWho: '', waitSince: '' }, log: [asked(by, on, 1, of)], ...more } });
const answer = (state, by, at, more) => ({ status: 'in-progress', approval: { state, of: 'boss', by, on: '2026-12-10', round: 1, link, say: words, at, name: '', note: state === 'changes' ? 'A larger logo' : '', log: [asked(by, '2026-12-10'), did(state, at, 1, state === 'changes' ? 'A larger logo' : '')], ...more } });
const page = (role = 'admin', open = role === 'admin' ? 'boss' : role) => boardPage({ role, open });
const line = (h, id = 'a', who) => h.card(id, who).querySelector('.tc-appr');
const says = el => el && [near(el.querySelector('.tc-wait-line b').textContent), near((el.querySelector('.tc-wait-line small') || { textContent: '' }).textContent)];
const buttons = el => el.querySelectorAll('button').filter(b => !b.className.includes('tc-wait-line')).map(b => b.textContent);
const labelled = (el, text) => { const found = el.querySelectorAll('button').filter(b => b.textContent === text); assert.equal(found.length, 1, text); return found[0]; };
const field = (h, id) => h.field(id), isOpen = (h, id) => field(h, id).classList.contains('open');
const said = h => h.toasts.map(t => t.text);

/* ---- On the card ---- */
test('everybody can ask on their own board, for a card on which they are at work, and nowhere else', () => {
  for (const role of ['admin', 'dew', 'o', 'junior']) {
    const own = role === 'admin' ? 'boss' : role, h = page(role);
    for (const who of people) for (const status of ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled']) h.put(who, who + status, status);
    h.draw(); for (const who of people) for (const status of ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled']) {
      const ask = h.card(who + status, who).querySelector('.tc-appr-ask'); assert.equal(!!ask, who === own && status === 'in-progress', role + ', ' + who + ', ' + status);
      if (ask) assert.equal(ask.textContent, 'Ask for approval');
    }
  }
  const h = page('o').share('s', 'in-progress', ['o', 'dew']).draw(); assert.ok(h.card('s', 'o').querySelector('.tc-appr-ask')); assert.ok(!h.card('s', 'dew').querySelector('.tc-appr-ask'), 'a shared card is asked for on the own board');
});

test('while it asks, the card says for whose approval it waits, since when, and in which round; its line is the only one', () => {
  const h = page('dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-16')).put('dew', 'b', 'waiting', question('director', 'dew', '2026-12-09', { round: 3 })).draw();
  assert.deepEqual(says(line(h)), ['Waiting for Boss\u2019s approval', '1 working day, since 16 Dec']); assert.deepEqual(says(line(h, 'b')), ['Waiting for the Director\u2019s approval', 'round 3, 6 working days, since 9 Dec']);
  assert.deepEqual([line(h), line(h, 'b')].map(el => el.classList.contains('tc-wait-long')), [false, true], 'amber from the third working day');
  assert.equal(h.card('a').querySelectorAll('.tc-wait').length, 1); assert.deepEqual(buttons(line(h)), ['Remind', 'Take it back']); assert.ok(!h.card('a').querySelector('.tc-appr-ask'));
  const more = line(h).querySelector('.tc-appr-more'); assert.equal(more.querySelector('.ap-say').textContent, words); assert.equal(more.querySelector('a').getAttribute('href'), link);
  h.press(labelled(line(h), 'Remind')); assert.ok(isOpen(h, 'remind-modal'));
  /* It waits for the same person, but not for the approval. */
  const old = page('dew').put('dew', 'a', 'waiting', { ...question('boss', 'dew', '2026-12-16'), waitWho: 'o', waitFor: 'O' }).draw(); assert.ok(!line(old)); assert.equal(old.text(old.card('a').querySelector('.tc-wait b')), 'Waiting for O');
});

test('who is asked sees from whom, the words, the draft and the two answers at once', () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-17', { round: 2 })).put('dew', 'b', 'waiting', question('director', 'dew', '2026-12-17')).draw(), el = line(h);
  assert.deepEqual(says(el), ['Waiting for your approval', 'from Dew, round 2, since today']); assert.deepEqual(buttons(el), ['Approve', 'Ask for changes']);
  const seen = el.children.filter(part => !part.className.includes('tc-appr-more')); assert.deepEqual(seen.map(part => part.className), ['tc-wait-line', 'ap-say', 'ap-acts']);
  assert.equal(el.querySelectorAll('.ap-say').length, 1); assert.equal(el.querySelectorAll('.ap-link').length, 1); const a = el.querySelector('.ap-link'); assert.deepEqual([a.getAttribute('target'), a.getAttribute('rel'), a.textContent], ['_blank', 'noopener', 'Open the draft']);
  assert.deepEqual(says(line(h, 'b')), ['Waiting for the Director\u2019s approval', 'since today'], 'Boss does not answer for the Director'); assert.ok(!line(h, 'b').querySelector('.ap-yes'));
  const none = page('admin', 'o').put('o', 'a', 'waiting', question('boss', 'o', '2026-12-17', { link: '', say: '' })).draw(); assert.ok(!line(none).querySelector('.ap-link') && !line(none).querySelector('.ap-say'));
});

test('changes that are wanted stand on the card in their own words until it is asked again', () => {
  const h = page('dew').put('dew', 'a', 'in-progress', answer('changes', 'dew', '2026-12-16')).put('dew', 'b', 'on-hold', answer('changes', 'dew', '2026-12-16', { note: '', of: 'director', round: 2 })).draw();
  assert.deepEqual(says(line(h)), ['Changes wanted: A larger logo', 'Boss, 16 Dec']); assert.ok(line(h).classList.contains('tc-wait-long'), 'it is something to look at'); assert.deepEqual(buttons(line(h)), ['Ask again']);
  assert.deepEqual(says(line(h, 'b')), ['Changes wanted', 'The Director, 16 Dec, round 2']); assert.ok(!h.card('a').querySelector('.tc-appr-ask'));
  h.press(labelled(line(h), 'Ask again')); assert.ok(isOpen(h, 'ask-modal')); assert.equal(field(h, 'ask-link').value, link);
  const boss = page('admin', 'dew').put('dew', 'a', 'in-progress', answer('changes', 'dew', '2026-12-16')).draw(); assert.deepEqual(buttons(line(boss)), [], 'who asked asks again');
  for (const status of ['done', 'canceled']) { const over = page('dew').put('dew', 'a', status, { ...answer('changes', 'dew', '2026-12-16'), status }).draw(); assert.ok(!line(over), status); }
});

test('approved, the card says by whom and when, also when it is done; a design can go to its final files', () => {
  const h = page('dew').put('dew', 'a', 'in-progress', { ...answer('approved', 'dew', '2026-12-17'), dzStatus: 'Approved' }).put('dew', 'b', 'done', { ...answer('approved', 'dew', '2026-12-16', { of: 'director' }), status: 'done', dzStatus: 'Approved' })
    .put('dew', 'c', 'canceled', { ...answer('approved', 'dew', '2026-12-16'), status: 'canceled' }).put('dew', 'd', 'in-progress', { ...answer('approved', 'dew', '2026-12-17'), dzStatus: 'Final Files' }).draw();
  assert.deepEqual(says(line(h)), ['Approved by Boss, 17 Dec', 'Ready for the final files']); assert.ok(line(h).classList.contains('tc-appr-yes')); assert.deepEqual(buttons(line(h)), ['Ask for one more approval']);
  assert.deepEqual(says(line(h, 'b')), ['Approved by the Director, 16 Dec', '']); assert.deepEqual(buttons(line(h, 'b')), []); assert.ok(!line(h, 'c')); assert.deepEqual(says(line(h, 'd')), ['Approved by Boss, 17 Dec', '']);
});

test('a press on the line opens what was said so far, in its place, and it stays open when the board is drawn again', () => {
  const log = [asked('dew', '2026-12-10'), did('changes', '2026-12-11', 1, 'A larger logo'), asked('dew', '2026-12-14', 2, 'director'), did('approved', '2026-12-15', 2, '', 'director', 'K. Malee'), asked('dew', '2026-12-16', 3), did('back', '2026-12-16', 3, '', 'dew'), asked('dew', '2026-12-16', 4), did('left', '2026-12-16', 4, '', 'dew'), asked('dew', '2026-12-17', 5)];
  const h = page('dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-17', { round: 5, log })).draw(), card = h.card('a'), press = line(h).querySelector('.tc-wait-line');
  assert.deepEqual(line(h).querySelectorAll('.ap-said li').map(li => near(li.textContent)), ['10 Dec: Dew asked Boss, round 1', '11 Dec: Boss asked for changes, round 1: A larger logo', '14 Dec: Dew asked the Director, round 2', '15 Dec: the Director (K. Malee) approved, round 2',
    '16 Dec: Dew asked Boss, round 3', '16 Dec: Dew took it back, round 3', '16 Dec: Dew asked Boss, round 4', '16 Dec: Dew went on without an answer, round 4', '17 Dec: Dew asked Boss, round 5']);
  assert.equal(press.getAttribute('aria-expanded'), 'false'); h.press(press); assert.equal(press.getAttribute('aria-expanded'), 'true'); assert.ok(line(h).classList.contains('open'));
  h.draw(); same(h.card('a'), card, 'the card itself stays'); assert.ok(line(h).classList.contains('open')); assert.equal(line(h).querySelector('.tc-wait-line').getAttribute('aria-expanded'), 'true');
  h.find('a').topic = 'Another name'; h.draw(); assert.ok(line(h).classList.contains('open'), 'also when something else on it has changed'); h.press(line(h).querySelector('.tc-wait-line')); assert.ok(!line(h).classList.contains('open'));
  const moves = []; h.c.MarcomMotion = { toggle: (box, name, on, options) => { moves.push([name, on, options.reveal]); box.classList.toggle(name, on); } }; h.press(line(h).querySelector('.tc-wait-line')); assert.deepEqual(moves, [['open', true, '.tc-appr-more']]);
  /* The same id on two boards: each card has its own. */
  const two = page('dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-17')).put('o', 'a', 'waiting', question('boss', 'o', '2026-12-17')).draw(); two.press(line(two, 'a', 'dew').querySelector('.tc-wait-line')); two.draw(); assert.ok(!line(two, 'a', 'o').classList.contains('open'));
});

test('what was typed stays text, and a link that is none is not shown', () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', { topic: nasty, ...question('boss', 'dew', '2026-12-17', { say: nasty, link: 'https://x.example/"><img src=x>', log: [did('changes', '2026-12-17', 1, nasty, 'director', nasty)] }) })
    .put('dew', 'b', 'in-progress', answer('changes', 'dew', '2026-12-17', { note: nasty })).put('dew', 'c', 'waiting', question('boss', 'dew', '2026-12-17', { link: 'javascript:alert(1)' })).draw(), list = h.document.createElement('div');
  list.innerHTML = h.c.MarcomApproval.dayHTML('boss'); for (const el of [h.card('a'), h.card('b'), list]) assert.equal(el.querySelectorAll('img').length, 0);
  assert.equal(line(h).querySelector('.ap-say').textContent, nasty); assert.equal(line(h).querySelector('.ap-link').getAttribute('href'), 'https://x.example/"><img src=x>'); assert.equal(line(h, 'b').querySelector('b').textContent, 'Changes wanted: ' + nasty); assert.ok(line(h).querySelector('.ap-said').textContent.includes(nasty));
  assert.ok(!line(h, 'c').querySelector('a')); assert.equal(list.querySelectorAll('.ap-link').length, 1); assert.deepEqual([list.querySelector('.ap-name b'), list.querySelector('.ap-row>.ap-say')].map(el => el.textContent), [nasty, nasty], 'the words stand in the list too');
});

/* ---- The answers ---- */
test('Approve is one press, with Undo; while it is on its way the button waits and takes no second one', async () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-16')).draw(), yes = labelled(line(h), 'Approve');
  h.press(yes); assert.equal(yes.getAttribute('aria-busy'), 'true'); h.press(yes); await h.settle(); assert.equal(yes.getAttribute('aria-busy'), null); assert.equal(h.writes.length, 1);
  h.answer(); assert.deepEqual(says(line(h)), ['Approved by Boss, 17 Dec', '']); assert.deepEqual(said(h), ['Approved: Task a']); assert.equal(typeof h.toasts[0].undo, 'function');
  h.toasts[0].undo(); await h.settle(); h.answer(); assert.deepEqual(says(line(h)), ['Waiting for your approval', 'from Dew, 1 working day, since 16 Dec']);
  h.refuse = 'unavailable'; const again = labelled(line(h), 'Approve'); h.press(again); await h.settle(); assert.equal(again.getAttribute('aria-busy'), null, 'refused, it can be pressed again'); assert.deepEqual(says(line(h))[0], 'Waiting for your approval');
});

test('the answer is on the card and only that of the database was lost: it counts, the Google Sheet and the request hear of it, and so it is with Undo', async () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-16', { })); h.find('a').requestId = 'r1'; h.draw(); const told = []; h.c.sheetSyncEdit = (who, id, before, after) => told.push([before.status, after.status]); h.c.rcMirrorStatus = (id, status) => told.push([id, status]);
  h.lose(); h.press(labelled(line(h), 'Approve')); await h.settle(); await h.settle(); assert.deepEqual([said(h), told, h.writes, says(line(h))], [['Approved: Task a'], [['waiting', 'in-progress'], ['r1', 'in-progress']], [], ['Approved by Boss, 17 Dec', '']]);
  h.lose(); h.toasts[0].undo(); await h.settle(); await h.settle(); assert.deepEqual([said(h), told.slice(2), says(line(h))], [['Approved: Task a', 'Put back as it was'], [['in-progress', 'waiting'], ['r1', 'waiting']], ['Waiting for your approval', 'from Dew, 1 working day, since 16 Dec']]);
});
test('only the answer of the database was lost, and somebody has gone on with the approval in that second: that stays', async () => {
  /* Dew has asked, and Boss has approved already: it is not asked a second time. */
  const h = page('dew').put('dew', 'a', 'in-progress').draw(), told = []; h.c.sheetSyncEdit = (...x) => told.push(x); h.lose(() => { h.ahead.a = answer('approved', 'dew', '2026-12-17'); });
  assert.equal(await h.c.MarcomApproval.ask('dew', 'a', 'boss', link, words), false); assert.deepEqual([said(h), told], [['Nothing was changed: Boss has approved it already.'], []]); assert.equal(h.writes.length, 1, 'the first time only');
  /* Boss has asked for changes, and Dew asks again: the new question is not answered unseen. */
  const b = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-16')).draw(), next = question('boss', 'dew', '2026-12-17', { round: 2, log: [asked('dew', '2026-12-16'), did('changes', '2026-12-17', 1, 'Blue'), asked('dew', '2026-12-17', 2)] });
  b.lose(() => { b.ahead.a = next; }); assert.equal(await b.c.MarcomApproval.change('dew', 'a', 'Blue'), false); assert.deepEqual([said(b), b.writes.length], [['Nothing was changed: Dew has asked again in the meantime. Please look at the new draft first.'], 1]);
  /* Something else on the card is no reason to give up. */
  const c = page('dew').put('dew', 'a', 'in-progress').draw(); c.lose(() => { c.writes.length = 0; c.ahead.a = { notes: 'By O' }; }); assert.equal(await c.c.MarcomApproval.ask('dew', 'a', 'boss', link, words), true); assert.deepEqual([said(c), c.writes.length], [['Asked Boss to approve: Task a'], 1]);
});
test('Take it back gives the card back as it was', async () => {
  const h = page('dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-16')).draw(); h.press(labelled(line(h), 'Take it back')); await h.settle(); h.answer();
  assert.equal(h.column('a'), 'in-progress'); assert.ok(!line(h)); assert.ok(h.card('a').querySelector('.tc-appr-ask'));
});

test('two rounds of changes, by two people, on the page of each of them', async () => {
  const h = page('dew').put('dew', 'a', 'in-progress', { topic: 'Open Day brochure', dzStatus: 'In Progress', links: [{ title: 'Old', url: 'https://drive.example/old' }, { title: 'Draft', url: link }] }).draw();
  const as = role => { h.c.__cur = { role: role === 'boss' ? 'admin' : 'member', workspace: role === 'boss' ? '' : role }; h.c.__boardArgs = {}; return h.draw(); }, done = async () => { await h.settle(); h.answer(); };
  for (const [round, note] of [[1, 'A larger logo'], [2, 'The new photo, please']]) {
    as('dew'); h.press(round === 1 ? h.card('a').querySelector('.tc-appr-ask') : labelled(line(h), 'Ask again')); h.type(field(h, 'ask-say'), 'Round ' + round); h.press(field(h, 'ask-boss')); await done();
    as('boss'); assert.deepEqual(says(line(h, 'a', 'dew')), ['Waiting for your approval', 'from Dew, ' + (round > 1 ? 'round 2, ' : '') + 'since today']); assert.equal(line(h, 'a', 'dew').querySelector('.ap-say').textContent, 'Round ' + round); h.press(labelled(line(h, 'a', 'dew'), 'Ask for changes')); h.type(field(h, 'change-note'), note); h.press(labelled(field(h, 'change-modal'), 'Send')); await done();
    assert.deepEqual(says(line(h, 'a', 'dew'))[0], 'Changes wanted: ' + note); assert.equal(h.find('a').dzRevisions, round);
  }
  as('dew'); h.press(labelled(line(h), 'Ask again')); h.press(field(h, 'ask-boss')); await done(); as('boss'); h.press(labelled(line(h, 'a', 'dew'), 'Approve')); await done();
  assert.deepEqual(says(line(h, 'a', 'dew')), ['Approved by Boss, 17 Dec', 'Ready for the final files']); assert.equal(line(h, 'a', 'dew').querySelectorAll('.ap-said li').length, 6); assert.deepEqual(h.errors, []);
});

/* ---- The two questions ---- */
test('Ask for approval opens a small question: the link to the draft is there already, and a word is not needed', async () => {
  const links = [{ title: 'Old', url: 'https://drive.example/old' }, { title: 'Draft', url: link }, { title: 'Empty', url: '' }];
  const h = page('dew').put('dew', 'a', 'in-progress', { topic: 'Open Day brochure', links }).put('dew', 'b', 'in-progress').put('dew', 'c', 'in-progress', { ...answer('changes', 'dew', '2026-12-16', { link: 'https://drive.example/round-1' }), links }).draw();
  for (const [id, found] of [['b', ''], ['c', 'https://drive.example/round-1'], ['a', link]]) { h.c.MarcomApproval.open('dew', id); assert.equal(field(h, 'ask-link').value, found, id); }
  assert.ok(isOpen(h, 'ask-modal')); assert.equal(h.text(field(h, 'ask-modal').querySelector('.ap-for')), 'Open Day brochure'); assert.equal(field(h, 'ask-say').value, ''); assert.deepEqual([field(h, 'ask-boss'), field(h, 'ask-director')].map(b => [!!b.hidden, b.textContent, b.className]), [[false, 'Ask Boss', 'btn btn-navy'], [false, 'Ask the Director', 'btn btn-ghost']]);
  h.press(field(h, 'ask-director')); await h.settle(); assert.ok(!isOpen(h, 'ask-modal')); assert.equal(h.writes.length, 1); const a = h.writes[0][2].approval; assert.deepEqual([a.of, a.link, a.say, a.round], ['director', link, '', 1]);
  const boss = page().put('boss', 'a', 'in-progress').draw(); boss.press(boss.card('a').querySelector('.tc-appr-ask')); assert.equal(field(boss, 'ask-boss').hidden, true, 'nobody asks themselves'); assert.equal(field(boss, 'ask-director').className, 'btn btn-navy');
  boss.c.MarcomApproval.open('boss', 'gone'); assert.equal(boss.errors.length, 0);
});

test('a link that cannot be opened is said, and nothing is sent; one without https:// is fine', async () => {
  const h = page('o').put('o', 'a', 'in-progress').draw(); h.c.MarcomApproval.open('o', 'a'); h.type(field(h, 'ask-link'), 'javascript:alert(1)'); h.press(field(h, 'ask-boss')); await h.settle();
  assert.equal(h.writes.length, 0); assert.ok(isOpen(h, 'ask-modal')); assert.deepEqual(said(h), ['This link cannot be opened. It should begin with https://']); same(h.document.activeElement, field(h, 'ask-link'));
  h.type(field(h, 'ask-link'), 'drive.example/draft'); h.press(field(h, 'ask-boss')); await h.settle(); h.answer(); assert.equal(line(h).querySelector('.ap-link').getAttribute('href'), 'https://drive.example/draft');
});

test('changes need words; what was typed stays there until it is saved', async () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-17')).draw(); h.press(labelled(line(h), 'Ask for changes')); same(h.document.activeElement, field(h, 'change-note'));
  const send = labelled(field(h, 'change-modal'), 'Send'); h.type(field(h, 'change-note'), '  '); h.press(send); assert.deepEqual(said(h), ['Please say in a few words what should change.']);
  h.type(field(h, 'change-note'), 'A larger logo'); h.refuse = 'unavailable'; h.press(send); assert.equal(send.getAttribute('aria-busy'), 'true'); await h.settle(); assert.ok(isOpen(h, 'change-modal'), 'refused'); assert.equal(field(h, 'change-note').value, 'A larger logo'); assert.equal(send.getAttribute('aria-busy'), null);
  h.refuse = false; h.press(send); await h.settle(); assert.ok(!isOpen(h, 'change-modal')); h.answer(); assert.deepEqual(says(line(h)), ['Changes wanted: A larger logo', 'Boss, 17 Dec']);
  h.find('a').status = 'waiting'; h.find('a').approval = question('boss', 'dew', '2026-12-17').approval; h.draw(); h.press(labelled(line(h), 'Ask for changes')); assert.equal(field(h, 'change-note').value, '', 'the next time it is empty');
  const ask = page('dew').put('dew', 'a', 'in-progress').draw(); ask.c.MarcomApproval.open('dew', 'a'); ask.type(field(ask, 'ask-say'), words); ask.refuse = 'permission-denied'; ask.press(field(ask, 'ask-boss')); await ask.settle(); assert.ok(isOpen(ask, 'ask-modal')); assert.equal(field(ask, 'ask-say').value, words);
  ask.refuse = false; ask.press(field(ask, 'ask-boss')); await ask.settle(); ask.answer(); assert.ok(!isOpen(ask, 'ask-modal')); assert.deepEqual([ask.find('a').approval.link, ask.find('a').approval.say], ['', words], 'without a link it is fine too');
});

test('closing a question with words in it asks first; a slow answer never closes the question about another card', async () => {
  const h = page('admin', 'dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-17')).put('dew', 'b', 'waiting', question('boss', 'dew', '2026-12-17')).draw();
  h.press(labelled(line(h), 'Ask for changes')); h.dirty = 1; h.press(field(h, 'change-modal').querySelector('.modal-close')); assert.deepEqual(h.asked, ['Discard what you wrote?']); assert.ok(isOpen(h, 'change-modal'));
  h.dirty = 0; h.press(labelled(field(h, 'change-modal'), 'Cancel')); assert.ok(!isOpen(h, 'change-modal')); h.press(labelled(line(h), 'Ask for changes')); h.run(field(h, 'change-modal'), 'onclick', { target: field(h, 'change-modal') }); assert.ok(!isOpen(h, 'change-modal'), 'beside it');
  h.press(labelled(line(h), 'Ask for changes')); h.type(field(h, 'change-note'), 'For a'); h.press(labelled(field(h, 'change-modal'), 'Send')); h.press(labelled(line(h, 'b'), 'Ask for changes')); h.type(field(h, 'change-note'), 'For b'); await h.settle();
  assert.ok(isOpen(h, 'change-modal')); assert.equal(field(h, 'change-note').value, 'For b'); assert.equal(h.writes[0][1], 'a');
  assert.match(read('assets/ui-dialogs.js'), /\/\^\(modal\|event-modal\|list-modal\|ep-modal\|plan-modal\|cards-modal\|ask-modal\|change-modal\)\$\//, 'pulled down on a phone they ask as well');
});

test('the question for whom a card waits offers the approval, and gives way to it', () => {
  const h = page('dew').put('dew', 'a', 'pending').draw(); h.drop('dew', 'a', 'waiting'); h.answer(); let ask = h.card('a').querySelector('.tc-ask'); assert.ok(ask); h.press(labelled(ask, 'Or ask for approval'));
  assert.ok(isOpen(h, 'ask-modal')); h.draw(); assert.ok(!h.card('a').querySelector('.tc-ask'));
});

test('a reminder for an approval says so, with the link to the draft, in English and in Thai', () => {
  const card = { topic: 'Open Day brochure', dueDate: '2027-01-08', ...question('director', 'dew', '2026-12-14') }, h = page('dew').put('dew', 'a', 'waiting', card).draw(); h.press(labelled(line(h), 'Remind'));
  const text = () => field(h, 'remind-text').value; assert.match(text(), /May I ask for your approval of \u201cOpen Day brochure\u201d\?/); assert.match(text(), /We have been waiting since [^\n]*14 December and need it by [^\n]*8 January/); assert.ok(text().includes('\n\nThe draft is here: ' + link + '\n\n'));
  h.press(field(h, 'remind-langs').querySelector('[lang="th"]')); assert.ok(text().includes('ขออนุญาตติดตามผลการอนุมัติงาน \u201cOpen Day brochure\u201d')); assert.ok(text().includes('ดูแบบร่างได้ที่ ' + link));
  const none = page('dew').put('dew', 'a', 'waiting', question('boss', 'dew', '2026-12-14', { link: '' })).put('dew', 'b', 'waiting', { waitFor: 'O', waitWho: 'o', waitSince: '2026-12-14' }).draw(); none.press(labelled(line(none), 'Remind')); assert.doesNotMatch(field(none, 'remind-text').value, /draft/);
  none.press(none.card('b').querySelector('.tc-remind')); assert.match(field(none, 'remind-text').value, /May I ask how /, 'any other wait is asked about as before');
});

/* ---- To approve ---- */
const board = options => boardPage(options)
  .put('dew', 'd1', 'waiting', { topic: 'Brochure', ...question('boss', 'dew', '2026-12-16', { round: 2 }) }).put('o', 'o1', 'waiting', { topic: 'Video', ...question('boss', 'o', '2026-12-09', { link: '', say: '' }) })
  .put('dew', 'd2', 'waiting', { topic: 'Banner', ...question('director', 'dew', '2026-12-09') }).put('junior', 'e1', 'waiting', { topic: 'Text', waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-15' })
  .share('s1', 'waiting', ['dew', 'junior'], { topic: 'Sports Day film', ...question('boss', 'junior', '2026-12-14') }).draw();
/* Today, as it is drawn on a person's tab. */
function today(h, who) {
  Object.assign(h.c, { tdy: h.c.todayStr, tmr: () => '2026-12-18', esc: h.c.escHtml, nm: h.c.memberName, fdt: h.c.fmtDate, isOwn: w => w === h.c.myBoardKey(), evs: () => [], roleFocus: () => null, taskNewCount: () => 0 });
  vm.runInContext(between('  function myDayTasks(', '  function renderMyDay('), h.c); const box = h.document.createElement('div'); box.innerHTML = h.c.myDayHTML(who); return box;
}
const rows = box => box.querySelectorAll('.ap-row').map(row => [row.querySelector('.ap-name b').textContent, near(row.querySelector('.ap-name small').textContent), row.classList.contains('ap-long'), row.querySelectorAll('.ap-acts button').map(b => b.textContent).join()]);
const three = [['Video', 'from O, 6 working days, since 9 Dec', true, 'Approve,Ask for changes'], ['Sports Day film', 'from Eye, 3 working days, since 14 Dec', true, 'Approve,Ask for changes'], ['Brochure', 'from Dew, round 2, 1 working day, since 16 Dec', false, 'Approve,Ask for changes']];
test('To approve stands first in Today, for Boss alone, the longest wait first; what only waits for Boss stands below as before', () => {
  const h = board(); h.put('boss', 'late', 'pending', { dueDate: '2026-12-01' }); const box = today(h, 'boss'); assert.deepEqual(rows(box), three);
  assert.deepEqual(box.querySelectorAll('.myday-label').map(el => el.textContent), ['To approve', 'Overdue', 'Due today', 'Waiting for you']); assert.deepEqual(box.querySelectorAll('.md-wait .myday-row .md-title').map(el => el.textContent), ['Text']); assert.ok(!box.querySelector('.myday-clear'));
  assert.equal(rows(today(board(), 'dew')).length, 0, 'not on the tab of somebody else'); assert.equal(rows(today(board({ role: 'dew', open: 'dew' }), 'dew')).length, 0); assert.equal(rows(today(board({ role: 'dew', open: 'dew' }), 'boss')).length, 0);
  const only = boardPage().put('dew', 'd', 'waiting', question('boss', 'dew', '2026-12-17')).draw(); assert.doesNotMatch(today(only, 'boss').textContent, /All clear/);
});

test('answered there, the row goes; a press on the name goes to the card', async () => {
  const h = board(), went = []; h.c.showTask = (...at) => went.push(at); let box = today(h, 'boss'); box.querySelectorAll('.ap-name').forEach(name => h.press(name)); assert.deepEqual(went, [['o', 'o1'], ['dew', 's1'], ['dew', 'd1']]);
  h.press(box.querySelector('.ap-yes')); await h.settle(); h.answer(); assert.deepEqual(rows(today(h, 'boss')).map(row => row[0]), ['Sports Day film', 'Brochure']); assert.equal(h.find('o1').approval.state, 'approved');
  box = today(h, 'boss'); h.press(labelled(box.querySelectorAll('.ap-row')[0], 'Ask for changes')); assert.equal(h.text(field(h, 'change-modal').querySelector('.ap-for')), 'Sports Day film');
});

test('more than four are folded, in each place by itself', () => {
  const h = board().put('o', 'o2', 'waiting', question('boss', 'o', '2026-12-17')).put('o', 'o3', 'waiting', question('boss', 'o', '2026-12-17')), drawn = []; h.c.dispatchEvent = event => drawn.push(event.type);
  let box = today(h, 'boss'); assert.equal(rows(box).length, 3); const more = box.querySelector('.md-wait-all'); assert.equal(more.textContent, 'Show 2 more'); h.press(more); assert.deepEqual(drawn, ['uxp-rccounts'], 'Today and the bell are drawn again');
  assert.equal(rows(today(h, 'boss')).length, 5); assert.ok(!today(h, 'boss').querySelector('.md-wait-all')); box.innerHTML = h.c.MarcomApproval.rowsHTML(h.c.MarcomWait.waits('boss').filter(x => x.card.approval), 'uxpBellGo', 'bell'); assert.equal(rows(box).length, 3);
  assert.equal(rows(today(board().put('o', 'o2', 'waiting', question('boss', 'o', '2026-12-17')), 'boss')).length, 4, 'four stand there');
  const ov = overview(h); drawn.length = 0; assert.equal(ov.draw().length, 3); h.press(ov.el.querySelector('.md-wait-all')); assert.equal(rows(ov.el).length, 5, 'the Overview opens at once'); assert.deepEqual(drawn, []);
});

/* The place on the Overview, out of the app. */
function overview(h) {
  const place = h.document.createElement('div'), drawn = []; place.className = 'tab-panel active'; h.document.body.appendChild(place); place.innerHTML = between('<section class="ov-card" id="ov-approve"', '</section>') + '</section>';
  const el = h.field('ov-approve'); el.hidden = el.hasAttribute('hidden'); h.c.MarcomUI = { setHTML(el, code) { drawn.push(1); el.innerHTML = code; } }; return { drawn, el, draw() { h.c.MarcomApproval.overview(); return rows(h.field('ov-approve')); } };
}
test('on the Overview it stands under the announcements while there is something to approve, for Boss alone', async () => {
  const h = board(), ov = overview(h); assert.ok(ov.el.hidden, 'nothing is known yet'); assert.deepEqual(ov.draw(), three); assert.ok(!ov.el.hidden); assert.equal(ov.el.querySelector('.ov-card-title').textContent, 'To approve'); ov.draw(); assert.equal(ov.drawn.length, 1, 'drawn only when it has changed');
  for (const id of ['o1', 's1', 'd1']) await h.c.MarcomApproval.approve(id === 'o1' ? 'o' : 'dew', id); h.answer(); assert.deepEqual(ov.draw(), []); assert.ok(ov.el.hidden, 'all is answered');
  const dew = overview(board({ role: 'dew', open: 'dew' })); dew.draw(); assert.ok(dew.el.hidden); assert.equal(dew.drawn.length, 0);
  assert.match(html, /if\(window\.MarcomApproval\)MarcomApproval\.overview\(\);\s*renderWeek\(\); renderTeam\(\);/); assert.ok(html.indexOf('id="ov-ann-list"') < html.indexOf('id="ov-approve"') && html.indexOf('id="ov-approve"') < html.indexOf('<div class="ov-first">'));
});

test('it follows every board, once for several answers, and the page below glides to its place', () => {
  const h = board(), ov = overview(h), glides = []; h.c.MarcomMotion = { glide(box, change, options) { glides.push([box.id, options.items, options.key({ dataset: { key: 'dew/a' } }), options.around]); change(); } };
  const heard = () => h.hear('marcom-answer').forEach(go => go()), waits = h.c.MarcomWait.waits; let looked = 0; h.c.MarcomWait.waits = who => { looked++; return waits(who); }; heard(); heard(); heard(); assert.ok(ov.el.hidden); h.wait(299); assert.ok(ov.el.hidden, 'several boards answer one after the other'); h.wait(1); assert.equal(rows(ov.el).length, 3); assert.equal(ov.drawn.length, 1); assert.equal(looked, 1, 'once for all of them');
  assert.deepEqual(glides, [['ov-approve-list', '.ap-row', 'dew/a', '.ov-first,.ov-soon,.ov-grid,.ov-more']]); const shell = between("var SHELL=''", '  /* ---------- layout:'); for (const name of ['ov-first', 'ov-soon', 'ov-grid', 'ov-more']) assert.match(shell, new RegExp('class="' + name + '[ "]'), name);
  h.find('o1').status = 'done'; heard(); h.wait(300); assert.equal(rows(ov.el).length, 2);
});

/* ---- The bell ---- */
function bell(h) {
  const swings = [], c = h.c; h.document.querySelector('#settings-modal').innerHTML = '<button id="uxp-bell"><i></i><span id="uxp-bell-badge"></span></button>';
  Object.assign(c, { tabLabel: c.memberName, putText: (el, words) => { el.textContent = words; }, MarcomUI: { setHTML: (el, code) => { el.innerHTML = code; } }, MarcomMotion: { swing: () => swings.push(1) > 0 } }); c.document.addEventListener = () => {};
  vm.runInContext(between('<script id="uxp-script2">', '  function handleOverlayEscape(').replace('<script id="uxp-script2">', '') + '\nglobalThis.theBell={items:items,badge:badge,panel:renderPanel};})();', c);
  return { swings, items: () => plain(c.theBell.items()), draw: () => c.theBell.badge(), panel: () => c.theBell.panel() };
}
test('on the bell it comes first, with the two answers; the name goes to the card', () => {
  const h = board(), went = []; h.c.showTask = (...at) => went.push(at); h.c.dirqItems = () => [{ k: 'director 1', g: 'Director requests', cls: 'warn', ic: 'ti-user-star', t: 'Bigger logo', s: 'for Dew', go: 'dew' }];
  const b = bell(h), list = b.panel(); assert.deepEqual(list.querySelectorAll('.uxp-nt-h').map(el => el.textContent), ['To approve', 'Director requests', 'Waiting for you']); assert.deepEqual(rows(list), three); assert.deepEqual(list.querySelectorAll('.uxp-nt-t').map(el => el.textContent), ['Bigger logo', 'Text']);
  b.draw(); assert.equal(h.field('uxp-bell-badge').textContent, '5'); h.press(list.querySelectorAll('.ap-name')[1]); assert.deepEqual(went, [['dew', 's1']]);
  h.c.uxpBellToggle(); assert.ok(list.classList.contains('open')); h.press(labelled(list.querySelectorAll('.ap-row')[0], 'Ask for changes')); assert.ok(isOpen(h, 'change-modal') && !list.classList.contains('open'), 'the bell gives way to the question');
});

test('who has asked hears of the answer: of changes as long as they are wanted, of a yes on that day and the working day after it', () => {
  const h = page('dew').put('dew', 'c', 'in-progress', { topic: 'Certificate', ...answer('changes', 'dew', '2026-12-09') }).put('dew', 'y', 'in-progress', { topic: 'Poster', ...answer('approved', 'dew', '2026-12-17', { of: 'director' }) }).put('dew', 'n', 'waiting', question('boss', 'dew', '2026-12-17'))
    .put('dew', 'd', 'done', { ...answer('changes', 'dew', '2026-12-17'), status: 'done' }).put('dew', 'x', 'canceled', { ...answer('approved', 'dew', '2026-12-17'), status: 'canceled' }).share('s', 'in-progress', ['o', 'dew'], { topic: 'Film', ...answer('changes', 'dew', '2026-12-17', { note: '' }) }).share('t', 'in-progress', ['o', 'dew'], answer('approved', 'o', '2026-12-17')).draw(), b = bell(h), went = [];
  h.c.showTask = (...at) => went.push(at); const list = b.panel(); assert.deepEqual(list.querySelectorAll('.uxp-nt-h').map(el => el.textContent), ['Your approvals']);
  assert.deepEqual(list.querySelectorAll('.uxp-nt').map(row => [row.querySelector('.uxp-nt-t').textContent, near(row.querySelector('.uxp-nt-s').textContent), row.classList.contains('ok')]), [['Changes wanted: Certificate', 'A larger logo', false], ['Approved: Poster', 'by the Director, 17 Dec', true], ['Changes wanted: Film', 'from Boss', false]]);
  list.querySelectorAll('.uxp-nt').forEach(row => h.press(row)); assert.deepEqual(went, [['dew', 'c'], ['dew', 'y'], ['dew', 's']]);
  const titles = now => { h.clock.now = now; return b.items().map(x => x.t); }; assert.ok(titles('2026-12-18T10:00:00').includes('Approved: Poster')); assert.ok(titles('2026-12-21T06:00:00').length === 2, 'Monday is the second working day'); assert.ok(titles('2027-02-01T10:00:00').includes('Changes wanted: Certificate'));
});

test('the bell swings for each question and each answer, and not twice', async () => {
  const h = page('admin').put('dew', 'a', 'in-progress').draw(), b = bell(h), state = more => { Object.assign(h.find('a'), more); b.draw(); b.draw(); return b.swings.length; }; b.draw();
  assert.equal(state(question('boss', 'dew', '2026-12-17')), 1); assert.equal(state(answer('changes', 'dew', '2026-12-17')), 1, 'Boss knows the own answer'); assert.equal(state(question('boss', 'dew', '2026-12-17', { round: 2 })), 2); assert.equal(state(question('boss', 'dew', '2026-12-17', { round: 3 })), 3, 'another round is another question');
  const d = page('dew').put('dew', 'a', 'in-progress').draw(), mine = bell(d), now = more => { Object.assign(d.find('a'), more); mine.draw(); return mine.swings.length; }; mine.draw(); assert.equal(now(question('boss', 'dew', '2026-12-17')), 0); assert.equal(now(answer('changes', 'dew', '2026-12-17')), 1); now(question('boss', 'dew', '2026-12-17', { round: 2 })); assert.equal(now(answer('approved', 'dew', '2026-12-17', { round: 2 })), 2);
  assert.equal(now(answer('changes', 'dew', '2026-12-17', { round: 3 })), 3); assert.equal(now(answer('changes', 'dew', '2026-12-17', { round: 4 })), 4, 'also when both came at once');
});

/* ---- The looks ---- */
test('white letters on a deep green, a thumb finds every button, an iPhone does not zoom in, and nothing here is red', () => {
  assert.match(block, /\.ap-yes\{[^}]*background:#077a58;color:#fff;/); const phone = block.slice(block.indexOf('@media(max-width:600px),(pointer:coarse){')); assert.match(phone, /\.tc-appr-ask\{min-height:44px;/); assert.match(phone, /:is\(\.ap-yes,\.ap-acts \.tc-remind\)\{min-height:44px;/); assert.match(phone, /:is\(\.ap-link,\.ap-back\)\{min-height:40px;/); assert.match(phone, /:is\(\.form-input,\.form-textarea\)\{font-size:16px;/);
  assert.match(block, /#ask-boss\[hidden\]\{display:none;\}/); assert.match(block, /#panel-overview #ov-approve\[hidden\]\{display:none;\}/); assert.match(block, /\.tc-appr:not\(\.open\)>\.tc-appr-more\{display:none;\}/); assert.deepEqual([...new Set(block.match(/#[0-9a-f]{3,8}\b/gi))], ['#077a58', '#fff', '#066a4d']); assert.doesNotMatch(block, /--(danger|red|st-overdue)/);
  assert.match(phone, /\.modal-close::after\{content:"";position:absolute;inset:-6px;\}/); assert.match(html, /\.modal-close\{[^}]*width:33px;height:33px;/); assert.match(phone, /\.ap-name\{padding-block:10px;\}/);
  assert.match(block, /@media\(hover:hover\)\{[\s\S]*?\.ap-yes:hover/, 'a finger leaves no hover behind'); assert.match(html, /items:'\.myday-label,\.myday-row,\.ap-row'/, 'Today glides to the row that is next');
});
