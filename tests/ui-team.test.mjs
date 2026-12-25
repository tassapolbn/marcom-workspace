/* Team this week on the Overview (steps 37, 52, 64 and 126): a ring for each person, what is open
   and waiting, and only what needs attention. The app's own code on the test page of overview-page.mjs. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { overview, html as source, between } from './overview-page.mjs';

const shell = between("var SHELL=''", '  function buildShell(){');
const open = (n, more) => Array.from({ length: n }, () => ({ ...more }));
const label = tile => tile.getAttribute('aria-label');
const flags = tile => tile.querySelectorAll('.tm-x').map(el => [el.className.split(' ')[1], el.querySelector('i')?.className.split(' ')[1] || '', el.textContent]);
const TODAY = '2026-12-25';

test('one tile per person with their own open and waiting count; done and canceled work is never open', () => {
  const h = overview({ own: { boss: open(4), dew: [...open(1), { status: 'waiting' }, { status: 'waiting' }, { status: 'done' }, { status: 'canceled' }], o: open(1) },
    shared: [{ assignees: ['boss', 'dew'] }] });
  assert.deepEqual(h.all('.tm').map(el => [el.localName, el.getAttribute('type'), el.dataset.member, el.querySelector('.tm-name').textContent, el.querySelector('.tm-open').textContent]),
    [['button', 'button', 'boss', 'Boss', '5 open'], ['button', 'button', 'dew', 'Dew', '4 open, 2 waiting'], ['button', 'button', 'o', 'O', '1 open'], ['button', 'button', 'junior', 'Eye', 'Nothing open']],
    'a shared task counts for each of its people');
  assert.equal(h.text(h.one('#ov-week-sum')), '9 open tasks', 'and once in the number of the week card');
  assert.match(label(h.tile('junior')), /^Eye: nothing open\. Open Eye’s tab\.$/);
  assert.doesNotMatch(h.one('#team-list').outerHTML, /team-lvl|team-bar|Low|Medium|High/, 'no workload level or bar');
});

test('the heading counts the work finished in the last 7 days, a shared task once, and says nothing when there is none', () => {
  const h = overview({ own: { boss: [{ done: 9 }, {}], dew: [{ done: 2 }] }, shared: [{ done: 2, assignees: ['boss', 'dew'] }] });
  assert.equal(h.one('#team-sum').textContent, '2 done');
  h.set('dew', []).share([]).draw();
  assert.equal(h.one('#team-sum').textContent, '', 'finished long ago, or without a date, is not counted');
});

test('only what needs attention shows, each with an icon and words', () => {
  const h = overview({ own: { boss: [...open(2, { due: -1 }), { due: 0 }], dew: [{ status: 'waiting' }, { status: 'on-hold' }, { status: 'on-hold' }], o: open(1), junior: open(1) },
    sick: { o: [{ date: TODAY }] }, lieu: { junior: [{ type: 'used', date: TODAY }] }, calendar: { o: { cls: 'busy', txt: 'In a meeting · free in 20 min' } }, lieuText: () => '0 Hours' });
  assert.deepEqual(flags(h.tile('boss')), [['tm-over', 'ti-alert-triangle', '2 overdue']], 'due today is in the week card, not a flag');
  assert.deepEqual(flags(h.tile('dew')), [['tm-hold', 'ti-player-pause', '2 on hold']], 'on hold has the icon of its status');
  assert.deepEqual(flags(h.tile('o')), [['tm-out', 'ti-heart-broken', 'Out sick']], 'someone who is out is not in a meeting, whatever the calendar says');
  assert.deepEqual(flags(h.tile('junior')), [['tm-out', 'ti-beach', 'On leave']]);
  assert.ok(h.all('.tm-x i').every(el => el.getAttribute('aria-hidden') === 'true'));
  assert.equal(label(h.tile('boss')), 'Boss: 3 open, 2 overdue. Open Boss’s tab.');
  assert.equal(label(h.tile('dew')), 'Dew: 3 open, 1 waiting, 2 on hold. Open Dew’s tab.');
  assert.equal(label(h.tile('o')), 'O: 1 open, Out sick, Sick 1. Open O’s tab.');
});

test('someone with nothing to flag has no line at all; a meeting now or soon shows quietly from the calendar', () => {
  const h = overview({ own: { boss: open(3), dew: open(1), o: open(1), junior: open(1) },
    calendar: { boss: { cls: 'free', txt: 'Available · 2 today' }, dew: { cls: 'busy', txt: 'In a meeting · free in 20 min' }, o: { cls: 'soon', txt: 'Meeting in 10 min' }, junior: { cls: 'away', txt: 'Day off in lieu' } } });
  assert.ok(!h.tile('boss').querySelector('.tm-st'), 'a calm person has a calm tile');
  assert.equal(label(h.tile('boss')), 'Boss: 3 open. Open Boss’s tab.');
  assert.deepEqual(flags(h.tile('dew')), [['tm-meet', 'ti-calendar-time', 'In a meeting'], ['tm-soon', '', 'free in 20 min']], 'two pieces, so that a narrow tile can put one under the other');
  assert.equal(label(h.tile('dew')), 'Dew: 1 open, In a meeting, free in 20 min. Open Dew’s tab.');
  assert.deepEqual(flags(h.tile('o')), [['tm-soon', 'ti-calendar-time', 'Meeting in 10 min']]);
  assert.deepEqual(flags(h.tile('junior')), [['tm-out', 'ti-beach', 'On leave']], 'leave known only to the calendar still shows');
  assert.match(source, /txt:'Meeting in '\+/, 'the calendar says it in these words');
  assert.doesNotMatch(source, /Free now/);
});

test('the team does not carry the calendar setup note; Settings does (step 64)', () => {
  assert.doesNotMatch(overview().one('#ov-team').textContent, /not connected/i);
  assert.match(source, /typeof window\.avlMissing==='function'\?window\.avlMissing\(\):\[\]/);
});

test('names are escaped, each tile opens that person, and sick days and the lieu balance stay in view', () => {
  let h = overview({ names: { boss: '<b>Boss</b>', dew: 'ดิว', o: 'O', junior: 'Eye' }, sick: { boss: [{ date: '2026-03-02' }, { date: '2026-05-11' }] }, lieuText: w => w === 'boss' ? '1 Day 4 Hours' : '0 Hours' });
  const boss = h.tile('boss'), dew = h.tile('dew');
  assert.ok(!boss.querySelector('b')); assert.equal(boss.querySelector('.tm-name').textContent, '<b>Boss</b>');
  assert.deepEqual([boss, dew].map(el => el.querySelector('.tm-mono').textContent), ['<', 'ด'], 'the first letter of the shown name');
  assert.equal(boss.querySelector('.tm-mono').getAttribute('aria-hidden'), 'true');
  assert.equal(boss.querySelector('.tm-lv').textContent, 'Sick 2 · Lieu 1 Day 4 Hours');
  assert.equal(label(boss), '<b>Boss</b>: nothing open, Sick 2, lieu 1 Day 4 Hours. Open <b>Boss</b>’s tab.');
  assert.ok(!dew.querySelector('.tm-lv'), 'no sick days and no lieu balance: no leave line');
  h.press(boss); assert.deepEqual(h.opened, [['tab', 'boss']]);
  /* Without the hours script the balance falls back to days. */
  h = overview({ lieu: { dew: [{ type: 'earned', days: 2 }, { type: 'used', days: 0.5, date: '2026-01-05' }] } });
  assert.equal(h.tile('dew').querySelector('.tm-lv').textContent, 'Lieu 1.5 days', 'only what is above zero is written');
});

test('the next meeting today shows in the heading once, even when two people share it', () => {
  const at = hour => TODAY + 'T' + hour + ':00', next = meetings => overview({ meetings }).one('#ov-team-next');
  const el = next({ boss: [{ title: 'Weekly sync', start: at('14:00') }, { title: 'Earlier today', start: at('09:00') }, { title: 'All day', allDay: true, start: at('00:00') }],
    dew: [{ title: 'Weekly sync', start: at('14:00') }, { title: 'Brief', start: '2026-12-26T10:00:00' }], o: [{ title: 'Photo shoot', start: at('15:30') }] });
  assert.equal(el.children.length, 1);
  assert.deepEqual([el.children[0].getAttribute('onclick'), el.children[0].getAttribute('title')], ['openMeetingCal()', 'Open Google Calendar'], 'it opens Google Calendar, as the Meetings tile did');
  assert.equal(el.textContent.trim(), 'Next meeting: 14:00 Weekly sync');
  assert.equal(next({ boss: [{ title: 'Earlier today', start: at('09:00') }], dew: [{ title: 'Tomorrow', start: '2026-12-26T10:00:00' }] }).textContent, '', 'nothing later today leaves the heading quiet');
  assert.ok(!next({ o: [{ title: '<img>', start: at('15:30') }] }).querySelector('img'));
});

test('the Overview has one team section, beside the week, and none of the old cards', () => {
  assert.equal(shell.split('id="ov-team"').length, 2);
  assert.match(shell, /<section class="ov-team" id="ov-team" aria-labelledby="ov-team-title">/);
  assert.match(shell, /id="ov-team-title">Team this week<\/div>/);
  assert.doesNotMatch(shell, /id="team-card"|ov-avail-card|Workload Heatmap|Leave &amp; Availability/);
  assert.doesNotMatch(source, /id='avl-card'|id="avl-card"|c\.id='avl-card'/);
});

test('work with no owner counts in the number of open tasks and has its own button, to the one due first', () => {
  const h = overview({ shared: [{ id: 'later', due: 9 }, { id: 'first', due: 3 }, { id: 'done', status: 'done' }] });
  assert.equal(h.text(h.one('#ov-week-sum')), '2 with no owner2 open tasks');
  h.press(h.one('.ov-no-owner-btn')); assert.deepEqual(h.opened, [['board', 'first']]);
  h.share([{ id: 'one' }]).draw();
  assert.equal(h.text(h.one('#ov-week-sum')), '1 with no owner1 open task', 'one is one');
  assert.ok(h.all('.tm-open').every(el => el.textContent === 'Nothing open'), 'it is nobody’s');
});

test('a shared task of three people counts once in the number of open tasks', () => {
  const h = overview({ shared: [{ assignees: ['boss', 'dew', 'o'] }] });
  assert.equal(h.text(h.one('#ov-week-sum')), '1 open task');
  assert.deepEqual(h.all('.tm-open').map(el => el.textContent), ['1 open', '1 open', '1 open', 'Nothing open']);
});
