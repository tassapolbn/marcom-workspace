/* The Overview's own code for the week ahead and the team (step 126), out of index.html, on a small
   page with sample tasks. Today is Friday 25 December 2026, half past eleven. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loading } from './loading.mjs';
import { miniDom } from './mini-dom.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
export const html = read('index.html'), css = read('assets/workspace-ui.css'), motion = read('assets/ui-motion.js');
export const between = (from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a + 1);
  assert.ok(a >= 0 && b > a, 'missing between ' + from + ' and ' + to);
  return html.slice(a, b);
};
const line = start => { const at = html.indexOf('\n' + start) + 1; assert.ok(at, start); return html.slice(at, html.indexOf('\n', at + 1) + 1); };
const code = [line('const MSHORT='), line('const SC={').trimEnd() + between("\n  'pending':{l:'Pending'", '\n};') + '\n};\n', between('function fmtDate(d){', '\n}') + '\n}\n',
  between('function fmtNear(d){', '\n}') + '\n}\n', line('function daysUntil('), line('function todayStr('), line('function escHtml('), between('/* A name in a text that is drawn only once', 'function tabLabel(w)'), between('function myBoardKey(', '\n}') + '\n}\n', between('function whoHTML(', '/* What is finished, as a ring'),
  between('var __migCache=', '/* Every write goes through here'),
  between('  var MEM=(typeof MEMBERS', '  /* ---------- shell ---------- */'),
  between('  /* ---------- availability ---------- */', '  /* ---------- master calendar ---------- */'),
  between('  /* ---------- the week ahead (step 126) ---------- */', '  /* ---------- event countdown ---------- */')].join('\n');
export const people = { boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' };

/* own: {person: [task]}; shared: cards of the Event Board. due: days from today, or a date; done: days since it was finished.
   sick and lieu: {person: [record]}; calendar: {person: what Google Calendar says}; meetings: {person: [meeting]};
   answers: what each list has said so far (all have answered when it is left out); who: who is looking. */
export function overview({ own = {}, shared = [], names = people, sick = {}, lieu = {}, lieuText, calendar = {}, meetings = {}, layout, moving = false, answers, who = { role: 'admin' } } = {}) {
  const clock = { now: '2026-12-25T11:30:00' };
  class Clock extends Date { constructor(...given) { super(...(given.length ? given : [clock.now])); } static now() { return new Clock().getTime(); } }
  const date = n => new Date(Date.UTC(2026, 11, 25 + n)).toISOString().slice(0, 10);
  let id = 0;
  const task = t => ({ id: 't' + ++id, status: 'pending', topic: 'Task ' + id, ...t, dueDate: typeof t.due === 'number' ? date(t.due) : t.due || '',
    ...(t.done === undefined ? {} : { status: 'done', doneAt: new Clock().getTime() - t.done * 86400000 }) });
  const dom = miniDom({ layout }), { document } = dom, opened = [];
  document.body.innerHTML = '<div class="tab-panel active"><div class="ov-first"><section class="ov-card" id="ov-dl-card"><div id="ov-week-sum"></div>'
    + '<div class="ov-week" id="ov-week"><div id="ov-week-days"></div></div><div id="ov-deadlines"></div></section>'
    + '<section class="ov-team" id="ov-team"><span id="team-sum"></span><span id="ov-team-report"></span><span id="ov-team-next"></span><div id="team-list"></div></section></div></div>';
  /* As in a browser: only what is asked for, and nothing has the focus when what had it is gone. */
  const c = vm.createContext({ document, Date: Clock, console, bossTasks: [], DATA: { dew: { tasks: [] }, o: { tasks: [] }, junior: { tasks: [] } }, eventTasks: [],
    memberName: w => { assert.ok(names[w], 'memberName was asked for ' + w); return names[w]; }, tabLabel: w => names[w], isAutoArchived: t => !!t.archived || t.done > 7, evTagHTML: label => '<span class="mb mb-event">' + label + '</span>',
    sickOf: w => sick[w] || [], lieuOf: w => lieu[w] || [], avlState: w => calendar[w] || { cls: '', txt: 'Calendar not connected' }, ...(lieuText ? { LIEU_balanceText: lieuText } : {}), ...(answers ? { answers } : {}), __cur: who,
    gcalData: Object.fromEntries(Object.entries(meetings).map(([w, list]) => [w, { list }])),
    innerWidth: 1200, innerHeight: 800, matchMedia: () => ({ matches: false }), setTimeout() {}, clearTimeout() {},
    getComputedStyle: el => ({ strokeDashoffset: el.closest('.mh-ring').getAttribute('style') }),
    ovGoto: (...a) => opened.push(['tab', ...a]), ovShowTask: (...a) => opened.push(['task', ...a]), evbShowTask: (...a) => opened.push(['board', ...a]), openAdd: (...a) => opened.push(['add', ...a]) });
  c.window = c;
  vm.runInContext(loading + read('assets/ui-render.js') + (moving ? motion : '') + code, c);
  const all = selector => document.body.querySelectorAll(selector).filter(el => !el.closest('.m-leaving'));
  const h = { c, dom, document, clock, date, opened, all,
    one: selector => all(selector)[0] || null,
    text: el => el.textContent.replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim(),
    set(who, tasks) { tasks = tasks.map(task); if (who === 'boss') vm.runInContext('bossTasks=[]', c), c.bossTasks = tasks; else c.DATA[who].tasks = tasks; return h; },
    share(tasks) { c.eventTasks = tasks.map(t => ({ __src: 'event', ...task(t) })); return h; },
    draw() { c.renderWeek(); c.renderTeam(); return h; },
    press(el) { vm.runInContext(el.getAttribute('onclick'), c); return h; },
    day: n => all('.ov-wd')[n],
    /* What each place of the strip says: [name, number, people with their pieces] */
    strip: () => all('.ov-wd').map(el => [el.children[0].textContent, el.children[1].textContent,
      el.querySelectorAll('i').map(i => (i.className.replace('tint-', '') || 'nobody') + ' ' + i.getAttribute('style').slice(4)).join(', ')]),
    open: () => all('.ov-wd').findIndex(el => el.getAttribute('aria-pressed') === 'true'),
    rows: () => all('#ov-deadlines .ov-dl').map(h.text),
    tile: who => h.one('.tm[data-member="' + who + '"]') };
  Object.keys(own).forEach(who => h.set(who, own[who]));
  if (shared.length) h.share(shared);
  return h.draw();
}
