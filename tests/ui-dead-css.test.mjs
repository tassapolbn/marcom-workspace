import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const stylesheet=readFileSync(new URL('../assets/workspace-ui.css',import.meta.url),'utf8');
const stylePattern=/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;
const blocks=Array.from(source.matchAll(stylePattern),match=>match[1]);
const removed=[
  'ov-focus-card','ov-focus-h','ov-focus-sub','ov-focus-list','ov-focus-row',
  'ov-focus-clear','ov-fitem','ov-fi-topic','ov-fi-who','ov-fi-due',
  'fd-over','fd-today','fd-event','ov-today-line','tl-chip','tl-warn',
  'ov-avail-card','ov-avail','ov-mem','ov-mem-top','ov-mem-av','ov-mem-id',
  'ov-mem-name','ov-mem-role','ov-mem-bot','ov-mem-load','ov-st',
  'avl-card','avl-wrap','avl-row','avl-dot','avl-nm','avl-st','avl-note',
  'ov-hm','ov-hm-top','ov-hm-name','ov-hm-val','ov-hm-bar','ov-hm-fill',
  'ov-lv-name','ov-lv-stats','ov-main-list-grid','ov-ann-row','ov-ann-row-single',
  // Step 37: the five number tiles and the old Team today rows.
  'ov-stats','ov-stat','ov-stat-ic','ov-stat-num','ov-stat-lbl','ov-stat-top','ov-stat-main','ov-stat-subs',
  'ov-s-red','ov-s-gold','ov-s-navy','ov-s-blue','ov-s-purple','ov-s-green','ov-sub-bad','ov-sub-up',
  'team-card','team-row','team-av','team-who','team-name','team-role','team-st','team-load','team-lvl',
  'team-bar','team-fill','team-meta',
  // Step 40: the status chip and the "close to deadline" dot on task cards.
  'tcard-sicon','dl-dot',
  // Step 43: the "DAY AGENDA" label above the selected day.
  'ov-agenda-eyebrow',
  // Step 48: the Overview's own search box; the header search finds everything.
  'ov-search','ov-search-box','ov-search-input','ov-search-clear','ov-search-results',
  'ov-sr','ov-sr-head','ov-sr-ic','ov-sr-b','ov-sr-label','ov-sr-sub','ov-sr-arrow',
  // Step 63: the second event chip on shared cards; every card shows one event tag.
  'mb-evt',
  // Step 64: the payday panel's second bar and badges, the Team today calendar
  // note (now in Settings), and the dashed "No tasks" box.
  'sal-cell-prog','sal-divider-prog','sal-bar','sal-bar-fill','sal-pct','sal-cycle','sb-soon','sb-reg',
  'ov-team-note','team-note','kb-empty',
  // Step 65: the Director request's count badge.
  'dirq-n',
  // Step 99: Coming up uses shared filled event tiles.
  'ov-cdn','ov-cdn-d','ov-cdn-n','ov-cdn-u','ov-cdn-b','ov-cdn-name','ov-cdn-sub','ov-cdn-tag',
  'evt-green','evt-amber','evt-red','evt-grey','evt-calm',
  // Step 126: the filters and second lines of the old deadline list, the old strip
  // of people, "Coming up" inside the Event Board and the band under the columns.
  'ov-dl-filters','ov-dl-sub','tm-id','tm-b','tm-n','tm-s','tm-wait','tm-clear','tm-calm',
  'ov-team-sep','ov-team-sum-w','ov-team-done','evb-soon','ov-wide'
];
// These names still occur in markup or JavaScript, including legacy renderers.
const retained=[
  'uxp-today-card','uxp-today-row','uxp-avail','uxp-chip','uxp-chip-n',
  'uxp-chip-l','uxp-pill','uxp-dot','ov-st-ok','ov-st-leave','ov-st-sick',
  'ov-lv','ov-lv-pill','ov-qa','ov-qa-btn'
];
function selectors(css){
  return Array.from(css.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{/g),match=>match[1].trim())
    .filter(selector=>!selector.startsWith('@')).join('\n');
}
const inlineSelectors=blocks.map(selectors).join('\n');
const selectorName=name=>new RegExp('[.#]'+name+'(?![\\w-])');
const outsideStyles=[source.replace(stylePattern,''),
  ...readdirSync(new URL('../assets/',import.meta.url)).filter(name=>name.endsWith('.js'))
    .map(name=>readFileSync(new URL('../assets/'+name,import.meta.url),'utf8'))
].join('\n');

test('removed Overview names have no markup or JavaScript references',()=>{
  for(const name of removed){
    assert.doesNotMatch(outsideStyles,new RegExp('(?<![\\w-])'+name+'(?![\\w-])'),name+' is still referenced');
  }
});

test('every inline style block is free of removed Overview selectors',()=>{
  assert.ok(blocks.length>0,'inline style blocks must be found');
  for(const name of removed){
    assert.doesNotMatch(inlineSelectors,selectorName(name),name+' still has a CSS selector');
  }
});

test('referenced Overview names keep their styles',()=>{
  for(const name of retained){
    assert.match(outsideStyles,new RegExp('(?<![\\w-])'+name+'(?![\\w-])'),name+' is no longer referenced');
    assert.match(inlineSelectors,selectorName(name),name+' lost its CSS selector');
  }
});

test('key live Overview, widget, team and event styles remain',()=>{
  for(const name of ['ov-card','widget','evb-g']){
    assert.match(inlineSelectors,selectorName(name),name+' lost its CSS selector');
  }
  // The team (steps 37 and 126) and the week ahead keep their styles.
  assert.match(outsideStyles,/class="ov-team" id="ov-team"/);
  assert.match(outsideStyles,/class="tm tint-/);
  for(const name of ['ov-team','ov-team-list','tm','tm-mono','tm-st','tm-x','tm-lv','ov-dl','ov-dl-main','ov-wd','ov-week-on','ov-soon']){
    assert.match(selectors(stylesheet),selectorName(name),name+' lost its CSS selector');
  }
});

test('the removed names are gone from the shared stylesheet too',()=>{
  const sheet=selectors(stylesheet);
  for(const name of removed){
    assert.doesNotMatch(sheet,selectorName(name),name+' still has a selector in workspace-ui.css');
  }
});
