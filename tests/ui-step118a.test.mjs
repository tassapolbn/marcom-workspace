/* Step 118a: white letters on strong colours (Boss, 24 Dec 2026). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../assets/workspace-ui.css', import.meta.url), 'utf8');
const request = readFileSync(new URL('../assets/request-centre.css', import.meta.url), 'utf8');
const between = (start, end, from = html) => {
  const a = from.indexOf(start), b = from.indexOf(end, a);
  assert.ok(a >= 0 && b > a, start + ' must exist');
  return from.slice(a, b);
};
const channel = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = hex => [1, 3, 5].reduce((sum, i, k) => sum + channel(parseInt(hex.slice(i, i + 2), 16)) * [0.2126, 0.7152, 0.0722][k], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const presets = JSON.parse(html.match(/const EV_COLORS=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
const colours = [...presets, '#4B8FD0', '#ffffff', '#000000', '#ffe08a'];
const saved = [undefined, '', 'red', '#ffffff', '#fdf3da', '#16202e', '#0b1220', '#7f7f7f'];

/* The real functions, with just enough of a page around them for the event form. */
function app() {
  const els = {}, el = id => els[id] || (els[id] = { id, value: '', innerHTML: '', style: {}, classList: { toggle() {} } });
  const c = vm.createContext({ document: { getElementById: el, activeElement: null }, escHtml: String, eventsOf: () => c.events, events: [], eventById: id => c.events.find(e => e.id === id) });
  vm.runInContext(between('const EV_COLORS=', 'const EV_TEXT_COLORS') + between('const EV_TEXT_COLORS', 'function openEventModal(')
    + between('function evLabelHTML(', 'function taskCardHTML(') + between('function evTileColours(', 'function evTileKey('), c);
  c.el = el;
  return c;
}
const readsLight = (style, where) => {
  const fill = style.match(/background:(#[0-9a-f]{6})/i), ink = style.match(/[^-]color:(#[0-9a-f]{6})/i);
  assert.ok(fill && ink, where + ' is a filled tile: ' + style);
  assert.ok(lum(ink[1]) >= 0.7, where + ' has light letters, not ' + ink[1]);
  assert.ok(ratio(fill[1], ink[1]) >= 4.5, where + ' reads at ' + ratio(fill[1], ink[1]).toFixed(2));
};

test('letters on an event are the chosen light shade, otherwise white', () => {
  const { evLetters } = app();
  for (const [given, wanted] of [['#ffffff', '#ffffff'], ['#FFFFFF', '#ffffff'], ['#FDF3DA', '#fdf3da'], ['#7f7f7f', '#ffffff'], ['#16202e', '#ffffff'],
    ['#f0b323', '#ffffff'], ['', '#ffffff'], [undefined, '#ffffff'], ['red', '#ffffff'], ['#fff', '#ffffff']]) assert.equal(evLetters(given), wanted, String(given));
});

test('tiles, the form preview and the event day all have light letters that read; the label on a card is pale', () => {
  const c = app();
  const day = between("var _ec=(ev.color&&", "h+='<div class=\"ews-tl-eventday\"'");
  for (const color of colours) for (const textColor of saved) {
    const where = color + ' with ' + textColor, tile = c.evTileColours({ color, textColor });
    readsLight('background:' + tile.fill + ';color:' + tile.text, 'tile ' + where);
    if (!c.evOkClr(textColor)) continue;
    c.events = [{ id: 'e', name: 'Open day', color, textColor }];
    const label = c.evTagHTML('Open day', { eventId: 'e' }, 'boss');
    assert.match(label, /^<span class="mb mb-event mb-event-tint" style="background:rgba\([\d,]+,0\.14\);--evc-ink:#[0-9a-f]{6};--evc-ink-d:#[0-9a-f]{6};">/, 'label ' + where);
    c.renderEvColorRow(color); c.renderEvTColorRow(textColor);
    readsLight(c.el('ev-preview').innerHTML, 'preview ' + where);
    c.ev = { color, textColor };
    readsLight(vm.runInContext('(function(){' + day + 'return _eds;})()', c), 'event day ' + where);
  }
});

test('the label is the same with and without letters chosen for the tile', () => {
  const c = app();
  c.events = [{ id: 'e', name: 'Open day', color: '#0d9488' }];
  const tag = c.evTagHTML('Open day', { eventId: 'e' }, 'boss');
  assert.match(tag, /mb-event-tint" style="background:rgba\(13,148,136,0\.14\);--evc-ink:#[0-9a-f]{6};/);
  c.events[0].textColor = '#ffffff'; assert.equal(c.evTagHTML('Open day', { eventId: 'e' }, 'boss'), tag);
});

test('the event form offers and keeps light letters only, and saves nothing by itself', () => {
  const c = app();
  c.renderEvColorRow('#e6a417');
  c.renderEvTColorRow('#16202e');
  const row = c.el('ev-tcolor-row').innerHTML;
  assert.equal(c.el('ev-tcolor').value, '#ffffff', 'dark letters saved earlier open as white');
  assert.match(row, /class="ev-swatch sel" style="background:#ffffff;"/);
  assert.doesNotMatch(row, /#16202e/);
  c.pickEvTColor('#FDF3DA'); assert.equal(c.el('ev-tcolor').value, '#fdf3da');
  c.pickEvTColor(''); assert.equal(c.el('ev-tcolor').value, '', 'automatic stays a choice');
  c.evTHexInput('223344'); assert.equal(c.el('ev-tcolor').value, '#ffffff', 'a dark code typed by hand becomes white');
  assert.match(between('function openEventModal(', 'function closeEventModal('), /renderEvTColorRow\(ev\?\(ev\.textColor\|\|''\):''\)/);
  assert.match(html, /Text Colour <span>\(optional, white or a light shade\)<\/span>/);
});

test('gold labels, dark theme buttons, status icons, the dock and the day and language buttons have white or navy-on-white letters', () => {
  const token = name => css.match(new RegExp(name + ':(#[0-9a-f]{6});'))[1];
  for (const name of ['--hs-gold-deep', '--hs-gold-deep-hover', '--hs-blue-strong']) assert.ok(ratio(token(name), '#ffffff') >= 4.5, name);
  assert.match(css, /html\.dark :is\(\.btn-accent,\.btn-navy,\.btn-gold\)\{background:var\(--hs-blue-strong\);color:#fff;\}/);
  assert.match(css, /html\.dark \.btn-coral\{background:var\(--coral2\);color:#fff;\}/);
  assert.ok(ratio(html.match(/--coral2:(#[0-9a-f]{6});/)[1], '#ffffff') >= 4.5);
  for (const [status, shade] of html.match(/html\.dark \.kb-col\[data-status="[a-z-]+"\]\{--ic:#[0-9a-f]{6};\}/g).map(r => [r.match(/"([a-z-]+)"/)[1], r.match(/--ic:(#[0-9a-f]{6})/)[1]]))
    assert.ok(ratio(shade, '#ffffff') >= 4.5, status + ' icon');
  assert.equal(html.match(/html\.dark \.kb-col\[data-status="[a-z-]+"\]\{--ic:/g).length, 6, 'one deep shade for each status');
  assert.match(html, /\.kb-col\[data-status\] \.kb-col-ic\{background:var\(--ic,var\(--c\)\)!important;color:#ffffff!important;\}/);
  assert.match(css, /html\.dark \.tab-nav \.tab-btn\{--tab-ink:#fff;--tab-disc:#003057;--tab-on:#fff;--tab-rim:0 0 0 1px rgba\(255,255,255,\.3\);\}/);
  for (const who of ['boss', 'dew', 'o', 'junior']) {
    assert.match(css, new RegExp('html\\.dark \\.tab-nav \\.tint-' + who + '\\{--tab-disc:var\\(--member-' + who + '\\);\\}'));
    assert.ok(ratio(css.match(new RegExp('--member-' + who + ':(#[0-9A-Fa-f]{6});'))[1], '#ffffff') >= 4.5, who + ' initial');
  }
  assert.match(html, /#lunch-cfg \.lc-day\.on\{background:#003057;border-color:#003057;color:#fff;\}/);
  assert.doesNotMatch(css, /lc-day\.on/, 'nothing greys the chosen day later');
  assert.match(request, /\.rc-lang button\.on \{background:#fff;color:#003057;\}/);
  assert.match(request, /\.rc-lang button\.on:focus-visible \{outline-color:#003057;\}/, 'the focus ring is seen on the white button');
});

test('the tab colour picker has no label colour left, so no tab can ask for dark letters', () => {
  assert.doesNotMatch(html, /Label colour|tcp-tx|--accent-on\b/);
  assert.doesNotMatch(css, /--accent-on\b/);
});

test('small navy, blue and teal letters read on their pale chips in the light theme and on dark cards', () => {
  const light = html.slice(html.indexOf(':root{')), dark = html.slice(html.indexOf('html.dark{\n  /* Letters'));
  const token = (from, name) => from.match(new RegExp('--' + name + ':(#[0-9a-f]{6});'))[1];
  for (const name of ['navy-ink', 'info-ink']) {
    assert.ok(ratio(token(light, name), '#e7eef5') >= 4.5, name + ' on the pale chip');
    for (const card of ['#1b2c44', '#192231', '#262b36', '#10151a']) assert.ok(ratio(token(dark, name), card) >= 4.5, name + ' on ' + card);
  }
  const [, teal, pale] = html.match(/--teal:(#0c726d);--teal-light:(#dbf0ef);/);
  assert.ok(ratio(teal, pale) >= 4.5, 'Copy, Shared and HSN');
  const plain = [...(html + css).matchAll(/([^{}]*)\{[^{}]*(?<![-\w])color:var\(--navy\)/g)].map(m => m[1].trim()).filter(sel => !/html:not\(\.dark\)|\.rc-|\.auth-|request-mode/.test(sel) && sel.length < 200);
  assert.deepEqual(plain, [], 'navy letters always use the shade that follows the theme');
});
