/* The Director's page on a small page (mini-dom.mjs): the real server function draws it (team-board-fixture.mjs), and its own
   script runs on it. Today is Thursday 17 December 2026. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { miniDom } from './mini-dom.mjs';
import { renderTeamBoard, sendBoardAction } from './team-board-fixture.mjs';

const script = readFileSync(new URL('../assets/team-board.js', import.meta.url), 'utf8');
/* team: what Boss has set in Team Settings. */
export const draw = async (collections, notes = [], team, now = '2026-12-17T03:00:00Z') => (await renderTeamBoard({ collections, notes, team, now })).body;
export const dataOf = body => Object.values(JSON.parse(body.match(/<script id="board-data" type="application\/json">([\s\S]*?)<\/script>/)[1]));
/* The posts go to the real endpoint; what it writes is there when the page is opened again. */
export const directorPage = async (collections, { name = '', notes = [], team } = {}) => {
  const body = await draw(collections, notes, team), dom = miniDom(), { document, Element } = dom, h = { document, body, notes, posts: [], saved: name ? { 'hs-board-viewer-name': name } : {}, broken: null };
  Object.assign(Element.prototype, { addEventListener(type, fn) { (this.heard ||= []).push([type, fn]); }, showModal() { this.open = true; }, close() { this.open = false; } });
  Object.defineProperty(Element.prototype, 'value', { get() { return this.now ?? this.getAttribute('value') ?? ''; }, set(value) { this.now = value; } });
  document.addEventListener = () => {};
  document.body.innerHTML = body.match(/<body[^>]*>([\s\S]*)<\/body>/)[1].replace(/<script[\s\S]*?<\/script>/g, '');
  for (const id of ['board-data', 'board-config']) { const el = document.createElement('script'); el.id = id; el.textContent = body.match(new RegExp('<script id="' + id + '" type="application/json">([\\s\\S]*?)</script>'))[1]; document.body.appendChild(el); }
  const c = vm.createContext({ document, console, URL, localStorage: { getItem: key => h.saved[key] ?? null, setItem(key, value) { h.saved[key] = value; } }, setTimeout: fn => fn(), requestAnimationFrame: fn => fn(), matchMedia: () => ({ matches: true }),
    async fetch(address, options) {
      const sent = JSON.parse(options.body); h.posts.push({ address, ...sent });
      if (h.broken) throw new Error('offline');
      const reply = await sendBoardAction({ collections, notes: h.notes, team, body: sent }); h.notes.push(...(reply.written.director_notes || []));
      return { ok: reply.statusCode === 200, json: async () => reply.body };
    } });
  c.window = c; vm.runInContext(script, c);
  const fire = (el, type, more = {}) => { const event = { type, target: el, preventDefault() {}, ...more }; for (let at = el; at; at = at.parentNode) for (const [heard, fn] of at.heard || []) if (heard === type) fn.call(at, event); };
  return Object.assign(h, { c, fire, press(el) { fire(el, 'click'); return h; }, submit: async form => { fire(form, 'submit'); for (let i = 0; i < 5; i++) await new Promise(done => setImmediate(done)); },
    row: (n = 0) => document.querySelectorAll('.asks .ask')[n], show(id) { c.showDetail(id); return document.querySelector('#dv-inner'); }, idOf: el => el.dataset.ask, count: () => document.getElementById('asks-count').textContent,
    type(field, text) { field.value = text; fire(field, 'input'); return h; }, text: el => el ? el.textContent.replace(/\s+/g, ' ').trim() : null });
};
