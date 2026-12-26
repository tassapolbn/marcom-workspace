import assert from 'node:assert/strict';
import test from 'node:test';
import {read,plain,tick,fixture,added,page} from './sheet-page.mjs';

function bare(card){return {who:card.who,id:card.id,task:card.task};}
function listed(cards){return plain(cards.map(bare));}
function batches(h){
  return h.calls.map(function(body){return [body.action,body.check,body.cards?.length];});
}

test('a shared card edited in flight updates the retained row, cancels one and links the new one',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), edits=[], edit=h.w.sheetSyncEdit;
  h.w.sheetSyncEdit=function(who,id,before,after,ref){
    edits.push({who,id,before:plain(before),after:plain(after),ref});
    return edit(who,id,before,after,ref);
  };
  var card=h.card('shared','junior',{__src:'event',assignees:['dew','o'],dueDate:'2026-12-18'});
  var sent=h.w.sheetSyncMany([card]);
  await tick();
  assert.equal(h.inFlight,1);
  var current=db.get('event_tasks/shared');
  Object.assign(current,{topic:'New title',status:'done',done:true,dueDate:'2026-12-23',assignees:['dew','boss']});
  await sent;
  assert.equal(edits.length,1);
  assert.deepEqual([edits[0].who,edits[0].id,edits[0].after.__src],['junior','shared','event']);
  assert.ok(edits[0].ref===card.ref);
  assert.deepEqual(edits[0].before,{...card.task,sheetRows:h.updates[0].change.sheetRows});
  assert.deepEqual(edits[0].after.sheetRows,h.updates[0].change.sheetRows);
  var due=new Date('2026-12-23T00:00:00+07:00');
  assert.deepEqual([2,4,5].map(function(col){return f.cell('Dew',6,col).v;}),['New title',due,'Completed']);
  assert.deepEqual([2,3,4].map(function(col){return f.cell('Boss',5,col).v;}),['New title','Completed',due]);
  assert.equal(f.cell('O',7,4).v,'CANCELLED');
  assert.deepEqual(current.sheetRows,{
    dew:{tab:'Dew',row:6,title:'New title'},o:{tab:'O',row:7,title:'Task shared'},
    boss:{tab:'Boss',row:5,title:'New title'}
  });
  assert.equal(h.updates.length,2);
  assert.equal(h.updates[1].change.lastEditedBy,'editor');
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('a changed date alone sends just that column and a changed owner alone moves the work',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db);
  var sent=h.w.sheetSyncMany([h.card('dated','boss',{dueDate:'2026-12-21'}),
    h.card('moved','boss',{__src:'event',owner:'dew'})]);
  await tick();
  db.get('boss_tasks/dated').dueDate='2026-12-23';
  db.get('event_tasks/moved').owner='junior';
  await sent;
  assert.deepEqual(h.calls.slice(2).map(function(c){return [c.action,c.who];}),
    [['update','boss'],['update','dew'],['append','junior']]);
  assert.deepEqual(h.calls[2].values,{'due date':{date:'2026-12-23'}});
  assert.deepEqual(f.cell('Boss',5,4).v,new Date('2026-12-23T00:00:00+07:00'));
  assert.equal(f.cell('Dew',6,5).v,'Cancel');
  assert.equal(f.cell('Eye',7,2).v,'Task moved');
  assert.equal(f.cell('Eye',7,3).v,'Not started');
  assert.equal(h.maxCalls,1);
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('a person who has left a shared card in flight gets a cancelled row, and the other row is left alone',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db);
  var sent=h.w.sheetSyncMany([h.card('left','boss',{__src:'event',assignees:['dew','o']})]);
  await tick();
  db.get('event_tasks/left').assignees=['dew'];
  await sent;
  assert.deepEqual(h.calls.slice(2).map(function(c){return [c.action,c.who];}),[['update','o']]);
  assert.deepEqual([f.cell('Dew',6,5).v,f.cell('O',7,4).v],['Ready to do!','CANCELLED']);
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

/* What stands in the status column of each tab, for the rows of one card. */
function states(f,title){
  return Object.fromEntries([['Boss',3,2],['Dew',5,2],['O',4,1],['Eye',3,2]].map(function([tab,col,name]){
    var row=0, last=f.sheets[tab].getLastRow();
    for(var i=1;i<=last;i++)if(f.cell(tab,i,name).v===title)row=i;
    return [tab,row?f.cell(tab,row,col).v:''];
  }).filter(function(x){return x[1];}));
}
/* The sheet has written the rows, and its answer gets lost on the way. */
function lossy(f,which){
  var lost=0;
  return async function(body){
    var res=await f.post(body);
    return which(body)&&!lost++?{ok:false,error:'network'}:res;
  };
}

test('an answer that got lost: the rows are looked for once more, and what somebody has written in them since stays',async function(t){
  for(var way of ['as it was','made again here','changed']){
    var f=fixture(t), db=new Map(), h=page(lossy(f,function(body){return body.action==='sync'&&!body.check;}),db);
    var sent=h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['boss','dew']})]), next;
    await tick();
    if(way==='as it was'){
      await tick();await tick();
      f.cell('Boss',5,3).v='In progress';
      assert.equal((await sent)[0].task.sheetRows.boss.row,5);
      assert.deepEqual(states(f,'Task plan'),{Boss:'In progress',Dew:'Ready to do!'});
      assert.deepEqual([batches(h),Object.keys(db.get('event_tasks/plan').sheetRows),h.toasts,h.errors],[[['sync',true,2],['sync',false,2],['sync',true,2]],['boss','dew'],[],[]]);
      continue;
    }
    if(way==='changed')db.get('event_tasks/plan').assignees=['junior','dew'];
    else next=h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['junior','dew']})]);
    await sent;await next;
    assert.deepEqual(states(f,'Task plan'),{Boss:'Canceled',Dew:'Ready to do!',Eye:'Not started'},way);
    var told=h.calls.flatMap(function(c){return c.cards||[c];}).filter(function(x){return /^cancel/i.test(x.values.status);}).map(function(x){return x.who;});
    assert.deepEqual(Array.from(new Set(told)),['boss'],way+': nobody else is called canceled in between');
    assert.deepEqual([f.sheets.Boss,f.sheets.Dew,f.sheets.Eye].map(function(sheet){return sheet.inserts.length;}),[1,1,1],way+': one row each');
    assert.deepEqual([h.toasts,h.errors],[[],[]],way+': they are there, so nobody is told that they are not');
  }
});

test('the same when its row went by itself, because its title stands in the sheet already',async function(t){
  var f=fixture(t), db=new Map(), lost=0, h=page(async function(body){
    var res=await f.post(body);
    if(body.action!=='append'||lost++)return res;
    f.cell('Boss',res.row,3).v='In progress'; /* by hand, in that very moment */
    return {ok:false,error:'network'};
  },db);
  f.sheets.Boss.rows.push({cells:[{v:'',f:''},{v:'Task plan',f:''}],metadata:[]});f.sheets.Boss.maxRows++;
  await h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['boss']})]);
  var row=db.get('event_tasks/plan').sheetRows.boss.row;
  assert.equal(f.cell('Boss',row,3).v,'In progress');
  assert.deepEqual(h.calls.map(function(c){return [c.action,c.check];}),[['sync',true],['append',undefined],['sync',true]]);
  assert.deepEqual(f.sheets.Boss.rows.map(function(r,i){return r.metadata.length?i+1:0;}).filter(Boolean),[row],'the one that was typed by hand stays as it is');
  assert.deepEqual([h.toasts,h.errors],[[],[]]);
});

test('an answer that says no is an answer: nothing is looked for again',async function(){
  for(var error of ['unauthorised','busy']){
    var h=page(function(){return {ok:false,error:error};},new Map());
    await h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['boss','dew']})]);
    assert.equal(h.calls.length,1,error);
    assert.equal(h.toasts.length,1,error);
    assert.match(h.toasts[0][0],/^The cards were saved, but 2 rows were not added to the Google Sheet/);
  }
});

test('the same with an older script: it cannot look for that row, and it leaves the rows of the others alone',async function(t){
  var f=fixture(t), db=new Map(), h=page(lossy({post:function(body){return body.action==='sync'?{ok:false,error:'unknown action'}:f.post(body);}},function(body){return body.action==='append'&&body.who==='boss';}),db);
  var sent=h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['boss','dew']})]);
  await tick();
  db.get('event_tasks/plan').assignees=['junior','dew'];
  await sent;
  assert.deepEqual(states(f,'Task plan'),{Boss:'Not started',Dew:'Ready to do!',Eye:'Not started'});
  assert.deepEqual(h.errors,[]);
});

test('a card that gets another id keeps its rows: they answer to the one it was made with, and nothing else changes in them',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db);
  await h.w.sheetSyncMany([h.card('p_ev_a','boss',{__src:'event',assignees:['boss','dew'],dueDate:'2027-02-01'})]);
  var before=Object.assign({id:'p_ev_a',__src:'event'},db.get('event_tasks/p_ev_a')), card=h.card('own','boss',Object.assign({},before,{firstId:'p_ev_a',__src:undefined,assignees:undefined,owner:undefined}));
  f.cell('Boss',5,3).v='In progress'; /* by hand */
  h.calls.length=0;h.updates.length=0;
  await h.w.sheetSyncEdit('boss','own',before,card.task,card.ref);
  assert.deepEqual(h.calls.map(function(c){return [c.who,c.cardId,c.row,c.title,c.values];}),[['dew','p_ev_a',6,'Task p_ev_a',{status:'Cancel'}]]);
  assert.deepEqual(states(f,'Task p_ev_a'),{Boss:'In progress',Dew:'Cancel'});
  /* Its rows are found wherever they stand. */
  f.sheets.Boss.rows.splice(4,0,{cells:[{v:'',f:''}],metadata:[]});f.sheets.Boss.maxRows++;h.calls.length=0;
  await h.w.sheetMoveMany([{id:'own',who:'boss',ref:card.ref,before:card.task,after:Object.assign({},card.task,{dueDate:'2027-02-08'})}]);
  assert.deepEqual(f.cell('Boss',6,4).v,new Date('2027-02-08T00:00:00+07:00'));
  assert.deepEqual([h.toasts,h.errors],[[],[]]);
});

test('everything that is said to the Sheet about a card names the id it was made with, and what comes back is kept under the one it has now',async function(t){
  var links={boss:{tab:'Boss',row:5,title:'Task now'}}, task={topic:'Task now',status:'pending',firstId:'first'};
  for(var [what,act] of [
    ['a new row',function(w,c){return w.sheetSyncNew('boss','now',c.task,c.ref);}],
    ['a change',function(w,c){return w.sheetSyncEdit('boss','now',Object.assign({},c.task,{sheetRows:links}),Object.assign({__src:'event',assignees:['dew']},c.task,{topic:'New'}),c.ref);}],
    ['deleted',function(w,c){return w.sheetSyncCancel('boss','now',Object.assign({},c.task,{sheetRows:links}));}],
    ['there again',function(w,c){return w.sheetSyncRestore('boss','now',Object.assign({},c.task,{sheetRows:links}));}],
    ['a plan',function(w,c){return w.sheetSyncMany([c]);}],
    ['moved along',function(w,c){return w.sheetMoveMany([{id:'now',who:'boss',ref:c.ref,before:Object.assign({},c.task,{sheetRows:links}),after:Object.assign({},c.task,{dueDate:'2027-02-08'})}]);}],
    ['its button',function(w,c){w.cardOn=function(){return Object.assign({},c.task,{sheetRows:{boss:links.boss,dew:{tab:'Dew',row:6,title:'Task now'}}});};w.taskRef=function(){return c.ref;};w.uiConfirm=async function(){return true;};return w.sheetCardButton('boss','now');}]
  ]){
    var h=page(function(body){return body.action==='sync'?added(body):{ok:true,tab:'Boss',row:9};},new Map()), card=h.card('now','boss',task);
    await act(h.w,card);
    var told=h.calls.flatMap(function(c){return c.cards?c.cards.map(function(x){return x.cardId;}):[c.cardId];});
    assert.ok(told.length,what);
    assert.deepEqual(Array.from(new Set(told)),['first'],what);
    assert.ok(h.updates.every(function(u){return u.id==='now';}),what);
    assert.deepEqual([h.updates.length>0,h.errors],[['a new row','a change','a plan','its button'].indexOf(what)>=0,[]],what);
  }
});

test('two cards with one title: when the row of the first one is gone, the first one does not take that of the second',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), both={__src:'event',assignees:['boss'],topic:'Poster',dueDate:'2027-02-01'};
  await h.w.sheetSyncMany([h.card('a','boss',both),h.card('b','boss',both)]);
  var before=Object.assign({id:'a',__src:'event'},db.get('event_tasks/a')), own=h.card('own','boss',Object.assign({},before,{firstId:'a',__src:undefined,assignees:undefined}));
  f.sheets.Boss.rows.splice(4,1); /* by hand: the second Poster stands now where the first one stood */
  assert.equal(f.cell('Boss',5,2).v,'Poster');
  await h.w.sheetSyncEdit('boss','own',before,own.task,own.ref);
  await h.w.sheetMoveMany([{id:'own',who:'boss',ref:own.ref,before:own.task,after:Object.assign({},own.task,{dueDate:'2027-02-08'})}]);
  assert.deepEqual(f.cell('Boss',5,4).v,new Date('2027-02-01T00:00:00+07:00'));
  assert.deepEqual(f.sheets.Boss.rows[4].metadata.map(function(m){return m.value;}).length,1,'and it answers to the second one alone');
  assert.deepEqual(h.toasts.map(function(x){return x[0];}),['The cards were moved, but 1 row in the Google Sheet (Boss) was not changed: not found there.']);
});

/* The type of a card is changed while the plan is still on its way to the Sheet: the old one is gone, and another one stands
   in another list. */
function changed(db,from,to,more){
  var card=db.get(from);
  db.delete(from);
  db.set(to,Object.assign({},plain(card),{firstId:from.split('/')[1]},more));
}
test('a card whose type is changed while its plan is still on its way to the Sheet keeps its rows, and gets to know them',async function(t){
  for(var [from,to,people,more,seen,links] of [
    ['event_tasks/p1','boss_tasks/own',['boss','dew'],{assignees:null},{Boss:'Not started',Dew:'Cancel'},['boss','dew']],
    ['event_tasks/p1','dew_tasks/own',['dew'],{assignees:null,topic:'New',dueDate:'2027-02-08'},{Dew:'Ready to do!'},['dew']],
    /* twice, so that it is among the shared cards again */
    ['event_tasks/p1','event_tasks/again',['boss'],{assignees:['o']},{Boss:'Canceled',O:'Not started'},['boss','o']]
  ]){
    var f=fixture(t), db=new Map(), h=page(f.post,db);
    var sent=h.w.sheetSyncMany([h.card('p1','boss',{__src:'event',assignees:people,topic:'Poster',planRun:'run',dueDate:'2027-02-01'}),h.card('p2','boss',{__src:'event',assignees:['junior'],planRun:'run'})]);
    await tick();
    changed(db,from,to,more);
    await sent;
    assert.deepEqual(states(f,more.topic||'Poster'),seen,to);
    assert.deepEqual(Object.keys(db.get(to).sheetRows),links,to);
    if(more.dueDate)assert.deepEqual(f.cell('Dew',6,4).v,new Date('2027-02-08T00:00:00+07:00'));
    assert.deepEqual(h.looks.map(function(x){return x[0];}).sort(),['boss_tasks','dew_tasks','event_tasks','junior_tasks','o_tasks']);
    assert.ok(h.looks.every(function(x){return x.slice(1).join()==='planRun,==,run';}));
    assert.deepEqual([h.toasts,h.errors],[[],[]]);
  }
});
test('only that card is meant: another one of the plan that has gone is finished, and so is one that nobody can take for it',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), more={__src:'event',assignees:['boss'],planRun:'run'};
  var sent=h.w.sheetSyncMany(['p1','p2'].map(function(id){return h.card(id,'boss',more);}));
  await tick();
  changed(db,'event_tasks/p1','boss_tasks/own');
  db.delete('event_tasks/p2');
  db.set('boss_tasks/older',{topic:'Task p2',planRun:'before',firstId:'p2'}); /* of the plan of last year */
  db.set('dew_tasks/plain',{topic:'Task p2',planRun:'run'});
  await sent;
  assert.deepEqual([states(f,'Task p1'),states(f,'Task p2')],[{Boss:'Not started'},{Boss:'Canceled'}]);
  assert.deepEqual([db.get('boss_tasks/older').sheetRows,db.get('dew_tasks/plain').sheetRows],[undefined,undefined]);
});
test('when nobody can look for it, its row is left alone, and that of the others is not',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), more={__src:'event',assignees:['boss'],planRun:'run',dueDate:'2027-02-01'};
  var sent=h.w.sheetSyncMany(['p1','p2'].map(function(id){return h.card(id,'boss',more);}));
  await tick();
  changed(db,'event_tasks/p1','boss_tasks/own');
  db.get('event_tasks/p2').dueDate='2027-02-08';
  h.look=function(name){if(name==='o_tasks')throw new Error('no connection');};
  await sent;
  assert.deepEqual(states(f,'Task p1'),{Boss:'Not started'});
  assert.deepEqual(f.cell('Boss',6,4).v,new Date('2027-02-08T00:00:00+07:00'));
  assert.equal(h.errors.length,1);
});
test('Undo in the same moment: the card that stands in another list by now gets its row back',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), more={__src:'event',assignees:['boss'],planRun:'run'};
  var list=await h.w.sheetSyncMany(['p1','p2'].map(function(id){return h.card(id,'boss',more);}));
  db.set('boss_tasks/own',Object.assign({},plain(db.get('event_tasks/p1')),{firstId:'p1',assignees:null}));
  await h.undo(list,['p1','p2']);
  assert.deepEqual([states(f,'Task p1'),states(f,'Task p2')],[{Boss:'Not started'},{Boss:'Canceled'}]);
  assert.equal(db.get('boss_tasks/own').sheetRows.boss.row,5);
  assert.deepEqual([h.toasts,h.errors],[[],[]]);
});

test('an unchanged plan reads every card together after all saves without extra Sheet calls',async function(t){
  var f=fixture(t), h=page(f.post,new Map()), cards=h.cards(4);
  cards.push(h.card('shared','boss',{__src:'event',owner:'dew'}));
  await h.w.sheetSyncMany(cards);
  assert.deepEqual(h.reads,cards.map(function(card){
    return {path:card.ref.id+'/'+card.id,saving:0,calls:2};
  }));
  assert.equal(h.maxReads,cards.length);
  assert.equal(h.reading,0);
  assert.equal(h.updates.length,cards.length);
  assert.deepEqual(batches(h),[['sync',true,5],['sync',false,5]]);
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('an unchanged shared card with a protected tab does not try a second append',async function(t){
  var f=fixture(t,{protectedO:true}), h=page(f.post,new Map());
  await h.w.sheetSyncMany([h.card('partial','boss',{__src:'event',assignees:['dew','o']})]);
  assert.equal(h.reads.length,1);
  assert.deepEqual(batches(h),[['sync',true,2],['sync',false,1]]);
  assert.equal(f.sheets.Dew.inserts.length,1);
  assert.equal(f.sheets.O.inserts.length,0);
  assert.equal(h.toasts.length,1);
  assert.deepEqual(h.errors,[]);
});

test('manual deletion and immediate Undo during the first message cancel each missing row once',async function(t){
  for(var undo of [false,true]){
    var f=fixture(t), db=new Map(), h=page(f.post,db);
    var sent=h.w.sheetSyncMany([h.card('keep'),h.card('gone','boss',{__src:'event',assignees:['dew','o']})]);
    await tick();
    assert.equal(h.inFlight,1);
    db.delete('event_tasks/gone');
    if(undo)await h.w.sheetCancelMany(sent,['gone']);
    await sent;
    assert.deepEqual(batches(h),[['sync',true,3],['sync',false,3],['sync',true,2],['sync',false,2]]);
    assert.equal(f.cell('Boss',5,3).v,'Not started');
    assert.equal(f.cell('Dew',6,5).v,'Cancel');
    assert.equal(f.cell('O',7,4).v,'CANCELLED');
    assert.deepEqual(h.reads.map(function(r){return r.path;}),['boss_tasks/keep','event_tasks/gone','event_tasks/gone']);
    assert.deepEqual([h.errors,h.toasts],[[],[]]);
  }
});

test('Undo restores a plan remade on a second page during the cancellation write',async function(t){
  var f=fixture(t), db=new Map(), second=page(f.post,db);
  var first=page(async function(body,n){
    if(n===4){
      await second.w.sheetSyncMany([second.card('plan','boss',{__src:'event',owner:'dew',
        topic:'Remade',status:'in-progress',dueDate:'2026-12-21'})]);
    }
    return f.post(body);
  },db);
  var list=await first.w.sheetSyncMany([first.card('plan','boss',{__src:'event',owner:'dew'}),first.card('gone'),first.card('keep')]);
  db.delete('event_tasks/plan');
  db.delete('boss_tasks/gone');
  first.maxReads=0;
  await first.w.sheetCancelMany(list,['plan','gone']);
  assert.equal(first.maxReads,2);
  assert.deepEqual(first.reads.slice(3,5),[
    {path:'event_tasks/plan',saving:0,calls:4},{path:'boss_tasks/gone',saving:0,calls:4}
  ]);
  assert.equal(first.calls[4].check,true);
  assert.equal(first.calls[4].cards.length,1);
  assert.equal(first.calls[4].cards[0].who,'dew');
  assert.equal(first.updates.at(-1).change.sheetRows.dew.title,'Remade');
  assert.deepEqual([2,4,5].map(function(col){return f.cell('Dew',6,col).v;}),
    ['Remade',new Date('2026-12-21T00:00:00+07:00'),'In progress']);
  assert.equal(f.sheets.Dew.inserts.length,1);
  assert.equal(f.cell('Boss',5,3).v,'Canceled');
  assert.equal(f.cell('Boss',6,3).v,'Not started');
  assert.deepEqual([first.errors,second.errors,first.toasts,second.toasts],[[],[],[],[]]);
});

test('one failed read leaves its row alone and the next plan waits for the other edits',async function(t){
  var f=fixture(t), db=new Map(), h=page(f.post,db), offline=new Error('offline');
  h.read=function(id){if(id==='unreadable')throw offline;};
  var sent=h.w.sheetSyncMany([h.card('unreadable'),h.card('changed')]);
  await tick();
  db.delete('boss_tasks/unreadable');
  db.get('boss_tasks/changed').status='done';
  var next=h.w.sheetSyncMany([h.card('next')]);
  await Promise.all([sent,next]);
  assert.equal(h.errors.length,1);
  assert.ok(h.errors[0].includes(offline));
  assert.deepEqual(h.toasts,[]);
  assert.equal(h.maxCalls,1);
  assert.deepEqual(h.calls.map(function(c){return c.action;}),['sync','sync','update','sync','sync']);
  assert.equal(f.cell('Boss',5,3).v,'Not started');
  assert.equal(f.cell('Boss',6,3).v,'Completed');
  assert.equal(f.cell('Boss',7,2).v,'Task next');
  assert.deepEqual(h.reads.map(function(r){return r.path;}),['boss_tasks/unreadable','boss_tasks/changed','boss_tasks/next']);
});

test('eight cards use one check and one write, then save all the links together',async function(t){
  var f=fixture(t), h=page(f.post), cards=h.cards(8);
  var list=listed(await h.w.sheetSyncMany(cards));
  assert.deepEqual(batches(h),[['sync',true,8],['sync',false,8]]);
  assert.deepEqual(h.calls[0].cards,h.calls[1].cards);
  assert.equal(h.maxCalls,1);
  assert.equal(h.maxSaves,8);
  assert.equal(h.saving,0);
  assert.equal(h.updates.length,8);
  assert.equal(list.length,8);
  cards.forEach(function(card,i){
    var sheetRows={boss:{tab:'Boss',row:i+5,title:card.task.topic}};
    assert.deepEqual(h.calls[0].cards[i],{cardId:card.id,who:'boss',values:{
      event:'',task:card.task.topic,status:'Not started','due date':'','assigned by':'',note:''
    }});
    assert.equal(f.cell('Boss',i+5,2).v,card.task.topic);
    assert.deepEqual(h.updates[i],{collection:'boss_tasks',id:card.id,change:{sheetRows}});
    assert.deepEqual(list[i],{id:card.id,who:'boss',task:{...card.task,sheetRows}});
    assert.equal('sheetRows' in card.task,false);
  });
  assert.deepEqual(h.toasts,[]);
});

test('Undo checks eight tagged rows and writes only their statuses in one message',async function(t){
  var f=fixture(t), h=page(f.post), cards=h.cards(8);
  var list=await h.w.sheetSyncMany(cards), before=plain(list);
  h.calls.length=0;
  await h.undo(list);
  assert.deepEqual(batches(h),[['sync',true,8],['sync',false,8]]);
  assert.deepEqual(h.calls[0].cards,cards.map(function(card){
    return {cardId:card.id,who:'boss',values:{status:'Canceled'},force:['status']};
  }));
  assert.deepEqual(h.calls[1].cards,h.calls[0].cards);
  cards.forEach(function(card,i){
    assert.equal(f.cell('Boss',i+5,2).v,card.task.topic);
    assert.equal(f.cell('Boss',i+5,3).v,'Canceled');
  });
  assert.equal(f.sheets.Boss.inserts.length,8);
  assert.deepEqual(plain(list),before);
  assert.equal(h.updates.length,8);
  assert.equal(h.maxCalls,1);
  assert.deepEqual([h.toasts,h.errors],[[],[]]);
});

test('40 entries use two serial portions each way and save a shared card spanning both only once',async function(t){
  var f=fixture(t), h=page(f.post), cards=h.cards(39);
  cards[29]=h.card('shared','junior',{__src:'event',assignees:['dew','o'],status:'waiting',mdCategory:'Photos'});
  var list=listed(await h.w.sheetSyncMany(cards));
  assert.deepEqual(batches(h),[['sync',true,30],['sync',false,30],['sync',true,10],['sync',false,10]]);
  assert.equal(h.maxCalls,1);
  var dew=h.calls[1].cards[29], o=h.calls[3].cards[0];
  assert.deepEqual([dew.cardId,dew.who,dew.values.status],['shared','dew','Waiting for response']);
  assert.deepEqual([o.cardId,o.who,o.values.status,o.values.media],['shared','o','Blocked','Photo']);
  var sheetRows={dew:{tab:'Dew',row:6,title:'Task shared'},o:{tab:'O',row:7,title:'Task shared'}};
  assert.deepEqual(list[29],{who:'junior',id:'shared',task:{...cards[29].task,sheetRows}});
  assert.equal(h.updates.length,39);
  assert.deepEqual(h.updates.filter(function(u){return u.id==='shared';}),[
    {collection:'event_tasks',id:'shared',change:{sheetRows,lastEditedBy:'editor',lastEditedAt:'stamp'}}
  ]);
  assert.deepEqual(list.map(function(card){return card.id;}),cards.map(function(card){return card.id;}));
  assert.equal(list[38].task.sheetRows.boss.row,42);
  h.calls.length=0;
  await h.undo(list);
  assert.deepEqual(batches(h),[['sync',true,30],['sync',false,30],['sync',true,10],['sync',false,10]]);
  assert.equal(h.maxCalls,1);
  assert.deepEqual(h.calls[1].cards[29],{cardId:'shared',who:'dew',values:{status:'Cancel'},force:['status']});
  assert.deepEqual(h.calls[3].cards[0],{cardId:'shared',who:'o',values:{status:'CANCELLED'},force:['status']});
  assert.equal(f.cell('Dew',6,5).v,'Cancel');
  assert.equal(f.cell('O',7,4).v,'CANCELLED');
  assert.equal(f.cell('Boss',42,3).v,'Canceled');
  assert.deepEqual(h.toasts,[]);
});

test('Undo quietly skips a manually deleted row, even when it is the only link',async function(t){
  var f=fixture(t), h=page(f.post), list=await h.w.sheetSyncMany(h.cards(2));
  f.sheets.Boss.rows.splice(4,1);
  f.sheets.Boss.maxRows--;
  h.calls.length=0;
  await h.undo(list);
  await h.undo([list[0]]);
  assert.deepEqual(batches(h),[['sync',true,2],['sync',false,1],['sync',true,1]]);
  assert.equal(h.calls[1].cards[0].cardId,'p1');
  assert.equal(f.cell('Boss',5,2).v,'Task p1');
  assert.equal(f.cell('Boss',5,3).v,'Canceled');
  assert.equal(f.sheets.Boss.inserts.length,2);
  assert.deepEqual(h.toasts,[]);
});

test('Undo takes its place before a remake while the first check is still in flight',async function(t){
  var f=fixture(t), release, waiting=new Promise(function(resolve){release=resolve;});
  var h=page(async function(body,n){
    if(n===1)await waiting;
    return f.post(body);
  });
  var sent=h.w.sheetSyncMany([h.card('plan')]);
  await tick();
  var undo=h.undo(sent,['plan']);
  var again=h.w.sheetSyncMany([h.card('plan','boss',{topic:'New title',status:'in-progress'})]);
  await tick();
  assert.equal(h.calls.length,1);
  release();
  await Promise.all([sent,undo,again]);
  assert.equal(h.maxCalls,1);
  assert.deepEqual(h.calls.filter(function(c){return !c.check;}).map(function(c){
    return (c.cards?c.cards[0]:c).values.status;
  }),['Not started','Canceled','In progress']);
  assert.equal(f.sheets.Boss.inserts.length,1);
  assert.equal(f.cell('Boss',5,2).v,'New title');
  assert.equal(f.cell('Boss',5,3).v,'In progress');
  assert.deepEqual(h.updates.map(function(u){return u.change.sheetRows.boss.title;}),['Task plan','New title']);
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('a card that is deleted and made again for somebody else during the first messages: the row of the first one is finished',async function(t){
  var f=fixture(t), release, waiting=new Promise(function(resolve){release=resolve;});
  var h=page(async function(body,n){
    if(n===1)await waiting;
    return f.post(body);
  });
  var sent=h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['boss','dew']})]);
  await tick();
  // The page has made it again: one of the two is another one now.
  var again=h.w.sheetSyncMany([h.card('plan','boss',{__src:'event',assignees:['dew','junior'],topic:'New title'})]);
  await tick();
  release();
  await Promise.all([sent,again]);
  assert.deepEqual([f.cell('Boss',5,2).v,f.cell('Boss',5,3).v],['Task plan','Canceled']);
  assert.deepEqual([f.cell('Dew',6,2).v,f.cell('Dew',6,5).v],['New title','Ready to do!']);
  assert.deepEqual([f.cell('Eye',7,2).v,f.cell('Eye',7,3).v],['New title','Not started']);
  assert.deepEqual(['Boss','Dew','Eye'].map(function(tab){return f.sheets[tab].inserts.length;}),[1,1,1]);
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('the settings of the Sheet come later than the plan: its cards, and their Undo, wait for them',async function(t){
  var f=fixture(t), h=page(f.post), ready, set=false;
  h.w.sheetReady=new Promise(function(resolve){ready=resolve;});
  h.w.sheetConfigured=function(){return set;};
  var sent=h.w.sheetSyncMany([h.card('plan')]);
  for(var i=0;i<5;i++)await tick();
  assert.equal(h.calls.length,0);
  set=true;ready();
  await sent;
  assert.equal(f.cell('Boss',5,3).v,'Not started');
  await h.undo(sent,['plan']);
  assert.equal(f.cell('Boss',5,3).v,'Canceled');
});

test('a pending link save finishes before Undo or the next save of the same card',async function(t){
  var f=fixture(t), h=page(f.post), release, started, saved=[];
  var saving=new Promise(function(resolve){started=resolve;});
  h.save=async function(id,change){
    var title=change.sheetRows.boss.title;
    if(title==='First')await new Promise(function(resolve){release=resolve;started();});
    saved.push(title);
  };
  var sent=h.w.sheetSyncMany([h.card('plan','boss',{topic:'First'})]);
  await saving;
  var undo=h.undo(sent);
  var again=h.w.sheetSyncMany([h.card('plan','boss',{topic:'Second'})]);
  await tick();
  assert.equal(h.calls.length,2);
  release();
  await Promise.all([undo,again]);
  assert.deepEqual(saved,['First','Second']);
  assert.equal(h.maxSaves,1);
  assert.equal(h.calls[3].cards[0].values.status,'Canceled');
});

test('Undo only checks cards actually removed, including every member of a shared card',async function(t){
  var f=fixture(t), h=page(f.post);
  var sent=h.w.sheetSyncMany([h.card('keep'),h.card('remove','boss',{__src:'event',assignees:['dew','o']})]);
  await h.undo(sent,['remove']);
  var list=await sent;
  await h.undo(list,[]);
  assert.deepEqual(batches(h),[['sync',true,3],['sync',false,3],['sync',true,2],['sync',false,2]]);
  assert.deepEqual(h.calls[2].cards.map(function(c){return [c.cardId,c.who];}),[['remove','dew'],['remove','o']]);
  assert.equal(f.cell('Boss',5,3).v,'Not started');
  assert.equal(f.cell('Dew',6,5).v,'Cancel');
  assert.equal(f.cell('O',7,4).v,'CANCELLED');
});

test('a rejected cancellation or sheet call does not block later plans',async function(){
  var h=page(function(body){
    if(body.cards[0].cardId==='offline')throw new Error('offline');
    return added(body);
  });
  var first=h.w.sheetSyncMany([h.card('first')]);
  var error=new Error('no list'), undo=h.w.sheetCancelMany(Promise.reject(error));
  var offline=h.w.sheetSyncMany([h.card('offline')]);
  var last=h.w.sheetSyncMany([h.card('last')]);
  await Promise.all([first,undo,offline,last]);
  assert.equal(h.maxCalls,1);
  assert.deepEqual(h.calls.map(function(c){return c.cards[0].cardId;}),['first','first','offline','offline','last','last']);
  assert.deepEqual(h.updates.map(function(u){return u.id;}),['first','last']);
  assert.equal(h.errors.length,1);
  assert.ok(h.errors[0].includes(error));
  assert.equal(h.toasts.length,1);
});

test('remaking a plan clears old dates and other empty fields on updated and unchanged tagged rows',async function(t){
  var f=fixture(t), previews=[], h=page(function(body){
    var reply=f.post(body);
    if(body.check)previews.push(reply.results.map(function(r){return r.result;}));
    return reply;
  });
  var old={dueDate:'2026-12-21',assignedBy:'Boss',notes:'Old note'};
  var list=await h.w.sheetSyncMany([h.card('same','boss',old),h.card('changed','boss',old),h.card('dated','boss',old)]);
  await h.undo(list);
  assert.ok(f.cell('Boss',5,4).v instanceof Date);
  assert.equal(f.cell('Boss',6,6).v,'Old note');
  h.calls.length=0;
  var again=await h.w.sheetSyncMany([h.card('same'),h.card('changed','boss',{eventName:'New event'}),
    h.card('dated','boss',{dueDate:old.dueDate,assignedBy:'Boss',eventName:'Event'}),h.card('fresh')]);
  assert.deepEqual(previews.at(-1),['unchanged','updated','updated','added']);
  assert.deepEqual(h.calls.map(function(c){return c.action;}),['sync','update','update','update','sync']);
  assert.equal(h.calls.at(-1).cards.length,1);
  assert.equal(h.calls.at(-1).cards[0].cardId,'fresh');
  for(var i=0;i<2;i++){
    var item=h.calls[0].cards[i];
    assert.deepEqual(h.calls[i+1],{...item,action:'update',tabOnly:true,force:Object.keys(item.values)});
    assert.equal(again[i].task.sheetRows.boss.row,5+i);
    assert.deepEqual([3,4,5,6].map(function(col){return f.cell('Boss',5+i,col).v;}),['Not started','','','']);
  }
  assert.equal(f.cell('Boss',6,1).v,'New event');
  assert.ok(f.cell('Boss',7,4).v instanceof Date);
  assert.equal(f.cell('Boss',7,6).v,'');
  assert.deepEqual([h.errors,h.toasts],[[],[]]);
});

test('Undo finds tagged rows after a lost or incomplete write reply, even across portions and when the second look is lost too',async function(t){
  for(var fault of ['lost','incomplete'])for(var twice of [false,true]){
    var f=fixture(t), h=page(function(body,n){
      var reply=f.post(body);
      if(n===2||twice&&n===5){
        if(fault==='lost')throw new Error('reply lost');
        reply.results.pop();
      }
      return reply;
    });
    var cards=h.cards(29);
    cards.push(h.card('shared','boss',{__src:'event',assignees:['dew','o']}));
    var list=await h.w.sheetSyncMany(cards);
    assert.deepEqual(batches(h),[['sync',true,30],['sync',false,30],['sync',true,1],['sync',false,1],['sync',true,30]],'one more look, and nothing is written again');
    assert.equal(list[0].task.sheetRows?.boss.row,twice?undefined:5);
    assert.deepEqual(Object.keys(list[29].task.sheetRows),twice?['o']:['o','dew']);
    assert.equal(h.toasts.length,twice?1:0);
    await h.undo(list);
    assert.deepEqual(batches(h).slice(5),[['sync',true,30],['sync',false,30],['sync',true,1],['sync',false,1]]);
    assert.equal(f.cell('Boss',5,3).v,'Canceled');
    assert.equal(f.cell('Dew',6,5).v,'Cancel');
    assert.equal(f.cell('O',7,4).v,'CANCELLED');
    assert.equal(h.toasts.length,twice?1:0);
  }
});

test('a message that never arrived is sent once more, also for a row that still says Canceled from before',async function(t){
  for(var remade of [false,true]){
    var f=fixture(t), lost=1, h=page(function(body){
      if(!body.check&&h.lose&&lost)return lost--,{ok:false,error:'network'};
      return f.post(body);
    });
    var cards=h.cards(2);
    if(remade)await h.undo(await h.w.sheetSyncMany(cards));
    h.calls.length=0;h.lose=true;
    cards=h.cards(2);
    await h.w.sheetSyncMany(cards);
    assert.deepEqual(h.calls.map(function(c){return c.action+' '+(c.check?'look ':'')+(c.cards?c.cards.length:c.cardId);}),
      remade?['sync look 2','update p0','update p1','sync look 1','update p0']:['sync look 2','sync 2','sync look 2','sync 2']);
    assert.deepEqual([f.cell('Boss',5,3).v,f.cell('Boss',6,3).v,f.sheets.Boss.inserts.length],['Not started','Not started',2]);
    assert.deepEqual([h.toasts,h.errors,Object.keys(h.db.get('boss_tasks/p1').sheetRows)],[[],[],['boss']]);
  }
});

test('an undated row with the same title stays untouched, even through Undo and remaking the plan',async function(t){
  var f=fixture(t), h=page(f.post), old=plain(f.sheets.Dew.rows[3]);
  var cards=[h.card('poster','dew',{topic:'Newest one',dueDate:'2026-12-21'}),
    h.card('shoot','boss',{__src:'event',assignees:['o','junior'],topic:'Film',description:'Brief'})];
  var list=await h.w.sheetSyncMany(cards);
  assert.deepEqual(h.calls.filter(function(c){return c.action==='append';}),[
    {action:'append',cardId:'poster',who:'dew',values:{task:'Newest one',priority:'Medium','due date':{date:'2026-12-21'},status:'Ready to do!'}}
  ]);
  assert.deepEqual(h.calls.find(function(c){return c.check===false;}).cards.map(function(c){return c.who;}),['o','junior']);
  assert.equal(list[0].task.sheetRows.dew.row,6);
  assert.deepEqual(f.sheets.Dew.rows[3],old);
  function statuses(){return [f.cell('Dew',6,5).v,f.cell('O',7,4).v,f.cell('Eye',7,3).v];}
  assert.deepEqual(statuses(),['Ready to do!','Not started','Not started']);
  await h.undo(list);
  assert.deepEqual(statuses(),['Cancel','CANCELLED','Canceled']);
  assert.deepEqual(h.calls.slice(-2).map(function(c){return [c.action,c.check];}),[['sync',true],['sync',false]]);
  assert.deepEqual(h.calls.at(-1).cards.map(function(c){return [c.cardId,c.who];}),
    [['poster','dew'],['shoot','o'],['shoot','junior']]);
  cards=[h.card('poster','dew',cards[0].task),h.card('shoot','boss',{...cards[1].task,description:'New brief'})];
  var again=await h.w.sheetSyncMany(cards);
  assert.deepEqual(statuses(),['Ready to do!','Not started','Not started']);
  assert.equal(f.cell('Eye',7,6).v,'New brief');
  assert.deepEqual(f.sheets.Dew.rows[3],old);
  assert.deepEqual(plain(again).map(function(c){return c.task.sheetRows;}),plain(list).map(function(c){return c.task.sheetRows;}));
  assert.deepEqual(['Dew','O','Eye'].map(function(tab){return f.sheets[tab].inserts.length;}),[1,1,1]);
  assert.equal(h.maxCalls,1);
  assert.deepEqual(h.toasts,[]);
});

test('preview matches by card and person, batches full tagged rows and appends title matches serially',async function(){
  var preview=['added','updated','unchanged','linked','ambiguous','protected','error','added'];
  var written=['linked','updated','unchanged','added'];
  var h=page(function(body){
    if(body.action==='append')return {ok:true,row:body.who==='dew'?31:32};
    return {ok:true,results:body.cards.map(function(item,i){
      var result=(body.check?preview:written)[i];
      return {who:item.who,cardId:item.cardId,result,row:body.check?1:20+i,error:result==='error'?'network':''};
    }).reverse()};
  });
  var cards=[h.card('a'),h.card('b','boss',{__src:'event',assignees:['dew','o'],
    assignedBy:'Boss',dueDate:'2026-12-21',description:'Brief',notes:'Notes',mdStart:'09:00',
    mdTaken:'2026-12-18',mdLocation:'Folder',mdFile:'File',mdMailSent:true,mdCategory:'Photos',
    mdUpload:'2026-12-19',mdWatermark:'2026-12-20'}),
    h.card('c','boss',{__src:'event',assignees:['dew','o']}),h.card('d','junior'),h.card('e','boss'),h.card('f')];
  var list=listed(await h.w.sheetSyncMany(cards));
  assert.equal(h.maxCalls,1);
  assert.equal(h.calls.length,4);
  assert.deepEqual(h.calls.filter(function(c){return c.action==='append';}),[
    {action:'append',who:'dew',cardId:'c',values:{task:'Task c',priority:'Medium',status:'Ready to do!'}},
    {action:'append',who:'o',cardId:'c',values:{task:'Task c',status:'Not started'}}
  ]);
  var check=h.calls[0].cards, write=h.calls.find(function(c){return c.check===false;}).cards;
  assert.ok(check.every(function(item){return !('force' in item);}));
  assert.deepEqual(write,[check[0],{...check[1],force:Object.keys(check[1].values)},
    {...check[2],force:Object.keys(check[2].values)},check[7]]);
  assert.deepEqual(list.map(function(c){return c.task.sheetRows;}),[
    {boss:{tab:'Boss',row:20,title:'Task a'}},
    {dew:{tab:'Dew',row:21,title:'Task b'},o:{tab:'O',row:22,title:'Task b'}},
    {dew:{tab:'Dew',row:31,title:'Task c'},o:{tab:'O',row:32,title:'Task c'}},
    undefined,undefined,{boss:{tab:'Boss',row:23,title:'Task f'}}
  ]);
  assert.equal(h.updates.length,4);
  assert.deepEqual(h.toasts,[["The cards were saved, but 2 rows were not added to the Google Sheet (Eye, Boss): Eye's tab is protected, and the account that runs the link cannot edit it; Google could not be reached.",{duration:9000}]]);
});

test('only successful writes with a row count, even when the preview predicted success',async function(){
  var outcomes=['protected','error','ambiguous','added','updated','unchanged','linked','added'];
  var h=page(function(body){
    var reply=added(body);
    if(!body.check)reply.results.forEach(function(r,i){
      r.result=outcomes[i];
      if(i>=3&&i<=6)r.row=0;
      if(i===1)r.error='network';
    });
    return reply;
  });
  var cards=h.cards(8), list=listed(await h.w.sheetSyncMany(cards));
  assert.deepEqual(batches(h),[['sync',true,8],['sync',false,8]]);
  assert.deepEqual(list.slice(0,7),cards.slice(0,7).map(bare));
  assert.deepEqual(list[7].task.sheetRows,{boss:{tab:'Boss',row:12,title:'Task p7'}});
  assert.deepEqual(h.updates.map(function(u){return u.id;}),['p7']);
  assert.deepEqual(h.toasts,[["The cards were saved, but 7 rows were not added to the Google Sheet (Boss): Boss's tab is protected, and the account that runs the link cannot edit it; Google could not be reached; several rows have the same title; the script returned incomplete card results.",{duration:9000}]]);
});

test('an older script switches the entire plan to serial appends, collecting failures just once',async function(){
  var h=page(function(body,n){
    if(body.action==='sync')return {ok:false,error:'unknown action'};
    if(body.cardId==='shared'||body.cardId==='last')return {ok:false,error:'network'};
    return {ok:true,row:n};
  });
  var cards=h.cards(29);
  cards.push(h.card('shared','boss',{__src:'event',assignees:['dew','o']}),h.card('last','dew'),h.card('end','o'));
  var list=listed(await h.w.sheetSyncMany(cards));
  assert.equal(h.maxCalls,1);
  assert.equal(h.calls.length,34);
  assert.deepEqual([h.calls[0].action,h.calls[0].check,h.calls[0].cards.length],['sync',true,30]);
  assert.ok(h.calls.slice(1).every(function(c){return c.action==='append'&&!Object.values(c.values).includes('');}));
  assert.deepEqual(h.calls.slice(-4).map(function(c){return [c.cardId,c.who];}),
    [['shared','dew'],['shared','o'],['last','dew'],['end','o']]);
  assert.equal(h.updates.length,30);
  assert.deepEqual(list.slice(29,31),cards.slice(29,31).map(bare));
  assert.deepEqual(list[31].task.sheetRows,{o:{tab:'O',row:34,title:'Task end'}});
  assert.deepEqual(h.toasts,[['The cards were saved, but 3 rows were not added to the Google Sheet (Dew, O): Google could not be reached.',{duration:9000}]]);
});

test('a missing, rejected or incomplete reply fails only its portion, at either stage, once it has been tried again',async function(){
  for(var check of [true,false]){
    for(var fault of ['missing','rejected','incomplete','duplicate']){
      var h=page(function(body){
        var reply=added(body);
        if(body.check===check&&body.cards.length===30){
          if(fault==='missing')return null;
          if(fault==='rejected')throw new Error('offline');
          if(fault==='incomplete')reply.results.pop();
          if(fault==='duplicate')reply.results[1]=reply.results[0];
        }
        return reply;
      });
      var cards=h.cards(32), list=listed(await h.w.sheetSyncMany(cards));
      var first=[['sync',true,30],...(check?[]:[['sync',false,30]])];
      assert.deepEqual(batches(h),[...first,['sync',true,2],['sync',false,2],...first]);
      assert.deepEqual(list.slice(0,30),cards.slice(0,30).map(bare));
      assert.equal(list[30].task.sheetRows.boss.row,5);
      assert.equal(list[31].task.sheetRows.boss.row,6);
      assert.deepEqual(h.updates.map(function(u){return u.id;}),['p30','p31']);
      var reason=fault==='missing'?'no reply':fault==='rejected'?'Google could not be reached':'the script returned incomplete card results';
      assert.deepEqual(h.toasts,[['The cards were saved, but 30 rows were not added to the Google Sheet (Boss): '+reason+'.',{duration:9000}]]);
    }
  }
});

test('a missing card does not lose its successful rows or interrupt other saves',async function(){
  var h=page(function(body){
    var reply=added(body);
    if(body.check)Object.assign(reply.results[1],{result:'error',error:'network'});
    return reply;
  });
  h.save=function(id){
    if(id==='gone')throw Object.assign(new Error('card gone'),{code:'not-found'});
  };
  var cards=[h.card('gone','junior',{__src:'event',assignees:['o','dew']}),h.card('kept')];
  var list=listed(await h.w.sheetSyncMany(cards));
  assert.deepEqual(list[0].task.sheetRows,{o:{tab:'O',row:5,title:'Task gone'}});
  assert.deepEqual(list[1].task.sheetRows,{boss:{tab:'Boss',row:6,title:'Task kept'}});
  assert.deepEqual(h.updates.map(function(u){return u.id;}),['gone','kept']);
  assert.equal(h.saving,0);
  assert.deepEqual(h.errors,[]);
  assert.deepEqual(h.toasts,[['The cards were saved, but 1 row was not added to the Google Sheet (Dew): Google could not be reached.',{duration:9000}]]);
});

test('a refused link save is logged and its row is still available to Undo',async function(t){
  var f=fixture(t), h=page(f.post), denied=Object.assign(new Error('refused'),{code:'permission-denied'});
  h.save=function(){throw denied;};
  var list=await h.w.sheetSyncMany([h.card('refused')]);
  assert.equal(h.errors.length,1);
  assert.ok(h.errors[0].includes(denied));
  assert.equal(list[0].task.sheetRows.boss.row,5);
  await h.undo(list);
  assert.equal(f.cell('Boss',5,3).v,'Canceled');
});

test('no cards, no members or no link returns the Undo list without calls, saves or messages',async function(){
  var h=page();
  assert.deepEqual(plain(await h.w.sheetSyncMany([])),[]);
  var nobody=h.card('none','o',{__src:'event',assignees:[]});
  assert.deepEqual(listed(await h.w.sheetSyncMany([nobody])),[bare(nobody)]);
  h.w.sheetConfigured=function(){return false;};
  var cards=h.cards(3);
  assert.deepEqual(listed(await h.w.sheetSyncMany(cards)),cards.map(bare));
  assert.deepEqual([h.calls,h.updates,h.toasts,h.errors],[[],[],[],[]]);
});

test('Undo sends only updated and unchanged rows, and combines check and write failures',async function(){
  var h=page(function(body){
    var reply=added(body);
    var outcomes=body.check?['updated','linked','unchanged','ambiguous','added','error']:['ambiguous','unchanged'];
    reply.results.forEach(function(r,i){
      r.result=outcomes[i];
      if(r.result==='error')r.error='network';
    });
    reply.results.reverse();
    return reply;
  });
  var list=[h.card('a','boss',{assignees:['dew','o'],sheetRows:{dew:{},o:{}}}),
    h.card('b','junior',{sheetRow:{member:'junior'}}),
    h.card('c','boss',{assignees:['dew','o','junior'],sheetRows:{dew:{},o:{},junior:{}}})];
  await h.undo(list);
  assert.deepEqual(batches(h),[['sync',true,6],['sync',false,2]]);
  assert.deepEqual(h.calls[1].cards,[{cardId:'a',who:'dew',values:{status:'Cancel'},force:['status']},
    {cardId:'b',who:'junior',values:{status:'Canceled'},force:['status']}]);
  assert.deepEqual(h.toasts,[['The plan was taken back, but 4 rows in the Google Sheet (O, Dew, Eye) were not marked Canceled: linked; several rows have the same title; Google could not be reached.',{duration:9000}]]);
});

test('Undo reports a lost connection once across tabs and portions, and handles a single missing reply',async function(){
  var h=page(function(){throw new Error('offline');});
  var list=[h.card('shared','boss',{assignees:['dew','o'],sheetRows:{dew:{},o:{}}}),h.card('last','dew',{sheetRows:{dew:{}}})];
  await h.undo(list);
  assert.deepEqual(batches(h),[['sync',true,3],['sync',true,3]]);
  assert.deepEqual(h.toasts,[['The plan was taken back, but 3 rows in the Google Sheet (Dew, O) were not marked Canceled: Google could not be reached.',{duration:9000}]]);
  var missing=page(function(){return null;});
  await missing.undo([list[1]]);
  assert.deepEqual(missing.toasts,[['The plan was taken back, but 1 row in the Google Sheet (Dew) was not marked Canceled: no reply.',{duration:9000}]]);
  var many=page(function(){return null;});
  var cards=many.cards(40);
  cards.forEach(function(card){card.task.sheetRows={boss:{}};});
  await many.undo(cards);
  assert.deepEqual(batches(many),[['sync',true,30],['sync',true,10],['sync',true,30],['sync',true,10]]);
  assert.deepEqual(many.toasts,[['The plan was taken back, but 40 rows in the Google Sheet (Boss) were not marked Canceled: no reply.',{duration:9000}]]);
});

test('Undo checks unlinked cards by id alone, and stays silent with the link off',async function(t){
  var f=fixture(t,{emptyDew:true}), h=page(f.post), before=f.snapshot();
  await h.undo([]);
  await h.undo([h.card('none','dew',{topic:'Newest two'}),h.card('empty','o',{sheetRows:{}})]);
  h.w.sheetConfigured=function(){return false;};
  await h.undo([h.card('linked','o',{sheetRows:{o:{}}})]);
  assert.deepEqual(batches(h),[['sync',true,2]]);
  assert.deepEqual(h.calls[0].cards.map(function(item){return item.values;}),[{status:'Cancel'},{status:'CANCELLED'}]);
  assert.deepEqual(f.snapshot(),before);
  assert.deepEqual([h.updates,h.toasts,h.errors],[[],[],[]]);
});

test('older script Undo probes all members but only updates known rows of removed cards',async function(){
  var h=page(function(body){
    if(body.action==='sync')return {ok:false,error:'unknown action'};
    if(body.action==='append'&&body.who==='dew')throw new Error('offline');
    return {ok:true,row:7};
  });
  var sent=h.w.sheetSyncMany([h.card('shared','boss',{__src:'event',assignees:['dew','o']}),h.card('keep')]);
  await h.undo(sent,['shared']);
  assert.deepEqual(h.calls.map(function(c){return c.action;}),['sync','append','append','append','sync','update']);
  assert.deepEqual(h.calls[4].cards.map(function(c){return c.who;}),['dew','o']);
  assert.deepEqual(h.calls[5],{action:'update',who:'o',cardId:'shared',tabOnly:true,row:7,title:'Task shared',
    values:{status:'CANCELLED'},force:['status']});
});

test('older script Undo skips unlinked cards and cancels each card once in order, even after a refusal',async function(){
  var h=page(function(){return {ok:false,error:'unknown action'};}), calls=[], active=0, max=0;
  var cards=h.cards(29);
  cards.push(h.card('shared','boss',{__src:'event',assignees:['dew','junior']}),h.card('last','o'));
  var list=await page().w.sheetSyncMany(cards);
  h.w.sheetSyncCancel=async function(who,id,task){
    calls.push(plain({who,id,task}));
    max=Math.max(max,++active);
    await tick();
    active--;
    if(id==='p0')throw new Error('offline');
  };
  await h.undo([h.card('none'),list[0],h.card('empty','o',{sheetRows:{}}),...list.slice(1)]);
  assert.deepEqual(batches(h),[['sync',true,30]]);
  assert.deepEqual(calls,listed(list));
  assert.equal(max,1);
  assert.equal(active,0);
});
