/* A small world with a clock of its own, for the calendar part of index.html: computers that run the app's own code (the whole
   calendar script of the page, deleteTask, deleteWithUndo and carryCard), one database, and the calendars of Boss and O with the
   real script of google-apps-script/marcom-calendar-sync.gs behind them. Everything takes its time, as it does outside: an answer
   may be late or lost, a connection may break, a page may sleep or be closed. One number (seed) always gives the same course. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export const SEC = 1000, MIN = 60 * SEC, DAY = 1440 * MIN;
export const START = Date.parse('2026-12-29T03:00:00Z'); /* ten o'clock at the school */
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8'), html = read('index.html');
const between = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a + 1); assert.ok(a >= 0 && b > a, from); return html.slice(a, b); };
const APP = [between('function deleteWithUndo(', '// TASK MODAL'), between('function carryCard(', 'function saveTask(){'), between('function hasSheetLink(', 'function duplicateTask('),
  between('<script id="gcs-script">', '</script>').replace(/^<script[^>]*>/, ''), between('  window.calOfferForTask=function(who,id,task,opts){', '  window.taskCalendarPayload='), read('assets/once.js')].map(code => new vm.Script(code));
const dayText = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const fail = code => Object.assign(new Error(code), { code });

/* ---- Google: the script is the real one, and only the calendar is played. shelf: the entries it works on right now, mint: the
   next id. breaks: it fails right after it has made an entry. ---- */
let shelf, mint, breaks = false, clock = () => Date.now();
const clockOf = now => class extends Date { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
const entry = e => ({ getId: () => e.id, getDescription: () => e.note, setTitle: title => { e.title = title; }, setLocation: place => { e.place = place; }, deleteEvent: () => shelf.delete(e.id),
  setAllDayDate: d => Object.assign(e, { day: dayText(d), from: '', to: '' }), setTime: (a, b) => Object.assign(e, { day: dayText(a), from: a.toTimeString().slice(0, 5), to: b.toTimeString().slice(0, 5) }) });
const add = (title, d, more) => { const e = { id: mint(), title, day: dayText(d), from: '', to: '', note: more.description, place: more.location }; shelf.set(e.id, e); return entry(e); };
const calendar = { getName() { if (breaks) throw new Error('Service error: Calendar'); return 'Marcom'; }, getEventById: id => shelf.has(id) ? entry(shelf.get(id)) : null, createAllDayEvent: add,
  createEvent(title, a, b, more) { const e = add(title, a, more); e.setTime(a, b); return e; },
  getEvents: (from, to) => [...shelf.values()].filter(e => { const at = new Date(e.day + 'T' + (e.from || '00:00') + ':00'); return at >= from && at <= to; }).map(entry) };
const script = vm.createContext({ Date: clockOf(() => clock()), CalendarApp: { getDefaultCalendar: () => calendar, getCalendarById: () => calendar }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) } });
vm.runInContext(read('google-apps-script/marcom-calendar-sync.gs'), script);

const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function world(seed = 1) {
  const roll = random(seed), timers = [], plans = {};
  let count = 0, entries = 0;
  const W = { now: START, db: new Map(), calendars: { boss: new Map(), o: new Map() }, /* null: not connected */ pages: [], told: [], sent: [], kept: [], /* what is sent although the page is being closed */ log: [],
    roll, chance: p => roll() < p, some: (a, b) => a + roll() * (b - a), pick: list => list[Math.floor(roll() * list.length)] };
  const log = (...words) => W.log.push([new Date(W.now).toISOString().slice(11, 23), ...words].join(' '));
  const at = (ms, fn) => { const one = { at: W.now + ms, n: ++count, fn }; timers.push(one); return one; };
  /* Time goes by: what is due happens in its order, and each thing is through before the next one begins. */
  W.wait = async ms => {
    for (const end = W.now + ms; ;) {
      await new Promise(go => setImmediate(go));
      const next = timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0];
      if (!next) { W.now = end; return W; }
      timers.splice(timers.indexOf(next), 1); W.now = Math.max(W.now, next.at); next.fn();
    }
  };

  /* What Google does with the next requests of this kind. run: so long the script takes; back: so long its answer takes; lose: the
     answer gets lost; lostAt: the page has no answer by then, while the script goes on; never: the request does not arrive;
     refuse: this is answered instead; breaks: the script makes the entry, and then it fails. */
  W.google = (action, ...next) => { (plans[action] ||= []).push(...next); return W; };
  W.treat = m => (plans[m.action] || []).shift() || {};
  /* What somebody presses in a dialog: true, false, or nothing yet. */
  W.answer = () => undefined;
  const post = (who, m, plan) => { breaks = !!plan.breaks; shelf = W.calendars[who]; mint = () => 'g' + ++entries; clock = () => W.now; return JSON.parse(script.doPost({ postData: { contents: JSON.stringify({ ...m, secret: 'change-me-please' }) } }).text); };
  /* An entry that was there before, or that somebody has written by hand. mark: the card it belongs to. */
  W.write = (who, id, day, mark, more) => { W.calendars[who].set(id, { id, day, title: 'By hand', place: 'Hall', from: '', to: '', note: mark ? '[MARCOM-TASK:' + mark + ']' : '', ...more }); return W; };
  /* What stands in the calendars for a card, for each run of its plan or for this mark only. */
  W.entries = (card = 'c', only) => Object.entries(W.calendars).flatMap(([who, list]) => [...(list || new Map()).values()].filter(e => new RegExp('\\[MARCOM-TASK:' + card + (only ? '' : '(-[^\\]]*)?') + '\\]').test(e.note)).map(e => ({ who, id: e.id, day: e.day, title: e.title, place: e.place })));

  /* ---- The database. A page sees its own change at once, and the others a little later. ---- */
  const revisions = new Map(), put = (id, data) => { if (data) W.db.set(id, data); else W.db.delete(id); revisions.set(id, ++count); };
  W.card = (id, data) => { put(id, { topic: 'Poster', dueDate: '2027-02-10', assignees: ['boss', 'o'], owner: 'boss', createdBy: 'boss@example.test', ...data }); W.pages.forEach(p => p.sync()); return W; };
  W.rules = () => true; /* (id, how, data): may this be written? */
  const commit = (id, how, data) => {
    const old = W.db.get(id);
    if (!W.rules(id, how, data || {}) || (how === 'update' && !old)) throw fail('permission-denied');
    put(id, how === 'delete' ? null : how === 'set' ? { ...data } : { ...old, ...data });
    W.pages.forEach(p => p.hear(id));
  };

  /* ---- A computer: who sits there. ---- */
  W.page = who => {
    const P = { who, name: who + (W.pages.filter(p => p.who === who).length + 1), online: true, asked: true, slow: 0, late: 0, asleep: 0, busy: 0, closed: false, spent: false /* the database refuses every question: its allowance for the day is used up */ }, view = new Map(), pale = new Set();
    let pending = [], undo = null; const on = {}, hear = (type, fn) => { (on[type] ||= []).push(fn); }, happens = type => (on[type] || []).forEach(fn => fn({ type }));
    W.pages.push(P);
    /* What reaches a page: nothing when it is closed, and all of it later when it sleeps. */
    const reach = fn => { if (P.closed) return; if (P.asleep > W.now) return at(P.asleep - W.now, () => reach(fn)); fn(); };
    const work = promise => { P.busy++; const over = () => at(5, () => { P.busy--; }); promise.then(over, over); return promise; };
    const see = id => {
      let data = W.db.get(id);
      for (const w of pending) if (w.id === id) data = w.how === 'delete' ? undefined : w.how === 'set' ? { ...w.data } : data && { ...data, ...w.data };
      if (JSON.stringify(data) !== JSON.stringify(view.get(id))) pale.delete(id); /* it is drawn anew */
      if (data) view.set(id, data); else view.delete(id);
    };
    const there = () => P.online && P.asked; /* asked: the database answers this page */
    /* late: so long it takes until this page hears of what others have done. */
    P.hear = id => at(P.late || W.some(20, 200), () => { if (there()) reach(() => see(id)); });
    P.sync = () => { for (const id of new Set([...W.db.keys(), ...view.keys()])) see(id); };
    const push = w => {
      if (w.sent || !there() || P.closed) return;
      w.sent = true;
      at(P.slow || W.some(20, 200), () => { /* slow: how long what is written here takes to the database */
        if (!there() || P.closed) { w.sent = false; return; }
        let bad = null; try { commit(w.id, w.how, w.data); } catch (e) { bad = e; }
        pending = pending.filter(x => x !== w);
        at(W.some(10, 100), () => reach(() => { see(w.id); if (bad) w.no(bad); else w.yes(); }));
      });
    };
    /* A plain write is seen here at once, and waits for the connection. */
    const write = (id, how, data) => new Promise((yes, no) => { assert.ok(!Object.values(data || {}).includes(undefined), 'the database takes no undefined'); const w = { id, how, data: data && { ...data }, yes, no }; pending.push(w); see(id); push(w); });
    const shot = data => ({ exists: !!data, data: () => data && { ...data } });
    const doc = (id = 'new' + ++count) => ({ id, path: 'event_tasks/' + id, update: data => write(id, 'update', data), set: data => write(id, 'set', data), delete: () => work(write(id, 'delete')),
      /* Without a connection a card that is listened to is still answered, out of what this page knows, unless the server itself is asked; any other one is not. */
      get: how => work(new Promise((yes, no) => at(W.some(20, 300), () => reach(() => { if (P.spent) return no(fail('resource-exhausted')); if (there()) see(id); else if (!view.has(id) || how && how.source === 'server') return no(fail('unavailable')); yes(shot(view.get(id))); })))) });
    /* All cards of which this is true, as the server has them. */
    const where = (name, is, value) => ({ get: () => work(new Promise((yes, no) => at(W.some(20, 300), () => reach(() => { assert.equal(is, '=='); if (P.spent || !there()) return no(fail('unavailable')); yes({ docs: [...W.db].filter(([, data]) => data[name] === value).map(([id, data]) => ({ id, ...shot(data) })) }); })))) });
    /* A transaction reads the server only, comes again when somebody else was quicker, and gives up without a connection after a while. */
    const runTransaction = fn => work(new Promise((yes, no) => {
      let tries = 0;
      const wait = (ms, next) => at(ms, () => reach(next)), none = () => no(fail('unavailable'));
      (function turn() {
        if (!there()) return wait(W.some(500, 4000), none);
        if (P.spent) return wait(W.some(20, 200), () => no(fail('resource-exhausted')));
        const seen = new Map(), out = [];
        Promise.resolve(fn({ get: ref => new Promise(ok => wait(W.some(20, 200), () => { seen.set(ref.id, revisions.get(ref.id)); ok(shot(W.db.get(ref.id))); })),
          update: (ref, data) => out.push([ref.id, 'update', data]), set: (ref, data) => out.push([ref.id, 'set', data]), delete: ref => out.push([ref.id, 'delete']) })).then(result => wait(P.slow || W.some(20, 200), () => {
          if (!there()) return wait(2 * SEC, none);
          if ([...seen].some(([id, revision]) => revisions.get(id) !== revision)) return ++tries < 5 ? turn() : no(fail('aborted'));
          try { out.forEach(w => commit(...w)); } catch (e) { return wait(W.some(10, 100), () => no(e)); }
          if (W.treat({ action: 'commit' }).lose) return wait(3 * SEC, turn); /* it was written, and only the answer was lost: then the same is asked again */
          wait(W.some(10, 100), () => { if (!there()) return none(); out.forEach(([id]) => { if (W.chance(.7)) see(id); }); yes(result); });
        }), no);
      })();
    }));
    const settings = w => ({ doc: () => ({ onSnapshot(fn) { fn({ exists: !!W.calendars[w], data: () => ({ url: w, secret: 's' }) }); return () => {}; } }) });
    const db = { runTransaction, collection: list => /_settings$/.test(list) ? settings(list.replace('_settings', '')) : { id: list, doc, where } }, ref = db.collection('event_tasks');
    const send = (whose, body) => new Promise((yes, no) => {
      const m = JSON.parse(body), plan = W.treat(m); let given = false; if (P.closed && (plan.refuse || plan.never)) W.closedAtWork = true; /* nobody is there any more to hear of it */
      const lost = () => { if (!given) { given = true; reach(() => { log(P.name, 'has no answer to', m.action); no(new Error('Failed to fetch')); }); } };
      if (!P.online) return at(1, lost);
      W.sent.push([P.name, whose, m]); log(P.name, 'asks', whose, m.action, m.eventId || '', m.date || '', plan.never ? '(does not arrive)' : '');
      if (plan.lostAt !== undefined) at(plan.lostAt, lost);
      if (plan.never) return plan.lostAt === undefined && at(2 * SEC, lost);
      at(plan.run ?? W.some(300, 2500), () => {
        const res = plan.refuse ? { ok: false, error: plan.refuse } : post(whose, m, plan); log('Google', whose, m.action, JSON.stringify(res));
        at(plan.back ?? W.some(50, 400), () => { if (plan.lose || !P.online) return lost(); if (given) return; given = true; reach(() => yes({ json: async () => res })); });
      });
    });
    const tell = (kind, text) => { log(P.name, 'reads', kind + ':', text.slice(0, 160)); W.told.push({ page: P.name, at: W.now, text }); };
    const box = vm.createContext({ Date: clockOf(() => W.now), console: { error() {} }, MEMBER_ORDER: ['boss', 'dew', 'o', 'junior'], memberName: w => w, escHtml: x => x, __cur: { role: who === 'boss' ? 'admin' : 'member', workspace: who === 'boss' ? '' : who }, meEmail: () => who + '@example.test',
      navigator: { get onLine() { return P.online; } }, document: { hidden: false, readyState: 'complete', getElementById: () => null, querySelector: () => null, addEventListener: hear,
        querySelectorAll: which => [{ classList: { toggle: (name, on) => { pale[on ? 'add' : 'delete'](/"(.*)"/.exec(which)[1]); } } }] /* a card that is being deleted is pale, and nobody can press it */ }, addEventListener: hear, setTimeout(fn, ms = 0, ...a) { if (ms < SEC) work(new Promise(over => at(ms, over))); return at(ms, () => reach(() => fn(...a))); }, /* the longer ones are those of a note and of Undo */ clearTimeout(one) { if (timers.includes(one)) timers.splice(timers.indexOf(one), 1); }, whenAuthed: fn => fn(), openSettings() {},
      db, firebase: { firestore: () => db }, fetch(url, options) { if (options.keepalive) W.kept.push(JSON.parse(options.body).action); return work(send(url, options.body)); }, taskRef: () => ref, refOf: () => ref, eventTasksRef: ref, isEventTask: () => true, ownTasksOf: () => [], taskAssignees: t => t.assignees, cardOn: (w, id) => P.card(id), stampEdit: () => ({ lastEditedBy: who + '@example.test' }),
      dbSaveFailed: (e, what) => tell('refused', 'Could not save ' + what + ': ' + e.code), taskCalendarPayload: t => ({ title: t.topic, date: t.dueDate || '', startTime: t.mdStart || '', endTime: t.mdEnd || '', location: t.mdLocation || '', notes: t.description || '' }),
      uiToast(text, options) { tell('note', text); P.offers = options && options.action ? options : null; if (options && options.undo) { undo = { until: W.now + 5 * SEC, go: options.undo }; P.offered = W.now; } }, uiConfirm(question) { if (question.okLabel === 'Delete') return Promise.resolve(true); tell('dialog', question.title + ': ' + question.message); const yes = W.answer(question); return yes === undefined ? new Promise(() => {}) : Promise.resolve(yes); } });
    box.window = box; Object.defineProperty(box, 'eventTasks', { get: () => [...view.keys()].map(P.card) });
    P.card = id => view.has(id) ? { id, __src: 'event', ...view.get(id) } : null; P.pale = id => pale.has(id);
    APP.forEach(code => code.runInContext(box));
    const does = (what, id) => { const card = P.card(id), no = !card ? 'has no card to ' : pale.has(id) && !/event/.test(what) ? 'cannot press a pale card to ' : ''; log(P.name, no + what, id); return no ? null : card; };
    Object.assign(P, { box, ref,
      /* The calendar button of a card, on whose board; "Save and add to calendar"; Delete, and its Undo as long as it is offered. */
      press(id = 'c', board = who) { const card = does('presses the calendar button', id); if (card) box.gcsPut(board, id, card); return P; },
      save(change, id = 'c', board = who) { const card = does('saves ' + JSON.stringify(change), id); W.movedTo = null; if (card) ref.doc(id).update(change).then(() => box.gcsPut(board, id, P.card(id) || { ...card, ...change }), () => tell('refused', 'Could not save the task')); return P; }, /* the card has gone */
      edit(change, id = 'c') { W.movedTo = null; if (does('edits ' + JSON.stringify(change), id)) ref.doc(id).update(change).catch(() => {}); return P; },
      remove(id = 'c', board = who) { if (does('deletes', id)) { if (!P.online) W.offlineDelete = true; P.removed = W.now; box.deleteTask(board, id); } return P; },
      undo() { if (!undo || undo.until < W.now) return false; log(P.name, 'takes that back'); undo.go(); undo = null; return true; },
      /* The event moves, and with it this card, unless it is due then already: in one go, as in assets/event-cards.js, and then its
         entry goes along. */
      move(day, id = 'c') {
        let before = null;
        if (does('moves the event to ' + day, id)) box.MarcomOnce.save(turn => turn.get(ref.doc(id)).then(now => { before = now.exists && now.data().dueDate !== day ? { __src: 'event', ...now.data() } : null; if (before) turn.update(ref.doc(id), { dueDate: day }); }))
          .then(() => { if (before) { W.movedTo = day; box.gcsMoveMany([{ who, id, ref, before, after: { ...before, dueDate: day } }]); } }, () => {});
        return P;
      },
      /* The card goes to another list, where it gets another id (W.carried). */
      carry(id = 'c') { if (does('moves to another list', id)) box.carryCard(ref, ref, id, card => card).then(gone => { W.carried = gone.id; }, () => {}); return P; },
      connect(on) { if (!on && pale.size) W.offlineDelete = true; P.online = on; log(P.name, on ? 'is connected' : 'HAS NO CONNECTION'); if (on) { pending.forEach(push); P.sync(); } return P; },
      /* Only the database does not answer this page. */
      database(on) { P.asked = on; if (on) { pending.forEach(push); P.sync(); } return P; },
      /* Another app or another tab lies over it, and it comes back. */
      hide() { log(P.name, 'is out of sight'); box.document.hidden = true; happens('visibilitychange'); return P; },
      show() { box.document.hidden = false; happens('visibilitychange'); return P; },
      sleep(ms) { P.asleep = W.now + ms; log(P.name, 'sleeps until', new Date(P.asleep).toISOString().slice(11, 19)); return P; },
      close() { happens('pagehide'); if (P.busy || pending.length || !P.online && Math.max(P.removed || 0, P.offered || 0) > W.now - 7 * SEC) W.closedAtWork = true; P.closed = true; W.pages.splice(W.pages.indexOf(P), 1); log(P.name, 'is closed'); return P; } });
    P.sync();
    return P;
  };
  /* What somebody has read, the latest last. */
  W.read = page => W.told.filter(t => !page || t.page === page.name).map(t => t.text);
  return W;
}
