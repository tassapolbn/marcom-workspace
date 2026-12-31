import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {overview} from './overview-page.mjs';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function slice(a,b){const i=source.indexOf(a);return source.slice(i,source.indexOf(b,i));}
const deadlines=owners=>overview({shared:[{id:'shared',topic:'Shared work',due:2,assignees:owners}]});
test('unowned deadlines appear once on their day and in the full list, and open the Event Board',()=>{
  const h=deadlines([]);
  assert.equal(h.strip()[3][2],'nobody 1');
  for(const where of ['on its day','in the full list']){
    assert.equal(h.all('.ov-dl').length,1,where);
    const row=h.one('.ov-dl');
    assert.match(row.textContent,/No owner/);
    assert.equal(row.getAttribute('onkeydown'),'ovRowKey(event)');
    h.press(row);assert.deepEqual(h.opened.pop(),['board','shared']);
    h.press(h.one('#ov-week-sum .ov-fpill'));
  }
});
test('owned shared deadlines keep their initial and shared deadlines show every owner once',()=>{
  const row=owners=>deadlines(owners).one('.ov-dl'),initials=el=>el.querySelectorAll('.ov-dl-who[data-member]').map(x=>x.dataset.member+' '+x.textContent);
  assert.doesNotMatch(row(['dew']).textContent,/No owner/);
  assert.deepEqual(initials(row(['dew'])),['dew D']);
  const many=row(['boss','dew','o']);
  assert.deepEqual(initials(many),['boss B','dew D','o O']);
  assert.match(many.textContent,/Boss, Dew, O/);
  assert.equal(many.getAttribute('onclick'),"ovShowTask('boss','shared')");
  const all=row(['boss','dew','o','junior']),extra=all.querySelector('.ov-dl-extra');
  assert.deepEqual([initials(all).length,extra.textContent,extra.getAttribute('aria-hidden')],[3,'+1','true']);
  assert.match(all.textContent,/Boss, Dew, O, Eye/,'every name is written out');
});
test('Event Board rows expose task ids and opening a task expands, scrolls and marks it',()=>{
  assert.match(source,/data-id="'\+esc\(t.id\)\+'" onclick="/);
  const classes=new Set();let scrolled=false,delay,cleanup;
  const row={getAttribute:()=> 'shared',classList:{remove:c=>classes.delete(c),add:c=>classes.add(c)},scrollIntoView:()=>{scrolled=true;}};
  let folded=false,pressed=0;
  const card={classList:{contains:()=>folded},querySelector:()=>({click(){pressed++;folded=false;}})};
  const tick={checked:false},menu={tagName:'SELECT',blur(){doc.activeElement=null;}},drawn=[],task={id:'shared'};
  const doc={activeElement:menu,getElementById:id=>id==='evb-body'?{querySelectorAll:()=>[row]}:id==='evb-card'?card:id==='evb-show-done'?tick:null};
  const ctx=vm.createContext({window:{evbRender:()=>drawn.push([doc.activeElement,ctx.evbShowDone])},evtList:()=>[task],MarcomEventBoard:{labelOf:()=>''},
    evbOpen:{},evbMore:{},evbShowDone:false,flt:'Another event',document:doc,
    motionBehavior:()=> 'auto',setTimeout:(f,d)=>{cleanup=f;delay=d;}});
  vm.runInContext(slice('  function evbShow(){','  window.evbShowEvent=')+slice('  window.evbShowTask=function(id){','  window.evbShowMore='),ctx);
  ctx.window.evbShowTask('shared');
  assert.ok(drawn.length===1&&drawn[0][0]===null&&drawn[0][1]===false,'drawn at once, also while a menu of the board had the keyboard; finished cards stay away');
  assert.equal(ctx.evbOpen.Other,true);assert.equal(ctx.evbMore.Other,true);
  assert.equal(ctx.flt,'');assert.ok(scrolled);assert.ok(classes.has('tc-found'));
  assert.equal(delay,2400);cleanup();assert.ok(!classes.has('tc-found'));
  assert.equal(pressed,0,'an open board stays as it is');
  folded=true;scrolled=false;ctx.window.evbShowTask('shared');
  assert.ok(pressed===1&&scrolled&&!folded,'a folded board opens first');assert.equal(tick.checked,false);
  for(const status of ['done','canceled']){ctx.evbShowDone=tick.checked=false;task.status=status;ctx.window.evbShowTask('shared');assert.ok(drawn.at(-1)[1]&&tick.checked,'a card that is '+status+' brings the completed ones along');}
});
