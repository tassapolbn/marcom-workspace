/* Step 133: a polite reminder, and "Waiting for you" in Today and on the bell. The app's own boards, Today,
   the bell and waiting.js run here on a small page (board-page.mjs). Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { between, boardPage, css, html, plain } from './board-page.mjs';

const block = css.slice(css.indexOf('/* Step 133: a polite')).split(/\/\* Step 13[4-9]:/)[0].replace(/\/\*[\s\S]*?\*\//g, '');
const nasty = '<img src="x" onerror="alert(1)"> & "co"';
const button = card => card.querySelector('.tc-remind'), text = h => h.field('remind-text').value, open = h => h.field('remind-modal').classList.contains('open');
/* A card of Boss that waits, and its reminder on the screen. */
const waiting = (more, options) => boardPage(options).put('boss', 'w', 'waiting', { topic: 'Print the banners', waitFor: 'Khun Somchai', waitSince: '2026-12-14', dueDate: '2027-01-08', ...more }).draw();
const letter = (more, options) => { const h = waiting(more, options); h.press(button(h.card('w'))); return h; };
const thai = h => { h.press(h.field('remind-langs').querySelector('[lang="th"]')); return text(h); };

/* ---- The words ---- */
test('the reminder names the job, since when the team has waited and by when it is needed, in English and in Thai', () => {
  const h = letter(); assert.ok(open(h)); assert.equal(h.field('remind-title').textContent, 'Remind Khun Somchai');
  assert.equal(text(h), 'Dear Khun Somchai,\n\nI hope you are well. May I ask how “Print the banners” is coming along? We have been waiting since Monday 14 December and need it by Friday 8 January.\n\nThank you very much for your help.');
  assert.equal(thai(h), 'เรียน คุณ Somchai\n\nขออนุญาตสอบถามความคืบหน้าของงาน “Print the banners” ทางทีมรอมาตั้งแต่วันจันทร์ที่ 14 ธันวาคม และจำเป็นต้องใช้งานภายในวันศุกร์ที่ 8 มกราคม\n\nขอขอบคุณล่วงหน้ามา ณ ที่นี้');
  assert.equal(h.field('remind-text').lang, 'th'); assert.deepEqual(h.writes, [], 'the app sends and saves nothing'); assert.deepEqual(h.errors, []);
});

/* since, needed by, what is said in English after the question, what is said in Thai after the job */
const dates = [
  ['2026-12-14', '', ' We have been waiting since Monday 14 December.', ' ทางทีมรอมาตั้งแต่วันจันทร์ที่ 14 ธันวาคม'],
  ['2026-12-14', '2026-12-17', ' We have been waiting since Monday 14 December and need it today.', ' ทางทีมรอมาตั้งแต่วันจันทร์ที่ 14 ธันวาคม และจำเป็นต้องใช้งานภายในวันนี้'],
  ['2026-12-10', '2026-12-16', ' We have been waiting since Thursday 10 December and had hoped to have it by Wednesday 16 December.', ' ทางทีมรอมาตั้งแต่วันพฤหัสบดีที่ 10 ธันวาคม และงานมีกำหนดใช้งานเมื่อวันพุธที่ 16 ธันวาคม'],
  ['2026-12-17', '2027-01-08', ' We need it by Friday 8 January.', ' ทางทีมจำเป็นต้องใช้งานภายในวันศุกร์ที่ 8 มกราคม'],
  ['', '2026-12-17', ' We need it today.', ' ทางทีมจำเป็นต้องใช้งานภายในวันนี้'],
  ['', '2026-12-15', ' We had hoped to have it by Tuesday 15 December.', ' ซึ่งมีกำหนดใช้งานเมื่อวันอังคารที่ 15 ธันวาคม'],
  ['2026-12-17', '', '', ''], ['', '', '', ''], ['2026-12-13', '2027-08-21', ' We have been waiting since Sunday 13 December and need it by Saturday 21 August 2027.', ' ทางทีมรอมาตั้งแต่วันอาทิตย์ที่ 13 ธันวาคม และจำเป็นต้องใช้งานภายในวันเสาร์ที่ 21 สิงหาคม 2570'],
];
test('a date is said only when there is one, and never that the wait began today', () => {
  for (const [waitSince, dueDate, english, inThai] of dates) {
    const h = letter({ waitSince, dueDate });
    assert.equal(text(h).split('coming along?')[1], english + '\n\nThank you very much for your help.', waitSince + ' ' + dueDate);
    assert.equal(thai(h).split('banners”')[1], inThai + '\n\nขอขอบคุณล่วงหน้ามา ณ ที่นี้', waitSince + ' ' + dueDate);
  }
});

const names = [
  ['Khun Somchai', 'Khun Somchai', 'คุณ Somchai'], ['Somchai', 'Khun Somchai', 'คุณ Somchai'], ['khun  ploy', 'Khun ploy', 'คุณ ploy'], ['K. Ploy', 'Khun Ploy', 'คุณ Ploy'], ['K.Ploy', 'Khun Ploy', 'คุณ Ploy'],
  ['Khunakorn', 'Khun Khunakorn', 'คุณ Khunakorn'], ['Karl', 'Khun Karl', 'คุณ Karl'], ['Drew', 'Khun Drew', 'คุณ Drew'], ['Bank', 'Khun Bank', 'คุณ Bank'], ['Team', 'Khun Team', 'คุณ Team'], ['It', 'Khun It', 'คุณ It'],
  ['คุณสมชาย', 'Khun สมชาย', 'คุณสมชาย'], ['คุณ สมชาย', 'Khun สมชาย', 'คุณสมชาย'], ['สมชาย', 'Khun สมชาย', 'คุณสมชาย'], ['คุณากร', 'Khun คุณากร', 'คุณคุณากร'], ['นายิกา', 'Khun นายิกา', 'คุณนายิกา'],
  ['Khun Somchai, banners', 'Khun Somchai', 'คุณ Somchai'], ['Somchai (banners)', 'Khun Somchai', 'คุณ Somchai'], ['คุณสมชาย / ร้านป้าย', 'Khun สมชาย', 'คุณสมชาย'], ['Somchai - printer', 'Khun Somchai', 'คุณ Somchai'], ['Anne-Marie', 'Khun Anne-Marie', 'คุณ Anne-Marie'],
  ['Mr Smith', 'Mr Smith', 'Mr Smith'], ['Dr. Lee', 'Dr. Lee', 'Dr. Lee'], ['ครูแนน', 'ครูแนน', 'ครูแนน'], ['อ.สมศรี', 'อ.สมศรี', 'อ.สมศรี'], ['พี่โอ๋', 'พี่โอ๋', 'พี่โอ๋'],
  ['Accounts', 'Accounts', 'Accounts'], ['School office', 'School office', 'School office'], ['HR', 'HR', 'HR'], ['Good Print Co., Ltd.', 'Good Print Co.', 'Good Print Co.'], ['ฝ่ายบัญชี', 'ฝ่ายบัญชี', 'ฝ่ายบัญชี'], ['ร้านพิมพ์ดี', 'ร้านพิมพ์ดี', 'ร้านพิมพ์ดี'],
  ['The printer', 'Sir or Madam', 'ท่านผู้เกี่ยวข้อง'], ['somchai@example.test', 'Sir or Madam', 'ท่านผู้เกี่ยวข้อง'], ['(banners)', 'Khun (banners)', 'คุณ (banners)'],
];
test('a person is Khun or คุณ, once; a title of their own, a firm and an office stay as they are', () => {
  for (const [waitFor, english, inThai] of names) {
    const h = letter({ waitFor }); const first = thai(h).split('\n')[0]; h.press(h.field('remind-langs').querySelector('[lang="en"]'));
    assert.equal(text(h).split('\n')[0], 'Dear ' + english + ',', waitFor); assert.equal(first, 'เรียน ' + inThai, waitFor);
  }
});
test('a teammate is written to by the name of today, the Director as Director', () => {
  let h = letter({ waitFor: 'Dew', waitWho: 'dew' }); assert.match(text(h), /^Dear Khun Dew,/); assert.match(thai(h), /^เรียน คุณ Dew\n/);
  h = letter({ waitFor: 'The Director', waitWho: 'director' }); assert.equal(h.field('remind-title').textContent, 'Remind the Director'); assert.match(text(h), /^Dear Director,/); assert.match(thai(h), /^เรียน ท่านผู้อำนวยการ\n/);
  const staff = boardPage(); staff.c.memberName = () => 'คุณดิว'; staff.put('boss', 'w', 'waiting', { waitFor: 'Dew', waitWho: 'dew' }).draw(); staff.press(button(staff.card('w'))); assert.match(text(staff), /^เรียน คุณดิว\n/, 'as the name is written in Settings now');
});

/* ---- The button ---- */
test('there is a button when somebody is named, and not for the one who is waited for', () => {
  assert.ok(!button(waiting({ waitFor: '' }).card('w')), 'nobody to remind'); assert.ok(button(waiting().card('w')));
  assert.ok(!button(boardPage().put('boss', 'w', 'in-progress', { waitFor: 'Dew' }).draw().card('w')), 'it does not wait');
  const page = role => boardPage({ role, open: 'junior' }).put('junior', 'w', 'waiting', { waitFor: 'Dew', waitWho: 'dew' }).draw().card('w', 'junior');
  assert.ok(!button(page('dew'))); assert.ok(button(page('o'))); assert.ok(button(page('admin')));
});
test('names and jobs stand as they were typed, on the button and in the text', () => {
  const topic = nasty + ' ' + 'ก'.repeat(300), h = letter({ waitFor: nasty, topic });
  assert.equal(button(h.card('w')).getAttribute('aria-label'), 'Remind ' + nasty); assert.equal(h.card('w').querySelectorAll('img').length, 0);
  assert.equal(h.field('remind-title').textContent, 'Remind ' + nasty); assert.equal(h.field('remind-modal').querySelectorAll('img').length, 0); assert.ok(text(h).includes('“' + topic + '”'));
});
test('a card that is gone or no longer waits for anybody opens nothing', () => {
  const h = waiting(), press = button(h.card('w')); h.find('w').waitFor = ''; h.press(press); assert.ok(!open(h)); h.own.boss.length = 0; h.press(press); assert.ok(!open(h));
});

/* ---- English or Thai ---- */
test('it opens in the language used last, for a Thai name in Thai, and keeps what was changed by hand in both', () => {
  let h = letter(); assert.match(text(h), /^Dear/); thai(h); assert.equal(h.saved.mc_remind_lang, 'th'); h.c.MarcomWait.remindClose(); assert.ok(!open(h));
  h.press(button(h.card('w'))); assert.match(text(h), /^เรียน/, 'Thai was used last');
  h.type(h.field('remind-text'), 'สวัสดีค่ะ'); h.press(h.field('remind-langs').querySelector('[lang="en"]')); assert.match(text(h), /^Dear Khun Somchai/); assert.equal(h.saved.mc_remind_lang, 'en');
  h.type(h.field('remind-text'), 'Hello'); assert.equal(thai(h), 'สวัสดีค่ะ'); h.press(h.field('remind-langs').querySelector('[lang="en"]')); assert.equal(text(h), 'Hello');
  assert.deepEqual(h.field('remind-langs').querySelectorAll('button').map(b => [b.lang, b.getAttribute('aria-pressed')]), [['en', 'true'], ['th', 'false']]);
  h.press(button(h.card('w'))); assert.match(text(h), /^Dear Khun Somchai/, 'opened again it is written anew');
  h = letter({ waitFor: 'คุณสมชาย' }); assert.match(text(h), /^เรียน คุณสมชาย/); assert.equal(h.saved.mc_remind_lang, undefined, 'only a press is remembered');
  h.c.localStorage.getItem = () => { throw new Error('blocked'); }; h.press(button(h.card('w'))); assert.ok(open(h));
});

/* ---- To copy, to share, to open in an e-mail ---- */
const parts = href => { const at = new URL(href), q = Object.fromEntries(at.search.slice(1).split('&').map(pair => { const [key, value] = pair.split('='); return [key, decodeURIComponent(value)]; })); return { at: at.origin === 'null' ? at.protocol : at.origin + at.pathname, ...q }; };
test('the e-mail opens in Gmail on a computer and in the app for e-mail on a phone, with every Thai letter and every line', () => {
  for (const phone of [false, true]) {
    const h = letter({ topic: 'ป้ายงานกีฬาสี & "โบว์" 100% #1 🎉' }, { phone }), link = h.field('remind-mail'), mail = () => parts(link.href);
    thai(h); assert.equal(mail().body, text(h).replace(/\n/g, '\r\n')); assert.equal(mail()[phone ? 'subject' : 'su'], 'สอบถามความคืบหน้า: ป้ายงานกีฬาสี & "โบว์" 100% #1 🎉');
    assert.equal(mail().at, phone ? 'mailto:' : 'https://mail.google.com/mail/'); assert.equal(link.target, phone ? '' : '_blank');
    h.type(h.field('remind-text'), 'ขอบคุณ\nค่ะ'); assert.equal(mail().body, 'ขอบคุณ\r\nค่ะ', 'what was changed by hand goes along'); assert.match(link.href, /^[\x21-\x7e]+$/);
    h.press(h.field('remind-langs').querySelector('[lang="en"]')); assert.match(mail()[phone ? 'subject' : 'su'], /^Following up: ป้าย/); assert.match(mail().body, /^Dear Khun Somchai,\r\n\r\nI hope/);
  }
  const h = letter({ topic: '🎉'.repeat(150) }); assert.equal(parts(h.field('remind-mail').href).su, 'Following up: ' + '🎉'.repeat(100), 'a long name of a job is not cut through a letter');
});
test('Copy says that it worked, or that it did not', async () => {
  const h = letter(), copy = h.field('remind-copy'), got = []; h.dirty = 1;
  h.c.navigator.clipboard = { writeText: words => { got.push(words); return Promise.resolve(); } };
  h.press(copy); await h.settle(); assert.deepEqual(got, [text(h)]); assert.equal(h.text(copy), 'Copied'); assert.equal(h.dirty, 0, 'closing asks nothing now'); h.wait(1800); assert.equal(h.text(copy), 'Copy'); assert.ok(open(h));
  h.c.navigator.clipboard.writeText = () => Promise.reject(new Error('no')); h.c.legacyCopy = words => got.push(words) > 0; h.press(copy); await h.settle(); assert.equal(h.text(copy), 'Copied'); assert.equal(got.length, 2);
  h.wait(1800); h.dirty = 1; h.c.navigator.clipboard = undefined; h.c.legacyCopy = () => false; h.press(copy); await h.settle(); assert.equal(h.text(copy), 'Try again'); assert.equal(h.dirty, 1); h.wait(1800); assert.equal(h.text(copy), 'Copy');
});
test('a phone shares it; closing the list of the phone is no fault', async () => {
  const at = (phone, share) => { const h = waiting({}, { phone }); if (share) h.c.navigator.share = share; h.press(button(h.card('w'))); return h; };
  for (const h of [at(false, () => {}), at(true)]) { assert.ok(h.field('remind-share').hidden); assert.equal(h.field('remind-copy').className, 'btn btn-navy'); }
  const got = []; let h = at(true, data => { got.push(plain(data)); return Promise.resolve(); }); assert.ok(!h.field('remind-share').hidden); assert.equal(h.field('remind-copy').className, 'btn btn-ghost');
  h.dirty = 1; const words = text(h); h.press(h.field('remind-share')); await h.settle(); assert.deepEqual(got, [{ text: words }]); assert.ok(!open(h)); assert.equal(h.dirty, 0);
  h = at(true, () => Promise.reject(Object.assign(new Error('closed'), { name: 'AbortError' }))); h.press(h.field('remind-share')); await h.settle(); assert.ok(open(h)); assert.deepEqual(h.toasts, []);
  h = at(true, () => Promise.reject(new Error('no'))); h.press(h.field('remind-share')); await h.settle(); assert.ok(open(h)); assert.match(h.toasts[0].text, /copy the text/);
});

/* ---- Waiting for you ---- */
const mine = (h, who = 'boss') => plain(h.c.MarcomWait.forYou(who).map(x => [x.who, x.card.id, x.name, x.sub]));
const board = options => boardPage(options)
  .put('junior', 'e1', 'waiting', { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-16' }).put('dew', 'd1', 'waiting', { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-09' })
  .put('dew', 'd2', 'done', { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-01' }).put('o', 'o1', 'waiting', { waitFor: 'Boss and Dew' }).put('boss', 'b1', 'waiting', { waitFor: 'Dew', waitWho: 'dew', waitSince: '2026-12-17' })
  .share('s1', 'waiting', ['dew', 'o'], { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-15' }).share('s2', 'waiting', ['junior', 'boss'], { waitFor: 'Boss', waitWho: 'boss' }).share('s3', 'waiting', [], { waitFor: 'Dew', waitWho: 'dew', waitSince: '2026-12-11' }).draw();
test('it is every card on any board that waits for this person, the longest wait first, a shared one once', () => {
  const h = board(), from = 'since ', nb = '\u00a0';
  assert.deepEqual(mine(h), [['boss', 's2', 'Shared s2', 'Eye'], ['dew', 'd1', 'Task d1', 'Dew, ' + from + '9' + nb + 'Dec'], ['dew', 's1', 'Shared s1', 'Dew and O, ' + from + '15' + nb + 'Dec'], ['junior', 'e1', 'Task e1', 'Eye, ' + from + '16' + nb + 'Dec']]);
  assert.deepEqual(mine(h, 'dew'), [['', 's3', 'Shared s3', from + '11' + nb + 'Dec'], ['boss', 'b1', 'Task b1', 'Boss, since today']]); assert.deepEqual(mine(h, 'junior'), []);
  h.c.eventTasks.push({ __src: 'event', id: 'new', topic: 'Moved', status: 'waiting', assignees: ['dew'], waitWho: 'boss', migratedFrom: 'dew_tasks/d1' });
  h.c.ownTasksOf = w => h.own[w].filter(t => t.id !== 'd1'); assert.ok(!mine(h).some(x => x[1] === 'd1'), 'an old copy of a card that became a shared one does not count');
});
/* Today, as it is drawn on a person's tab. */
function today(h, who, answers) {
  Object.assign(h.c, { tdy: h.c.todayStr, tmr: () => '2026-12-18', esc: h.c.escHtml, nm: h.c.memberName, fdt: h.c.fmtDate, isOwn: w => w === h.c.myBoardKey(), evs: () => [], roleFocus: () => null, taskNewCount: () => 0 });
  if (answers) h.c.answers = answers;
  vm.runInContext(between('  function myDayTasks(', '  function renderMyDay('), h.c);
  const box = h.document.createElement('div'); box.innerHTML = h.c.myDayHTML(who); return box;
}
const rows = box => box.querySelectorAll('.md-wait .myday-row').map(row => [row.querySelector('.md-title').textContent, row.querySelector('.md-sub').textContent.replace(/\u00a0/g, ' '), row.classList.contains('md-long')]);
test('Today says what waits for you, on somebody else\'s tab for whom, and marks a wait from the third working day', () => {
  let box = today(board(), 'boss'); assert.equal(box.querySelector('.md-wait .myday-label').textContent, 'Waiting for you'); assert.ok(!box.querySelector('.myday-clear'));
  assert.deepEqual(rows(box), [['Shared s2', 'Eye', false], ['Task d1', 'Dew, since 9 Dec', true], ['Shared s1', 'Dew and O, since 15 Dec', false], ['Task e1', 'Eye, since 16 Dec', false]]);
  box = today(board(), 'dew'); assert.equal(box.querySelector('.md-wait .myday-label').textContent, 'Waiting for Dew');
  box = today(board({ role: 'dew', open: 'dew' }), 'dew'); assert.equal(box.querySelector('.md-wait .myday-label').textContent, 'Waiting for you'); assert.deepEqual(rows(box), [['Shared s3', 'since 11 Dec', true], ['Task b1', 'Boss, since today', false]]);
});
test('Today is as before when nobody waits, and says "All clear" only when that is known of every board', () => {
  const none = () => boardPage().put('dew', 'x', 'waiting', { waitFor: 'The printer' }), all = Object.fromEntries(['boss', 'dew', 'o', 'junior'].map(w => [w + ' tasks', true]).concat([['shared', true]]));
  assert.ok(!today(none(), 'boss').querySelector('.md-wait')); assert.match(today(none(), 'boss').textContent, /All clear/);
  const { 'o tasks': gone, ...some } = all; assert.doesNotMatch(today(none(), 'boss', some).textContent, /All clear/); assert.ok(today(none(), 'boss', some).querySelector('.gh'));
  assert.match(today(none(), 'boss', { ...all, 'o tasks': false }).textContent, /All clear/, 'a board that was refused is not waited for');
  assert.equal(rows(today(board(), 'boss', some)).length, 4, 'what is known already is shown');
});
test('a press goes to the card where it stands; more than four are folded', () => {
  const h = board(), went = []; h.c.showTask = (...at) => went.push(at); h.c.evbShowTask = id => went.push(['events', id]);
  for (const who of ['boss', 'dew']) today(h, who).querySelectorAll('.md-wait .myday-row').forEach(row => h.press(row)); assert.deepEqual(went, [['boss', 's2'], ['dew', 'd1'], ['dew', 's1'], ['junior', 'e1'], ['events', 's3'], ['boss', 'b1']]);
  h.put('o', 'o2', 'waiting', { waitFor: 'Boss', waitWho: 'boss', waitSince: '2026-12-17' }); let box = today(h, 'boss'), drawn = []; h.c.renderMyDay = who => drawn.push(who);
  assert.equal(rows(box).length, 3); assert.equal(box.querySelector('.md-wait-all').textContent, 'Show 2 more'); h.press(box.querySelector('.md-wait-all')); assert.deepEqual(drawn, ['boss']);
  box = today(h, 'boss'); assert.equal(rows(box).length, 5); assert.ok(!box.querySelector('.md-wait-all'));
});
test('what was typed stays text in Today and on the bell', () => {
  const h = boardPage().put('dew', 'n', 'waiting', { topic: nasty, waitWho: 'boss', waitFor: 'Boss' }), box = today(h, 'boss'); assert.equal(box.querySelectorAll('img').length, 0); assert.equal(rows(box)[0][0], nasty);
  const list = bell(h).panel(); assert.equal(list.querySelectorAll('img').length, 0); assert.equal(list.querySelector('.uxp-nt-t').textContent, nasty);
});

/* ---- The bell ---- */
function bell(h) {
  const swings = [], c = h.c; h.document.querySelector('#settings-modal').innerHTML = '<button id="uxp-bell"><i></i><span id="uxp-bell-badge"></span></button>';
  Object.assign(c, { tabLabel: c.memberName, putText: (el, words) => { el.textContent = words; }, MarcomUI: { setHTML: (el, code) => { el.innerHTML = code; } }, MarcomMotion: { swing: () => swings.push(1) > 0 } });
  c.document.addEventListener = () => {};
  vm.runInContext(between('<script id="uxp-script2">', '  function handleOverlayEscape(').replace('<script id="uxp-script2">', '') + '\nglobalThis.theBell={items:items,badge:badge,lists:bellLists};})();', c);
  return { swings, items: () => plain(c.theBell.items()), draw: () => c.theBell.badge(), lists: () => plain(c.theBell.lists()), panel() { c.uxpBellToggle(); return h.document.getElementById('uxp-bell-panel'); } };
}
test('the bell tells the one who is waited for, right under the Director, and goes to the card', () => {
  const h = board({ role: 'dew', open: 'dew' }), b = bell(h), went = []; h.c.showTask = (...at) => went.push(at); h.c.switchTab = tab => went.push([tab]); h.c.evbShowTask = id => went.push(['events', id]);
  h.put('dew', 'late', 'pending', { dueDate: '2026-12-01' }); h.c.dirqItems = () => [{ k: 'director 1', g: 'Director requests', cls: 'warn', ic: 'ti-user-star', t: 'Bigger logo', s: 'for Dew', go: 'dew' }];
  const list = b.panel(); assert.deepEqual(list.querySelectorAll('.uxp-nt-h').map(el => el.textContent), ['Director requests', 'Waiting for you', 'Overdue']);
  assert.deepEqual(list.querySelectorAll('.uxp-nt-t').map(el => el.textContent), ['Bigger logo', 'Shared s3', 'Task b1', 'Task late']); list.querySelectorAll('.uxp-nt').forEach(row => h.press(row)); assert.deepEqual(went, [['dew'], ['events', 's3'], ['boss', 'b1'], ['dew']]);
  assert.deepEqual(bell(board()).items().filter(x => x.g === 'Waiting for you').map(x => x.id), ['s2', 'd1', 's1', 'e1'], 'for Boss only what waits for Boss');
  assert.deepEqual(bell(boardPage()).items(), []);
});
test('it swings when somebody begins to wait, once, and again when a card waits anew', () => {
  const h = boardPage().put('dew', 'd', 'pending'), b = bell(h); b.draw(); assert.equal(b.swings.length, 0);
  Object.assign(h.find('d'), { status: 'waiting', waitFor: 'Boss', waitWho: 'boss' }); b.draw(); b.draw(); assert.equal(b.swings.length, 1); assert.equal(h.document.getElementById('uxp-bell-badge').textContent, '1');
  h.find('d').status = 'done'; b.draw(); assert.equal(b.swings.length, 1); h.find('d').status = 'waiting'; b.draw(); assert.equal(b.swings.length, 2);
  assert.deepEqual(b.lists().filter(name => / tasks$/.test(name)).length, 4); const member = boardPage({ role: 'o', open: 'o' }); assert.equal(bell(member).lists().filter(name => / tasks$/.test(name)).length, 4, 'any board may wait for a member');
});
test('Today follows the lists of the others, once for all that answer together', () => {
  const heard = [], timers = [], drawn = [], c = vm.createContext({ window: { addEventListener: (type, fn) => heard.push([type, fn]) }, setTimeout: (fn, ms) => timers.push([fn, ms]), renderAllMyDay: () => drawn.push(1) });
  vm.runInContext(between('    var soon=0;', '    setInterval(function(){renderAllMyDay();decorateWidgets();},60000);'), c); assert.equal(heard[0][0], 'marcom-answer');
  heard[0][1](); heard[0][1](); heard[0][1](); assert.deepEqual(timers.map(t => t[1]), [300]); timers[0][0](); assert.equal(drawn.length, 1); heard[0][1](); assert.equal(timers.length, 2);
});

/* ---- The looks ---- */
test('a thumb finds every button, a link looks like one, and nothing here is red', () => {
  const phone = block.slice(block.indexOf('@media(max-width:600px),(pointer:coarse){')); assert.match(phone, /\.tc-remind\{min-height:40px;/); assert.match(phone, /#remind-text\{[^}]*font-size:16px;/, 'an iPhone does not zoom in'); assert.match(phone, /\.md-wait-all\{min-height:44px;/);
  assert.match(block, /#remind-share\[hidden\]\{display:none;\}/); assert.match(block, /#remind-modal \.modal-footer \.btn\{[^}]*text-decoration:none;/); assert.match(block, /\.md-wait \.myday-label\{display:block;/);
  assert.doesNotMatch(block, /--(danger|red|st-overdue)|#[0-9a-f]{3,6}\b/i); assert.ok(html.indexOf('id="remind-modal"') > html.indexOf('id="status-modal"'));
});
