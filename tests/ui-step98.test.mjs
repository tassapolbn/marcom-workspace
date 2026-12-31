import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/workspace-ui.css',import.meta.url),'utf8');
const step98=css.split('/* Step 98:')[1].split('/* Step ')[0];
const desktop=step98.split('@media(min-width:601px){')[1].split('@media')[0];
function rule(block,selector){
  const start=block.indexOf(selector+'{');
  assert.ok(start>=0,selector+' has a rule');
  return block.slice(start+selector.length+1,block.indexOf('}',start));
}
function source(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a);
  assert.ok(a>=0&&b>a);
  return html.slice(a,b);
}

/* Exercise the real dock builder, click handler and minute callback with a
   local clock, so the date cannot silently depend on opening the Overview. */
function dock({expanded=false,lunchFirst=false}={}){
  const nodes=[];
  function node(){
    const classes=new Set();
    const el={children:[],parentNode:null,attributes:{},className:'',
      classList:{contains:c=>classes.has(c),add:c=>classes.add(c),toggle(c,on){if(on)classes.add(c);else classes.delete(c);}},
      setAttribute(k,v){this.attributes[k]=v;},
      appendChild(child){
        if(child.parentNode)child.parentNode.children=child.parentNode.children.filter(n=>n!==child);
        this.children.push(child);child.parentNode=this;return child;
      },
      insertAdjacentElement(where,child){
        assert.equal(where,'afterend');
        const parent=this.parentNode;
        parent.children.splice(parent.children.indexOf(this)+1,0,child);child.parentNode=parent;
      }};
    nodes.push(el);return el;
  }
  const body=node(),header=node(),salary=node();salary.id='salary-card';
  body.appendChild(header);body.appendChild(salary);
  if(lunchFirst){const lunch=node();lunch.id='lunch-banner';body.appendChild(lunch);}
  let clock='2026-11-13T23:59:30';
  class LocalDate extends Date{constructor(...args){super(...(args.length?args:[clock]));}}
  const timers=[];
  const document={body,createElement:node,
    getElementById:id=>nodes.find(n=>n.id===id)||({
      'sal-days':{textContent:'17'},'sal-date':{textContent:'Mon, 30 November'}
    })[id]||null,
    querySelector:s=>s==='.app-header'?header:null};
  vm.runInNewContext(source('  function dockSalary(){','  /* iPhone (step 47)')+'dockSalary();',{
    document,window:{},esc:String,Date:LocalDate,
    localStorage:{getItem:()=>expanded?'0':'1',setItem(){}},
    setInterval:(callback,ms)=>timers.push({callback,ms})
  });
  return {body,header,salary,timers,get:document.getElementById,setClock(value){clock=value;}};
}

test('the date belongs to the shared payday row outside the salary details, even when lunch was built first',()=>{
  const d=dock({lunchFirst:true}),date=d.get('uxp-sal-today'),toggle=d.get('uxp-sal-toggle');
  assert.equal(date.className,'uxp-sal-today');
  assert.equal(date.textContent,'Friday, 13 November 2026');
  assert.equal(date.parentNode,toggle.parentNode);
  assert.equal(date.parentNode,d.get('lunch-banner').parentNode);
  assert.equal(date.parentNode.parentNode,d.salary.parentNode);
  assert.equal(d.body.children[0],d.header);
  assert.equal(d.body.children[1],d.get('uxp-salary-dock'));
  assert.match(rule(desktop,'.uxp-sal-today'),/order:1;flex-shrink:0;margin-left:auto;/,'the date stays at the right even if lunch is appended later');
});

test('the minute repaint crosses midnight with salary details open or closed, and clicks preserve the date',()=>{
  for(const expanded of [false,true]){
    const d=dock({expanded}),date=d.get('uxp-sal-today'),toggle=d.get('uxp-sal-toggle');
    assert.equal(d.timers.length,1);
    assert.equal(d.timers[0].ms,60000);
    assert.equal(toggle.attributes['aria-expanded'],String(expanded));
    d.setClock('2026-11-14T00:00:30');d.timers[0].callback();
    assert.equal(date.textContent,'Saturday, 14 November 2026');
    toggle.onclick();
    assert.equal(toggle.attributes['aria-expanded'],String(!expanded));
    assert.equal(date.textContent,'Saturday, 14 November 2026');
    d.setClock('2027-01-01T00:00:30');d.timers[0].callback();
    assert.equal(date.textContent,'Friday, 1 January 2027');
  }
});

test('the date is quiet desktop text and the obsolete Overview date and styles are removed',()=>{
  assert.match(rule(step98,'.uxp-sal-today'),/display:none;font-size:13px;font-weight:600;color:var\(--muted\);white-space:nowrap;/);
  assert.match(rule(desktop,'.uxp-sal-today'),/display:block;/);
  assert.doesNotMatch(html+css,/ov-datesub|ov-hello|ov-topbar/);
  const shell=source("  var SHELL=''",'  /* ---------- layout:');
  assert.match(shell,/'<\/div>'\s*\+'<div class="ov-first">'/,'the work immediately follows the announcement slot');
  assert.match(rule(css,'#ov-top'),/margin-bottom:var\(--sp-4,16px\)/);
  assert.match(rule(css,'#ov-top>#ov-ann-card'),/margin:0;/);
});

test('desktop uses an 8 + 40 + 8 top gap and a 56px page end, keeping the phone floating-control allowance',()=>{
  assert.match(rule(desktop,'.salary-dock'),/margin-top:8px;/);
  assert.match(rule(desktop,'.uxp-sal-bar'),/height:40px;flex-wrap:nowrap;align-items:center;margin:0;/);
  assert.match(rule(desktop,'.uxp-sal-toggle'),/height:40px;min-height:40px;/);
  assert.match(rule(desktop,'.tab-panel'),/padding-top:8px;padding-bottom:56px;/);
  assert.match(rule(desktop,'#panel-overview .ov-more'),/margin-bottom:0;/,'the last card adds no extra margin to the page end');
  assert.match(css,/\.tab-panel\{padding-bottom:calc\(160px \+ var\(--float-lift\)\);\}/);
  assert.doesNotMatch(step98,/max-width:600px|--float-lift|--dock-h/,'nothing here changes the phone');
});

test('the heading of the team: what is done beside the title, refresh at the end, and a next meeting under them',()=>{
  const shell=source("  var SHELL=''",'  /* ---------- layout:'),step126=css.split('/* Step 126:')[1];
  assert.match(shell,/Team this week<\/div><span class="ov-team-sum" id="team-sum"><\/span><span class="ov-team-report" id="ov-team-report"><\/span><button type="button" class="ov-mini-btn"/);
  assert.match(step126,/\.ov-team-head \.ov-mini-btn\{margin-left:auto;\}\s*\.ov-team-next\{flex:1 0 100%;\}/);
  assert.match(css,/@media\(max-width:600px\),\(pointer:coarse\)\{[^@]*#panel-overview \.ov-mini-btn/,'a finger has 44px for it (step 104)');
  assert.match(shell,/onclick="avlRefresh\(true\)" title="Refresh availability" aria-label="Refresh availability"/);
});
