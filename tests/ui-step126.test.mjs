/* Step 126: the week ahead. The Overview's own code runs here on a small page (overview-page.mjs).
   Today is Friday 25 December 2026. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { overview, html, css, motion, between } from './overview-page.mjs';

const block = css.slice(css.indexOf('/* Step 126:')), shell = between("var SHELL=''", '  /* ---------- layout:');
const flat = block.replace(/\/\*[\s\S]*?\*\//g, '');
const count = h => +h.one('#ov-week-sum .ov-fpill').textContent.match(/^\d+/)[0];
const inGroups = h => h.all('.ov-dl-count').reduce((sum, el) => sum + +el.textContent, 0);
const all = h => h.press(h.one('#ov-week-sum .ov-fpill'));

test('the strip: what is late, today and the next six days; each open task stands in one place, finished work in none', () => {
  const h = overview({ own: { boss: [{ due: -9 }, { due: -1 }, { due: 0 }, { due: 6 }, { due: 7 }, { due: 40 }, {}, { due: 'soon' }],
    dew: [{ due: 0, status: 'done' }, { due: 1, status: 'canceled' }, { due: 1, status: 'waiting' }, { due: -3, status: 'done' }] } });
  assert.deepEqual(h.strip(), [['Late', '2', 'boss 2'], ['Today', '25', 'boss 1'], ['Sat', '26', 'dew 1'], ['Sun', '27', ''],
    ['Mon', '28', ''], ['Tue', '29', ''], ['Wed', '30', ''], ['Thu', '31', 'boss 1']]);
  assert.equal(count(h), 9, 'everything open, also what is due later or has no date');
  all(h);
  assert.deepEqual(h.all('.ov-dl-grp-t').map(h.text), ['Overdue 2', 'Today 1', 'Tomorrow 1', 'This Week 2', 'Later 1', 'No date 2']);
  assert.equal(inGroups(h), 9, 'the full list adds up to the number on its button');
});

test('a shared task counts once and has a mark for each of its people; work with no owner is grey, last, and counted once', () => {
  const h = overview({ own: { junior: [{ due: 0 }], boss: [{ due: 0 }, { due: 0 }] },
    shared: [{ due: 0, assignees: ['o', 'dew', 'boss'] }, { due: 0, owner: 'dew' }, { due: 0 }, { due: 0, assignees: ['dew', 'o'], status: 'done' }] });
  assert.equal(h.strip()[1][2], 'boss 3, dew 2, o 1, junior 1, nobody 1', 'in the order of the tabs, however they were chosen');
  assert.equal(h.day(1).getAttribute('aria-label'), 'Today, Friday 25 December: 6 tasks (Boss 3, Dew 2, O 1, Eye 1, no owner 1)');
  assert.equal(count(h), 6);
  assert.equal(h.text(h.one('.ov-no-owner-btn')), '1 with no owner');
  assert.equal(h.all('#ov-deadlines .ov-dl').length, 3); assert.equal(h.text(h.one('.ov-dl-more')), 'Show 3 more');
  h.set('boss', []).set('dew', [{ due: 1 }]).share([{ due: 1, assignees: ['boss', 'junior'] }]).draw();
  assert.equal(h.strip()[2][2], 'boss 1, dew 1, junior 1');
});

test('five tasks of one person are four pieces of a mark, and the label gives the number', () => {
  const h = overview({ own: { o: Array.from({ length: 5 }, () => ({ due: 2 })) } });
  assert.equal(h.strip()[3][2], 'o 4');
  assert.equal(h.day(3).getAttribute('aria-label'), 'Sunday 27 December: 5 tasks (O 5)');
  assert.equal(h.day(4).getAttribute('aria-label'), 'Monday 28 December: no tasks');
  assert.equal(h.day(0).getAttribute('aria-label'), 'Late: no tasks');
  assert.doesNotMatch(h.day(0).className, /late/, 'nothing late is not red');
});

test('it opens on today; on what is late when nothing is due today; else on the next day with work; on today when all is done', () => {
  for (const [due, place] of [[[-1, 0, 1], 1], [[-1, 1], 0], [[3, 5], 4], [[9], 1], [[], 1]])
    assert.equal(overview({ own: { dew: due.map(due => ({ due })) } }).open(), place, 'due in ' + due + ' days');
});

test('pressing a day lists its tasks and stays there, also when the last of them is finished', () => {
  const h = overview({ own: { boss: [{ due: 0, topic: 'Newsletter' }], dew: [{ due: 2, topic: 'Banner' }] } });
  h.press(h.day(3));
  assert.deepEqual([h.open(), h.rows()], [3, ['27 DecDDew · BannerPending']]);
  assert.equal(h.one('#ov-week').style['--i'], 3, 'the ground stands under the day');
  h.draw(); assert.equal(h.open(), 3, 'a new drawing of the page changes nothing');
  h.set('dew', []).draw();
  assert.deepEqual([h.open(), h.text(h.one('.ov-empty-sm'))], [3, 'Nothing is due on Sunday.']);
  assert.equal(h.all('.ov-wd').filter(el => el.getAttribute('aria-pressed') === 'true').length, 1);
});

test('when the pressed day has gone by, the page is back on today', () => {
  const h = overview({ own: { boss: [{ due: 0 }, { due: 1 }] } });
  h.press(h.day(1)); assert.equal(h.open(), 1);
  h.clock.now = '2026-12-26T00:05:00'; h.draw();
  assert.deepEqual([h.strip()[1].slice(0, 2), h.open()], [['Today', '26'], 1], 'Saturday is today now, and the task of Friday is late');
  assert.equal(h.strip()[0][1], '1');
  h.clock.now = '2026-12-31T09:00:00'; h.draw();
  assert.deepEqual(h.strip().map(x => x[1]), ['2', '31', '1', '2', '3', '4', '5', '6'], 'across the end of the year');
  assert.equal(h.day(2).getAttribute('data-day'), '2027-01-01');
});

test('a clear day says so in words', () => {
  const h = overview();
  const says = () => [h.one('.ov-empty-sm').children.find(el => el.matches('.ov-next')), h.one('.ov-empty-sm')].map((el, i, both) => el ? h.text(el).slice(0, i && both[0] ? -h.text(both[0]).length : undefined) : '').reverse();
  assert.deepEqual(says(), ['No open tasks.', 'Add a task']);
  h.set('boss', [{ due: 1 }]).draw(); assert.equal(h.open(), 2);
  h.press(h.day(0)); assert.deepEqual(says(), ['Nothing is late.', 'Next: tomorrow, 1 task']);
  h.press(h.day(1)); assert.deepEqual(says(), ['Nothing is due today.', 'Next: tomorrow, 1 task']);
  h.press(h.day(7)); assert.deepEqual(says(), ['Nothing is due on Thursday.', '']);
  h.set('boss', []).draw(); all(h); assert.deepEqual(says(), ['No open tasks.', 'Add a task'], 'the full list of nothing as well');
});

test('a day shows four tasks, or three and a button for the rest; the keyboard goes on at the fourth', () => {
  const h = overview({ own: { boss: [0, 0, 0, 0, 1, 1, 1, 1, 1].map(due => ({ due })) } });
  assert.deepEqual([h.rows().length, !!h.one('.ov-dl-more')], [4, false]);
  assert.ok(!h.one('.ov-first').classList.contains('ov-long'));
  h.press(h.day(2));
  assert.deepEqual([h.rows().length, h.text(h.one('.ov-dl-more'))], [3, 'Show 2 more']);
  h.press(h.one('.ov-dl-more'));
  assert.deepEqual([h.rows().length, !!h.one('.ov-dl-more')], [5, false]);
  assert.ok(h.document.activeElement === h.all('#ov-deadlines .ov-dl')[3], 'on the fourth row');
  assert.equal(h.document.activeElement.lastFocus.preventScroll, true);
  assert.ok(h.one('.ov-first').classList.contains('ov-long'), 'the card beside it does not stretch along');
  h.press(h.day(1)); h.press(h.day(2));
  assert.equal(h.rows().length, 3, 'another day starts short again');
});

test('the button with the number opens the full list and closes it again; each group shows three', () => {
  const h = overview({ own: { boss: [-1, -1, -1, -1, 0].map(due => ({ due })) } });
  all(h);
  assert.deepEqual([h.open(), h.one('#ov-week').classList.contains('ov-week-all'), h.one('#ov-week-sum .ov-fpill').getAttribute('aria-pressed')], [-1, true, 'true'], 'no day is open beside it');
  assert.deepEqual([h.rows().length, h.text(h.one('.ov-dl-more'))], [4, 'Show 1 more']);
  h.press(h.one('.ov-dl-more')); assert.equal(h.rows().length, 5);
  all(h); assert.deepEqual([h.open(), h.rows().length], [1, 1]);
  h.press(h.day(0)); assert.equal(h.rows().length, 4);
});

test('the keyboard stays on what was pressed, although the strip and its heading are drawn again', () => {
  const h = overview({ own: { boss: [{ due: 0 }, { due: 1 }] } });
  const before = h.day(2); before.focus(); h.press(before);
  assert.ok(h.day(2) !== before && h.document.activeElement === h.day(2));
  assert.equal(h.day(2).lastFocus.preventScroll, true, 'and the page stays where it is');
  const pill = h.one('#ov-week-sum .ov-fpill'); pill.focus(); h.press(pill);
  assert.equal(h.document.activeElement.getAttribute('data-day'), 'all');
  h.one('.ov-dl').focus(); h.set('dew', [{ due: 3 }]).draw();
  assert.notEqual(h.document.activeElement.getAttribute('data-day'), 'all', 'it is never taken from somewhere else');
});

test('a row: the date first, then whose it is, the title, and the status; the year only for a date far away', () => {
  const h = overview({ own: { boss: [{ due: 0, topic: 'A <b>bold</b> title', priority: 'high', status: 'in-progress' }],
    dew: [{ due: -400, priority: 'low', status: 'on-hold' }, { priority: 'medium', status: 'waiting' }, { due: 9, status: 'brief received' }] }, shared: [{ due: 0, topic: 'Packs', eventName: 'Sports Day' }] });
  const [first, second] = h.all('#ov-deadlines .ov-dl');
  assert.deepEqual(first.children.map(el => el.className), ['ov-dl-date', 'ov-dl-owners', 'ov-dl-main', 'ov-dl-st']);
  assert.deepEqual(first.children.map(h.text), ['25 Dec', 'B', 'Boss · A <b>bold</b> title High', 'In Progress']);
  assert.equal(first.querySelectorAll('b').length, 0, 'a title is text');
  assert.deepEqual(second.children.map(h.text), ['25 Dec', '', 'Packs No owner Sports Day', 'Pending'], 'nobody: a sign, and in words');
  h.press(first); h.press(second);
  assert.deepEqual(h.opened.map(x => x[0]), ['task', 'board'], 'its own card, or the Event Board for work with no owner');
  all(h);
  const dates = h.all('.ov-dl-date').map(el => [el.textContent, el.className]);
  assert.deepEqual(dates[0], ['20 Nov 2025', 'ov-dl-date od'], 'late is red, and says the year when it is long ago');
  assert.deepEqual(dates.at(-1), ['No date', 'ov-dl-date']);
  assert.deepEqual(h.all('.ov-pri').map(h.text), ['Low', 'High'], 'a normal priority is not written');
  assert.deepEqual(h.all('.ov-dl-st').map(el => [el.dataset.status, el.textContent]), [['on-hold', 'On Hold'], ['in-progress', 'In Progress'], ['pending', 'Pending'], ['pending', 'Pending'], ['waiting', 'Waiting']],
    'a status the app does not know reads as Pending');
  h.set('dew', [{ due: 30 }]).draw(); assert.equal(h.all('.ov-dl-date').at(-1).textContent, '24 Jan', 'next month is next month, also in the next year');
});

test('High comes first among tasks of one date; the rest keep their order', () => {
  const h = overview({ own: { boss: [{ due: 0, topic: 'one' }, { due: 0, topic: 'two', priority: 'high' }, { due: 0, topic: 'three' }] } });
  assert.deepEqual(h.all('.ov-dl-topic').map(el => el.textContent), ['two', 'one', 'three']);
  h.press(h.day(0)); h.set('boss', [{ due: -1, topic: 'yesterday', priority: 'high' }, { due: -8, topic: 'last week' }]).draw();
  assert.deepEqual(h.all('.ov-dl-topic').map(el => el.textContent), ['last week', 'yesterday'], 'the oldest first in what is late');
});

test('each person: what is on their own board, with the ring of their own tab', () => {
  const h = overview({ own: { boss: [{ due: -1 }, { due: 0, status: 'waiting' }, { status: 'on-hold' }, { status: 'done' }, { status: 'done', archived: true }] },
    shared: [{ due: 0, assignees: ['boss', 'dew'] }, { status: 'done', assignees: ['boss', 'dew'] }] });
  assert.equal(h.text(h.tile('boss')), 'BBoss4 open, 1 waiting1 overdue1 on hold');
  assert.equal(h.tile('boss').getAttribute('aria-label'), 'Boss: 4 open, 1 waiting, 1 overdue, 1 on hold, 2 done in the last 7 days. Open Boss’s tab.');
  assert.equal(h.text(h.tile('dew')), 'DDew1 open', 'a shared card counts for each of its people');
  assert.equal(h.text(h.tile('o')), 'OONothing open');
  assert.deepEqual(['boss', 'dew', 'o'].map(w => h.tile(w).querySelector('.mh-ring').getAttribute('style')), ['--done:0.333', '--done:0.5', '--done:0']);
  h.press(h.tile('dew')); assert.deepEqual(h.opened, [['tab', 'dew']]);
  /* The heading of a person's tab counts the same way: finished in the last 7 days, of all those and what is open. */
  assert.match(html, /var ring=head\.querySelector\('\.mh-ring'\),all=n\[0\]\+n\[2\]; if\(!ring\) return;\s*ring\.style\.setProperty\('--done',all\?n\[2\]\/all:0\);/);
});

test('a ring fills on from where it was; the others stand still, and so does everything without a change', () => {
  const h = overview({ own: { boss: [{}, {}], dew: [{}] }, moving: true, layout: el => el.matches('div') || el.matches('.tm') ? { left: 0, top: 10, width: 100, height: 100 } : null });
  const parts = () => h.all('.mh-part').map(el => [el.dataset.ring, ...el.animations.map(a => [a.frames.length, a.frames[0].offset, a.frames[0].strokeDashoffset, a.options.duration, a.options.easing])]);
  assert.ok(parts().every(p => p.length === 1), 'nothing moves when the page is drawn for the first time');
  h.set('boss', [{ status: 'done' }, {}]).draw();
  assert.deepEqual(parts(), [['boss', [1, 0, '--done:0', 600, 'cubic-bezier(.2,.8,.2,1)']], ['dew'], ['o'], ['junior']]);
  const same = h.one('.mh-part'); h.draw(); assert.ok(h.one('.mh-part') === same, 'the same page is not drawn twice');
});

test('rows glide from day to day: old ones fade out, new ones in, and the words of an empty day too', () => {
  const top = 100;
  const h = overview({ own: { boss: [{ due: 0 }, { due: 1 }] }, moving: true, layout(el) {
    if (el.classList.contains('m-leaving')) return { left: 0, top, width: 300, height: 52 };
    return el.closest('.m-leaving') || el.matches('.ov-dl-owners') ? null : { left: 0, top, width: 300, height: 52 };
  } });
  h.press(h.day(2));
  const [row] = h.all('.ov-dl');
  assert.equal(row.animations[0].frames[0].opacity, 0);
  assert.equal(h.document.body.querySelectorAll('.m-leaving .ov-dl').length, 1, 'the old row, as a picture');
  h.press(h.day(5));
  assert.equal(h.one('.ov-empty-sm').animations[0].frames[0].opacity, 0);
  assert.match(html, /around:'\.ov-card,#ov-team,#ov-cd-card,#ov-more'/, 'the cards below close the gap');
});

test('announcements first, then the week beside the team, the events, and the rest; nothing was taken away', () => {
  const order = ['id="ov-top"', 'id="ov-ann-card"', 'class="ov-first"', 'id="ov-dl-card"', 'id="ov-week-days"', 'id="ov-deadlines"', 'id="ov-team"', 'id="team-list"', 'id="ov-cd-card"', 'class="ov-grid"', 'id="ov-wm-card"', 'id="ov-cal-card"', 'id="ov-more"', 'id="ov-res-card"', 'id="ov-act-card"'].map(id => shell.indexOf(id));
  assert.deepEqual(order, order.slice().sort((a, b) => a - b)); assert.ok(order[0] > 0);
  assert.match(html, /main:\['evb-card','ov-rc-card'\],\s*side:\['ov-wm-card','ov-cal-card'\],/);
  assert.match(html, /card\.id==='ov-ann-card'\|\|card\.id==='ov-approve'\|\|card\.id==='ov-dl-card'/, 'none of the first cards folds');
  assert.match(shell, /<div class="ov-cal-bar"><div class="ov-cal-filters" id="ov-cal-filters"><\/div><div class="ov-cal-legend" id="ov-cal-legend"><\/div><\/div>/, 'what the dots mean stands beside the names');
});

test('the look: one ground that glides, marks in the colours of the people, a place for four rows on a computer', () => {
  const rule = sel => { const at = flat.indexOf('\n' + sel + '{'); assert.ok(at >= 0, sel); return flat.slice(at, flat.indexOf('}', at)); };
  assert.match(rule('.ov-week-on'), /transform:translateX\(calc\(var\(--i,1\)\*\(100% \+ 2px\)\)\);transition:transform var\(--m-move\) var\(--m-enter\),opacity var\(--m-small\)/);
  assert.match(rule('.ov-wd-marks i'), /background:repeating-linear-gradient\(90deg,var\(--accent-ink\) 0 calc\(\(100% \+ 2px\)\/var\(--n\) - 2px\),transparent/);
  assert.match(rule('.ov-wd-marks i:not([class])'), /--accent-ink:#76859a/, 'nobody is grey');
  assert.match(rule('.ov-wd-today b'), /background:#003057;color:#fff;box-shadow:0 0 0 2px var\(--surface\),0 0 0 4px #F0B323;/, 'the gold ring round today');
  assert.match(rule('.tm'), /--who:var\(--accent-ink\)/, 'the ring has the colour of the marks');
  const computer = flat.slice(flat.indexOf('@media(min-width:981px){'));
  assert.match(computer, /^@media\(min-width:981px\)\{\s*\.ov-first\{grid-template-columns:minmax\(0,1\.75fr\) minmax\(0,1fr\);\}\s*#ov-deadlines\{min-height:209px;\}/);
  assert.match(computer, /\.ov-long>#ov-team\{align-self:start;\}/);
  assert.doesNotMatch(flat, /transition:[^;}]*(?:width|height|top|left|margin|grid)/, 'nothing that makes the page measure itself anew');
  assert.match(motion, /var filling = \{duration:600, easing:'cubic-bezier\(\.2,\.8,\.2,1\)'\}; \/\* --m-fill, --m-enter \*\//);
});
