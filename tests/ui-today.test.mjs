/* Each number about today stands once on the Overview, and each task in one group (steps 36, 37 and 126). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { overview, between } from './overview-page.mjs';

test('the groups of the full list: a task stands in one of them, by its date', () => {
  const days = { overdue: [-40, -1], today: [0], tomorrow: [1], week: [2, 7], next: [8, 14], later: [15, 300], none: [undefined, 'someday'] };
  const h = overview({ own: { boss: Object.values(days).flat().reverse().map(due => ({ due, topic: String(due) })) } });
  h.press(h.one('#ov-week-sum .ov-fpill'));
  assert.deepEqual(h.all('.ov-dl-grp').map(el => [el.dataset.group, el.querySelectorAll('.ov-dl-topic').map(t => t.textContent)]),
    Object.entries(days).map(([key, list]) => [key, (key === 'none' ? [...list].reverse() : list).map(String)]), 'the soonest first; without a date in the order they came');
});

test('a task due today is only in today, and one that is done or canceled is nowhere', () => {
  const h = overview({ own: { dew: [{ due: 0 }, { due: 0, status: 'done' }, { due: -2, status: 'canceled' }, { due: 7 }] } });
  assert.deepEqual(h.strip().map(place => place[2]), ['', 'dew 1', '', '', '', '', '', ''], 'a week from now is after the last day of the strip');
  assert.equal(h.text(h.one('#ov-week-sum')), '2 open tasks');
});

test('the Overview shows each number of today once', () => {
  const shell = between("var SHELL=''", '  function buildShell(){');
  /* Step 37 took the number tiles away, step 126 the four filters: the days themselves are pressed now. */
  assert.doesNotMatch(shell, /ov-todayline|id="ov-focus"|id="uxp-today"|id="ov-stats"|ov-stat|ov-dl-filters/);
  assert.equal(shell.split('id="ov-week-days"').length, 2);
});
