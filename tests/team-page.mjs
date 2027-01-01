/* The names and positions with the app's own code, out of index.html and assets/team.js: the form in Team Settings, what the
   database says of them and the heads of the tabs, on the small page of board-page.mjs. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { between, boardPage, people } from './board-page.mjs';

export const TEAM = 'dept_settings/team', team = readFileSync(new URL('../assets/team.js', import.meta.url), 'utf8');
export const standard = { names: { boss: 'Boss', dew: 'Dew', o: 'O', junior: 'Eye' }, positions: { boss: 'Marcom Manager', dew: 'Graphic Designer', o: 'Photographer & Video Editor', junior: 'Junior Events Coordinator' } };

/* saved: what the database holds (null: nothing yet); kept: what this device has kept from before; the rest as for boardPage. */
export function teamPage({ saved = { names: standard.names }, kept, ...more } = {}) {
  const h = boardPage({ ...more, docs: { [TEAM]: saved, ...more.docs } }), { c, document } = h, box = document.createElement('div');
  box.innerHTML = between('<!-- TEAM SETTINGS -->', '<!-- STORY SUBMISSION EMAIL -->');
  h.field('settings-modal').innerHTML = box.querySelector('#settings-modal').innerHTML;
  h.field('settings-modal').className = 'modal-overlay';
  document.body.appendChild(document.createElement('div')).innerHTML = people.map(w => '<b id="' + w + '-tablabel" data-called="' + w + '"></b><b id="' + w + '-headname" data-called="' + w + '"></b><i id="' + w + '-headrole" data-does="' + w + '"></i>').join('');
  document.body.appendChild(document.createElement('div')).id = 'cmdk-overlay';
  /* h.drawn: what has been drawn again, in this order; what hears a change of the names by itself is in h.hear('nameschanged'). */
  Object.assign(h, { yes: true, questions: [], drawn: [] }); if (kept !== undefined) h.saved.bb_team = kept;
  const draws = (what, draw) => (...a) => { h.drawn.push(what); if (draw) draw(...a); };
  Object.assign(c, { menuAnchorValid: () => false, teamRef: null, uiConfirm(question) { h.questions.push(question); return Promise.resolve(h.yes); }, evRedrawCards: draws('boards', c.evRedrawCards), renderOverview: draws('overview'),
    dispatchEvent(event) { h.drawn.push(event.type); h.hear(event.type).forEach(fn => fn(event)); } });
  vm.runInContext(between('const MEMBERS={', 'let teamRef=') + between('function memberName(w)', 'function renderMember(who){') + between('function putText(el,v){', 'function putHTML(') + between('function applyMemberNames(){', 'let gcalData=') + team
    + between("  teamRef=db.collection('dept_settings').doc('team');", '  assetsRef=db.collection'), c);
  return Object.assign(h, {
    names: () => people.map(c.memberName), positions: () => people.map(c.memberRole),
    open() { c.openSettings(); return h; },
    /* Somebody types into a field and leaves it. */
    put(part, who, value) { h.type(h.field('set-' + part + '-' + who), value); return h.leave(part, who); },
    leave(part, who) { h.field('set-' + part + '-' + who).dispatchEvent(new c.Event('change', { bubbles: true })); return h; },
    value: (part, who) => h.field('set-' + part + '-' + who).value,
    asks: who => h.field('set-who-' + who).hidden ? '' : h.text(h.field('set-asks-' + who)),
    hint: who => h.text(h.field('set-who-' + who).querySelector('p')), says: () => h.text(h.field('set-team-msg')),
    chosen: who => ['same', 'new'].filter(which => h.field('set-' + which + '-' + who).getAttribute('aria-pressed') === 'true').join(),
    async save() { h.press(h.field('set-team-save')); await h.settle(); return h; },
    async close() { h.press(h.field('set-save-names')); await h.settle(); return h; },
    async undo() { const last = h.toasts.at(-1); assert.ok(last.undo, 'there is an Undo: ' + last.text); last.undo(); await h.settle(); return h; },
    isOpen: () => h.field('settings-modal').classList.contains('open')
  });
}
