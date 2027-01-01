/* Step 129: the last mends of the redesign. The heading of a widget and its handle, the order of the
   widgets at the next visit, names for icons and fields, and room for a finger.
   The app's own code runs here on a small page. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { miniDom } from './mini-dom.mjs';
import { html, css, between } from './overview-page.mjs';
import { earlierNames } from './earlier-names.mjs';

const block = css.slice(css.indexOf('/* Step 129:')).replace(/\/\*[\s\S]*?\*\//g, '');
const whole = start => between(start, '\n}') + '\n}\n';
const part = condition => { const from = block.indexOf('@media' + condition + '{'); assert.ok(from >= 0, condition); return block.slice(from, block.indexOf('\n}', from)); };

/* ---- The handle of a widget ---- */
function side(store = {}, names = ['Petty Cash', 'Phuket Weather', 'Pinned Notes', 'Calendar']) {
  const { document, Element } = miniDom({ layout: el => el.className.startsWith('widget w') ? { left: 0, top: 100 * el.parentNode.children.indexOf(el), width: 300, height: 100 } : null });
  const proto = Element.prototype, own = {};
  for (const name of ['querySelector', 'querySelectorAll']) { own[name] = proto[name]; proto[name] = function (s) { const m = s.match(/^:scope\s*>\s*(.+)$/); if (!m) return own[name].call(this, s); const found = this.children.filter(el => el.matches(m[1])); return name === 'querySelector' ? found[0] || null : found; }; }
  proto.addEventListener = function (type, run) { (this.heard ??= {})[type] = run; };
  proto.setPointerCapture = function () { this.caught = true; }; proto.hasPointerCapture = function () { return !!this.caught; }; proto.releasePointerCapture = function () { this.caught = false; };
  document.body.innerHTML = '<div class="tab-panel" id="panel-boss"><div class="side-col">' + names.map((name, i) =>
    '<div class="widget w' + i + ' collapsed" data-wid="' + name + '"><div class="widget-head"><div class="widget-title"><span class="wmove"><button class="wmove-btn"></button><button class="wmove-btn"></button></span>' + name + '</div></div></div>').join('') + '</div></div>';
  let now = 10000, under = null; document.elementFromPoint = () => under;
  const c = vm.createContext({ document, MEMBER_ORDER: ['boss'], Date: { now: () => now }, setTimeout() {}, localStorage: { getItem: key => store[key] ?? null, setItem(key, value) { store[key] = value; }, removeItem(key) { delete store[key]; } } }); c.window = c;
  vm.runInContext(whole('function applyWidgetOrder(') + whole('function moveWidget(') + whole('function updateWMoveButtons(') + between("  function slug(t){return (t||'w')", '  /* ---------- richer empty states') + ';decorateWidgets();applyWidgetOrder("boss");document.querySelectorAll(".tab-panel .side-col").forEach(applyOrder);', c);
  const widgets = () => document.querySelectorAll('.widget'), order = () => widgets().map(w => w.getAttribute('data-wid')).join(', ');
  const handle = i => widgets()[i].querySelector('.uxp-wh-drag'), shown = () => widgets().map(w => w.classList.contains('uxp-move') ? 1 : 0).join('');
  const finger = (i, y, on) => { const h = handle(i), e = { pointerType: 'touch', pointerId: 1, clientX: 20, clientY: 100 * i + 20, preventDefault() {} }; h.heard.pointerdown(e); if (y !== undefined) { under = on; h.heard.pointermove({ ...e, clientY: y }); } h.heard.pointerup({ ...e, clientY: y ?? e.clientY }); return h; };
  return { c, store, order, handle, shown, finger, widgets, wait: ms => { now += ms; } };
}

test('a press on the handle shows the arrows of that widget only, and the next one takes them away', () => {
  const s = side(); assert.equal(s.shown(), '0000'); assert.equal(s.handle(1).getAttribute('aria-expanded'), null);
  const h = s.finger(1); assert.equal(s.shown(), '0100'); assert.equal(h.getAttribute('aria-expanded'), 'true');
  s.wait(20); h.heard.click(); assert.equal(s.shown(), '0100', 'the click after the finger is the same press');
  s.wait(900); s.finger(1); assert.equal(s.shown(), '0000'); assert.equal(h.getAttribute('aria-expanded'), 'false');
  s.wait(900); s.handle(2).heard.click(); assert.equal(s.shown(), '0010', 'the mouse and the Enter key'); s.handle(2).heard.click(); assert.equal(s.shown(), '0000', 'however fast');
  s.handle(0).heard.pointerdown({ pointerType: 'mouse', preventDefault() { throw Error('held back'); } }); assert.equal(s.shown(), '0000', 'the mouse waits for its click');
});

test('a trembling finger still presses; a pull moves the widget and shows nothing', () => {
  const s = side(); s.finger(0, 26, s.widgets()[0]); assert.equal(s.shown(), '1000'); s.finger(0); assert.equal(s.shown(), '0000');
  s.finger(0, 285, s.widgets()[2]); assert.equal(s.order(), 'Phuket Weather, Pinned Notes, Petty Cash, Calendar'); assert.equal(s.shown(), '0000');
  s.finger(1, 60, null); assert.equal(s.shown(), '0000', 'a pull that ends nowhere'); assert.equal(s.order(), 'Phuket Weather, Pinned Notes, Petty Cash, Calendar'); s.finger(1); assert.equal(s.shown(), '0100', 'the next press counts again');
});

test('whichever way a widget was moved last, that order is there at the next visit', () => {
  const store = {}, s = side(store); s.finger(0, 285, s.widgets()[2]); assert.equal(side(store).order(), s.order(), 'after a pull');
  s.c.moveWidget({ stopPropagation() {} }, 'boss', 'Calendar', -1); const last = 'Phuket Weather, Pinned Notes, Calendar, Petty Cash'; assert.equal(s.order(), last); assert.equal(side(store).order(), last, 'the arrows after a pull');
  s.finger(3, 20, s.widgets()[0]); const pulled = 'Petty Cash, Phuket Weather, Pinned Notes, Calendar'; assert.equal(s.order(), pulled); assert.equal(side(store).order(), pulled, 'a pull after the arrows');
});

test('in the drawer a heading keeps its one line: the arrows take the place of its buttons, in a finger\'s size', () => {
  const drawer = part('(max-width:980px)');
  assert.match(drawer, /\.side-col \.widget:not\(\.uxp-move\)>\.widget-head \.wmove\{display:none;\}/); assert.match(block, /\n\.side-col \.widget\.uxp-move>\.widget-head \.wmove\{display:inline-flex;\}\n/, 'on a computer too, when the widget is folded');
  assert.match(drawer, /\.side-col \.widget\.uxp-move>\.widget-head>:not\(\.uxp-wh-drag,\.widget-title,\.widget-sum\)\{display:none!important;\}/); assert.match(drawer, /\.widget-head>\.widget-title\{flex:1 1 0;min-width:140px;\}/);
  for (const [name, least] of [['.wmove-btn', 36], ['.uxp-wh-drag', 36]]) { const [, w, h] = drawer.match(new RegExp(name.replace('.', '\\.') + '\\{[^}]*width:(\\d+)px;height:(\\d+)px')); assert.ok(+w >= least && +h >= least, name); }
  assert.match(block, /\n\.tab-panel \.side-col \.widget-head\{--wh-name-x:91px;\}/); assert.match(drawer, /\.tab-panel \.side-col \.widget-head\{--wh-name-x:86px;/);
});

/* ---- Cards shared with the team ---- */
/* The board of a person: one own card and one shared with the team. */
function shared() {
  const { document } = miniDom(), drawn = [];
  document.body.innerHTML = '<div id="o-watermark-body"></div><div id="o-workflow-body"></div><div id="dew-review-body"></div><div id="dew-revision-body"></div><textarea id="story-text"></textarea><div id="story-modal" class="modal-overlay"></div>';
  const cards = { o: [{ id: 'own', topic: 'Portraits', mdWatermark: '2027-01-20', mdUpload: '2027-01-06' }, { id: 'team', topic: 'Sports Day photos', status: 'pending', assignedBy: 'Khun Miki', mdWatermark: '2027-01-10', _shared: true }], dew: [{ id: 'poster', topic: 'Poster', dzStatus: 'Draft' }, { id: 'banner', topic: 'Open Day banner', dzStatus: 'Review', dzRevisions: 2, _shared: true }], boss: [{ id: 'b' }], junior: [{ id: 'j' }] };
  const c = vm.createContext({ document, MEMBER_ORDER: ['boss', 'dew', 'o', 'junior'], tasksOf: w => cards[w], DATA: { o: { tasks: [cards.o[0]] }, dew: { tasks: [cards.dew[0]] } }, whenHere: (lists, what, html) => html, deptAssets: {}, daysUntil: () => 5, fmtDue: d => d, fmtDate: d => d, escHtml: x => x, safeUrl: x => x, memberName: () => 'O', renderCalendar: (tasks, w) => drawn.push(w + ' ' + tasks.map(t => t.id)) });
  vm.runInContext(earlierNames + whole('function renderOWidgets(') + whole('function renderDewWidgets(') + whole('function openStoryEmail(') + between('function renderAllCalendars(', '\n'), c);
  return { c, drawn, at: id => document.getElementById(id) };
}

test('the side widgets of O and Dew list the cards shared with the team too, as the board does', () => {
  const s = shared(); s.c.renderOWidgets(); s.c.renderDewWidgets();
  assert.deepEqual(s.at('o-watermark-body').querySelectorAll('.wmq-name').map(e => e.textContent), ['Sports Day photos', 'Portraits'], 'the next one first'); assert.match(s.at('o-workflow-body').textContent, /Pending Uploads 1Sports Day photos/);
  assert.match(s.at('dew-review-body').textContent, /Open Day banner/); assert.match(s.at('dew-revision-body').textContent, /Open Day banner/);
  const asked = []; s.c.whenHere = (lists, what, html) => { asked.push([...lists].join(', ')); return html; }; s.c.tasksOf = () => []; s.c.renderOWidgets(); s.c.renderDewWidgets();
  assert.deepEqual(asked.slice(0, 4), ['o tasks, shared', 'o tasks, shared', 'dew tasks, shared', 'dew tasks, shared'], '"none" waits for the shared cards too');
});

test('"Story email" opens for a card shared with the team as well', () => {
  const s = shared(); s.c.openStoryEmail('team'); assert.ok(s.at('story-modal').classList.contains('open')); assert.match(s.at('story-text').value, /^Dear Khun Miki,/);
  const none = shared(); none.c.openStoryEmail('gone'); assert.ok(!none.at('story-modal').classList.contains('open'));
});

test('the small calendar keeps the shared cards when the month is turned and when the sick days arrive', () => {
  const s = shared(); s.c.renderAllCalendars(); assert.deepEqual(s.drawn, ['boss b', 'dew poster,banner', 'o own,team', 'junior j']);
  assert.match(html, /renderSickWidget\('boss'\);renderCalendar\(tasksOf\('boss'\),'boss'\);/); assert.match(html, /renderSickWidget\(k\);renderCalendar\(tasksOf\(k\),k\);/); assert.doesNotMatch(html, /renderCalendar\((?:bossTasks|DATA)/);
});

/* ---- Names ---- */
test('every button that is only an icon says what it does', () => {
  const icons = [...html.matchAll(/<(button|a)\b((?:[^>]|=>)*?)>\s*<i\b[^>]*>\s*<\/i>\s*<\/\1>/g)]; assert.ok(icons.length > 80, String(icons.length));
  assert.deepEqual(icons.filter(m => !/title=|aria-label=/.test(m[2])).map(m => m[0].slice(0, 120)), []);
  assert.equal((html.match(/class="modal-close"/g) || []).length, 26); assert.match(html, /id="tc-close" aria-label="Close Team Chat"/);
});

test('the words above a field are its name, so a press on them goes into the field', () => {
  const beside = [...html.matchAll(/<label\b([^>]*)>(?:(?!<\/?label\b)[\s\S])*?<\/label>\s*<(?:input|select|textarea)\b([^>]*?)\bid="([^"]+)"/g)].filter(m => !/type="(?:checkbox|hidden|file|color|radio)"/.test(m[2]));
  assert.ok(beside.length > 80, String(beside.length)); for (const [all, label, , id] of beside) assert.ok(label.includes('for="' + id + '"'), all.slice(0, 140));
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])); for (const [, id] of html.matchAll(/<label\b[^>]*\bfor="([^"]+)"/g)) assert.ok(ids.has(id), id + ' is no field');
  for (const id of ['boss-sick-date-input', "'+w+'-sick-date-input", 'trq-cat', 'u-role']) assert.match(html, new RegExp('id="' + id.replace(/[+]/g, '\\+') + '" aria-label="[^"]+"'), id); assert.match(html, /class="rc-fsel" aria-label="Status"/); assert.match(html, /id="story-text" aria-label="The text of the e-mail"/);
});

/* ---- Both themes alike ---- */
test('the name of an event has the colour of a name, also when a task in it is for nobody', () => {
  assert.doesNotMatch(html + css, /\.evb-g\.unassigned/); assert.match(html, /<span class="evb-warn">'\+group\.unassigned\+' unassigned<\/span>/, 'the words beside it say so');
  assert.match(block, /\nhtml #evb-card \.evb-g:first-of-type\{border-top-color:transparent!important;\}/);
});

test('a tick box is dark in the dark theme, and the public form keeps its own', () => {
  assert.match(block, /\nhtml\.dark body:not\(\.request-mode\) input\[type="checkbox"\]\{color-scheme:dark;\}/); const [, tick] = block.match(/\n:where\(input\[type="checkbox"\]\)\{accent-color:(#[0-9a-f]{6});\}/), light = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  assert.ok(1.05 / (light(tick) + .05) >= 4.5, 'a white tick on it');
});

test('the small words beside a person\'s numbers read well on the deepest wash', () => {
  const light = c => c.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const [, ink] = block.match(/\nhtml:not\(\.dark\) \.member-head \.mh-stat \.mh-l\{color:#([0-9a-f]{6});\}/), wash = [209, 217, 225]; /* Boss's own blue, where it is deepest */
  assert.ok((light(wash) + .05) / (light([0, 2, 4].map(i => parseInt(ink.slice(i, i + 2), 16))) + .05) >= 5);
});

/* ---- On a phone ---- */
test('the Send button of the chat and the "Cancel" of the search are never pushed out of view', () => {
  assert.match(block, /\n\.chat-input,\.cmdk-search input\{min-width:0;\}/); assert.match(html, /\.chat-input\{flex:1;/); assert.match(html, /\.chat-send\{[^}]*flex-shrink:0;\}/);
});

test('the Templates page fits the narrowest phone, with whole names', () => {
  const narrow = part('(max-width:720px)'); assert.match(html, /\.sop-body\{display:flex;flex-wrap:wrap;/); assert.match(narrow, /\.sop-event-name\{white-space:normal;overflow-wrap:anywhere;\}/);
});

test('nothing to press is lower than 32px on a phone', () => {
  const touch = part('(max-width:600px),(pointer:coarse)'), sizes = {};
  for (const [, selectors, body] of touch.matchAll(/\n\s*([^{}\n]+)\{([^}]*)\}/g)) for (const one of selectors.split(',')) sizes[one.trim()] = Math.max(0, ...[...body.matchAll(/(?:^|;)(?:min-)?height:(\d+)px/g)].map(m => +m[1]));
  for (const one of ['.uxp-cal-seg button', '.copy-btn', '.sop-add-event', '.gcal-change', '.ev-past-toggle', '.mini-copy', '.sop-ib', '.cmdk-search input', '#modal .tf-add', '#modal .role-fold', '#panel-overview .ov-ann-pin', '.auth-remember', '.auth-link']) assert.ok(sizes[one] >= 32, one + ' ' + sizes[one]);
  assert.match(touch, /\.link-card-url\{margin:-9px 0 -4px;padding:9px 0;\}/); assert.match(block, /\n\.tc-x\{justify-content:center;width:40px;height:40px;margin:-11px;\}/, 'the cross of the chat, for the mouse too');
  const tablet = part('(min-width:601px) and (pointer:coarse)'); for (const one of ['.ov-ann-open', '.ov-no-owner-btn']) assert.match(tablet, new RegExp('\\' + one + '\\{padding-block:(9|10)px;margin-block:-\\d+px;\\}'), one);
});

test('no colour of an event, no day of the week, no button and no number of an event stands alone in half a row', () => {
  const phone = part('(max-width:600px)'); assert.match(phone, /#ev-color-row\{display:grid;grid-template-columns:repeat\(6,1fr\);/); assert.match(phone, /#lunch-cfg \.lc-days\{display:grid;grid-template-columns:repeat\(7,1fr\);\}/);
  assert.match(phone, /\.ews-head-actions \.btn\{flex:1 1 auto;/); assert.match(phone, /\.ews-ov-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);\}/); assert.match(phone, /\.ews-ov-grid>\.ews-mini:first-child\{grid-column:1\/-1;\}/); const page = between('  function wsOverviewHTML(', '    h+='); assert.equal(page.split('<div class="ews-mini">').length - 1, 5, 'one across and two times two'); assert.ok(page.indexOf('Until event day') < page.indexOf('Open tasks'));
  const colours = html.match(/const EV_COLORS=\[([^\]]*)\]/)[1].split(',').length + 1; assert.ok(colours % 6 === 0 || colours % 6 > 3, colours + ' with "no colour"');
});
