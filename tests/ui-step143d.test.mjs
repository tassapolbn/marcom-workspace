/* Step 143, a card and its entry in the Google Calendar, played in a small world with the real script of the calendar
   (calendar-world.mjs). Whatever is late or gets lost, whoever presses in between and on however many computers: a card has one entry
   at most, the card knows it, and when nobody can know what became of it the app says so. First the courses that were found one by
   one, then some hundreds that chance makes up. It is ten o'clock on 29 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { DAY, MIN, SEC, START, world } from './calendar-world.mjs';
import { earlierNames } from './earlier-names.mjs';

process.env.TZ = 'Asia/Bangkok'; /* the school's: a dialog says until when to wait */
const FEB10 = '2027-02-10', iso = ms => new Date(ms).toISOString(), LINK = { gcalEventId: 'g1', gcalOwner: 'boss', calendarAddedAt: 'then', calendarAskedAt: null, calendarAskedDay: null };
/* What the card says of its entry. */
const says = (W, id = 'c') => { const card = W.db.get(id) || {}; return [card.gcalEventId, card.gcalOwner, !!card.calendarAddedAt, card.calendarAskedAt, card.calendarAskedDay].map(x => x === undefined ? null : x); };
/* One entry, in whose calendar and on which day; the card is linked to it, and nothing is open any more. */
const one = (W, who, day, { id = 'c', mark = id } = {}) => { const all = W.entries(mark); assert.deepEqual(all.map(e => [e.who, e.day]), [[who, day]]); assert.deepEqual(says(W, id), [all[0].id, who, true, null, null]); return all[0]; };
const asks = W => W.sent.map(([page, whose, m]) => [m.action, whose, m.eventId || '', m.date || '']), acts = W => W.sent.map(x => x[2].action).join(' ');
/* What is said from here on. */
const since = W => { const n = W.told.length; return () => W.told.slice(n).map(t => t.text); };
/* A card that has its entry, made by the app itself. */
const linked = async (who = 'boss', board = who, seed) => { const W = world(seed).card('c'), A = W.page(who); A.press('c', board); await W.wait(MIN); W.sent.length = W.told.length = 0; return [W, A]; };
const ANSWER = 'No clear answer from the calendar: No answer came from Google ("Failed to fetch"), so it is not certain whether the entry was created. Please press the calendar button on the card again at 10:08 or later. The app looks for the entry first and makes a new one only when there is none, so there will not be two.\n\nIf this happens every time, the script was probably redeployed and its URL changed. Open Settings and press Test connection; it must show your calendar name.';
const OFFLINE = 'This device is offline: Nothing was sent to the calendar. Please press the calendar button on the card again when there is a connection.';
const OPEN = 'The card is back, but Google gave no answer about its calendar entry. Please press the calendar button on the card in a few minutes: that puts the entry back if it has gone.';
const GONE = 'It was gone already: somebody else has deleted it, or moved it to another list.';
const BYHAND = 'The task was deleted. If it has an entry in a Google Calendar, please take that out there by hand.';
const STAYED = '1 of these cards may still be on the old day in the Google Calendar. Please look there, and move it by hand.';

/* Somebody deletes the card and turns to another app at once: then its entry goes at once as well, though Undo is still offered. */
const away = async (W, P, ms = 2600) => { P.remove(); await W.wait(400); P.hide(); await W.wait(ms); P.show(); };

/* ---- As it goes when nothing gets lost ---- */
test('a card goes into the calendar: first it says itself that an entry was asked for, then it has the link, and the next press gives that entry what is new', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 2 * SEC, back: 100 }); A.press(); await W.wait(SEC);
  const [entry, owner, added, at, day] = says(W); assert.deepEqual([entry, owner, added, day, W.entries()], [null, 'boss', false, FEB10, []], 'before Google has made it'); assert.ok(Date.parse(at) < Date.parse(iso(START + SEC)), 'since when');
  assert.deepEqual(W.db.get('c').lastEditedBy, 'boss@example.test'); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([W.read(), W.sent[0][2].taskId], [['Added to Marcom'], 'c']);
  A.save({ dueDate: '2027-02-12', topic: 'Big poster', mdLocation: 'Hall', mdStart: '09:00', mdEnd: '10:30' }); await W.wait(MIN); const e = one(W, 'boss', '2027-02-12'); assert.deepEqual([e.title, e.place, acts(W), W.read().at(-1)], ['Big poster', 'Hall', 'create update', 'Calendar event updated']); assert.deepEqual([...W.calendars.boss.values()].map(x => [x.from, x.to]), [['09:00', '10:30']]);
  /* One without a day has nothing to be put into a calendar. */
  const none = world().card('c', { dueDate: '' }); none.page('boss').press(); await none.wait(MIN); assert.deepEqual([none.sent, none.told, says(none)], [[], [], [null, null, false, null, null]]);
});
test('from the board of somebody whose calendar is not connected it goes into that of the one who presses, and stays there', async () => {
  const W = world().card('c'), A = W.page('boss'), O = W.page('o'); A.press('c', 'dew'); await W.wait(MIN); one(W, 'boss', FEB10); O.press('c', 'o'); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual(asks(W), [['create', 'boss', '', FEB10], ['update', 'boss', 'g1', FEB10]]);
  /* The calendar of O, where it stands, is not connected any more: then it goes into one that is. */
  const X = world().card('c', { ...LINK, gcalOwner: 'o' }); X.calendars.o = null; X.page('boss').press('c', 'o'); await X.wait(MIN); one(X, 'boss', FEB10);
});
test('a card is deleted: its entry goes when Undo is over; with Undo Google hears nothing, and what somebody has written there is still there', async () => {
  const [W, A] = await linked(); A.remove(); await W.wait(5 * SEC); assert.deepEqual([W.entries().length, W.sent, W.read()], [1, [], ['Task deleted']], 'as long as Undo is offered'); await W.wait(4 * SEC);
  assert.deepEqual([W.entries(), W.read(), asks(W)], [[], ['Task deleted', 'Calendar event removed'], [['delete', 'boss', 'g1', '']]]); assert.ok(!('taskId' in W.sent[0][2]), 'this entry, and no other');
  /* Undo, also in the last moment and with a database that takes its time, and also when the card has lost its day meanwhile: a new entry could not have been made then. */
  for (const [wait, slow] of [[400, 0], [3 * SEC, 0], [4900, 3 * SEC]]) {
    const [X, B] = await linked(); X.write('boss', 'g1', FEB10, 'c', { title: 'Written by hand', place: 'Gym', from: '12:30', to: '13:30' }); B.edit({ dueDate: '' }); await X.wait(SEC); B.remove(); await X.wait(wait); B.slow = slow; assert.ok(B.undo()); await X.wait(MIN);
    assert.deepEqual([X.sent, X.read(), says(X).slice(0, 3)], [[], ['Task deleted'], ['g1', 'boss', true]], String(wait)); assert.deepEqual([...X.calendars.boss.values()].map(e => [e.id, e.day, e.title, e.place, e.from, e.to]), [['g1', FEB10, 'Written by hand', 'Gym', '12:30', '13:30']]);
    B.remove(); await X.wait(MIN); assert.deepEqual([X.entries(), acts(X)], [[], 'delete'], 'it still belongs to the card');
  }
  /* One that is in no calendar asks Google for nothing, not even with Undo. */
  const none = world().card('c'), B = none.page('boss'); B.remove(); await none.wait(2 * SEC); B.undo(); await none.wait(MIN); assert.deepEqual([none.sent, none.read(), says(none)], [[], ['Task deleted'], [null, null, false, null, null]]);
});
test('the connection is lost before Undo is over: the entry could not be taken out, and that is said', async () => {
  const [W, A] = await linked(); A.remove(); await W.wait(5 * SEC); A.connect(false); await W.wait(MIN); assert.deepEqual([W.entries().length, W.read()], [1, ['Task deleted', 'The task was deleted, but the calendar event could not be removed: this device is offline']]);
});
test('somebody deletes a card and leaves the page, or turns to another app: the entry goes at once; when Undo is pressed after all it comes back', async () => {
  for (const leave of ['close', 'hide']) { const [W, A] = await linked(); A.remove(); await W.wait(SEC); A[leave](); await W.wait(3 * SEC); assert.deepEqual([W.entries(), asks(W), W.kept], [[], [['delete', 'boss', 'g1', '']], ['delete']], leave + ': it is sent although the page goes'); }
  /* Two cards, one after the other. */
  const T = world().card('a', LINK).card('b', { ...LINK, gcalEventId: 'g2' }).write('boss', 'g1', FEB10, 'a').write('boss', 'g2', FEB10, 'b'), D = T.page('boss'); D.remove('a'); await T.wait(SEC); D.remove('b'); await T.wait(SEC); assert.equal(T.calendars.boss.size, 2); D.close(); await T.wait(3 * SEC); assert.equal(T.calendars.boss.size, 0);
  /* The other app lies over it before the database has answered. */
  const [X, B] = await linked(); B.remove(); B.hide(); await X.wait(3 * SEC); assert.deepEqual(X.entries(), []);
  const [W, A] = await linked(); await away(W, A); assert.deepEqual([W.entries(), W.read()], [[], ['Task deleted', 'Calendar event removed']]); assert.ok(A.undo()); await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g2'); assert.equal(W.told.length, 2, 'that it is back is nothing to say'); A.remove(); await W.wait(MIN); assert.deepEqual([W.entries(), acts(W)], [[], 'delete create delete']);
});
test('the entry came when the card had gone, and while Google takes it out again somebody takes the deletion back and a colleague finds it: in the end there is one, and the card knows it', async () => {
  for (const late of [false, true]) {
    const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 2 * SEC, back: 100 }); W.google('delete', { run: late ? 50 * SEC : 200, back: 100 }); A.press('c', 'boss'); await W.wait(SEC); await away(W, A, 4300); assert.equal(acts(W), 'create delete'); assert.ok(A.undo()); await W.wait(2 * SEC); O.press('c', 'o'); await W.wait(2 * MIN);
    assert.equal(acts(W), late ? 'create delete update create' : 'create delete create update'); const e = W.entries('c')[0]; one(W, 'boss', FEB10); assert.equal(e.id, 'g2');
  }
  /* Google has taken it out and only its answer is late: by then the colleague has had another one made. */
  const [X, B] = await linked(), O = X.page('o'); X.google('delete', { run: 200, back: 50 * SEC }); await away(X, B); assert.deepEqual(X.entries(), []); assert.ok(B.undo()); await X.wait(2 * SEC); O.press('c', 'o'); await X.wait(2 * MIN); assert.equal(one(X, 'boss', FEB10).id, 'g2'); assert.equal(acts(X), 'delete update create');
});
test('Undo, and the calendar button before the database has heard that the card is back: the entry was never taken out; when it was, the button waits until the Undo has made the one entry', async () => {
  const [X, B] = await linked(); B.remove(); await X.wait(3 * SEC); B.slow = 8 * SEC; assert.ok(B.undo()); await X.wait(500); B.press(); await X.wait(MIN); assert.equal(one(X, 'boss', FEB10).id, 'g1'); assert.deepEqual([acts(X), X.read()], ['update', ['Task deleted', 'Calendar event updated']]);
  /* The Undo needs its time, and all that comes after it is quick. */
  const [Y, C] = await linked(); await away(Y, C); C.slow = 12 * SEC; assert.ok(C.undo()); C.slow = 0; await Y.wait(MIN); assert.equal(one(Y, 'boss', FEB10).id, 'g2');
  const [W, A] = await linked(); await away(W, A); A.slow = 12 * SEC; assert.ok(A.undo()); await W.wait(500); A.press(); await W.wait(9 * SEC);
  assert.deepEqual([W.db.has('c'), W.entries(), acts(W)], [false, [], 'delete']); await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g2'); assert.deepEqual([acts(W), W.read().slice(2)], ['delete create update', ['Calendar event updated']]);
});
test('Undo is pressed, and then another app comes to the front or the page is slow: nothing is taken out, however long the card needs to come back; when the database refuses that, the entry goes as well', async () => {
  for (const slow of [0, SEC, 30 * SEC]) for (const wait of [0, 500, 5000]) {
    const [W, A] = await linked(); W.calendars.boss.get('g1').place = 'Gym'; A.remove(); await W.wait(2400); A.slow = slow; assert.ok(A.undo()); await W.wait(wait); A.hide(); await W.wait(MIN); assert.deepEqual([one(W, 'boss', FEB10).place, acts(W), W.read()], ['Gym', '', ['Task deleted']], slow + ' ' + wait);
  }
  const [W, A] = await linked(); A.remove(); await W.wait(2400); W.rules = (id, how) => how !== 'set'; A.undo(); await W.wait(SEC); assert.equal(acts(W), 'delete', 'at once'); await W.wait(MIN); assert.deepEqual([W.db.has('c'), W.entries(), acts(W), W.read()], [false, [], 'delete', ['Task deleted', 'Could not save the restored item: permission-denied', 'Calendar event removed']]);
  /* It had gone already: then none is made for a card that is not there. */
  const [X, B] = await linked(); await away(X, B); X.rules = (id, how) => how !== 'set'; assert.ok(B.undo()); await X.wait(MIN); assert.deepEqual([X.db.has('c'), X.entries(), acts(X)], [false, [], 'delete']);
});
test('Undo on another computer, while the entry of the card is just coming, or while the calendar button waits: it stays its entry', async () => {
  for (const wait of [500, 2000, 4700]) {
    const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 3 * SEC, back: 100 }); A.press(); await W.wait(2500); O.remove(); await W.wait(wait); assert.ok(O.undo()); await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g1', String(wait)); assert.deepEqual([acts(W), W.read(A)], ['create', ['Added to Marcom']]);
    /* Pressed while the card is gone for that moment. */
    const [X, B] = await linked(), P = X.page('o'); X.google('update', { run: 2 * SEC, back: 100 }); B.press(); await X.wait(SEC); B.save({ dueDate: '2027-02-12' }); await X.wait(500); P.sync(); P.remove(); await X.wait(wait); assert.ok(P.undo()); await X.wait(MIN); assert.equal(one(X, 'boss', '2027-02-12').id, 'g1', String(wait));
  }
  /* Pressed before this page has heard that it was deleted, and then another app comes to the front: that wait has time. */
  { const [W, A] = await linked(), O = W.page('o'); A.late = SEC; O.remove(); await W.wait(600); A.press(); A.hide(); await W.wait(3 * SEC); assert.ok(O.undo()); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(acts(W), 'update'); }
  /* The page is hidden, and it has been brought back by then: a look tells. When the app is being closed there is no time for one. */
  for (const hides of [true, false]) { const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 3 * SEC, back: 100 }); A.press(); await W.wait(2500); O.remove(); await W.wait(4500); if (hides) O.undo(); await W.wait(SEC); if (hides) A.hide(); else A.close(); await W.wait(MIN); if (hides) one(W, 'boss', FEB10); assert.deepEqual([W.entries().length, W.sent.slice(1).map(x => [x[0], x[2].action, x[2].eventId || ''])], hides ? [1, []] : [0, [['boss1', 'delete', 'g1'], ['o1', 'delete', '']]]); }
  /* Nobody takes it back: then it goes, and in good time when the page is left. */
  for (const hides of [false, true]) { const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 3 * SEC, back: 100 }); A.press(); await W.wait(2500); O.remove(); await W.wait(4 * SEC); if (hides) A.hide(); await W.wait(SEC); assert.equal(acts(W), hides ? 'create delete' : 'create'); await W.wait(MIN); assert.deepEqual([W.entries(), W.read(A)], [[], ['The card has been deleted in the meantime, so its calendar entry was taken out again.']]); }
  /* That Undo came after the entry had been taken out, so it got a new one, which the page that has asked for the first one does not know. Then it is deleted there: the new one goes, too. */
  for (const linked of [true, false]) {
    const W = world().card('c'), A = W.page('boss'), O = W.page('o'); A.late = 100; O.slow = 100; W.google('create', { run: 1200, back: 50 }, { run: linked ? 300 : 3 * SEC, back: 50 }).google('delete', { run: SEC, back: 50 }); A.press(); await W.wait(900); O.remove(); await W.wait(700); O.hide(); await W.wait(500); O.show(); assert.ok(O.undo()); await W.wait(2500);
    assert.deepEqual([says(W)[0], !!says(W)[3]], linked ? ['g2', false] : [null, true], 'it has a new one, or that is just being made'); A.remove(); await W.wait(MIN); assert.deepEqual([W.entries(), W.db.size], [[], 0]);
  }
  /* Somebody else has found it there and linked it, while its answer was still on the way to the page that has asked for it: it is one entry, and it is taken out and spoken of once. */
  { const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 300, back: 5 * SEC }); A.press(); await W.wait(1500); O.press(); await W.wait(2500); assert.equal(says(W)[0], 'g1'); A.remove(); await W.wait(MIN); assert.deepEqual([W.entries(), acts(W), W.read(A)], [[], 'create update delete', ['Task deleted', 'The card has been deleted in the meantime, so its calendar entry was taken out again.']]); }
});
test('a plan is made again right after its card was deleted: the new one is another card, though it stands in the same place, and each entry belongs to one', async () => {
  for (const wait of [200, 4400]) {
    const W = world().card('p', { ...LINK, planRun: 'one' }).write('boss', 'g1', FEB10, 'p'), A = W.page('boss'), FEB17 = '2027-02-17'; A.remove('p'); await W.wait(wait); W.card('p', { planRun: 'two', dueDate: FEB17 }); await W.wait(MIN); assert.deepEqual([W.entries('p'), acts(W), says(W, 'p')], [[], 'delete', [null, null, false, null, null]]);
    A.press('p'); await W.wait(MIN); one(W, 'boss', FEB17, { id: 'p' });
  }
  /* Two cards of two runs, one of them on another list: each has its own entry, also one whose id nobody knows. */
  const Y = world().card('new', { ...LINK, firstId: 'c', planRun: 'one' }).card('c', { calendarAddedAt: 'then', gcalOwner: 'boss', planRun: 'two' }).write('boss', 'g1', FEB10, 'c-one').write('boss', 'g2', FEB10, 'c-two'), D = Y.page('boss'); D.remove('new'); await Y.wait(MIN); assert.deepEqual([Y.entries('c').map(e => e.id), Y.read()], [['g2'], ['Task deleted', 'Calendar event removed']]);
  /* The card of the older run stands on another list: it is not the one that is deleted while its entry is just coming. */
  const X = world().card('c', { planRun: 'one' }), B = X.page('boss'); B.carry(); await X.wait(SEC); const older = X.carried; X.card('c', { planRun: 'two' }); await X.wait(SEC); X.google('create', { run: 5 * SEC, back: 100 }); B.press('c'); await X.wait(2 * SEC); X.page('o').remove('c'); await X.wait(MIN); assert.deepEqual([X.entries('c'), says(X, older)], [[], [null, null, false, null, null]]);
});
test('a page has not heard yet that a card went to another list: whether it is deleted there or its entry is just coming, the entry stays with it', async () => {
  for (const late of [500, 2000, 4000]) {
    const [W, A] = await linked(), O = W.page('o'); A.late = late; O.carry(); await W.wait(300); A.remove(); await W.wait(MIN); one(W, 'boss', FEB10, { id: W.carried, mark: 'c' }); assert.equal(acts(W), '');
    for (const wait of [5000, 5150, 5300]) { const X = world(46).card('c'), B = X.page('boss'), P = X.page('o'); B.late = late; X.google('create', { run: 5 * SEC, back: 100 }); B.press(); await X.wait(wait); P.sync(); P.carry(); await X.wait(MIN); one(X, 'boss', FEB10, { id: X.carried, mark: 'c' }); assert.equal(acts(X), 'create'); }
  }
  /* It was deleted without a connection, and by the time that this arrives somebody else has moved it; this page has heard of that, or hears of it while Undo is offered. */
  for (const late of [0, 4 * SEC]) { const [Y, C] = await linked(); C.connect(false).remove(); await Y.wait(SEC); if (!late) Y.page('o').carry(); await Y.wait(SEC); Object.assign(C, { late, slow: late && 3 * SEC }).connect(true); await Y.wait(SEC); if (late) Y.page('o').carry(); await Y.wait(MIN); one(Y, 'boss', FEB10, { id: Y.carried, mark: 'c' }); assert.equal(acts(Y), '', String(late)); }
  /* What is not there any more cannot be deleted, and there is nothing to bring back: an Undo would make a second card. */
  for (const how of ['carry', 'remove']) { const [T, D] = await linked(); D.late = 4 * SEC; T.page('o')[how](); await T.wait(SEC); D.remove(); await T.wait(2 * SEC); assert.deepEqual([T.read(D), D.undo(), [...T.db.keys()]], [[GONE], false, how === 'carry' ? [T.carried] : []]); }
  /* Deleted, taken back and carried on while Google is still busy with something else. */
  const [W, A] = await linked(), O = W.page('o'); W.google('update', { run: 9 * SEC, back: 100 }); A.press(); await W.wait(SEC); A.remove(); await W.wait(2 * SEC); A.undo(); await W.wait(2 * SEC); O.sync(); O.carry(); await W.wait(MIN); one(W, 'boss', FEB10, { id: W.carried, mark: 'c' }); assert.equal(acts(W), 'update');
});
test('a card that goes to another list keeps its entry: the mark is the id with which it was made', async () => {
  const [W, A] = await linked(); A.carry(); await W.wait(SEC); assert.equal(W.db.has('c'), false); A.press(W.carried); await W.wait(MIN); one(W, 'boss', FEB10, { id: W.carried, mark: 'c' }); assert.equal(W.sent[0][2].taskId, 'c');
  /* Also one whose entry is still on its way: it is found by that mark, on whichever list the card is. */
  const X = world().card('c'), B = X.page('boss'); X.google('create', { run: 20 * SEC, lostAt: 2 * SEC }); B.press(); await X.wait(MIN); B.carry(); await X.wait(SEC); B.press(X.carried); await X.wait(MIN); one(X, 'boss', FEB10, { id: X.carried, mark: 'c' }); assert.equal(acts(X), 'create update update');
});

/* ---- More than one at a time ---- */
test('two saves in a row make one entry, on the day of the last one; two cards do not wait for each other', async () => {
  const W = world().card('c').card('d'), A = W.page('boss'); W.google('create', { run: 5 * SEC, back: 100 }); A.save({ dueDate: '2027-02-05' }); await W.wait(SEC); A.save({ dueDate: '2027-02-12' }); A.press('d'); await W.wait(3 * SEC); assert.equal(W.entries('d').length, 1); await W.wait(MIN);
  one(W, 'boss', '2027-02-12'); one(W, 'boss', FEB10, { id: 'd' }); assert.deepEqual(W.read().filter(x => /Added/.test(x)).length, 2);
});
test('two computers press at the same time: the second looks again before it asks for one', async () => {
  for (let seed = 1; seed <= 40; seed++) { const W = world(seed).card('c'), A = W.page('boss'), O = W.page('o'); A.press(); await W.wait(W.some(0, 400)); O.press(); await W.wait(MIN); assert.equal(W.entries().length, 1, 'course ' + seed); one(W, W.entries()[0].who, FEB10); assert.equal(W.sent.filter(x => x[2].action === 'create').length, 1); assert.ok(W.read(A).length && W.read(O).length, 'both hear what came of it'); }
});
test('two computers at one entry: the slower one looks at the card once more, so that its older day does not stay', async () => {
  const [W, A] = await linked(), O = W.page('o'); W.google('update', { run: 5 * SEC, back: 100 }, { run: 300, back: 100 }); A.press(); await W.wait(SEC); O.move('2027-02-17'); await W.wait(2 * SEC); assert.equal(W.entries()[0].day, '2027-02-17'); await W.wait(MIN); one(W, 'boss', '2027-02-17'); assert.deepEqual(asks(W).map(x => x[3]), [FEB10, '2027-02-17', '2027-02-17']);
  /* A card that is changed all the time is not followed for ever. */
  let n = 0; A.box.taskCalendarPayload = () => ({ title: 'Poster', date: '2027-03-' + (10 + ++n % 20) }); W.sent.length = 0; A.press(); await W.wait(5 * MIN); assert.equal(W.sent.length, 4);
});
test('two computers save, and the answer to the first comes last: the entry ends as the card does, in its title, its place and its times', async () => {
  const was = { topic: 'Poster', mdLocation: '', mdStart: '08:00', mdEnd: '09:00' }, of = c => [c.topic, c.mdLocation, c.mdStart];
  for (const [first, then] of [[{ topic: 'Poster 1' }, { topic: 'Poster 2' }], [{ mdLocation: 'Hall' }, { mdLocation: 'Room 3' }], [{ mdLocation: 'Hall' }, { mdLocation: '' }], [{ mdEnd: '10:00' }, { mdStart: '08:30' }]]) {
    const W = world().card('c', was), A = W.page('boss'), O = W.page('o'); A.press(); await W.wait(MIN); W.sent.length = 0; W.google('update', { run: 14 * SEC, back: 100 }); A.save(first); await W.wait(6 * SEC); O.save(then); await W.wait(MIN);
    const e = one(W, 'boss', FEB10); assert.deepEqual([e.title, e.place, W.calendars.boss.get('g1').from], of({ ...was, ...first, ...then })); assert.equal(acts(W), 'update update update');
  }
});
test('one computer finds the new entry while the other one still notes that nobody knows: it is linked, and not taken for a second one', async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const W = world(seed).card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 4 * SEC, lostAt: 2 * SEC }); A.press(); await W.wait(W.some(2 * SEC, 5 * SEC)); O.press(); await W.wait(MIN);
    assert.deepEqual([W.entries().length, acts(W).includes('delete')], [1, false], 'course ' + seed); O.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.ok(!W.read().some(x => /second/.test(x)));
  }
});
test('it is deleted while Google makes its entry: none is left behind that no card knows of', async () => {
  const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 5 * SEC, back: 100 }); A.press(); await W.wait(2 * SEC); O.remove(); await W.wait(MIN); assert.deepEqual(W.entries(), []);
  assert.ok(W.read(A).includes('The card has been deleted in the meantime, so its calendar entry was taken out again.'));
  const X = world().card('c'), B = X.page('boss'); X.google('create', { run: 5 * SEC, back: 100 }).google('delete', { refuse: 'busy' }, { refuse: 'busy' }); B.press(); await X.wait(2 * SEC); X.page('o').remove(); await X.wait(MIN); assert.equal(X.entries().length, 1); assert.equal(X.read(B).at(-1), 'There is an entry "Poster" in the calendar that is linked to no card. Please take it out there by hand.');
  /* It has come back meanwhile, as the other computer knew it: with no word of an entry. Then the one that was just made is its own. */
  const Y = world().card('c'), C = Y.page('boss'), D = Y.page('o').connect(false); Y.google('create', { run: 5 * SEC, back: 100 }); C.press(); await Y.wait(SEC); D.remove(); await Y.wait(1); D.connect(true); await Y.wait(500); assert.ok(D.undo()); await Y.wait(500); assert.equal(says(Y)[1], null); await Y.wait(MIN); one(Y, 'boss', FEB10); assert.equal(acts(Y), 'create');
});
test('it is deleted on a computer that has not heard yet what the others have written on it: the card goes as it stands in the database, with its entry, and Undo brings back all of it', async () => {
  for (const late of [SEC, 5 * SEC]) for (const back of [false, true]) {
    const W = world().card('c'), A = W.page('boss'), O = W.page('o'); O.late = late; W.google('create', { run: SEC, back: 100 }); A.press(); await W.wait(1900); A.edit({ description: 'New words' }); await W.wait(250); assert.equal(O.card('c').description, undefined); O.remove(); await W.wait(700); if (back) assert.ok(O.undo()); await W.wait(MIN);
    if (back) { one(W, 'boss', FEB10); assert.deepEqual([W.db.get('c').description, acts(W)], ['New words', 'create']); } else assert.deepEqual([W.entries(), acts(W), W.read(O)], [[], 'create delete', ['Task deleted', 'Calendar event removed']]);
  }
  /* The database does not answer at first: then it goes as this computer knows it, once it does. */
  const [W, A] = await linked(); A.database(false).remove(); await W.wait(5 * SEC); assert.deepEqual([A.card('c'), W.db.has('c'), W.told], [null, true, []]); A.database(true); await W.wait(MIN); assert.deepEqual([W.db.has('c'), W.entries(), W.read()], [false, [], ['Task deleted', 'Calendar event removed']]);
  /* It was deleted, only the answer to that was lost, and its plan has been made again by the time it is asked once more: the new card stays. */
  const X = world().card('p', { ...LINK, planRun: 'one' }).write('boss', 'g1', FEB10, 'p-one'), B = X.page('boss'); X.google('commit', { lose: true }); B.remove('p'); await X.wait(SEC); X.card('p', { planRun: 'two' }); await X.wait(MIN); assert.deepEqual([X.db.get('p').planRun, X.entries('p'), X.read()], ['two', [], ['Task deleted', 'Calendar event removed']]);
});
test('somebody deletes a card while another one is just moving it: it stands on its new list and nowhere else, with its entry, and nothing is offered to be taken back', async () => {
  for (let seed = 1; seed <= 6; seed++) for (const more of [{}, { planRun: 'one' }, { firstId: 'o' }]) {
    const mark = more.firstId || 'p', W = world(seed).card('p', { ...LINK, ...more }).write('boss', 'g1', FEB10, mark + (more.planRun ? '-one' : '')), A = W.page('boss'), O = W.page('o'); O.slow = 2800; O.carry('p'); await W.wait(2400); A.slow = 900; A.remove('p'); await W.wait(6 * SEC); assert.equal(A.undo(), false);
    await W.wait(MIN); assert.deepEqual([W.db.size, W.read(), W.sent], [1, [GONE], []], seed + ' ' + mark); one(W, 'boss', FEB10, { id: W.carried, mark });
  }
  /* Only the answer of the database was lost: that was us, and Undo brings it back. So it is beside a copy of it, beside the moved card of an older run of its plan, and when the other lists cannot be asked. */
  for (const [other, mine] of [[null, {}], [{ migratedFrom: 'event_tasks/c', firstId: 'c' }, {}], [{ migratedFrom: '', copyOf: 'event_tasks/c', firstId: 'c' }, {}], [{ firstId: 'c', planRun: 'one' }, { planRun: 'two' }], [{ firstId: 'c' }, { firstId: 'x' }], ['spent', {}]]) {
    const W = world().card('c', { ...LINK, ...mine }).write('boss', 'g1', FEB10, 'c'), A = W.page('boss'); if (other && other !== 'spent') W.card('k', { topic: 'Other', ...other }); W.google('commit', { lose: true }); A.remove(); await W.wait(2 * SEC); if (other === 'spent') A.box.eventTasksRef = { where: () => ({ get: () => Promise.reject(new Error('no')) }) };
    await W.wait(3 * SEC); assert.equal(W.db.has('c'), false); assert.ok(A.undo(), JSON.stringify(other)); await W.wait(MIN); assert.ok(W.db.has('c')); assert.equal(says(W)[0], 'g1');
  }
});
test('it goes to another list while Google makes its entry: the entry is still its own, with a press there and without one', async () => {
  for (const back of [100, 20 * SEC]) for (const press of [false, true]) {
    const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 5 * SEC, back }); A.press(); await W.wait(9 * SEC); if (back < SEC) one(W, 'boss', FEB10); O.carry(); await W.wait(SEC); if (press) { O.press(W.carried); await W.wait(4 * SEC); }
    await W.wait(MIN); one(W, 'boss', FEB10, { id: W.carried, mark: 'c' }); assert.deepEqual([acts(W).includes('delete'), W.read().filter(x => /second|deleted|linked/.test(x))], [false, []], back + (press ? ', pressed there' : ''));
  }
  /* This page has not heard of the new card yet when it looks, for its connection is slow. */
  for (const late of [0, 1800]) { const W = world().card('c'), A = W.page('boss'); A.late = late; W.google('create', { run: 5 * SEC, back: 100 }); A.press(); await W.wait(late ? 4600 : 2 * SEC); W.page('o').carry(); await W.wait(MIN); one(W, 'boss', FEB10, { id: W.carried, mark: 'c' }); assert.equal(acts(W), 'create'); }
  /* On one computer all of it goes one after the other, whichever id the card has. */
  for (const next of ['press', 'move']) {
    const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 5 * SEC, back: 100 }); A.press(); await W.wait(SEC); A.carry(); await W.wait(SEC); if (next === 'press') A.press(W.carried); else A.move('2027-02-17', W.carried); await W.wait(MIN);
    one(W, 'boss', next === 'press' ? FEB10 : '2027-02-17', { id: W.carried, mark: 'c' }); assert.deepEqual(W.read(), ['Added to Marcom', 'Calendar event updated']);
  }
  /* The same while its entry gets what is new, and there it has another day by then. */
  const [L, M] = await linked(), N = L.page('o'); L.google('update', { run: 5 * SEC, back: 100 }); M.press(); await L.wait(SEC); N.carry(); await L.wait(SEC); N.edit({ dueDate: '2027-02-19' }, L.carried); await L.wait(MIN); one(L, 'boss', '2027-02-19', { id: L.carried, mark: 'c' }); assert.equal(acts(L), 'update update');
  /* It goes on from there with the day that it has got meanwhile. */
  const X = world().card('c'), B = X.page('boss'), O = X.page('o'); X.google('create', { run: 5 * SEC, back: 100 }); B.press(); await X.wait(SEC); O.carry(); await X.wait(SEC); O.edit({ dueDate: '2027-02-19' }, X.carried); await X.wait(MIN); one(X, 'boss', '2027-02-19', { id: X.carried, mark: 'c' });
});
test('it is deleted in the very moment in which its entry is asked for, before this page has heard of that: it is looked for all the same', async () => {
  for (const cut of [false, true]) {
    const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 40 * SEC, lostAt: 2 * SEC }); A.press(); while (!says(W)[3]) await W.wait(1); assert.equal(A.card('c').calendarAskedAt, undefined); A.remove(); await W.wait(SEC); if (cut) A.database(false); await W.wait(20 * SEC);
    assert.deepEqual([acts(W), W.read().at(-1)], ['create update delete', 'The task was deleted, but Google may still be adding its calendar entry. Please look there in a few minutes, and take it out by hand.'], cut ? 'also when the database cannot be told' : '');
  }
});
test('somebody takes a new entry out by hand and has another one made, while the computer that asked for the first one sleeps: the second one stays', async () => {
  const W = world().card('c'), A = W.page('boss'), B = W.page('boss'); W.google('create', { run: 2 * SEC, back: 100 }); A.press(); await W.wait(SEC); A.sleep(20 * MIN); await W.wait(MIN); W.calendars.boss.delete('g1'); await W.wait(8 * MIN); B.press(); await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g2'); await W.wait(20 * MIN);
  assert.equal(one(W, 'boss', FEB10).id, 'g2'); assert.deepEqual([W.read(A), asks(W).at(-1)], [['Somebody else has put "Poster" into the calendar in the meantime, so the second entry was taken out again.'], ['delete', 'boss', 'g1', '']]);
});
test('it is deleted on the computer that is just putting it in: the entry goes; and whenever Undo is pressed there is one, in the calendar it was asked for, from whichever board', async () => {
  const W = world().card('c'), O = W.page('o'); W.google('create', { run: 1500, back: 100 }); O.press(); await W.wait(900); O.remove(); await W.wait(MIN); assert.deepEqual([W.entries(), acts(W)], [[], 'create delete']);
  for (const wait of [100, SEC, 2 * SEC, 3 * SEC, 4 * SEC, 4900]) { const X = world().card('c'), P = X.page('o'); X.google('create', { run: 1500, back: 100 }); P.press(); await X.wait(900); P.remove(); await X.wait(wait); for (let i = 60; i-- && !P.undo();) await X.wait(100); await X.wait(MIN); one(X, 'o', FEB10); assert.ok(asks(X).every(x => x[1] === 'o'), 'not into that of the first person'); }
  const [X] = await linked('o'), B = X.page('boss'); await away(X, B); B.undo(); await X.wait(MIN); one(X, 'o', FEB10); assert.equal(acts(X), 'delete create');
});
test('it is deleted and brought back on one computer after the other: its entry stays; when it goes each time, because somebody turned to another app, one comes back each time', async () => {
  const W = world().card('c'), A = W.page('boss'), B = W.page('boss'); A.press(); await W.wait(MIN); W.sent.length = 0; for (const P of [B, A, B]) { P.remove(); await W.wait(3500); assert.ok(P.undo()); await W.wait(SEC); } await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g1'); assert.deepEqual(W.sent, []);
  for (const P of [B, A, B]) { await away(W, P); assert.deepEqual(W.entries(), []); assert.ok(P.undo()); await W.wait(MIN); one(W, 'boss', FEB10); } assert.equal(W.entries()[0].id, 'g4');
  /* It is deleted once more within the seconds of the first time: those of the second time count. */
  A.remove(); await W.wait(3 * SEC); A.undo(); await W.wait(SEC); W.sent.length = 0; A.remove(); await W.wait(4900); assert.deepEqual([W.entries().length, W.sent], [1, []]); A.undo(); await W.wait(MIN); assert.deepEqual([one(W, 'boss', FEB10).id, W.sent], ['g4', []]);
});
test('Undo, and the calendar button in the same moment: one entry', async () => {
  for (const wait of [0, 40, 400, 2000]) {
    const [W, A] = await linked(); A.remove(); await W.wait(3 * SEC); A.undo(); await W.wait(wait); A.press(); await W.wait(2 * SEC); assert.equal(acts(W), 'update', 'it need not wait until the time for Undo is over'); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([acts(W), W.read()], ['update', ['Task deleted', 'Calendar event updated']], String(wait));
    const [X, B] = await linked(); await away(X, B); B.undo(); await X.wait(wait); B.press(); await X.wait(MIN); one(X, 'boss', FEB10); assert.equal(X.sent.filter(x => x[2].action === 'create').length, 1, String(wait)); assert.deepEqual(X.read().slice(2), ['Calendar event updated'], 'the Undo sees to it, and the button waits for that');
  }
});
test('it comes back while its entry is still being taken out: the new one is made after that', async () => {
  const [W, A] = await linked(); W.google('delete', { run: 9 * SEC, back: 100 }); await away(W, A, SEC); A.undo(); await W.wait(MIN); assert.equal(one(W, 'boss', FEB10).id, 'g2'); assert.equal(acts(W), 'delete create');
  /* Before it was its turn at all: then nothing is taken out, and what stays there by hand stays. */
  const [X, B] = await linked(); X.calendars.boss.get('g1').place = 'Gym'; X.google('update', { run: 4 * SEC, back: 100 }); B.move('2027-02-17'); await X.wait(SEC); B.remove(); await X.wait(SEC); B.undo(); await X.wait(MIN); assert.deepEqual([one(X, 'boss', '2027-02-17').place, acts(X)], ['Gym', 'update']);
});

/* ---- What somebody does in the calendar by hand ---- */
test('an entry that somebody has taken out is made again, in whichever words Google says that it has gone; a calendar that is not there is something else', async () => {
  const [T, D] = await linked(); T.calendars.boss.clear(); D.remove(); await T.wait(MIN); assert.deepEqual(T.read(), ['Task deleted', 'The task was deleted. No matching calendar event was found, so nothing was removed.']);
  for (const [error, again] of [['', true], ['Exception: The calendar event does not exist, or it has already been deleted.', true], ['calendar not found', false], ['unauthorised', false]]) {
    const [W, A] = await linked(); W.calendars.boss.clear(); if (error) W.google('update', { refuse: error }); A.press(); await W.wait(MIN); assert.equal(acts(W), again ? 'update create' : 'update', error); if (again) { assert.equal(one(W, 'boss', FEB10).id, 'g2'); assert.deepEqual(W.read(), ['Added to Marcom']); } else assert.match(W.read()[0], new RegExp('^Calendar event was NOT updated: Google answered: "' + error + '"\\.'));
  }
});
test('the entry that the card knows has gone, and another one carries its mark: that one is its entry from then on', async () => {
  const W = world().card('c', LINK).write('boss', 'g5', FEB10, 'c'), A = W.page('boss'); A.press(); await W.wait(MIN); assert.deepEqual([one(W, 'boss', FEB10).id, acts(W), W.read()], ['g5', 'update', ['Added to the calendar']]);
});
test('what is written on an entry by hand stays there when the event moves, and when Google has not taken the entry out', async () => {
  const [W, A] = await linked(), e = W.calendars.boss.get('g1'); Object.assign(e, { title: 'Written by hand', place: 'Gym' }); A.move('2027-03-01'); await W.wait(MIN); assert.deepEqual([one(W, 'boss', '2027-03-01').title, e.place], ['Written by hand', 'Gym']);
  W.google('delete', { refuse: 'busy' }); await away(W, A); assert.equal(W.read(A).at(-1), 'The task was deleted, but the calendar event could not be removed: busy'); A.undo(); await W.wait(MIN); assert.deepEqual([one(W, 'boss', '2027-03-01').title, e.place, acts(W)], ['Written by hand', 'Gym', 'update delete']);
});
test('a card from the time before the link, whose entry is only known by its mark: it is found, moves, and goes; one that was put in by hand is left alone', async () => {
  const old = { calendarAddedAt: 'then' }, start = (mark, more) => { const W = world().card('c', { ...old, ...more }).write('boss', 'old', FEB10, mark); return [W, W.page('boss')]; };
  let [W, A] = start('c'); A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(acts(W), 'update');
  [W, A] = start('c'); A.move('2027-03-01'); await W.wait(MIN); one(W, 'boss', '2027-03-01'); assert.deepEqual(W.told, []);
  [W, A] = start('c'); await away(W, A); assert.deepEqual([W.entries(), asks(W)], [[], [['delete', 'boss', '', FEB10]]]); A.undo(); await W.wait(MIN); one(W, 'boss', FEB10);
  /* No mark: the app does not know which one it is. */
  [W, A] = start(''); A.move('2027-03-01'); await W.wait(MIN); assert.deepEqual([W.read(), W.calendars.boss.get('old').day], [[STAYED], FEB10]);
  await away(W, A); assert.equal(W.read().at(-1), BYHAND); A.undo(); await W.wait(MIN); assert.deepEqual([W.calendars.boss.size, says(W)], [1, [null, null, true, null, null]], 'and none is made that was not there');
  /* Nobody of these has a calendar that is connected. */
  [W, A] = start('', { assignees: ['dew'], owner: 'dew' }); W.calendars.boss = null; const N = W.page('boss'); N.remove('c', 'dew'); await W.wait(MIN); assert.deepEqual([W.sent, W.read(N).at(-1)], [[], BYHAND]);
});
/* Boss is asked whether to put the card into the calendar by hand, for none is connected there (until free). yes: the answer. */
const open = (opened, late = 0, more) => {
  const W = world().card('c', more), A = W.page('boss'), O = W.page('o'), target = A.box.gcsTargetWs; A.late = late; Object.assign(A.box, { uxpCalendarUrl: () => 'by hand', open: url => opened.push(url), gcsTargetWs: () => '' }); A.free = () => { A.box.gcsTargetWs = target; };
  W.answer = question => question.okLabel === 'Add manually' ? new Promise(yes => { A.yes = yes; }) : undefined; A.box.calOfferForTask('boss', 'c', A.card('c'), {}); return [W, A, O];
};
const DELETED = 'This card has been deleted in the meantime, so Google Calendar was not opened.', UNSEEN = 'The app could not look at the card just now, so Google Calendar was not opened.', WAIT = 'One moment, the app is checking the card first.';
const NONOTE = 'Open Google Calendar: The card could not note that it may be in a calendar now. Before somebody adds it again, please look there first, or there will be two entries.', BLOCKED = 'Open Google Calendar: If it has not opened by itself, please open it here. The entry is filled in already.';
const CHANGED = 'The card has just changed: Somebody changed or deleted it a moment ago, and Google Calendar was opened with what it said before. Please close that page without saving, and open it again here. If you have saved it already, please correct the entry there.';
/* The database does not answer the next looks at the card. */
const deaf = (page, times) => { const doc = page.ref.doc; page.ref.doc = id => { const card = doc(id), get = card.get; return Object.assign(card, { get: how => times-- > 0 ? Promise.reject(new Error('no answer')) : get(how) }); }; return () => { page.ref.doc = doc; }; };
/* Google's page is opened with the real address of index.html, and not only with the day. */
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), part = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const address = new vm.Script(earlierNames + '(function(){' + part("  function pad(n){return String(n).padStart(2,'0');}\n  function stamp(", '  window.uxpOfferCalendar=') + part('  if(window.__calMapInit)return;', '  /* Every path that creates a card calls this') + part('  window.taskCalendarPayload=function(task,who){', '})();\n</script>') + '})()');
test('no calendar is connected, and somebody adds the card by hand: it says so from then on, and once a calendar is connected the app asks before it makes an entry of its own', async () => {
  const W = world().card('c', { assignees: ['dew'], owner: 'dew' }), mine = W.calendars.boss, opened = []; W.calendars.boss = null; let A = W.page('boss'); Object.assign(A.box, { uxpCalendarUrl: o => 'calendar?' + o.title, open: url => opened.push(url) });
  const offer = (yes, ask = true) => { W.answer = () => yes; A.box.calOfferForTask('dew', 'c', A.card('c'), { ask }); return W.wait(MIN); }, HOW = 'so the event could not be created automatically. Open Settings (gear icon), section Google Calendar sync, paste the Web app URL and secret, then press Save. Or add this one manually now.', NONE = 'No Google Calendar is connected: ';
  await offer(false); assert.deepEqual([opened, says(W), W.read()], [[], [null, null, false, null, null], [NONE + 'No calendar is connected for dew or for your own account, ' + HOW]], 'one question, and it was closed');
  await offer(true, false); assert.deepEqual([opened, says(W), W.read().at(-1)], [['calendar?Poster'], [null, null, true, null, null], NONE + 'The task was saved, but no calendar is connected for dew or for your own account, ' + HOW]); assert.equal(W.db.get('c').lastEditedBy, 'boss@example.test');
  const since = W.db.get('c').calendarAddedAt; await offer(true); assert.deepEqual([opened.length, W.db.get('c').calendarAddedAt === since, W.read().at(-1)], [2, true, NONE + 'No calendar is connected for dew or for your own account, ' + HOW + ' It was added to a calendar before: if its entry is there, please change that one instead, or there will be two.']);
  /* Boss connects a calendar, in which it was saved. */
  W.calendars.boss = mine; W.write('boss', 'hand', FEB10, ''); A = W.page('boss'); W.answer = () => false; A.press('c', 'dew'); await W.wait(MIN); assert.deepEqual([[...mine.keys()], acts(W)], [['hand'], 'update']); assert.match(W.read().at(-1), /^Which entry is that of this card\?/);
  A.remove('c', 'dew'); await W.wait(MIN); assert.deepEqual([[...mine.keys()], W.read().at(-1)], [['hand'], BYHAND]);
  /* It went to another list while the question stood there: the card says it there. Or it has gone altogether. */
  for (const meanwhile of ['carry', 'remove']) {
    opened.length = 0; const [Y, B, O] = open(opened); O[meanwhile](); await Y.wait(15 * SEC); const was = Y.told.length; B.yes(true); await Y.wait(MIN);
    assert.deepEqual([opened, Y.told.slice(was).map(t => t.text)], meanwhile === 'carry' ? [['by hand'], []] : [[], [WAIT, DELETED]], meanwhile); if (meanwhile === 'carry') assert.deepEqual(says(Y, Y.carried), [null, null, true, null, null]); else assert.equal(Y.db.size, 0);
  }
  /* On the card of somebody else the database takes no such note: before the calendar opens it is said what to look out for, and one more press opens it. */
  for (const yes of [true, false]) { const X = world().card('c'); opened.length = 0; X.calendars.boss = null; X.rules = () => false; A = X.page('boss'); Object.assign(A.box, { uxpCalendarUrl: () => 'there', open: url => opened.push(url) }); X.answer = question => yes || question.okLabel === 'Add manually'; A.box.calOfferForTask('boss', 'c', A.card('c'), {}); await X.wait(MIN); assert.deepEqual([opened, X.read().slice(1), says(X)], [yes ? ['there'] : [], [NONOTE], [null, null, false, null, null]]); }
});
test('the question whether to add it by hand stands there for a while: what somebody else has done in the meantime counts, and there is never a second entry', async () => {
  const opened = [], WAS = ' It was added to a calendar before: if its entry is there, please change that one instead, or there will be two.';
  /* Somebody has put it into a calendar, and this page knows it: nothing is opened, and the question comes again with what is true now. So it does when nobody knows whether that has worked. */
  for (const lost of [false, true]) {
    const [W, A, O] = open(opened); if (lost) W.google('create', { never: true }).google('update', { never: true }); O.press(); await W.wait(15 * SEC); const told = since(W); A.yes(true); await W.wait(SEC); assert.deepEqual([opened, told().length], [[], 1]); assert.match(told()[0], /^No Google Calendar is connected: No calendar /); assert.ok(told()[0].endsWith(WAS));
    const says1 = says(W); A.yes(true); await W.wait(MIN); assert.deepEqual([opened.pop(), says(W), told().length], ['by hand', says1, 1], 'by hand all the same: it was read, and the card says it already'); if (!lost) one(W, 'o', FEB10);
  }
  /* Also on the list to which it went. */
  { const [W, A, O] = open(opened); O.carry(); await W.wait(2 * SEC); O.press(W.carried); await W.wait(15 * SEC); const told = since(W); A.yes(true); await W.wait(SEC); assert.deepEqual([opened, told().length], [[], 1]); assert.ok(told()[0].endsWith(WAS)); one(W, 'o', FEB10, { id: W.carried, mark: 'c' }); }
  /* A calendar has been connected: then the app does it, once that is confirmed. It is in there already, or not yet. */
  for (const already of [true, false]) {
    const [W, A, O] = open(opened); if (already) { O.press(); await W.wait(15 * SEC); } A.free(); W.answer = () => true; const told = since(W); A.yes(true); await W.wait(MIN);
    assert.deepEqual([opened, told()[0].split('?')[0], told().at(-1)], [[], already ? 'Update the calendar event' : 'Add this task to the calendar', already ? 'Calendar event updated' : 'Added to Marcom']); one(W, already ? 'o' : 'boss', FEB10);
  }
  /* This page has not heard yet that it has an entry: the app looks before it opens anything, and asks again. */
  { const [W, A, O] = open(opened, 4500); O.press(); await W.wait(3 * SEC); assert.deepEqual([says(W)[0], A.card('c').gcalEventId], ['g1', undefined]); const told = since(W); A.yes(true); await W.wait(SEC); assert.deepEqual([opened, told().length], [[], 1]); assert.ok(told()[0].endsWith(WAS)); one(W, 'o', FEB10); A.yes(true); await W.wait(MIN); assert.deepEqual([opened.pop(), told().length], ['by hand', 1]); one(W, 'o', FEB10); }
  /* It is just going to another list, or is deleted and comes back, and this page has not heard of it yet: the card says it all the same. */
  for (const back of [false, true]) {
    const [W, A, O] = open(opened, 4500); await W.wait(3 * SEC); O[back ? 'remove' : 'carry'](); await W.wait(2500); A.yes(true); await W.wait(back ? 2200 : 0); if (back) assert.ok(O.undo()); await W.wait(MIN); assert.deepEqual([opened.pop(), says(W, back ? 'c' : W.carried)], ['by hand', [null, null, true, null, null]], back);
  }
  /* Somebody else has given it another day, or another place: the entry is opened as the card is now. When it has no date any more there is none to open. */
  for (const to of [{ dueDate: '2027-02-15', mdLocation: 'Hall' }, { dueDate: '' }]) {
    const [W, A, O] = open(opened); A.box.uxpCalendarUrl = o => [o.date, o.location].join(' '); O.edit(to); await W.wait(SEC); const told = since(W); A.yes(true); await W.wait(MIN);
    assert.deepEqual([opened.splice(0), told().map(text => text.split('.')[0]), says(W)[2]], to.dueDate ? [['2027-02-15 Hall'], [], true] : [[], ['This task has no date yet, so it cannot go in the calendar'], false]);
  }
  /* So it does when this page has not heard of that yet. Also when it was in a calendar before, and by hand all the same. */
  for (const before of [undefined, '2026-12-01T00:00:00.000Z']) for (const [to, saw] of [[{ dueDate: '2027-02-15' }, '2027-02-15 9:00 Hall Poster'], [{ mdStart: '10:00' }, '2027-02-10 10:00 Hall Poster'], [{ mdLocation: 'Field' }, '2027-02-10 9:00 Field Poster'], [{ topic: 'Banner' }, '2027-02-10 9:00 Hall Banner'], [{ dueDate: '' }]]) {
    const [W, A, O] = open(opened, 4500, { mdLocation: 'Hall', mdStart: '9:00', ...(before && { calendarAddedAt: before }) }); A.box.uxpCalendarUrl = o => [o.date, o.startTime, o.location, o.title].join(' '); await W.wait(3 * SEC); O.edit(to); await W.wait(3 * SEC); const told = since(W); assert.equal([A.card('c').dueDate, A.card('c').mdStart, A.card('c').mdLocation, A.card('c').topic].join(' '), '2027-02-10 9:00 Hall Poster', 'not heard of it'); A.yes(true); await W.wait(MIN);
    assert.deepEqual([opened.splice(0), told().map(text => text.split(',')[0]), says(W)[2]], saw ? [[saw], [], true] : [[], ['This task has no date yet'], !!before]); if (before) assert.equal(W.db.get('c').calendarAddedAt, before);
  }
  /* It said that it was in a calendar, and does not say so any more: then it says so from now on. */
  { const [W, A, O] = open(opened, 0, { calendarAddedAt: '2026-12-01T00:00:00.000Z' }); O.edit({ calendarAddedAt: null }); await W.wait(SEC); A.yes(true); await W.wait(MIN); assert.deepEqual([opened.pop(), says(W)[2]], ['by hand', true]); }
  /* A shared card stays one, however often it is asked: it is looked for in the list of the shared ones. */
  { const [W, A, O] = open(opened, 4500), lists = [], there = A.box.taskRef; O.press(); await W.wait(3 * SEC); A.box.taskRef = (card, w) => { lists.push(card.__src); return there(card, w); }; A.yes(true); await W.wait(SEC); const card = A.card; A.box.cardOn = () => null; A.yes(true); await W.wait(MIN); A.box.cardOn = (w, id) => card(id); assert.deepEqual([opened.pop(), [...new Set(lists)]], ['by hand', ['event']]); assert.ok(lists.length > 1); }
  /* It is just being deleted, and the answer of the database to that got lost: it is asked again, and Undo comes later than usual. By then nobody can tell any more, so nothing is opened. */
  { const [W, A, O] = open(opened); O.slow = 1200; W.google('commit', { lose: true }); O.remove(); await W.wait(2300); A.yes(true); await W.wait(6700); assert.deepEqual([opened, W.read(A).slice(1)], [[], [WAIT, DELETED]]); assert.ok(O.undo()); await W.wait(MIN); assert.deepEqual([opened, W.db.size, says(W)[2]], [[], 1, false]); }
  /* It went to another list, and the server gives no answer there (only this page still knows an older state): it is asked for once more, and opens as the card is there by now. When that gets lost, too, nothing is opened or noted, and it is said. The button looks at it there. */
  for (const before of [undefined, '2026-12-01T00:00:00.000Z']) for (const times of [1, 2]) {
    const [W, A, O] = open(opened, 4500, before && { calendarAddedAt: before }), there = A.box.taskRef; let lost = times; A.box.uxpCalendarUrl = o => o.date; await W.wait(3 * SEC); O.carry(); await W.wait(2500); A.yes(true); await W.wait(4 * SEC); O.edit({ dueDate: '2027-02-22' }, W.carried);
    A.box.taskRef = (card, w) => card.firstId ? { doc: id => ({ ...A.ref.doc(id), get: how => lost-- <= 0 ? A.ref.doc(id).get(how) : how && how.source === 'server' ? Promise.reject(new Error('no answer')) : Promise.resolve({ exists: true, data: () => ({ ...card }) }) }) } : there(card, w); await W.wait(MIN);
    assert.deepEqual([opened.splice(0), W.read(A).slice(1), says(W, W.carried)[2]], times === 1 ? [['2027-02-22'], [WAIT], true] : [[], [WAIT, UNSEEN], !!before]); if (times === 2) { A.offers.action(); await W.wait(MIN); assert.deepEqual([opened.splice(0), says(W, W.carried)[2]], [['2027-02-22'], true]); }
  }
});
test('Google Calendar opens only when the app has seen the card: an answer that gets lost is asked for again, and what the browser does not open takes one more press', async () => {
  const opened = [], start = more => { const [W, A, O] = open(opened, 4500, more); A.box.uxpCalendarUrl = o => o.date; return [W, A, O]; }, changed = async W => { await W.wait(3 * SEC); W.pages[1].edit({ dueDate: '2027-02-15' }); await W.wait(3 * SEC); return since(W); };
  /* On a good line one question to the database is enough. */
  { const [W, A] = start(), doc = A.ref.doc; let asked = 0; A.ref.doc = id => { const card = doc(id), get = card.get; return Object.assign(card, { get: () => { asked++; return get(); } }); }; A.yes(true); await W.wait(MIN); assert.deepEqual([opened.splice(0), asked], [[FEB10], 1]); }
  /* It was just deleted, and the person looks at something else meanwhile: the Undo of the colleague still has its time. */
  { const [W, A, O] = start(); O.remove(); await W.wait(SEC); A.yes(true); await W.wait(SEC); A.hide(); await W.wait(SEC); assert.ok(O.undo()); await W.wait(MIN); assert.deepEqual([opened.splice(0), W.read(A).slice(1), says(W)[2]], [[FEB10], [WAIT], true]); }
  /* One answer gets lost, or the connection for a moment: it is asked for again a little later, opens as the card is now, and notes it. What this page still knows without a connection does not count. */
  let [W, A] = start(), told = await changed(W); deaf(A, 1); A.yes(true); await W.wait(MIN); assert.deepEqual([opened.splice(0), told(), says(W)[2]], [['2027-02-15'], [WAIT], true]);
  { [W, A] = start(); told = await changed(W); A.yes(true); A.connect(false); await W.wait(400); assert.equal(A.card('c').dueDate, FEB10, 'not heard of it'); A.connect(true); await W.wait(MIN); assert.deepEqual([opened.splice(0), told(), says(W)[2]], [['2027-02-15'], [WAIT], true]); }
  /* Two in a row: nothing is opened, nothing is noted, and it is said. The button tries again. */
  for (const before of [undefined, 'then']) { [W, A] = start(before && { calendarAddedAt: before }); told = await changed(W); const hears = deaf(A, 2); A.yes(true); await W.wait(MIN); assert.deepEqual([opened, told(), says(W)[2], A.offers.actionLabel], [[], [WAIT, UNSEEN], !!before, 'Try again']); hears(); A.offers.action(); await W.wait(MIN); assert.deepEqual([opened.splice(0), told().length, says(W)[2]], [['2027-02-15'], 2, true]); if (before) assert.equal(W.db.get('c').calendarAddedAt, before); }
  /* Without a connection nobody can look at the card. When it breaks between the look and the note, it is said before anything is opened that the card could not note it. */
  { [W, A] = start(); await W.wait(SEC); A.connect(false); A.yes(true); await W.wait(MIN); assert.deepEqual([opened, W.read(A).slice(1), says(W)[2]], [[], [WAIT, UNSEEN], false]); }
  { [W, A] = start(); const run = A.box.db.runTransaction, by = W.answer; W.answer = question => question.okLabel === 'Open it' || by(question); A.box.db.runTransaction = fn => { A.connect(false); return run(fn); }; A.yes(true); await W.wait(MIN); assert.deepEqual([opened.splice(0), W.read(A).slice(1).filter(text => text !== WAIT), says(W)[2]], [[FEB10], [NONOTE], false]); }
  { const [Y, B, O] = start(); O.remove(); await Y.wait(2500); B.yes(true); await Y.wait(3 * SEC); B.connect(false); await Y.wait(MIN); assert.deepEqual([opened, Y.read(B).slice(1)], [[], [WAIT, UNSEEN]]); }
  /* The note was written, and only the answer to it was lost: it is the own one, so it is opened. */
  { [W, A] = start(); told = since(W); W.google('commit', { lose: true }); A.yes(true); await W.wait(MIN); assert.deepEqual([opened.splice(0), told(), says(W)[2]], [[FEB10], [WAIT], true]); }
  /* Between the look and the note somebody else puts it into a calendar: the app looks again, and asks. Or gives it another day: it opens with that one. Or takes its day away: then there is nothing to open, and nothing to note. */
  for (const [to, blocked] of [[{ gcalEventId: 'g9', gcalOwner: 'o' }], [{ dueDate: '2027-02-22' }], [{ dueDate: '2027-02-22' }, 1], [{ dueDate: '' }]]) {
    [W, A] = start(); told = since(W); if (blocked) { const by = W.answer; W.answer = question => question.okLabel === 'Open it' || by(question); A.box.open = (url, where, how) => how && opened.push(url); } const run = A.box.db.runTransaction; let was = true; A.box.db.runTransaction = fn => { if (was) { was = false; Object.assign(W.db.get('c'), to); } return run(fn); }; A.yes(true); await W.wait(SEC); if (to.dueDate) { assert.deepEqual([opened.splice(0), told(), says(W)[2]], [[to.dueDate], blocked ? [BLOCKED] : [], true]); continue; }
    if (!to.gcalEventId) { assert.deepEqual([opened, told().map(text => text.split(',')[0]), says(W)[2]], [[], ['This task has no date yet'], false]); continue; }
    assert.deepEqual([opened, told().length, says(W).slice(0, 3)], [[], 1, ['g9', 'o', false]]); assert.match(told()[0], /It was added to a calendar before/);
  }
  /* The browser opens no page so long after a press. The page that it opens cannot reach this one. */
  for (const yes of [true, false]) { [W, A] = start(); told = since(W); const tries = []; A.box.open = (...how) => { tries.push(how); return null; }; const by = W.answer; W.answer = question => question.okLabel === 'Open it' ? yes : by(question); A.yes(true); await W.wait(MIN); assert.deepEqual([tries, told(), says(W)[2]], [yes ? [[FEB10, '_blank'], [FEB10, '_blank', 'noopener']] : [[FEB10, '_blank']], [BLOCKED], true]); }
  { [W, A] = start(); const page = { opener: 'this page' }; A.box.open = () => page; told = since(W); A.yes(true); await W.wait(MIN); assert.deepEqual([page.opener, told()], [null, []]); }
  /* That question stands there for a while, and somebody changes the card, moves it to another list, or deletes it: once this page has heard of it, it looks again before it opens anything. Who works on it is nothing that the entry says. */
  for (const refused of [false, true]) for (const [does, then, texts] of [[O => O.edit({ dueDate: '2027-02-22' }), '2027-02-22', 2], [O => O.carry(), FEB10, 2], [O => O.edit({ owner: 'o', status: 'waiting' }), FEB10, 1], [O => O.remove(), null, 1]]) {
    const [Y, B, O] = start(), tries = []; if (refused) Y.rules = (id, how, data) => !data.calendarAddedAt; B.box.open = (url, where, how) => { if (how) tries.push(url); return null; }; const by = Y.answer; let opens; Y.answer = question => question.okLabel === 'Open it' ? new Promise(go => { opens = go; }) : by(question); const was = Y.read(B).length; B.yes(true); await Y.wait(2 * SEC);
    does(O); await Y.wait(20 * SEC); opens(true); await Y.wait(SEC); if (texts === 2) { assert.deepEqual(tries, [], 'not as it was'); opens(true); } await Y.wait(MIN);
    assert.deepEqual([tries, Y.read(B).slice(was)], [then ? [then] : [], [...Array(texts).fill(refused ? NONOTE : BLOCKED), ...(then ? [] : [WAIT, DELETED])]]); if (then) assert.equal(says(Y, Y.db.has('c') ? 'c' : Y.carried)[2], !refused);
  }
  /* Somebody changes it just before that press, moves it to another list as well, or deletes it, and this page has not heard of it: the page opens at once, the app looks, and says so in a question that stays. "Open it again" begins anew, so it opens as the card is now, or says that it has gone, or has no day. When nothing has changed that the entry says, or two answers get lost, nothing more is said. Also when the card could not note it. */
  const to = { dueDate: '2027-02-22' }, move = O => { O.carry(); O.edit(to, O.world.carried); };
  for (const refused of [false, true]) for (const [does, lost, then] of [[O => O.edit(to), 0, to.dueDate], [O => O.edit(to), 1, to.dueDate], [O => O.edit(to), 2], [O => O.edit({ status: 'waiting' }), 0], [O => O.carry(), 0], [move, 0, to.dueDate], [move, 1, to.dueDate], [O => O.edit({ dueDate: '' }), 0, 'This task has no date yet'], [O => O.remove(), 0, DELETED]]) for (const yes of then ? [true, false] : [true]) {
    const [Y, B, O] = start(), tries = []; O.world = Y; if (refused) Y.rules = (id, how, data) => !data.calendarAddedAt; const by = Y.answer; let opens; Y.answer = question => /^Open it/.test(question.okLabel) ? new Promise(go => { opens = go; }) : by(question);
    B.box.open = (url, where, how) => { if (how || tries.length) tries.push(url); return tries.length > 1 ? {} : null; }; B.yes(true); await Y.wait(2 * SEC); does(O); await Y.wait(SEC); const was = Y.read(B).length; deaf(B, lost); opens(true); await Y.wait(0); assert.deepEqual(tries, [FEB10], 'at once'); await Y.wait(15 * SEC); assert.deepEqual(Y.read(B).slice(was), then ? [CHANGED] : []);
    if (then) { opens(yes); await Y.wait(MIN); const day = then === to.dueDate, more = Y.read(B).slice(was + 1).filter(text => text !== WAIT && text !== NONOTE).map(text => text === DELETED ? text : text.split(',')[0]); if (yes && day && refused) { opens(true); await Y.wait(MIN); } assert.deepEqual([tries, more], [yes && day ? [FEB10, then] : [FEB10], yes && !day ? [then] : []]); }
  }
  /* With the real address, so that everything counts with which Google's page is opened, and nothing else. Also when the connection breaks for a moment just after the press. */
  for (const [more, gone, part] of [[to, false, 'dates=20270222T09'], [to, true, 'dates=20270222T09'], [{ description: 'Use the green poster' }, false, 'green'], [{ mdStart: '10:00', mdEnd: '11:00' }, false, 'T110000'], [{ mdLocation: 'Field' }, false, 'location=Field'], [{ topic: 'Banner' }, false, 'text=Banner'], [{ notes: 'Two copies' }, true, 'Two%20copies'], [{ waitFor: 'dew', checklist: { a: { t: 'Print' } } }, false], [{ ...to, description: 'x'.repeat(885) + '\u{1F4F7}' }, false, 'dates=20270222T09']]) {
    const [Y, B, O] = start({ description: 'Use the blue poster', mdStart: '9:00', mdLocation: 'Hall' }), tries = [], by = Y.answer; let opens; Y.answer = question => /^Open it/.test(question.okLabel) ? new Promise(go => { opens = go; }) : by(question); address.runInContext(B.box); B.box.open = url => { tries.push(url); return tries.length > 1 ? {} : null; };
    B.yes(true); await Y.wait(2 * SEC); O.edit(more); await Y.wait(SEC); const was = Y.read(B).length; opens(true); if (gone) { B.connect(false); await Y.wait(310); B.connect(true); } await Y.wait(15 * SEC); assert.deepEqual([tries.length, tries[1], Y.read(B).slice(was)], [2, tries[0], part ? [CHANGED] : []], part);
    if (part) { opens(true); await Y.wait(MIN); assert.deepEqual([tries.length, Y.read(B).length], [3, was + 1]); assert.ok(!decodeURIComponent(tries[0]).includes(decodeURIComponent(part)) && decodeURIComponent(tries[2]).includes(decodeURIComponent(part)), part + ' in ' + tries[2]); }
  }
  /* A long description is cut after 900 letters, but never through the middle of an emoji: that would be no address at all. */
  { const B = start()[1]; address.runInContext(B.box); for (let n = 890; n < 903; n++) { const full = 'x'.repeat(n) + '\u{1F4F7}\u{1F4F7}', text = decodeURIComponent(/&details=([^&]*)/.exec(B.box.uxpCalendarUrl({ date: FEB10, notes: full }))[1]); assert.ok(full.startsWith(text) && text.length >= Math.min(full.length, 899) && text.length <= 900, n + ' ' + text.length); } }
  /* It was changed between the look and the note, so the question has a newer card than this page. Whether this page has heard of that by the time of the press or not: it is no news, and the press opens it at once. */
  for (const later of [0, 20]) {
    const [Y, B] = start(), tries = [], by = Y.answer, run = B.box.db.runTransaction; let opens; Y.answer = question => question.okLabel === 'Open it' ? new Promise(go => { opens = go; }) : by(question); B.box.open = (url, where, how) => { if (how) tries.push(url); return null; }; Y.chance = () => false; B.box.db.runTransaction = fn => { Y.db.set('c', { ...Y.db.get('c'), ...to }); return run(fn); };
    B.yes(true); await Y.wait((2 + later) * SEC); assert.equal(B.card('c').dueDate, later ? to.dueDate : FEB10); opens(true); await Y.wait(0); assert.deepEqual(tries, [to.dueDate]); await Y.wait(MIN); assert.deepEqual([tries.length, Y.read(B).slice(1)], [1, [BLOCKED]]);
  }
  /* "Not now" is an answer, whatever has become of the card. And when it could not be noted, and somebody else puts it into a calendar meanwhile, that is asked as ever. */
  for (const yes of [false, true]) {
    const [Y, B, O] = start(), tries = []; Y.rules = (id, how, data) => !data.calendarAddedAt || !!data.gcalEventId; B.box.open = url => { tries.push(url); return null; }; const by = Y.answer; let opens; Y.answer = question => question.okLabel === 'Open it' ? new Promise(go => { opens = go; }) : by(question); B.yes(true); await Y.wait(2 * SEC);
    O.press(); await Y.wait(20 * SEC); O.edit({ dueDate: '2027-02-22' }); await Y.wait(20 * SEC); const was = Y.read(B).length; opens(yes); await Y.wait(MIN); const told = Y.read(B).slice(was); assert.deepEqual([tries, told.length], [[], yes ? 1 : 0]); if (yes) assert.match(told[0], /^No Google Calendar is connected: .* It was added to a calendar before/);
  }
});

test('the card says that it is in the calendar, and nobody finds its entry: the app asks before it makes one', async () => {
  const start = () => { const W = world().card('c', { calendarAddedAt: 'then' }).write('boss', 'old', FEB10, ''); return [W, W.page('boss')]; }, ASK = 'Which entry is that of this card?: The card says that it is in the calendar, but the app cannot find its entry there: it was probably added by hand. The app can make a new one, which then moves and goes with the card. If the old one is still in the calendar, please take it out by hand, or there will be two.';
  let [W, A] = start(); W.answer = () => false; A.press(); await W.wait(MIN); assert.deepEqual([acts(W), W.read(), says(W)], ['update', [ASK], [null, null, true, null, null]], 'Not now');
  [W, A] = start(); W.answer = question => question.okLabel === 'Make a new one'; A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([acts(W), W.read(), W.calendars.boss.size], ['update update create', [ASK, 'Added to Marcom'], 2], 'the old one is left alone');
  /* The question stood there while somebody else has said yes to it. */
  [W, A] = start(); const O = W.page('o'); let later; W.answer = () => new Promise(go => { later ||= go; }); A.press(); await W.wait(MIN); W.answer = () => true; O.press('c', 'boss'); await W.wait(MIN); later(true); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([W.sent.filter(x => x[2].action === 'create').length, W.read(A).at(-1)], [1, 'Calendar event updated']);
});

/* ---- Google refuses, or its answer gets lost ---- */
test('what Google refuses is said, the card says nothing of an entry, and the next press makes it', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { refuse: 'unauthorised' }); A.press(); await W.wait(MIN); assert.deepEqual([W.read(), says(W)], [['Calendar event was NOT created: Google answered: "unauthorised".\n\nMost common causes: the secret phrase in Settings does not match the SECRET line in the script, or the script was redeployed and its URL changed. Open Settings and press Test connection; it must show your calendar name.'], [null, null, false, null, null]]);
  A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(acts(W), 'create create');
  for (const error of ['calendar not found', 'no date', 'unknown action']) { const X = world().card('c'); X.google('create', { refuse: error }).page('boss').press(); await X.wait(MIN); assert.ok(X.read()[0].startsWith('Calendar event was NOT created: Google answered: "' + error + '".')); assert.deepEqual([X.told.length, acts(X), says(X)], [1, 'create', [null, null, false, null, null]], 'nothing was made, so nothing is looked for'); }
  /* Undo, and Google makes no new one: the card does not say that it has an entry. */
  W.google('create', { refuse: 'busy' }); await away(W, A); A.undo(); await W.wait(MIN); assert.deepEqual([W.entries(), says(W)], [[], [null, null, false, null, null]]); assert.match(W.read().at(-1), /^Calendar event was NOT created: Google answered: "busy"/);
});
test('the answer to a new entry is lost: when it is there, it is found at once', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { run: SEC, lose: true }); A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([asks(W), W.read()], [[['create', 'boss', '', FEB10], ['update', 'boss', '', FEB10]], ['Added to the calendar']]);
});
test('the script fails after it has made the entry: it is found, and no second one is made', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { breaks: true }); A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.deepEqual([acts(W), W.read()], ['create update', ['Added to the calendar']]);
  /* The look for it fails as well: then nobody knows. The next press looks once more, and need not wait, for the script is through. */
  for (const made of [true, false]) {
    const X = world().card('c'), B = X.page('boss'); X.google('create', made ? { breaks: true } : { refuse: 'busy' }).google('update', { refuse: 'busy' }); B.press(); await X.wait(MIN); assert.equal(X.entries().length, made ? 1 : 0);
    assert.match(X.read()[0], /^No clear answer from the calendar: Google answered with an error \("(Error: Service error: Calendar|busy)"\), so it is not certain whether the entry was created\. Please press the calendar button on the card again in a moment\. The app looks for the entry first and makes a new one only when there is none, so there will not be two\.\n/);
    B.press(); await X.wait(MIN); one(X, 'boss', FEB10); assert.equal(acts(X), made ? 'create update update' : 'create update update create');
  }
});
test('it is not there yet: that nobody knows is said, and no second one is made as long as it may still come, on no computer', async () => {
  const W = world().card('c'), A = W.page('boss'), O = W.page('o'); W.google('create', { run: 5 * MIN, lostAt: 3 * SEC }); A.press(); await W.wait(MIN); assert.deepEqual([W.read(), W.entries(), says(W).slice(1, 3), says(W)[4]], [[ANSWER], [], ['boss', false], FEB10]);
  /* From O's board as well it is looked for in the calendar for which it was asked. */
  O.press(); await W.wait(MIN); assert.deepEqual([asks(W).at(-1), W.entries()], [['update', 'boss', '', FEB10], []]); assert.match(W.read(O)[0], /^The entry is not in the calendar yet: It was asked for at 10:00 and has not come yet\. Please press the calendar button on the card again at 10:08 or later\. The app looks for the entry first /); assert.doesNotMatch(W.read(O)[0], /secret/);
  await W.wait(4 * MIN); assert.equal(W.entries().length, 1); O.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(W.read(O).at(-1), 'Added to the calendar'); assert.equal(W.sent.filter(x => x[2].action === 'create').length, 1);
});
test('it never came: seven minutes later that is certain, and one is made', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { never: true, lostAt: 3 * SEC }); A.press(); await W.wait(6 * MIN + 50 * SEC); A.press(); await W.wait(5 * SEC); assert.equal(W.entries().length, 0); await W.wait(20 * SEC); A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(acts(W), 'create update update update create');
});
test('two saves, and the answer to the first is lost while Google is at it still: one entry', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 40 * SEC, lostAt: 3 * SEC }); A.save({ dueDate: '2027-02-05' }); await W.wait(SEC); A.save({ dueDate: '2027-02-12' }); await W.wait(MIN); assert.deepEqual(W.entries().map(e => e.day), ['2027-02-05']); A.press(); await W.wait(MIN); one(W, 'boss', '2027-02-12');
});
test('a computer loses its connection after it has asked, and somebody presses on another one: one entry', async () => {
  const W = world().card('c'), A = W.page('boss'), B = W.page('boss'); W.google('create', { run: 3 * SEC }); A.press(); await W.wait(2500); A.connect(false); await W.wait(3 * MIN); B.press(); await W.wait(MIN); one(W, 'boss', FEB10); A.connect(true); await W.wait(10 * MIN); one(W, 'boss', FEB10);
});
test('the app is closed while Google makes the entry: the card knows that one was asked for, and the next press finds it', async () => {
  const W = world().card('c'), A = W.page('boss'), B = W.page('boss'); W.google('create', { run: 5 * SEC }); A.press(); await W.wait(2 * SEC); A.close(); await W.wait(MIN); assert.deepEqual([W.entries().length, says(W)[4]], [1, FEB10]); B.press(); await W.wait(MIN); one(W, 'boss', FEB10);
});
test('it was looked for in time, and the page read that there is none when it was not certain any more: it is looked for again', async () => {
  /* Google makes it 5:20 minutes later. At 10:05 the look finds none; then the computer sleeps until 10:08:20. */
  const late = async then => { const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 5 * MIN + 20 * SEC, lostAt: 3 * SEC }); A.press(); await W.wait(5 * MIN); W.google('update', { run: SEC, back: 100 }); const said = since(W); then(A); await W.wait(900); A.sleep(START + 8 * MIN + 20 * SEC - W.now); await W.wait(20 * MIN); return [W, A, said]; };
  let [W, A, said] = await late(P => P.press()); assert.equal(W.entries().length, 1); A.press(); await W.wait(MIN); one(W, 'boss', FEB10);
  [W, A, said] = await late(P => P.move('2027-03-01')); assert.deepEqual([W.entries().map(e => e.day), said()], [[FEB10], [STAYED]], 'or that it stayed behind is said'); A.press(); await W.wait(MIN); one(W, 'boss', '2027-03-01');
});
test('nobody knows whether an entry was taken out: Undo changes nothing in the calendar, says so, and the next press puts it back when it has gone', async () => {
  for (const out of [false, true]) {
    const [W, A] = await linked(); if (!out) Object.assign(W.calendars.boss.get('g1'), { title: 'Written by hand' }); W.google('delete', { never: !out, run: SEC, lose: true, lostAt: SEC }); await away(W, A); assert.equal(W.read().at(-1), 'The task was deleted, but no answer came from the calendar. Please look there whether its entry is gone.');
    A.undo(); await W.wait(MIN); assert.deepEqual([W.entries().map(e => e.title), W.read().at(-1), acts(W), says(W)[0]], [out ? [] : ['Written by hand'], OPEN, 'delete', 'g1']); if (out) { A.press(); await W.wait(MIN); assert.match(W.read().at(-1), /^The entry is not in the calendar yet/); await W.wait(8 * MIN); } A.press(); await W.wait(MIN); one(W, 'boss', FEB10);
  }
  /* It was never made, or not yet: the card comes back with the same word as before, and nothing more is said. */
  const Y = world().card('c'), C = Y.page('boss'); Y.google('create', { run: 5 * MIN, lostAt: 3 * SEC }); C.press(); await Y.wait(MIN); const was = says(Y); await away(Y, C); C.undo(); await Y.wait(MIN); assert.deepEqual([says(Y), Y.read().slice(1)], [was, ['Task deleted', 'The task was deleted, but Google may still be adding its calendar entry. Please look there in a few minutes, and take it out by hand.']]); await Y.wait(5 * MIN); C.press(); await Y.wait(MIN); one(Y, 'boss', FEB10);
  /* The next time it is refused: what was not known then counts no more. */
  const [W, A] = await linked(); W.google('delete', { never: true }, { refuse: 'busy' }); for (let i = 2; i--;) { await away(W, A); A.undo(); await W.wait(MIN); } assert.deepEqual([W.entries().length, acts(W)], [1, 'delete delete']); A.press(); await W.wait(MIN); one(W, 'boss', FEB10);
});
test('an entry that is years away is looked for on its own day, for the script looks 400 days around the day it is sent', async () => {
  const far = '2028-09-10', start = () => { const W = world().card('c', { dueDate: far, calendarAddedAt: 'then' }).write('boss', 'old', far, 'c'); return [W, W.page('boss')]; };
  let [W, A] = start(); W.google('delete', { never: true }); await away(W, A); A.undo(); await W.wait(MIN); assert.deepEqual([W.entries().map(e => [e.id, e.title]), says(W)[4]], [[['old', 'By hand']], far], 'nothing was taken out, and none is made'); await W.wait(9 * MIN); A.press(); await W.wait(MIN); one(W, 'boss', far);
  [W, A] = start(); await away(W, A); assert.deepEqual(W.entries(), []); A.undo(); await W.wait(MIN); one(W, 'boss', far);
  const L = world().card('c', { calendarAddedAt: 'then' }).write('boss', 'old', FEB10, 'c'); L.page('boss').move('2028-05-10'); await L.wait(MIN); one(L, 'boss', '2028-05-10'); assert.deepEqual(L.told, []);
  /* Asked for on 10 February, its answer lost, and more than a year is between that day and the new one. */
  for (const way of ['move', 'save']) { const X = world().card('c'), B = X.page('boss'); X.google('create', { run: 30 * SEC, lostAt: 3 * SEC }); B.press(); await X.wait(9 * MIN); if (way === 'move') B.move('2028-05-10'); else B.save({ dueDate: '2028-05-10' }); await X.wait(MIN); one(X, 'boss', '2028-05-10'); assert.deepEqual(asks(X).slice(2).map(x => x.slice(2)), [['', FEB10], ['g1', '2028-05-10']], 'found on its old day, then given the new one'); }
});

/* ---- The event moves ---- */
test('the event moves while Google is making the entry: it comes onto the new day; and when the answer is lost, that it may be on the old one is said, once', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 5 * SEC, back: 100 }); A.press(); await W.wait(SEC); A.move('2027-02-12'); await W.wait(MIN); one(W, 'boss', '2027-02-12');
  const X = world().card('c'), O = X.page('o'), B = X.page('boss'); X.google('create', { run: 40 * SEC, lostAt: 3 * SEC }); O.press(); await X.wait(20 * SEC); const said = since(X); B.move('2027-02-17'); await X.wait(10 * SEC); assert.deepEqual([said(), asks(X).at(-1)], [[STAYED], ['update', 'o', '', '2027-02-17']], 'it was looked for in the calendar of O');
  await X.wait(MIN); assert.deepEqual(X.entries().map(e => [e.who, e.day]), [['o', FEB10]]); B.press(); await X.wait(MIN); one(X, 'o', '2027-02-17');
});
test('a card goes to another list while the entry of another one is still being moved: its own comes onto the new day as well', async () => {
  const two = { ...LINK, gcalEventId: 'g2' }, W = world().card('c', LINK).card('d', two).write('boss', 'g1', FEB10, 'c').write('boss', 'g2', FEB10, 'd'), A = W.page('boss'); W.google('update', { run: 25 * SEC, back: 100 }); A.move('2027-02-17', 'c'); await W.wait(SEC); A.move('2027-02-17', 'd'); await W.wait(9 * SEC); assert.equal(acts(W), 'update'); W.page('o').carry('d'); await W.wait(MIN);
  one(W, 'boss', '2027-02-17'); one(W, 'boss', '2027-02-17', { id: W.carried, mark: 'd' }); assert.deepEqual(W.read(), []);
});
test('the day of the card changes by years in the moment in which its entry is asked for, and every answer gets lost: it is found where it was asked for', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('commit', { lose: true }).google('create', { run: SEC, lose: true }).google('update', { lose: true }); A.press(); await W.wait(SEC); W.page('o').edit({ dueDate: '2028-05-10' }); await W.wait(9 * MIN); assert.deepEqual([says(W)[4], W.entries().map(e => e.day)], [FEB10, [FEB10]]); A.press(); await W.wait(MIN); one(W, 'boss', '2028-05-10'); assert.equal(W.sent.filter(x => x[2].action === 'create').length, 1);
});
test('two cards move, and the second one is deleted and brought back, or goes to another list, while the first one is at work: its entry comes along', async () => {
  const FEB17 = '2027-02-17', both = () => world().card('c', LINK).card('d', { ...LINK, gcalEventId: 'g2' }).write('boss', 'g1', FEB10, 'c').write('boss', 'g2', FEB10, 'd');
  const start = async at => { const W = both(), A = W.page('boss'), O = W.page('o'); W.google('update', { run: 5 * SEC, back: 100 }); A.move(FEB17); await W.wait(600); assert.equal(asks(W)[0][2], 'g1'); A.move(FEB17, 'd'); await W.wait(at - 600); O.sync(); return [W, A, O]; };
  for (const own of [true, false]) for (const wait of [300, 2500, 4800]) { const [W, A, O] = await start(4900), P = own ? A : O; P.remove('d'); await W.wait(wait); assert.ok(P.undo()); await W.wait(MIN); one(W, 'boss', FEB17); one(W, 'boss', FEB17, { id: 'd' }); assert.deepEqual([acts(W), W.read()], ['update update', ['Task deleted']], own + ' ' + wait); }
  for (const late of [100, 2050, 5000]) { const [W, A, O] = await start(5000); A.late = late; await W.wait(350); O.carry('d'); await W.wait(MIN); one(W, 'boss', FEB17); one(W, 'boss', FEB17, { id: W.carried, mark: 'd' }); assert.deepEqual([acts(W), W.read()], ['update update', []], String(late)); }
  /* It is brought back while the page that moves them is out of sight. */
  { const [W, A, O] = await start(4900); O.remove('d'); await W.wait(2500); A.hide(); await W.wait(2300); assert.ok(O.undo()); await W.wait(MIN); one(W, 'boss', FEB17, { id: 'd' }); assert.deepEqual([acts(W), W.read()], ['update update', ['Task deleted']]); }
  /* It is not brought back: nothing of it is on a wrong day. */
  const [W, , O] = await start(4000); O.remove('d'); await W.wait(MIN); one(W, 'boss', FEB17); assert.deepEqual([W.entries('d'), acts(W), W.read()], [[], 'update delete', ['Task deleted', 'Calendar event removed']]);
});
test('a move that finds the entry gives the card its link, and nothing is said', async () => {
  const W = world().card('c'), A = W.page('boss'); W.google('create', { run: 10 * SEC, lostAt: 3 * SEC }); A.press(); await W.wait(MIN); const said = since(W); A.move('2027-02-17'); await W.wait(MIN); one(W, 'boss', '2027-02-17'); assert.deepEqual(said(), []);
});
test('every entry that may be on the old day is counted: refused, no answer, without a connection, in a calendar that is not connected; one that was taken out by hand is on no wrong day', async () => {
  for (const [what, then, left] of [['refused', W => W.google('update', { refuse: 'busy' }), 1], ['no answer', W => W.google('update', { never: true }), 1], ['taken out', W => W.calendars.boss.clear(), 0]]) { const [W, A] = await linked(); then(W); A.move('2027-02-17'); await W.wait(MIN); assert.deepEqual(W.read(), left ? [STAYED] : [], what); }
  const [W, A] = await linked(); A.move('2027-02-17'); while (!W.movedTo) await W.wait(1); A.connect(false); await W.wait(MIN); assert.deepEqual(W.read(), [STAYED]); assert.equal(W.entries()[0].day, FEB10);
  const o = world().card('c', { ...LINK, gcalOwner: 'o' }); o.calendars.o = null; o.page('boss').move('2027-02-17'); await o.wait(MIN); assert.deepEqual([o.sent, o.read()], [[], [STAYED]]);
});
test('the move is taken back before the calendar has heard of it, or the card has got another day since: the entry has the day of the card', async () => {
  const [W, A] = await linked(); W.google('update', { run: 5 * SEC, back: 100 }); A.move('2027-02-17'); await W.wait(SEC); A.edit({ dueDate: '2027-02-25' }); await W.wait(MIN); one(W, 'boss', '2027-02-25'); assert.equal(acts(W), 'update update');
  const [X, B] = await linked(); X.google('update', { run: 5 * SEC, back: 100 }); B.move('2027-02-17'); await X.wait(SEC); B.move(FEB10); await X.wait(MIN); one(X, 'boss', FEB10);
});

/* ---- The database refuses, or cannot be asked ---- */
test('the link is refused, and the card is still there: the entry stays, whoever made it, and the next press gives the card its link', async () => {
  for (const old of [false, true]) {
    const W = world().card('c', old ? { calendarAddedAt: 'then' } : {}), A = W.page('boss'); if (old) W.write('boss', 'old', FEB10, 'c'); W.rules = (id, how, data) => !data.gcalEventId; A.press(); await W.wait(MIN); assert.deepEqual([W.entries().length, W.read().at(-1)], [1, '"Poster" is in the calendar, but the link between the card and its entry could not be saved. Please press the calendar button on the card once more.']); assert.ok(!W.read().some(x => /deleted/.test(x)));
    W.rules = () => true; A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.ok(!acts(W).includes('delete')); assert.equal(W.sent.filter(x => x[2].action === 'create').length, old ? 0 : 1);
  }
  /* Not even the first word can be written: then nothing is asked for. */
  const W = world().card('c'), A = W.page('boss'); W.rules = () => false; A.press(); await W.wait(MIN); assert.deepEqual([W.sent, W.read()], [[], ['Could not save the calendar entry: permission-denied']]);
});
test('the answer of the database is lost, not that of Google: what was written counts, and no second entry is made', async () => {
  for (const which of [0, 1]) { const W = world().card('c'), A = W.page('boss'); W.google('commit', ...(which ? [{}, { lose: true }] : [{ lose: true }])); A.press(); await W.wait(MIN); one(W, 'boss', FEB10); assert.equal(acts(W), 'create', which ? 'the link' : 'the note'); }
});
test('without a connection nothing was sent: that is said, the card says nothing of an entry, and the next press makes it', async () => {
  const W = world().card('c'), A = W.page('boss'); A.connect(false).press(); await W.wait(400); assert.deepEqual(W.read(), [OFFLINE], 'at once'); await W.wait(MIN); assert.deepEqual([W.read(), W.sent, says(W)], [[OFFLINE], [], [null, null, false, null, null]]); A.connect(true).press(); await W.wait(MIN); one(W, 'boss', FEB10);
  /* Only the database gives no answer: an entry that the card could not know of is not made. */
  const X = world().card('c'), B = X.page('boss'); B.database(false).press(); await X.wait(MIN); assert.deepEqual([X.read(), X.sent], [[OFFLINE], []]); B.database(true).press(); await X.wait(MIN); one(X, 'boss', FEB10);
  /* When the card is known to have one, that is told what is new all the same, at once; also when the database refuses every question. */
  for (const none of [P => P.database(false), P => Object.assign(P, { spent: true })]) { const [Z, D] = await linked(); none(D).press(); await Z.wait(4 * SEC); assert.deepEqual([Z.read(), acts(Z)], [['Calendar event updated'], 'update']); }
  /* It could not write down that an entry was asked for again: then none is, and that is said. */
  const [S, E] = await linked(); await away(S, E); E.spent = true; assert.ok(E.undo()); await S.wait(MIN); assert.deepEqual([S.db.has('c'), S.read().slice(2), acts(S)], [true, ['Could not save the calendar entry: resource-exhausted'], 'delete']);
  /* And one that has its entry already: that one is only told what is new. */
  const [Y, C] = await linked(); C.connect(false).press(); await Y.wait(MIN); assert.deepEqual(Y.read(), ['This device is offline: Nothing was sent to the calendar. Please press the calendar button on the card again when there is a connection.']); one(Y, 'boss', FEB10);
});
test('the card and its entry were deleted elsewhere: a press that comes later brings nothing back', async () => {
  const W = world().card('c'), A = W.page('boss'), O = W.page('o'); A.database(false).press(); O.remove(); A.database(true); await W.wait(MIN); assert.deepEqual([W.db.has('c'), W.entries()], [false, []]);
});

/* ---- Two cards with the same mark (step 144: the tool that shares a card leaves the first one beside it) ---- */
test('one of two cards that have one entry is deleted: it stays as it is, with the times that somebody has typed there; when they say different things of it, that is said; when each has its own, only that one goes', async () => {
  const STAYS = 'The calendar entry stays: it is also that of "Poster" on the board of boss. If its day there is wrong, please press the calendar button on that card.', FEB20 = '2027-02-20', there = W => W.entries().map(e => [e.id, e.day, W.calendars.boss.get(e.id).from]);
  /* null: it has rows of its own in the Google Sheet by now, and so another mark. entry null: of neither of them the app knows its id, and it answers to the mark of both. */
  for (const [gone, left] of [['c', 'twin'], ['twin', 'c']]) for (const firstId of ['c', null]) for (const [entry, day] of [['g1', FEB20], ['g1', FEB10], [null, FEB20]].slice(0, firstId ? 3 : 2)) {
    const link = { ...LINK, gcalEventId: entry }, W = world().card('c', link).card('twin', { ...link, firstId, dueDate: day }).write('boss', 'g1', FEB10, 'c', { from: '09:00', to: '11:00' }), A = W.page('boss'), was = there(W);
    A.remove(gone); await W.wait(MIN); assert.deepEqual([there(W), was, W.read(), acts(W)], [[['g1', FEB10, '09:00']], [['g1', FEB10, '09:00']], ['Task deleted', ...(day === FEB10 ? [] : [STAYS])], '']); A.press(left); await W.wait(MIN); one(W, 'boss', W.db.get(left).dueDate, { id: left, mark: 'c' });
  }
  /* Both go at the same time, each on another computer that has not heard of the other yet: then the entry goes as well. With an Undo of one of them it stays. */
  for (const more of [{ firstId: 'c' }, {}]) for (const back of [0, 3 * SEC, 4800]) {
    const W = world().card('c', LINK).card('twin', { ...LINK, ...more }).write('boss', 'g1', FEB10, 'c'), A = W.page('boss'), O = W.page('o'); A.late = O.late = 4500; A.remove('c'); await W.wait(2900); O.remove('twin'); if (back) { await W.wait(back); assert.ok(O.undo()); } await W.wait(MIN);
    assert.deepEqual([W.db.size, W.entries().map(e => e.id), W.told.some(t => /could not|may still/.test(t.text))], back ? [1, ['g1'], false] : [0, [], false], JSON.stringify([more, back])); if (back) assert.equal(says(W, 'twin')[0], 'g1');
  }
  /* Whoever deleted the first one turns to another tab while the second one can still come back: that has its time, and the entry stays with everything that somebody has written on it. When it does not come
     back the entry goes all the same; and at once when the page is closed, for nobody is there after that. */
  for (const [how, back] of [['hide', true], ['hide', false], ['close', false]]) {
    const W = world().card('c', LINK).card('twin', { ...LINK, firstId: 'c' }).write('boss', 'g1', FEB10, 'c', { place: 'Written by hand' }), A = W.page('boss'), O = W.page('o'); A.remove('c'); await W.wait(4 * SEC); O.remove('twin'); await W.wait(2800); A[how](); await W.wait(2200); assert.equal(W.entries().length, how === 'hide' ? 1 : 0); if (back) assert.ok(O.undo()); await W.wait(MIN);
    assert.deepEqual([W.entries().map(e => [e.id, W.calendars.boss.get(e.id).place]), acts(W), W.db.size], back ? [[['g1', 'Written by hand']], '', 1] : [[], acts(W), 0]); if (!back) assert.match(acts(W), /^delete/);
  }
  /* The Undo is refused: it stays with the other one, too. */
  { const W = world().card('c', LINK).card('twin', { ...LINK, firstId: 'c' }).write('boss', 'g1', FEB10, 'c'), A = W.page('boss'); A.remove('c'); await W.wait(2 * SEC); W.rules = (id, how) => how !== 'set'; A.undo(); await W.wait(MIN); assert.deepEqual([[...W.db.keys()], W.entries().length, acts(W)], [['twin'], 1, '']); }
  /* The page is left, or the database cannot be asked: it stays with the other one. */
  for (const how of ['hide', 'close', 'connect']) { const W = world().card('c', LINK).card('twin', { ...LINK, firstId: 'c' }).write('boss', 'g1', FEB10, 'c'), A = W.page('boss'); A.remove('c'); await W.wait(2 * SEC); A[how](false); await W.wait(MIN); assert.deepEqual([W.entries().length, acts(W)], [1, ''], how); }
  /* By then the other one has another entry. */
  { const W = world().card('c', LINK).card('twin', { ...LINK, firstId: 'c' }).write('boss', 'g1', FEB10, 'c').write('boss', 'g2', FEB10, 'c'), A = W.page('boss'); A.remove('c'); await W.wait(2 * SEC); W.page('o').edit({ gcalEventId: 'g2' }, 'twin'); await W.wait(MIN); assert.deepEqual([W.entries().map(e => e.id), acts(W)], [['g2'], 'delete']); }
  const W = world().card('c', LINK).card('twin', { ...LINK, gcalEventId: 'g2', firstId: 'c', dueDate: FEB20 }).write('boss', 'g1', FEB10, 'c').write('boss', 'g2', FEB20, 'c'), A = W.page('boss'); A.remove('c'); await W.wait(MIN); assert.deepEqual([W.entries().map(e => e.id), asks(W), W.read()], [['g2'], [['delete', 'boss', 'g1', '']], ['Task deleted', 'Calendar event removed']]);
  /* Both, one after the other: both entries go. */
  const X = world().card('c', LINK).card('twin', { ...LINK, gcalEventId: 'g2', firstId: 'c' }).write('boss', 'g1', FEB10, 'c').write('boss', 'g2', FEB10, 'c'), B = X.page('boss'); B.remove('twin'); await X.wait(2 * SEC); B.remove('c'); await X.wait(MIN); assert.deepEqual([X.entries(), asks(X).map(x => x[2])], [[], ['g2', 'g1']]);
});

/* ---- Chance ---- */
/* Up to four computers, three to eleven things that somebody does on them, some seconds or minutes apart. calm: nothing gets lost;
   lossy: Google refuses, fails, is slow, and its answers get lost; rough: connections break as well, computers sleep, and the app is
   closed. Then everything comes to rest. Answers with what is wrong. */
const KNOWN = /may still|not come yet|not certain|by hand|no answer|could not|linked to no card|Nothing was sent|being changed right now|Which entry|NOT /i, MOVED = /old day|whether the entry was|not in the calendar yet|NOT (updated|created)/;
export async function course(seed, kind) {
  const W = world(seed), { chance, pick, roll, some } = W, lossy = kind !== 'calm', rough = kind === 'rough', known = chance(.15);
  W.answer = question => question.okLabel === 'Make a new one' || undefined;
  const day = () => iso(Date.parse('2027-02-01') + Math.floor(chance(.1) ? some(-100, 700) : some(0, 60)) * DAY).slice(0, 10), what = () => ({ dueDate: near(), ...(chance(.4) ? { topic: 'Poster ' + pick([1, 2, 3]), mdLocation: pick(['Hall', 'Room 3', '']) } : {}) });
  /* The card has another id once it has gone to another list; each computer goes by the one that it knows. */
  const all = () => [...W.db.keys()], card = () => W.db.get(all()[0]), on = P => (P.box.eventTasks[0] || { id: 'c' }).id;
  /* The entries of the card that is there, and not those of one before it that has gone. */
  const mine = () => W.entries(card() && card().planRun ? 'c-' + card().planRun : 'c', true);
  /* The script finds a mark 400 days around: an entry whose id no card knows stays within reach here. */
  const near = () => { const e = mine()[0]; let to = day(); while ((lossy || known) && e && !(card() || {}).gcalEventId && Math.abs(Date.parse(to) - Date.parse(e.day)) > 390 * DAY) to = day(); return to; };
  W.card('c', { dueDate: day(), ...(known ? { calendarAddedAt: 'then', gcalOwner: 'boss' } : {}) }); if (known) W.write('boss', 'old', card().dueDate, 'c');
  let rest = false, late = 0, last = null, again = 0, edited = 0, undone = 0; W.treat = m => {
    if (!lossy || rest) return {}; if (m.action === 'commit') return { lose: rough && chance(.03) };
    const r = roll(), long = m.action === 'create' ? 5.9 * MIN : MIN, run = chance(.15) ? some(5 * SEC, long) : undefined;
    const plan = r < .06 ? { refuse: 'busy' } : r < .09 ? { breaks: true } : r < .14 ? { never: true, lostAt: some(200, 40 * SEC) } : r < .26 ? { run, lose: true } : r < .36 ? { run: some(3 * SEC, long), lostAt: some(500, 30 * SEC) } : { run, back: chance(.05) ? some(SEC, 3 * MIN) : undefined };
    if (plan.lose || plan.lostAt) late = Math.max(late, W.now + (plan.run ?? 3 * SEC)); return plan; /* until then Google may still be at work on something that it gives no answer to */
  };
  /* Some computers hear late of what the others do, and some are slow to save. */
  const open = () => Object.assign(W.page(chance(.7) ? 'boss' : 'o'), { late: chance(.2) ? some(0, 5 * SEC) : 0, slow: chance(.2) ? some(0, 4 * SEC) : 0 }); open(); open();
  for (let steps = 3 + Math.floor(roll() * 9); steps--;) {
    const awake = W.pages.filter(p => p.asleep <= W.now), P = awake.length ? pick(awake) : open(), id = on(P), board = () => P.who === 'boss' ? pick(['boss', 'o']) : 'o', asked = (go, change) => { const has = P.card(id); last = has && P.online && !P.pale(id) ? { at: W.now, told: W.told.length, run: has.planRun, saw: W.now - edited < SEC + P.late && has } : null; go(); }, press = () => asked(() => P.press(id, board())), r = roll();
    if (P.box.document.hidden && !(r >= .94 && r < .96)) P.show(); /* who does something there has it before them */
    if (r < .36) press(); else if (r < .51) { last = null; P.remove(id, board()); } else if (r < .66) { if (P.undo()) { last = null; undone = W.now; if (P.removed < again) W.over = true; if (chance(.3)) { await W.wait(some(0, 2 * SEC)); P.hide(); } } else press(); } else if (r < .73) { last = null; P.move(near(), id); } else if (r < .8) { const change = what(); if (chance(.7)) asked(() => P.save(change, id, board())); else { last = null; edited = W.now + P.slow; P.edit(change, id); } }
    else if (r < .85) { last = null; P.carry(id); } else if (r < .89 && rough) { last = null; P.connect(!P.online); } else if (r < .92 && rough) { last = null; P.close(); open(); } else if (r < .94 && rough) { last = null; P.sleep(some(SEC, 9 * MIN)); } else if (r < .96) { P.box.document.hidden ? P.show() : P.hide(); } else if (r < .98) { last = null; const list = pick(Object.values(W.calendars)), e = [...list.keys()][0]; if (e) { list.delete(e); W.log.push('somebody takes ' + e + ' out by hand'); } } else press();
    /* The card has gone, and its plan is made again: another one stands in its place. */
    if (!card() && chance(.2)) { last = null; again = W.now; if (again < undone + 5 * SEC) W.over = true; W.card('c', { dueDate: day(), planRun: 'run ' + steps }); W.log.push('the plan is made again'); }
    await W.wait(chance(.6) ? some(100, 5 * SEC) : chance(.7) ? some(5 * SEC, 90 * SEC) : some(MIN, 9 * MIN)); if (mine().length > 1) return [W, 'two entries'];
  }
  /* All are there again, and Google is through with what it was asked for. */
  const then = card(); /* without what still waits for a connection */
  rest = true; W.pages.forEach(p => { p.asleep = 0; if (!p.online) p.connect(true); }); await W.wait(25 * MIN); W.pages.forEach(p => p.sync());
  const now = card(), list = mine(), told = W.read().filter(text => KNOWN.test(text)), limit = W.closedAtWork || W.offlineDelete; /* the two limits that README names */
  if (all().length > 1) return [W, list.length > 1 && 'two entries of two cards'];
  if (list.length > 1) return [W, 'two entries at the end'];
  if (W.over) return [W]; /* Undo has brought the old card back over the one that the plan has made anew within those seconds */
  if (W.entries().length > (now ? list.length : 0) && !told.length && !limit) return [W, 'an entry of a card that has gone, and nobody was told'];
  if (!now || again && W.offlineDelete) return [W]; /* a deletion without a connection arrives when it can, and takes the card that is there then */
  if (list.length && list[0].day !== now.dueDate && W.movedTo === now.dueDate && !limit && !told.some(text => MOVED.test(text))) return [W, 'on the old day, and nobody was told'];
  /* The last thing was a press of the calendar button, and nobody has read of anything that went wrong since: then it is as the card says. */
  const same = (e, card) => e && e.day === card.dueDate && e.title === card.topic && e.place === (card.mdLocation || '');
  if (last && last.run === now.planRun && last.at > late && !W.told.slice(last.told).some(t => KNOWN.test(t.text)) && (list.length !== 1 || ![then, now, last.saw].some(card => card && same(list[0], card)))) /* saw: somebody else has changed it in that very moment */ return [W, 'the last press has not come into the calendar, and nobody was told'];
  /* Whatever has happened: one press puts it right, and a second one when the app asks for it. */
  const P = W.pages.find(p => p.who === 'boss') || W.page('boss'); for (let i = 2; i--;) { P.press(on(P)); await W.wait(9 * MIN); P.sync(); }
  const end = mine(), by = card(); return [W, end.length !== 1 ? end.length + ' entries after the last press' : !same(end[0], by) ? 'not as the card says after the last press' : (by.gcalEventId !== end[0].id || by.gcalOwner !== end[0].who || by.calendarAskedAt) && 'the card does not know its entry'];
}
for (const [kind, what] of [['calm', 'nothing gets lost'], ['lossy', 'Google is slow, refuses, or its answers get lost'], ['rough', 'connections break as well, computers sleep, and the app is closed in between']]) test('three hundred courses in which ' + what, async () => {
  for (let seed = 1; seed <= 300; seed++) { const [W, wrong] = await course(seed, kind); assert.ok(!wrong, kind + ' ' + seed + ': ' + wrong + '\n' + W.log.join('\n')); }
});
