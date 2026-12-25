/* Step 136: round 1 looked at as a whole. The three tools stand together on one card (board-page.mjs), and four small
   things that the walk through every page had found are mended. Today is Thursday 17 December 2026. */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { boardPage, css, html, plain } from './board-page.mjs';

const steps = () => ({ a: { text: 'Brief', place: 1, done: true, by: 'boss', on: '2026-12-14' }, b: { text: 'ตรวจคำภาษาไทย', place: 2, done: false }, c: { text: 'Send to print', place: 3, done: false } });
/* Shared by Dew and Eye, given by Boss: new for Dew, waits for the printer, one of three steps done. Dew has signed in. */
const page = () => boardPage({ open: 'dew', role: 'dew' }).share('both', 'waiting', ['dew', 'junior'], { topic: 'Banner for the gate', newFor: ['dew'], waitFor: 'The printer', waitWho: '', waitSince: '2026-12-10', checks: steps() }).draw();
const card = h => h.card('both', 'dew'), step = (h, n) => card(h).querySelectorAll('.tc-step')[n - 1];
const opened = h => { h.press(card(h).querySelector('.tc-checks-head')); return h; };
const wait = h => h.text(card(h).querySelector('.tc-wait-line')), count = h => h.text(card(h).querySelector('.tc-checks-head b'));

test('one card shows all of it: the label New, who it waits for and its steps', () => {
  const h = page(); assert.ok(card(h).classList.contains('tc-new')); assert.match(wait(h), /^Waiting for the printer/); assert.equal(count(h), '1 of 3'); assert.equal(h.column('both', 'dew'), 'waiting');
});

test('a tick changes its step and takes the label New off, and leaves the wait alone', () => {
  const h = opened(page()); h.press(step(h, 2)); assert.equal(h.writes.length, 1); const [list, id, change] = h.writes[0]; assert.deepEqual([list, id], ['event_tasks', 'both']);
  assert.deepEqual(change, { 'checks.b.done': true, 'checks.b.by': 'dew', 'checks.b.on': '2026-12-17', newFor: [] }); h.answer();
  assert.equal(count(h), '2 of 3'); assert.match(wait(h), /^Waiting for the printer/); assert.equal(h.column('both', 'dew'), 'waiting'); assert.ok(!card(h).classList.contains('tc-new'));
});

test('all ticked, it still waits; done by its own button and taken back, it waits on as before with its ticks', () => {
  const h = opened(page()); h.press(step(h, 2)); h.answer(); h.press(step(h, 3)); h.answer(); assert.equal(h.find('both').status, 'waiting', 'never done by itself');
  h.press(card(h).querySelector('.tc-checks-all').querySelector('button')); h.answer(); assert.equal(h.find('both').status, 'done');
  h.toasts.at(-1).undo(); h.answer(); h.wait(1500); const now = plain(h.find('both')); assert.deepEqual([now.status, now.waitFor, now.waitSince], ['waiting', 'The printer', '2026-12-10']);
  assert.deepEqual(Object.values(now.checks).map(s => s.done), [true, true, true]); assert.equal(count(h), '3 of 3'); assert.match(wait(h), /^Waiting for the printer/); assert.equal(h.errors.length, 0);
});

test('the search finds it by its name, by who it waits for and by a step, in any order', () => {
  const h = page(); for (const words of ['gate', 'printer', 'ภาษาไทย', 'send banner printer'])assert.ok(h.c.kbSearchPass(h.find('both'), words), words); assert.ok(!h.c.kbSearchPass(h.find('both'), 'banner nobody'));
});

test('a new status from its menu closes nothing: the steps stay open and it asks for whom', () => {
  const h = opened(boardPage({ open: 'dew' }).share('both', 'pending', ['dew'], { topic: 'Banner', checks: steps() }).draw()); h.drop('dew', 'both', 'waiting'); h.answer(); h.wait(1500);
  assert.equal(h.column('both', 'dew'), 'waiting'); assert.ok(card(h).querySelector('.tc-ask')); assert.ok(card(h).querySelector('.tc-checks').classList.contains('open')); assert.equal(card(h).querySelectorAll('.tc-step').length, 3);
});

/* ---- What the walk had found ---- */
const block = css.slice(css.indexOf('/* Step 136:')).split(/\/\* Step 13[7-9]:/)[0];

test('a long name makes the heading of a dialog longer, never its × smaller', () => {
  assert.match(block, /\.modal-title\{min-width:0;overflow-wrap:anywhere;\}/); assert.match(block, /\.modal-close\{flex:0 0 auto;\}/); assert.match(block, /\.modal-header\{gap:14px;\}/);
});

test('in Settings the line stands under the heading of the suggestions, not on it', () => {
  assert.match(css, /#settings-modal #trq-card \.ov-card-title\{display:flex;[^}]*font-weight:700;\}/); const [, over] = css.match(/#settings-modal #trq-card \.trq-hint\{[^}]*margin:(-?\d+)px/); assert.ok(+over >= 0, over);
});

test('on a touch screen a small button of the Templates page keeps no colour after a tap', () => {
  assert.match(html, /@media\(hover:hover\)\{\n\.sop-ib:hover\{[^}]*\}\n\.sop-ib\.del:hover\{[^}]*\}\n\}/); assert.equal(html.match(/\.sop-ib(\.del)?:hover/g).length, 2, 'nowhere else');
});

test('the headings of a design or media request have the darker colour of the person, which can be read on white', () => {
  assert.match(html, /\n\.role-divider\{[^}]*;color:var\(--accent-ink,var\(--navy-ink\)\);/);
  const light = v => { const [r, g, b] = [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  for (const who of ['boss', 'dew', 'o', 'junior']) { const [, ink] = html.match(new RegExp('\\n\\.tint-' + who + '\\{[^}]*--accent-ink:(#[0-9a-f]{6})')); assert.ok(1.05 / (light(ink) + .05) >= 4.5, who + ' ' + ink); }
});

test('the guide names every script in assets/', () => {
  const guide = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  for (const file of readdirSync(new URL('../assets/', import.meta.url)).filter(name => name.endsWith('.js'))) assert.ok(guide.includes(file), file + ' is not in README.md');
});
