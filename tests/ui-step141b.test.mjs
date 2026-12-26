import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function read(path){return readFileSync(new URL(path,import.meta.url),'utf8');}
function plain(value){return JSON.parse(JSON.stringify(value));}
function tick(){return new Promise(function(resolve){setImmediate(resolve);});}
var html=read('../index.html'), marker='<script id="sheet-script">', start=html.indexOf(marker)+marker.length;
var script=html.slice(start,html.indexOf('</script>',start)), helper=read('../assets/sheet-sync.js');

// The sheet fixture is private. Load just its setup, without registering the other tests.
var sheetTests=read('./ui-sheet-script.test.mjs');
var setup=sheetTests.slice(sheetTests.indexOf('const SAMPLE ='),sheetTests.indexOf('\ntest('));
var fixture=vm.compileFunction(setup+'\nreturn fixture;', ['original','assert','vm'])(
  read('../google-apps-script/marcom-sheet-sync.gs'),assert,vm);

function added(body){
  return {ok:true,results:body.cards.map(function(item,i){
    return {cardId:item.cardId,who:item.who,result:'added',row:body.check?0:i+5};
  })};
}
function page(answer=added){
  var h={calls:[],updates:[],toasts:[],errors:[],inFlight:0,saving:0,maxCalls:0,maxSaves:0};
  var w=vm.createContext({
    document:{readyState:'complete'},whenAuthed:function(){},
    console:{error:function(){h.errors.push(Array.from(arguments));}},
    uiToast:function(message,options){h.toasts.push([message,plain(options)]);},
    stampEdit:function(){return {lastEditedBy:'editor',lastEditedAt:'stamp'};}
  });
  w.window=w;
  vm.runInContext(helper,w);
  vm.runInContext(script,w);
  w.sheetConfigured=function(){return true;};
  w.sheetCall=async function(payload){
    var body=plain(payload);
    h.calls.push(body);
    h.maxCalls=Math.max(h.maxCalls,++h.inFlight);
    try{await tick();return await answer(body,h.calls.length);}
    finally{h.inFlight--;}
  };
  h.card=function(id,who='boss',extra={}){
    var task={topic:'Task '+id,status:'pending',...extra};
    var ref={id:task.__src==='event'?'event_tasks':who+'_tasks',doc:function(key){
      return {update:async function(change){
        h.updates.push({collection:ref.id,id:key,change:plain(change)});
        h.maxSaves=Math.max(h.maxSaves,++h.saving);
        try{await tick();if(h.save)await h.save(key,change);}
        finally{h.saving--;}
      }};
    }};
    return {id,who,task,ref};
  };
  h.cards=function(count){
    return Array.from({length:count},function(_,i){return h.card('p'+i);});
  };
  h.w=w;
  return h;
}
function bare(card){return {who:card.who,id:card.id,task:card.task};}
function batches(h){
  return h.calls.map(function(body){return [body.action,body.check,body.cards?.length];});
}

test('eight cards use one check and one write, then save all the links together',async function(t){
  var f=fixture(t), h=page(f.post), cards=h.cards(8);
  var list=plain(await h.w.sheetSyncMany(cards));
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
  await h.w.sheetCancelMany(list);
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
  var list=plain(await h.w.sheetSyncMany(cards));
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
  await h.w.sheetCancelMany(list);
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
  await h.w.sheetCancelMany(list);
  await h.w.sheetCancelMany([list[0]]);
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
  var undo=h.w.sheetCancelMany(sent,['plan']);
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
  var undo=h.w.sheetCancelMany(sent);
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
  await h.w.sheetCancelMany(sent,['remove']);
  var list=await sent;
  await h.w.sheetCancelMany(list,[]);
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
  assert.deepEqual(h.calls.map(function(c){return c.cards[0].cardId;}),['first','first','offline','last','last']);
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
  await h.w.sheetCancelMany(list);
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

test('Undo finds tagged rows after a lost or incomplete write reply, even across portions',async function(t){
  for(var fault of ['lost','incomplete']){
    var f=fixture(t), h=page(function(body,n){
      var reply=f.post(body);
      if(n===2){
        if(fault==='lost')throw new Error('reply lost');
        reply.results.pop();
      }
      return reply;
    });
    var cards=h.cards(29);
    cards.push(h.card('shared','boss',{__src:'event',assignees:['dew','o']}));
    var list=await h.w.sheetSyncMany(cards);
    assert.equal(list[0].task.sheetRows,undefined);
    assert.deepEqual(Object.keys(list[29].task.sheetRows),['o']);
    assert.equal(h.toasts.length,1);
    await h.w.sheetCancelMany(list);
    assert.deepEqual(batches(h).slice(4),[['sync',true,30],['sync',false,30],['sync',true,1],['sync',false,1]]);
    assert.equal(f.cell('Boss',5,3).v,'Canceled');
    assert.equal(f.cell('Dew',6,5).v,'Cancel');
    assert.equal(f.cell('O',7,4).v,'CANCELLED');
    assert.equal(h.toasts.length,1);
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
  await h.w.sheetCancelMany(list);
  assert.deepEqual(statuses(),['Cancel','CANCELLED','Canceled']);
  assert.deepEqual(h.calls.slice(-2).map(function(c){return [c.action,c.check];}),[['sync',true],['sync',false]]);
  assert.deepEqual(h.calls.at(-1).cards.map(function(c){return [c.cardId,c.who];}),
    [['poster','dew'],['shoot','o'],['shoot','junior']]);
  cards[1].task.description='New brief';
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
  var list=plain(await h.w.sheetSyncMany(cards));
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
  var cards=h.cards(8), list=plain(await h.w.sheetSyncMany(cards));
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
  var list=plain(await h.w.sheetSyncMany(cards));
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

test('a missing, rejected or incomplete reply fails only its portion, at either stage',async function(){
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
      var cards=h.cards(32), list=plain(await h.w.sheetSyncMany(cards));
      assert.deepEqual(batches(h),[['sync',true,30],...(check?[]:[['sync',false,30]]),['sync',true,2],['sync',false,2]]);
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
  var list=plain(await h.w.sheetSyncMany(cards));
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
  await h.w.sheetCancelMany(list);
  assert.equal(f.cell('Boss',5,3).v,'Canceled');
});

test('no cards, no members or no link returns the Undo list without calls, saves or messages',async function(){
  var h=page();
  assert.deepEqual(plain(await h.w.sheetSyncMany([])),[]);
  var nobody=h.card('none','o',{__src:'event',assignees:[]});
  assert.deepEqual(plain(await h.w.sheetSyncMany([nobody])),[bare(nobody)]);
  h.w.sheetConfigured=function(){return false;};
  var cards=h.cards(3);
  assert.deepEqual(plain(await h.w.sheetSyncMany(cards)),cards.map(bare));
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
  await h.w.sheetCancelMany(list);
  assert.deepEqual(batches(h),[['sync',true,6],['sync',false,2]]);
  assert.deepEqual(h.calls[1].cards,[{cardId:'a',who:'dew',values:{status:'Cancel'},force:['status']},
    {cardId:'b',who:'junior',values:{status:'Canceled'},force:['status']}]);
  assert.deepEqual(h.toasts,[['The plan was taken back, but 4 rows in the Google Sheet (O, Dew, Eye) were not marked Canceled: linked; several rows have the same title; Google could not be reached.',{duration:9000}]]);
});

test('Undo reports a lost connection once across tabs and portions, and handles a single missing reply',async function(){
  var h=page(function(){throw new Error('offline');});
  var list=[h.card('shared','boss',{assignees:['dew','o'],sheetRows:{dew:{},o:{}}}),h.card('last','dew',{sheetRows:{dew:{}}})];
  await h.w.sheetCancelMany(list);
  assert.deepEqual(batches(h),[['sync',true,3]]);
  assert.deepEqual(h.toasts,[['The plan was taken back, but 3 rows in the Google Sheet (Dew, O) were not marked Canceled: Google could not be reached.',{duration:9000}]]);
  var missing=page(function(){return null;});
  await missing.w.sheetCancelMany([list[1]]);
  assert.deepEqual(missing.toasts,[['The plan was taken back, but 1 row in the Google Sheet (Dew) was not marked Canceled: no reply.',{duration:9000}]]);
  var many=page(function(){return null;});
  var cards=many.cards(40);
  cards.forEach(function(card){card.task.sheetRows={boss:{}};});
  await many.w.sheetCancelMany(cards);
  assert.deepEqual(batches(many),[['sync',true,30],['sync',true,10]]);
  assert.deepEqual(many.toasts,[['The plan was taken back, but 40 rows in the Google Sheet (Boss) were not marked Canceled: no reply.',{duration:9000}]]);
});

test('Undo checks unlinked cards by id alone, and stays silent with the link off',async function(t){
  var f=fixture(t,{emptyDew:true}), h=page(f.post), before=f.snapshot();
  await h.w.sheetCancelMany([]);
  await h.w.sheetCancelMany([h.card('none','dew',{topic:'Newest two'}),h.card('empty','o',{sheetRows:{}})]);
  h.w.sheetConfigured=function(){return false;};
  await h.w.sheetCancelMany([h.card('linked','o',{sheetRows:{o:{}}})]);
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
  await h.w.sheetCancelMany(sent,['shared']);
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
  await h.w.sheetCancelMany([bare(h.card('none')),list[0],bare(h.card('empty','o',{sheetRows:{}})),...list.slice(1)]);
  assert.deepEqual(batches(h),[['sync',true,30]]);
  assert.deepEqual(calls,plain(list));
  assert.equal(max,1);
  assert.equal(active,0);
});
