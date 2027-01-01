/* The app's own code for the events (step 127), out of index.html, on a small page: the Event Hub and the
   event page of each of the four people, and the row of events on the Overview.
   Today is Friday 25 December 2026, half past eleven. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
export const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js'), render = read('assets/ui-render.js');
export const between = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, 'missing between ' + from + ' and ' + to);
  return html.slice(a, b);
};
const line = start => { const at = html.indexOf('\n' + start) + 1; assert.ok(at, start); return html.slice(at, html.indexOf('\n', at + 1) + 1); };
const whole = start => between(start, '\n}') + '\n}\n';
export const people = ['boss', 'dew', 'o', 'junior'];
const code = [line('const MSHORT='), line('const SC={').trimEnd() + between("\n  'pending':{l:'Pending'", '\n};') + '\n};\n', whole('function fmtDate(d){'), whole('function fmtNear(d){'), whole('function fmtDue(d){'),
  line('function daysUntil('), line('function todayStr('), line('function escHtml('), between('/* A name in a text that is drawn only once', 'function tabLabel(w)'), whole('function isSoon('),
  between('var __migCache=', '/* Every write goes through here'), between('function taskAssignees(t){', 'function notesOf('),
  between('function eventsOf(w){', '/* Step 63: a card'), between('function teamEvents(){', 'function sickOf('),
  between('let evTimelineMode=false', 'const EV_TEXT_COLORS'), between('function eventRefById(', 'function createTaskForEvent('),
  '(function(){' + line('  function eOf(w){ if(') + between('  function renderCountdown(){', '  /* ---------- recent activity') + 'window.renderCountdown=renderCountdown;})();',
  read('assets/event-board.js'), between('<script id="evws-script">', '</script>').replace('<script id="evws-script">', '')].join('\n');

/* events: { id, name, day (days from today, null without a date) or date, time, color... };
   own: { person: [task] }, shared: cards of the Event Board; a task's due is in days from today too.
   answers: what each list has said so far (all have answered when it is left out). */
export function eventPage({ events = [], own = {}, shared = [], loaded = true, moving = false, layout, answers } = {}) {
  const clock = { now: '2026-12-25T11:30:00' }, timers = [];
  class Clock extends Date { constructor(...given) { super(...(given.length ? given : [clock.now])); } static now() { return new Clock().getTime(); } }
  const date = n => new Date(Date.UTC(2026, 11, 25 + n)).toISOString().slice(0, 10);
  let id = 0, at = 0, next = 0;
  const event = e => ({ id: 'e' + ++id, name: 'Event ' + id, ...e, date: e.day === null ? '' : e.day === undefined ? e.date || '' : date(e.day) });
  const task = t => ({ id: 't' + ++id, status: 'pending', topic: 'Task ' + id, ...t, dueDate: typeof t.due === 'number' ? date(t.due) : '' });
  const dom = miniDom({ layout }), { document } = dom, said = [], saved = [], asked = [];
  document.body.innerHTML = '<div class="tab-panel" id="panel-overview"><section id="ov-cd-card"><div id="ov-countdown"></div></section></div>'
    + people.map(w => '<div class="tab-panel' + (w === 'boss' ? ' active' : '') + '" id="panel-' + w + '"><div class="evhub"><div class="evhub-body" id="' + w + '-evhub-body"></div></div><div id="' + w + '-sub-events"></div></div>').join('');
  const collection = name => ({ doc: id => ({ update(change) { saved.push([name, id, change]); return Promise.resolve(); }, delete() { saved.push([name, id, 'deleted']); return Promise.resolve(); } }) });
  let h; const c = vm.createContext({ document, Date: Clock, console: { error(...e) { throw Error(e.join(' ')); } }, MEMBER_ORDER: people, schoolEvents: events.map(event), eventsRef: collection('events'), eventsLoaded: loaded,
    bossTasks: [], eventTasks: [], DATA: Object.fromEntries(people.slice(1).map(w => [w, { tasks: [], events: [] }])),
    MORDER: people, tabLabel: w => ({ boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' })[w], isAutoArchived: () => false, performance: { now: () => at }, innerWidth: 1200, innerHeight: 800,
    matchMedia: () => ({ matches: false }), getComputedStyle: el => ({ strokeDashoffset: el.closest('.mh-ring').getAttribute('style') }),
    setTimeout(fn, ms) { timers.push({ fn, at: at + ms, id: ++next }); return next; }, clearTimeout(gone) { const i = timers.findIndex(t => t.id === gone); if (i >= 0) timers.splice(i, 1); },
    setInterval(fn, ms) { if (ms === 500) fn(); return 0; }, clearInterval() {}, KB_STATUS_ORDER: ['pending', 'in-progress', 'waiting', 'on-hold', 'done', 'canceled'], scColors: () => ['#fff', '#000'], BOARD_GLIDE: {},
    boardStatusOf: () => '', tcLingerFrom: () => '', tcMomentGoOn() {}, taskCanonicalWs: t => (t.assignees || [])[0] || '', dueSortValue: t => t.dueDate, boardCardHTML: t => '<div class="task-card" data-id="' + t.id + '">' + t.topic + '</div>',
    ...(answers ? { answers } : {}), motionBehavior: () => 'auto', scrollTo() {}, uiToast() {}, uiConfirm(options) { asked.push(options); return Promise.resolve(true); }, deleteWithUndo: (ref, id) => { saved.push(['events', id, 'deleted']); return Promise.resolve(true); },
    tabsSoon() { h.quiet++; }, openEdit: (...a) => said.push(['task', ...a]), openEventModal: (...a) => said.push(['event', ...a]), ovGoto: (...a) => said.push(['tab', ...a]), safeUrl: x => x, evAllOpen: {} });
  c.window = c;
  vm.runInContext(loading + render + (moving ? motion : '') + code + '\nwindow.tasksOf=function(w){return ownTasksOf(w).concat(eventTasks.filter(function(t){return t.assignees&&t.assignees.indexOf(w)>=0;}));};', c);
  c.renderOverview = () => c.renderCountdown();
  /* Boss's tab is open. Another person's hub and page are drawn when they are looked at, as when their tab opens. */
  const part = name => who => { c.drawStaleEvents(who); return document.getElementById(who + name); }, hub = part('-evhub-body'), page = part('-sub-events');
  h = { c, dom, document, clock, date, said, saved, asked, hub, page, timers, quiet: 0,
    open(who) { c.drawStaleEvents(who); document.querySelectorAll('.tab-panel').forEach(el => el.classList.toggle('active', el.id === 'panel-' + who)); return h; },
    all: (selector, who = 'boss') => hub(who).querySelectorAll(selector).filter(el => !el.closest('.m-leaving')),
    text: el => el.textContent.replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim(),
    events(list) { c.schoolEvents = list.map(event); c.renderAllEvHubs(); return h; },
    /* A change of the tasks by anybody, as the app hears of it. */
    work({ own, shared } = {}) {
      for (const who of Object.keys(own || {})) { const list = own[who].map(task); if (who === 'boss') c.bossTasks = list; else c.DATA[who].tasks = list; }
      if (shared) c.eventTasks = shared.map(t => ({ __src: 'event', ...task(t) }));
      c.drawEventsSoon(); return h.wait(60);
    },
    wait(ms) { for (const to = at + ms; ;) { const due = timers.filter(t => t.at <= to).sort((a, b) => a.at - b.at || a.id - b.id)[0]; if (!due) { at = to; return h; } timers.splice(timers.indexOf(due), 1); at = Math.max(at, due.at); due.fn(); } },
    press(el) { vm.runInContext('(function(event){' + el.getAttribute('onclick') + '})', c).call(el, { stopPropagation() {} }); return h; },
    tile: (id, who = 'boss') => h.all('.ev-chip[data-ev="' + id + '"]', who)[0],
    ring: el => { const ring = el.querySelector('.ev-ring'); return ring ? (ring.querySelector('.ti-check') ? 'all' : h.text(ring)) : ''; },
    /* What each tile says: [date, name, countdown, ring] */
    tiles: (who = 'boss', box = hub(who)) => box.querySelectorAll('.ev-chip').filter(el => !el.closest('.ev-past')).map(el => [...['date', 'name', 'cd'].map(part => h.text(el.querySelector('.ev-chip-' + part))), h.ring(el)]),
    rows: (box = hub('boss')) => box.querySelectorAll('.tl>*').filter(el => !el.matches('.tl-scale')) };
  h.work({ own, shared }); c.renderAllEvHubs(); c.renderCountdown();
  return h;
}
