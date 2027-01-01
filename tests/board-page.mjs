/* The boards of Boss and the team with the app's own code, out of index.html: status, tick, drop, card, search,
   drawing and the task form, with the scripts of the tools (once.js, work-days.js, waiting.js, checklist.js, event-plan.js,
   event-cards.js, ready-lists.js, approval.js, projects.js), on a small page (mini-dom.mjs). The clock and the database
   belong to the test. Today is Thursday 17 December 2026, ten o'clock. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { earlierNames } from './earlier-names.mjs';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
export const html = read('index.html'), css = read('assets/workspace-ui.css');
export const between = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, 'missing between ' + from + ' and ' + to);
  return html.slice(a, b);
};
export const plain = value => JSON.parse(JSON.stringify(value));
export const people = ['boss', 'dew', 'o', 'junior'], names = { boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' };
/* Stricter than the app: here a person whom nobody knows is a mistake in the code. */
export const nameOf = w => { assert.ok(names[w], 'memberName was asked for ' + w); return names[w]; };
const code = [between('const MONTHS=', 'function getPayday('), between('// DATES', '// FILTERS'), between('const SC={', 'function moveSelectHTML('), between('function escHtml(', '\n'), between('/* A name in a text that is drawn only once', 'function tabLabel(w)'), between('function safeUrl(', '\n}') + '\n}',
  between('function taskAssignees(t){', '/* Own tasks plus shared cards'), between('function taskRef(', '/* Identity for change'), between('function myBoardKey(', 'function refOf('),
  between('function dbErrIsPerm(', '// SALARY'), between('function editable(', '/* An empty list'), between('function taskDoneFields(', '/* One event label wherever'), between('function evLabelHTML(', '/* The board is rebuilt'),
  between('var __boardArgs=', 'function isUrl('), between('function oCardExtra(', 'function dewCardExtra('), between('function dewCardExtra(', '\n}') + '\n}',
  between('function openAdd(', 'function styleModal('), between('function setTaskType(', 'function calcWatermarkDate('), between('function closeModal(){', '/* Is this card in the Google Sheet?'), between('function duplicateTask(', '// TASK RENDERING')];
/* What the form also calls and what is not looked at here. */
const quiet = ['t24Set', 'evtFill', 'renderModalLinks', 'styleModal', 'populateEventSelect', 'taskForFill', 'tintDialog', 'autoGrowDesc', 'tfSync', 'syncModalDelete', 'resetRoleDetails', 'setTaskCategory', 'designEventName', 'syncErr'];

/* The Templates page, the app's own questions and the people of a shared card, for the tests that need them
   (templates: true). */
const templateCode = () => between("var __uiLastFocus=null", '/* Step 61: on iPhone') + between('(function(){\n  if(window.__sopInit)return;', '</script>')
  + '(function(){' + between('  if(window.__evtInit)return;', '  /* ---------- Overview: the shared Event Board') + '})();';
const CLOSED = 'dept_settings/closed_days';

/* open: whose tab is open; role: who has signed in; closed: the closed days the database holds (null: none saved);
   docs: its other single documents, as 'collection/name'; phone: a finger instead of a mouse. */
export function boardPage({ open = 'boss', role = 'admin', closed = null, docs: given = {}, templates = false, now = '2026-12-17T10:00:00', phone = false } = {}) {
  const clock = { now }, timers = [], heard = [], h = {}, own = Object.fromEntries(people.map(w => [w, []]));
  const docs = { [CLOSED]: closed && { days: closed }, 'sop_templates/lists': null, 'sop_templates/main': null, ...given }, told = {};
  class Clock extends Date { constructor(...given) { super(...(given.length ? given : [clock.now])); } static now() { return new Clock().getTime(); } }
  let at = 0, next = 0;
  /* Every tab has its places; a page that is put away has none, and neither has what is in a folded shelf. */
  const dom = miniDom({ layout: el => el.closest('.away') || el.closest('.kb-col-folded .kb-col-body') ? null : { left: 0, top: 0, width: 180, height: 120 } }), { document, Element } = dom;
  Object.assign(Element.prototype, {
    addEventListener(type, fn) { (this.heard ||= []).push([type, fn]); },
    dispatchEvent(event) { event.target ||= this; for (let el = this; el; el = event.bubbles && el.parentNode) { if (el.getAttribute) h.run(el, 'on' + event.type, event); (el.heard || []).filter(([type]) => type === event.type).forEach(([, fn]) => fn.call(el, event)); } },
    scrollIntoView() { h.seen.push(this.className); }, setSelectionRange(from, to) { this.selectionStart = from; this.selectionEnd = to; } });
  Object.defineProperty(Element.prototype, 'form', { get() { return this.closest('form'); } });
  /* A menu has the value of the line that is chosen in it, and none when no line has that value; with new lines it forgets
     what was chosen. What stands in the page is a field's to begin with. */
  const valueOf = option => option ? option.getAttribute('value') ?? option.textContent : '';
  Object.defineProperty(Element.prototype, 'value', {
    get() { return this.localName === 'select' ? valueOf(this.options[this.selectedIndex]) : this.localName === 'option' ? valueOf(this) : this.now ?? (this.localName === 'textarea' ? this.textContent : this.getAttribute('value') ?? undefined); },
    set(value) { if (this.localName === 'select') this.selectedIndex = this.options.findIndex(option => valueOf(option) === String(value)); else if (this.localName === 'option') this.setAttribute('value', value); else this.now = value; } });
  const inner = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  Object.defineProperty(Element.prototype, 'innerHTML', { get: inner.get, set(text) { inner.set.call(this, text); if (this.localName === 'select') this.selectedIndex = undefined; } });
  Object.defineProperty(Element.prototype, 'checked', { get() { return this.ticked ?? this.hasAttribute('checked'); }, set(value) { this.ticked = value; } });
  Object.assign(document, { addEventListener: (type, fn, capture) => heard.push([type, fn, capture]), removeEventListener(type, fn) { const i = heard.findIndex(([t, f]) => t === type && f === fn); if (i >= 0) heard.splice(i, 1); } });
  document.body.innerHTML = people.map(w => '<div class="tab-panel' + (w === open ? ' active' : '') + '" id="panel-' + w + '"><div id="' + w + '-list"></div>' + (templates && /boss|junior/.test(w) ? '<div id="' + w + '-sub-sop"></div>' : '') + '</div>').join('')
    + between('<div class="modal-overlay" id="modal"', '<!-- LINK MODAL -->') + between('<div class="modal-overlay" id="remind-modal"', '<!-- LIEU MODAL -->')
    + '<div id="settings-modal"><div class="modal-body"><div id="lunch-cfg"></div><div id="users-panel"></div></div></div>';
  /* The database: what is written is put down, and reaches the lists when the test says so (answer). */
  const ref = list => ({ list, add: data => { const id = 'new' + ++next; return h.write([list, id, data, 'add']).then(() => ({ id })); }, doc: (id = 'new' + ++next) => ({ id, get: () => h.there(list, id), delete: () => h.write([list, id, null, 'delete']),
    update: change => h.write([list, id, change]), set: (data, how) => h.write([list, id, data, how && how.merge ? 'merge' : 'set']), onSnapshot(fn) { (told[list + '/' + id] ||= []).push(fn); tell(list + '/' + id, [fn]); } }) });
  const tell = (path, who = told[path] || []) => who.forEach(fn => fn({ exists: !!docs[path], data: () => structuredClone(docs[path]) }));
  /* What one change makes of a card or a document: a.b.c changes that part only, and what is deleted there is gone. */
  const part = (thing, name, value) => {
    const parts = name.split('.'), last = parts.pop(), at = parts.reduce((into, key) => into[key] = { ...into[key] }, thing);
    if (value === null && parts.length) delete at[last];
    else if (value && value.puts) at[last] = [...new Set([...at[last] || [], ...value.puts])];
    else if (value && value.takes) at[last] = (at[last] || []).filter(x => !value.takes.includes(x));
    else at[last] = value;
  };
  const deep = (into, more) => { for (const [name, value] of Object.entries(more)) into[name] = value && typeof value === 'object' && !Array.isArray(value) ? deep({ ...into[name] }, value) : value; return into; };
  const c = vm.createContext({ document, Date: Clock, console: { error(...e) { h.errors.push(e.join(' ')); } }, innerWidth: 1200, innerHeight: 800, performance: { now: () => at },
    Event: class { constructor(type, more) { Object.assign(this, { type }, more); } }, localStorage: { getItem: key => h.saved[key] ?? null, setItem(key, value) { h.saved[key] = value; }, removeItem(key) { delete h.saved[key]; } }, navigator: {}, legacyCopy: () => false, requestAnimationFrame: fn => c.setTimeout(fn, 16),
    matchMedia: query => ({ matches: phone && /coarse/.test(query) }), addEventListener: (type, fn, capture) => heard.push([type, fn, capture]), motionBehavior: () => 'auto',
    setTimeout(fn, ms, ...a) { timers.push({ fn: () => fn(...a), at: at + ms, id: ++next }); return next; }, clearTimeout(id) { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); },
    __cur: { role: role === 'admin' ? 'admin' : 'member', workspace: role === 'admin' ? '' : role, email: role + '@example.test' }, MEMBER_ORDER: people, eventTasks: [], eventTasksRef: ref('event_tasks'),
    /* What is written in a transaction goes out at its end, all of it or none: h.refuse refuses all that is written,
       h.refused(id, data) one of the writes of a transaction. */
    db: { collection: ref, async runTransaction(fn) {
      const out = [], result = await fn({ get: doc => doc.get(), update: (doc, change) => { out.push([doc, change, () => doc.update(change)]); }, set: (doc, data, how) => { out.push([doc, data, () => doc.set(data, how)]); }, delete: doc => { out.push([doc, null, () => doc.delete()]); } });
      if (h.refused && out.some(([doc, data]) => h.refused(doc.id, data))) throw Object.assign(new Error('no'), { code: 'permission-denied' });
      for (const [, , go] of out) await go();
      return result;
    } }, firebase: { firestore: { FieldValue: { delete: () => null, serverTimestamp: () => 'now', arrayUnion: (...puts) => ({ puts }), arrayRemove: (...takes) => ({ takes }) } } }, modalState: { who: 'boss', editId: null }, modalLinks: [],
    ownTasksOf: w => own[w], refOf: w => ref(w + '_tasks'), eventsOf: () => h.events, memberName: nameOf, evOkClr: () => false, stampEdit: () => ({}), meEmail: () => role + '@example.test', moveSelectHTML: () => '',
    dueSortValue: t => t.dueDate || '9', showTask() {}, uiToast(text, options) { h.toasts.push({ text, ...options }); },
    listen(list, query, keep, draw) { query.onSnapshot(doc => { keep(doc); draw(); }); }, whenAuthed: fn => fn(), openSettings() { h.settings = true; },
    evRedrawCards(w) { h.draw(w); }, MarcomDialogs: { markDirty() { h.dirty++; }, clearDirty() { h.dirty = 0; }, enter(box, el) { el.focus(); }, requestClose(id, title, close) { if (h.dirty) h.asked.push(title); else close(); } }, ...Object.fromEntries(quiet.map(name => [name, () => {}])) });
  c.window = c;
  Object.assign(h, { c, dom, document, clock, own, events: [], errors: [], toasts: [], writes: [], seen: [], saved: {}, asked: [], docs, dirty: 0, refuse: false,
    write(change) { if (h.refuse) return Promise.reject(Object.assign(new Error('no'), { code: h.refuse })); h.writes.push(plain(change)); return Promise.resolve(); },
    put(who, id, status, more) { own[who].push({ id, topic: 'Task ' + id, status, ...more }); return h; },
    share(id, status, assignees, more) { c.eventTasks.push({ __src: 'event', id, topic: 'Shared ' + id, status, assignees, ...more }); return h; },
    /* What the database holds of a card. ahead: what somebody else has saved and this page has not heard yet; null:
       the card is gone. */
    ahead: {}, there(list, id) {
      const path = list + '/' + id;
      if (path in docs) return Promise.resolve({ exists: !!docs[path], data: () => structuredClone(docs[path]) });
      const card = h.ahead[id] !== null && (list === 'event_tasks' ? c.eventTasks : own[list.replace('_tasks', '')] || []).find(t => t.id === id);
      const { id: key, __src, ...data } = structuredClone({ ...card, ...h.ahead[id] });
      return Promise.resolve({ exists: !!card, data: () => data });
    },
    find: id => [...people.flatMap(w => own[w]), ...c.eventTasks].find(t => t.id === id),
    draw(who) { for (const w of who ? [who] : people) { c.__boardArgs[w + '-list'] = { tasks: c.tasksOf(w).map(t => ({ ...t })), who: w, emptyId: '', filter: 'all' }; c.drawBoard(w + '-list'); } return h; },
    /* The database tells everybody of the changes. */
    answer() { for (const [list, id, change, how] of h.writes.splice(0)) if (list + '/' + id in docs) h.doc(list + '/' + id, change, how); else h.change(id, change); return h.draw(); },
    change(id, change) { const card = h.find(id); for (const [name, value] of Object.entries(card && change || {})) part(card, name, value); return h; },
    /* how: 'set' puts it in the place of the old one, 'merge' adds to it; without, it is a change of some of its parts. */
    doc(path, change, how = '') {
      if (how === 'set' || !change) docs[path] = change; else if (how === 'merge') docs[path] = deep({ ...docs[path] }, change);
      else { docs[path] = { ...docs[path] }; for (const [name, value] of Object.entries(change)) part(docs[path], name, value); }
      tell(path); return h;
    },
    closed: days => h.doc(CLOSED, days && { days }, 'set'),
    card(id, who = open) { const found = document.getElementById(who + '-list').querySelectorAll('.task-card').filter(card => card.dataset.id === id); assert.equal(found.length, 1, id + ' stands there once'); return found[0]; },
    column: (id, who) => h.card(id, who).closest('.kb-col').dataset.status,
    text: el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null,
    /* What an element does when it is pressed; first the page hears of the press, as in a browser. */
    press(el) {
      const event = { type: 'click', target: el, preventDefault() {}, stopPropagation() { event.stopped = true; } };
      heard.filter(([type, , capture]) => type === 'click' && capture).forEach(([, fn]) => fn(event));
      for (let at = el; at && at.getAttribute && !event.stopped; at = at.parentNode) { h.run(at, 'onclick', event); if (typeof at.onclick === 'function') at.onclick(event); }
      return h.wait(0);
    },
    run(el, name, event = { preventDefault() {}, stopPropagation() {} }) { const does = el.getAttribute(name); if (does) vm.runInContext('(function(event){' + does + '})', c).call(el, event); return h; },
    type(field, value) { document.byMouse = true; field.focus(); field.value = value; field.setSelectionRange(value.length, value.length); field.dispatchEvent(new c.Event('input', { bubbles: true })); return h; },
    field: id => document.getElementById(id),
    /* What is saved in one go the next time arrives, and only the answer of the database gets lost: then it asks for the same once
       more. take: how the test puts down what has arrived. */
    lose(take = h.answer) { const { db } = c, run = db.runTransaction; db.runTransaction = async fn => { db.runTransaction = run; await run(fn); take(h); return run(fn); }; return h; },
    /* Who listens to something the page says to itself. */
    hear: type => heard.filter(([t]) => t === type).map(([, fn]) => fn),
    pick(id, value) { const el = h.field(id); el.value = value; el.dispatchEvent(new c.Event('change', { bubbles: true })); return h; },
    drop(who, id, status) { c._taskDrag = { who, id }; c.taskColDrop({ preventDefault() {}, currentTarget: null }, who, status); c._taskDrag = { who: null, id: null }; return h; },
    wait(ms) { for (const to = at + ms; ;) { const due = timers.filter(t => t.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!due) { at = to; return h; } timers.splice(timers.indexOf(due), 1); at = Math.max(at, due.at); due.fn(); } },
    settle: () => new Promise(done => setImmediate(done)) });
  document.querySelectorAll('#modal input,#modal textarea,#modal select').forEach(el => { el.value = ''; el.checked = false; });
  vm.runInContext(loading + earlierNames + read('assets/ui-render.js') + code.join('\n') + '\n' + read('assets/once.js') + '\n' + read('assets/work-days.js')
    + '\n' + read('assets/waiting.js') + '\n' + read('assets/checklist.js') + '\n' + read('assets/event-plan.js') + '\n' + read('assets/event-cards.js')
    + '\n' + (templates ? templateCode() : '') + '\n' + read('assets/ready-lists.js') + '\n' + read('assets/approval.js') + '\n' + read('assets/projects.js'), c);
  document.querySelectorAll('[data-called]').forEach(el => { el.textContent = c.memberName(el.dataset.called); }); /* as the app does when it starts */
  document.byMouse = true; /* a press shows no ring; a test with the keyboard takes it back */
  document.body.focus();
  return h;
}
