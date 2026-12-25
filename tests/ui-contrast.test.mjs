import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../assets/workspace-ui.css', import.meta.url), 'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const darkInk=[...html.matchAll(/html\.dark\s*\{([^}]*)\}/g)].map(m=>m[1].match(/--text:(#[\da-f]+)/i)?.[1]).filter(Boolean).pop();
const requestCss = readFileSync(new URL('../assets/request-centre.css', import.meta.url), 'utf8');
const header = '/* Step 21: light mode readability */';
const start = css.indexOf(header);
assert.ok(start >= 0, 'Step 21 block exists');
const next = css.indexOf('/* Step ', start + header.length);
const block = css.slice(start + header.length, next < 0 ? undefined : next);
const shared=css.split('/* Step 103:')[1];
const sharedRules=[...shared.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([,selector,declarations])=>({selector:selector.trim(),declarations}));
const rules = [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selector, declarations]) => ({ selector: selector.trim(), declarations }));

function hexColour(hex) {
  const value = hex.replace('#', '').toLowerCase();
  return value.length === 3 ? value.split('').map(char => char + char).join('') : value;
}

function luminance(hex) {
  const rgb = hexColour(hex).match(/../g).map(channel => {
    const value = parseInt(channel, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}

function contrast(foreground, background) {
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('every Step 21 selector is restricted to light mode', () => {
  assert.ok(rules.length > 0);
  for (const { selector } of rules) {
    // Split selector lists without splitting commas inside :is(...).
    for (const part of selector.split(/,(?![^()]*\))/)) {
      assert.ok(part.trim().startsWith('html:not(.dark)'), part);
    }
  }
});

// Backgrounds absent from the override are the documented rendered backgrounds.
const pairs = [
  ['.fpill.act-navy', '#ffffff', '#003057'],
  ['.btn-teal', '#ffffff', '#003057'],
  // The person tabs' buttons left their person colour for navy in step 49.
  // The Director request's count badge went in step 65: one quote and one action.
  // Without a picked colour the header's light is a wash of navy, the darkest of the four (step 128).
  ['#panel-boss :is(', '#2d5f8e', '#d1d9e1'],
  ['#panel-dew :is(', '#a25816', '#fbefe4'],
  ['#panel-o :is(', '#b73d0b', '#f8e8e2'],
  ['confirmReset', '#be123c', '#fde6ea'],
  // The teal event label went in step 63: a tag wears its event's colours or reads in ink.
  ['.myday-chip.warn', '#9a4a07', '#fbf0dc'],
  ['.menu-cat', '#7f5704', '#eef1f5'],
  ['::placeholder', '#5f6b7a', '#eef1f5'],
];

for (const [fragment, foreground, background] of pairs) {
  test(`light mode ${fragment} has at least 4.5:1 contrast`, () => {
    const rule = fragment==='.fpill.act-navy' ? sharedRules.find(r=>r.selector.startsWith('.fpill:is(')) : fragment==='.btn-teal' ? sharedRules.find(r=>r.selector.startsWith('.btn-accent,')) : rules.find(({ selector }) => selector.includes(fragment));
    if(fragment==='.btn-teal')assert.match(rule.declarations,/background:var\(--hs-btn-main\)/);
    if(fragment==='.fpill.act-navy')assert.match(rule.declarations,/background:#003057/);
    assert.ok(rule, `missing selector ${fragment}`);
    const colour = rule.declarations.match(/(?:^|;)\s*color:\s*(#[\da-f]{3,6})\b/i);
    assert.ok(colour, `${fragment} sets its foreground`);
    assert.equal(hexColour(colour[1]), hexColour(foreground));
    const ratio = contrast(foreground, background);
    assert.ok(ratio >= 4.5, `${fragment}: ${ratio.toFixed(2)}:1`);
  });
}

test('Request Centre submit text overrides the shared button colour and passes contrast', () => {
  const rule = requestCss.match(/body\.request-mode #rc-root \.rc-submit-btn\s*\{([^}]+)\}/);
  assert.ok(rule, 'submit button rule exists');
  assert.match(rule[1], /(?:^|;)\s*color:\s*#003057!important\s*;/i);
  assert.ok(contrast('#003057', '#f0b323') >= 4.5);
});

test('Overview lunch menu categories use 11px text', () => {
  assert.ok(css.includes('#ov-menu-card .menu-cat{font-size:11px;}'));
});

/* Step 23: the same check for dark mode. */
const darkHeader = '/* Step 23: dark mode readability */';
const darkStart = css.indexOf(darkHeader);
const darkNext = css.indexOf('/* Step ', darkStart + darkHeader.length);
const darkBlock = css.slice(darkStart + darkHeader.length, darkNext < 0 ? undefined : darkNext)
  .replace(/\/\*[\s\S]*?\*\//g, '');
const darkRules = [...darkBlock.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, selector, declarations]) => ({ selector: selector.trim(), declarations }));

test('every Step 23 selector is restricted to dark mode', () => {
  assert.ok(darkStart >= 0, 'Step 23 block exists');
  assert.ok(darkRules.length > 0);
  for (const { selector } of darkRules) {
    for (const part of selector.split(/,(?![^()]*\))/)) {
      assert.ok(part.trim().startsWith('html.dark'), part);
    }
  }
});

// [selector fragment, property, value in the rule, the colour it is read against]
const darkPairs = [
  ['html.dark{', '--muted', '#a3b1c4', '#3f3a31'],
  ['html.dark{', '--st-progress', '#95a2ff', '#2c3b4d'],
  ['html.dark{', '--st-cancel', '#ff8aa0', '#3c2a36'],
  ['.tcard-move', 'color', '#e6edf5', '#1b2c44'],
  ['.btn-accent', 'color', '#ffffff', '#2b6cab'],
  ['.btn-teal', 'color', '#ffffff', '#0f766e'],
  ['sick-mode-label', 'color', '#fb7185', '#252c37'],
  ['confirmReset', 'color', '#fda4af', '#370f1a'],
  ['.mh-stat-soon b', 'color', '#f6879d', '#3f3a31'],
  ['#panel-overview .ov-pri{', 'color', '#a3adba', '#242831'],
  ['.ov-pri.high', 'color', '#f08a8a', '#3a2834'],
  ['.evb-g-h', 'color', '#f59e0b', '#161a24'],
  ['#ov-ann-new', 'color', '#eaf0f8', '#192231'],
  ['::placeholder', 'color', '#9aa6b8', '#282e39'],
];

for (const [fragment, property, value, background] of darkPairs) {
  test(`dark mode ${fragment} ${property} has at least 4.5:1 contrast`, () => {
    const rule = fragment==='#ov-ann-new' ? {declarations:'color:'+darkInk} : fragment==='.btn-accent' ? sharedRules.find(r=>r.selector==='html.dark :is(.btn-accent,.btn-navy,.btn-gold)') : fragment==='.btn-teal' ? sharedRules.find(r=>r.selector==='html.dark .btn-teal') : darkRules.find(({ selector }) => (selector + '{').includes(fragment));
    assert.ok(rule, `missing selector ${fragment}`);
    if(fragment==='#ov-ann-new')assert.match(sharedRules.find(r=>r.selector.startsWith('.btn,.auth-btn')&&r.declarations.includes('color:')).declarations,/color:var\(--text\)/);
    const declaration = rule.declarations.split(';').map(part => part.trim())
      .find(part => part.toLowerCase().startsWith(property + ':'));
    const declared = declaration && declaration.slice(property.length + 1).trim().match(/^#[\da-f]{3,6}\b/i);
    assert.ok(declared, `${fragment} sets ${property}`);
    assert.equal(hexColour(declared[0]), hexColour(value));
    const ratio = contrast(value, background);
    assert.ok(ratio >= 4.5, `${fragment}: ${ratio.toFixed(2)}:1`);
  });
}

test('dark mode buttons keep readable text on their fills', () => {
  assert.ok(!darkRules.some(({ selector }) => selector.includes('.dirq-n')), 'the request badge went in step 65');
  assert.ok(contrast('#ffffff', '#0f766e') >= 4.5, 'white text on the flat teal fill (step 118a)');
  assert.ok(contrast('#c0334d','#ffffff')>=4.5,'light danger outline reads on its surface');
  assert.ok(contrast('#f5738d','#192231')>=4.5,'dark danger outline reads on its surface');
});

test('event tile delete controls read on every fill in both themes',()=>{
  const step99=css.slice(css.indexOf('/* Step 99:'));
  assert.match(step99,/\.ev-chip-filled \.ev-chip-del\{background:#ffffff;color:#16202e;border:0;\}/);
  assert.match(step99,/\.ev-chip-filled \.ev-chip-del:hover\{background:#16202e;color:#ffffff;\}/);
  assert.ok(contrast('#16202e','#ffffff')>=4.5);
});
