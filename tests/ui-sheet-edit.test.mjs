import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {told,transactions} from './small-db.mjs';

const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const helper=readFileSync(new URL('../assets/sheet-sync.js',import.meta.url),'utf8');
const marker='<script id="sheet-script">';
const start=source.indexOf(marker)+marker.length;
const script=source.slice(start,source.indexOf('</script>',start));
const plain=value=>JSON.parse(JSON.stringify(value));
const url='https://script.google.com/macros/s/saved/exec';
const tabs={boss:'Boss',dew:'Dew',o:'O',junior:'Eye'};
const card=(member='boss',extra={})=>({topic:'Campaign',status:'pending',
  assignees:[member],sheetRow:{member,tab:tabs[member],row:5,title:'Campaign'},...extra});

function sheet({cfg={url,secret:'phrase'},reply={ok:true,tab:'Boss',row:5},fetchError=false,updateError=false,replies,confirm=false}={}){
  const calls=[],toasts=[],updates=[],logs=[],infos=[],notices=[];
  let known;
  const db={collection:()=>({doc:()=>({onSnapshot(fn){fn({exists:!!cfg,data:()=>cfg});return ()=>{};}})}),...transactions(()=>known)};
  const context=vm.createContext({
    document:{readyState:'complete',getElementById:()=>null},
    firebase:{firestore:()=>db},whenAuthed:fn=>fn(),
    console:{error:(...args)=>logs.push(args),info:(...args)=>infos.push(args)},
    fetch:async (address,options)=>{
      calls.push({address,options,body:JSON.parse(options.body)});
      if(fetchError)throw new Error('offline');
      return {json:async()=>replies?replies[calls.length-1]:reply};
    },
    uiConfirm:options=>{notices.push(plain(options));return typeof confirm==='function'?confirm(options):Promise.resolve(confirm);},
    uiToast:(message,options)=>toasts.push({message,options:options&&plain(options)}),
    stampEdit:()=>({lastEditedBy:'boss@example.test',lastEditedAt:'stamp'})
  });
  context.window=context;
  vm.runInContext(helper,context);
  vm.runInContext(script,context);
  told(context,card=>{known=card;});
  const colRef={get id(){return known.__src==='event'?'event_tasks':'boss_tasks';},doc:id=>({update:async upd=>{
    if(updateError)throw Object.assign(new Error('update denied'),{code:'permission-denied'});
    updates.push({id,upd:plain(upd)});
  }})};
  return {context,calls,toasts,updates,logs,infos,notices,colRef};
}

async function sync(h,method,before,after={...before,status:'done'}){
  if(method==='sheetSyncEdit')await h.context[method]('o','card-1',before,after,h.colRef);
  else await h.context[method]('o','card-1',before);
}

test('all sync helpers quietly skip missing links, invalid members, missing helper and paused configuration',async()=>{
  for(const method of ['sheetSyncEdit','sheetSyncCancel','sheetSyncRestore']){
    for(const task of [null,{},card('unknown'),card('__proto__'),card('constructor'),card(['boss'])]){
      const h=sheet();await sync(h,method,task);
      assert.equal(h.calls.length,0);assert.equal(h.toasts.length,0);assert.equal(h.updates.length,0);
    }
    for(const cfg of [null,{url:'',secret:'phrase'}]){
      const h=sheet({cfg});await sync(h,method,card());assert.equal(h.calls.length,0);
    }
    const h=sheet();h.context.MarcomSheet=undefined;
    await sync(h,method,card());assert.equal(h.calls.length,0);assert.equal(h.logs.length,0);
  }
});

test('unchanged sheet cells make no request, including app-only edits',async()=>{
  const h=sheet(),before=card();
  await sync(h,'sheetSyncEdit',before,{...before});
  await sync(h,'sheetSyncEdit',before,{...before,sortOrder:9,dzRevisions:4});
  assert.equal(h.calls.length,0);assert.equal(h.updates.length,0);
});

test('Boss status edit sends only the changed cell using the linked member and row hints',async()=>{
  const h=sheet();await sync(h,'sheetSyncEdit',card('boss',{status:'in-progress'}));
  assert.equal(h.calls.length,1);
  assert.deepEqual(h.calls[0].body,{action:'update',who:'boss',cardId:'card-1',tabOnly:true,row:5,title:'Campaign',values:{status:'Completed'},expect:{status:'In progress'},force:['status'],secret:'phrase'});
  assert.equal(h.updates.length,0);assert.equal(h.toasts.length,0);
});

test('title changes save new fallback hints, including an explicitly cleared title',async()=>{
  for(const title of ['New campaign','']){
    const h=sheet({reply:{ok:true}}),before=card();
    await sync(h,'sheetSyncEdit',before,{...before,topic:title});
    assert.deepEqual(h.calls[0].body.values,{task:title});
    assert.deepEqual(h.calls[0].body.expect,{task:'Campaign'});
    assert.equal(h.calls[0].body.title,'Campaign');
    assert.deepEqual(h.updates,[{id:'card-1',upd:{sheetRows:{boss:{tab:'Boss',row:5,title}}}}]);
  }
});

test('a moved sheet row saves its returned location; unchanged or absent row does not write',async()=>{
  const h=sheet({reply:{ok:true,tab:'Eye',row:12}});
  await sync(h,'sheetSyncEdit',card());
  assert.deepEqual(h.updates,[{id:'card-1',upd:{sheetRows:{boss:{tab:'Eye',row:12,title:'Campaign'}}}}]);
  for(const reply of [{ok:true,row:5},{ok:true}]){
    const unchanged=sheet({reply});await sync(unchanged,'sheetSyncEdit',card());
    assert.equal(unchanged.updates.length,0);
  }
});

test('shared row hint updates stamp edits',async()=>{
  const h=sheet({reply:{ok:true,row:8}});
  await sync(h,'sheetSyncEdit',card('boss',{__src:'event'}));
  assert.deepEqual(h.updates,[{id:'card-1',upd:{
    sheetRows:{boss:{tab:'Boss',row:8,title:'Campaign'}},
    lastEditedBy:'boss@example.test',lastEditedAt:'stamp'
  }}]);
});

for(const [method,prefix] of [
  ['sheetSyncEdit','The change was saved, but the Google Sheet (Boss) was not updated: '],
  ['sheetSyncCancel','The card was deleted, but its row in the Google Sheet (Boss) was not marked Canceled: '],
  ['sheetSyncRestore','The card was restored, but its status in the Google Sheet (Boss) was not put back: ']
]){
  test(method+' quietly logs missing rows and gives one tab-specific toast for other failures',async()=>{
    const missing=sheet({reply:{ok:false,error:'not found'}});
    await sync(missing,method,card());
    assert.equal(missing.toasts.length,0);assert.equal(missing.infos.length,1);assert.equal(missing.updates.length,0);
    for(const [error,reason] of [
      ['protected',"Boss's tab is protected, and the account that runs the link cannot edit it"],
      ['unauthorised','the secret phrase in Settings does not match the script'],
      ['secret not set','the script still has its sample secret phrase; set your own and redeploy it'],
      ['network','Google could not be reached']
    ]){
      const h=sheet({reply:{ok:false,error},fetchError:error==='network'});
      await sync(h,method,card());
      assert.equal(h.toasts.length,1);assert.equal(h.toasts[0].message,prefix+reason+'.');
      assert.equal(h.toasts[0].options.duration,9000);assert.equal(h.updates.length,0);
    }
  });
}

test('cancel and restore use each linked tab wording without deleting a row',async()=>{
  for(const [member,canceled] of [['boss','Canceled'],['junior','Canceled'],['o','CANCELLED'],['dew','Cancel']]){
    const h=sheet(),task=card(member,{status:'in-progress'});
    await sync(h,'sheetSyncCancel',task);
    await sync(h,'sheetSyncRestore',task);
    assert.equal(h.calls.length,2);
    for(const [i,status] of [canceled,'In progress'].entries()){
      assert.deepEqual(h.calls[i].body,{action:'update',who:member,cardId:'card-1',tabOnly:true,row:5,title:'Campaign',values:{status},force:['status'],secret:'phrase'});
    }
    assert.equal(h.updates.length,0);assert.equal(h.toasts.length,0);
  }
  const h=sheet();await sync(h,'sheetSyncRestore',card('dew',{status:'on-hold',dzStatus:'In Progress'}));
  assert.deepEqual(h.calls[0].body.values,{status:' Hold'});
});

test('edit expectations include exactly changed keys, preserving dates and empty values',async()=>{
  const h=sheet(), before=card('boss',{dueDate:'2026-11-01',notes:'Old note'});
  await sync(h,'sheetSyncEdit',before,{...before,dueDate:'2026-11-04',notes:'',assignedBy:'Boss'});
  assert.deepEqual(h.calls[0].body.values,{'due date':{date:'2026-11-04'},'assigned by':'Boss',note:''});
  assert.deepEqual(h.calls[0].body.expect,{'due date':{date:'2026-11-01'},'assigned by':'',note:'Old note'});
});

for(const method of ['sheetSyncEdit','sheetSyncCancel','sheetSyncRestore']){
  test(method+' asks nothing for no conflicts or an older script reply',async()=>{
    for(const reply of [{ok:true,tab:'Boss',row:5,conflicts:[]},{ok:true,tab:'Boss',row:5}]){
      const h=sheet({reply});await sync(h,method,card());
      assert.equal(h.calls.length,1);assert.equal(h.notices.length,0);assert.equal(h.toasts.length,0);
    }
  });

  if(method==='sheetSyncEdit')for(const approve of [false,true]){
    test(method+(approve?' updates only approved conflicts':' keeps the sheet after showing conflicts'),async()=>{
      for(const location of [{tab:'Eye',row:12},{}]){
        const value='Waiting for approval';
        const conflicts=[{key:'status',sheet:'Waiting for approval',card:value}];
        const h=sheet({replies:[{ok:true,...location,conflicts},{ok:true}],confirm:approve});
        const before=card();
        await sync(h,method,before,{...before,status:'waiting',notes:'Non-conflicting change'});
        const tab=location.tab||'Boss',row=location.row||5;
        assert.equal(h.notices.length,1);
        assert.deepEqual(h.notices[0],{
          title:'The Google Sheet has different information',icon:'ti-alert-triangle',
          message:tab+"'s tab, row "+row+', already has:\nStatus: sheet "Waiting for approval", card "'+value+'"\n'+
            "Update the sheet with the card's details, or keep what is in the sheet?",
          okLabel:'Update the sheet',cancelLabel:'Keep the sheet'
        });
        assert.equal(h.calls.length,approve?2:1);
        if(approve)assert.deepEqual(h.calls[1].body,{
          action:'update',who:'boss',cardId:'card-1',tabOnly:true,row,title:'Campaign',
          values:{status:value},force:['status'],secret:'phrase'
        });
        assert.deepEqual(h.toasts,[{message:(approve?'Updated the Google Sheet':'Kept what is in the Google Sheet')+
          ' ('+tab+', row '+row+').',options:{duration:6000}}]);
        assert.equal(h.logs.length,0);
      }
    });
  }

  if(method==='sheetSyncEdit')test(method+' reports forced update failures with the usual toast and keeps not found quiet',async()=>{
    const first={ok:true,conflicts:[{key:'status',sheet:'External status',card:'Waiting for approval'}]};
    for(const error of ['protected','network','not found']){
      const h=sheet({replies:[first,{ok:false,error}],confirm:true});
      await sync(h,method,card(),{...card(),status:'waiting'});
      const usual=sheet({reply:{ok:false,error}});await sync(usual,method,card());
      assert.equal(h.calls.length,2);assert.deepEqual(h.toasts,usual.toasts);assert.deepEqual(h.infos,usual.infos);
    }
  });
}

test('forced edits retain date objects and explicit empty values for exactly the conflicting keys',async()=>{
  const conflicts=[{key:'due date',sheet:'Earlier date',card:'2026-11-04'},{key:'note',sheet:'Sheet note',card:''}];
  const h=sheet({replies:[{ok:true,conflicts},{ok:true}],confirm:true});
  const before=card('boss',{dueDate:'2026-11-01',notes:'Old note'});
  await sync(h,'sheetSyncEdit',before,{...before,dueDate:'2026-11-04',notes:'',status:'done'});
  assert.deepEqual(h.calls[1].body.values,{'due date':{date:'2026-11-04'},note:''});
  assert.deepEqual(h.calls[1].body.force,['due date','note']);
  assert.match(h.notices[0].message,/Note: sheet "Sheet note", card "\(empty\)"/);
});

test('concurrent conflicting changes show one notice at a time',async()=>{
  const answers=[];
  const h=sheet({reply:{ok:true,conflicts:[{key:'status',sheet:'External status',card:'Waiting for approval'}]},
    confirm:()=>new Promise(resolve=>answers.push(resolve))});
  const edit=id=>h.context.sheetSyncEdit('o',id,card(),{...card(),status:'waiting'},h.colRef),first=edit('card-1'),second=edit('card-2');
  await flush();
  assert.equal(h.calls.length,2);assert.equal(h.notices.length,1);assert.equal(answers.length,1);
  answers[0](false);
  await flush();
  assert.equal(h.notices.length,2);assert.equal(answers.length,2);
  answers[1](false);
  await Promise.all([first,second]);
  assert.equal(h.calls.length,2);assert.equal(h.toasts.length,2);
  /* Two changes of one card: the second is sent when the first is through, with its question. */
  const one=[edit('card-1'),edit('card-1')];await flush();assert.equal(h.calls.length,3);answers[2](false);await one[0];await flush();assert.equal(h.calls.length,4);answers[3](false);await one[1];
});

test('unexpected helper and metadata-write failures are caught and logged',async()=>{
  for(const method of ['sheetSyncEdit','sheetSyncCancel','sheetSyncRestore']){
    const h=sheet();h.context.sheetCall=()=>{throw new Error('unexpected');};
    await assert.doesNotReject(sync(h,method,card()));
    assert.equal(h.logs.length,1);assert.equal(h.toasts.length,0);
  }
  const h=sheet({reply:{ok:true,row:9},updateError:true});
  await assert.doesNotReject(sync(h,'sheetSyncEdit',card()));
  assert.equal(h.logs.length,1);assert.equal(h.toasts.length,0);
});

const shared=(extra={})=>({topic:'Campaign',__src:'event',assignees:['dew','o'],status:'in-progress',
  sheetRows:{dew:{tab:'Dew',row:7,title:'Campaign'},o:{tab:'O',row:12,title:'Campaign'}},...extra});
const update=(who,row,values,extra={})=>({action:'update',who,cardId:'card-1',tabOnly:true,row,title:'Campaign',values,...extra,secret:'phrase'});

test('an own card without assignees follows its person and its legacy single link',async()=>{
  const h=sheet({reply:{ok:true}}),before=card('boss',{assignees:undefined,status:'in-progress'});
  await h.context.sheetSyncEdit('boss','card-1',before,{...before,status:'waiting'},h.colRef);
  assert.deepEqual(h.calls.map(c=>c.body),[update('boss',5,{status:'Waiting for approval'},{expect:{status:'In progress'}})]);
  assert.equal(h.updates.length,0);
});

test('ordinary shared status changes use each tab wording and expectations without force',async()=>{
  const h=sheet({reply:{ok:true}}),before=shared();
  await sync(h,'sheetSyncEdit',before,{...before,status:'waiting'});
  assert.deepEqual(h.calls.map(c=>c.body),[
    update('dew',7,{status:'Waiting for response'},{expect:{status:'In progress'}}),
    update('o',12,{status:'Blocked'},{expect:{status:'In progress'}})
  ]);
  assert.equal(h.updates.length,0);assert.equal(h.notices.length,0);
});

test('completing and reopening force Status in every row for status and done flag cards',async()=>{
  for(const doneFlag of [false,true]){
    const h=sheet({reply:{ok:true,conflicts:[]}});
    const before=shared(doneFlag?{status:undefined,done:false}:{});
    const after={...before,...(doneFlag?{done:true}:{status:'done'})};
    await sync(h,'sheetSyncEdit',before,after);
    await sync(h,'sheetSyncEdit',after,before);
    assert.equal(h.calls.length,4);assert.equal(h.notices.length,0);
    for(const [i,call] of h.calls.entries()){
      const member=i%2?'o':'dew',status=doneFlag?(member==='dew'?'Ready to do!':'Not started'):'In progress';
      assert.deepEqual(call.body,update(member,i%2?12:7,{status:i<2?'Completed':status},
        {expect:{status:i<2?status:'Completed'},force:['status']}));
    }
  }
});

test('a non-status edit does not force cells even on a completed card',async()=>{
  const h=sheet({reply:{ok:true}}),before=shared({status:'done'});
  await sync(h,'sheetSyncEdit',before,{...before,assignedBy:'Boss'});
  for(const call of h.calls){
    assert.deepEqual(call.body.values,{'assigned by':'Boss'});
    assert.deepEqual(call.body.expect,{'assigned by':''});
    assert.equal(call.body.force,undefined);
  }
  assert.equal(h.calls.length,2);
});

for(const approve of [false,true]){
  test('shared non-status conflicts ask sequentially and '+(approve?'force only approved keys':'Keep sends nothing'),async()=>{
    const answers=[],before=shared(),conflicts=[{key:'assigned by',sheet:'Sheet owner',card:'Boss'}];
    const h=sheet({confirm:()=>new Promise(resolve=>answers.push(resolve)),replies:approve?
      [{ok:true,conflicts},{ok:true},{ok:true,conflicts},{ok:true}]:[{ok:true,conflicts},{ok:true,conflicts}]});
    const pending=sync(h,'sheetSyncEdit',before,{...before,status:'done',assignedBy:'Boss'});
    await flush();
    assert.equal(h.calls.length,1);assert.equal(h.notices.length,1);assert.equal(h.updates.length,0);
    assert.match(h.notices[0].message,/Dew's tab, row 7/);
    answers[0](approve);await flush();
    assert.equal(h.calls.length,approve?3:2);assert.equal(h.notices.length,2);
    assert.match(h.notices[1].message,/O's tab, row 12/);
    answers[1](approve);await pending;
    assert.equal(h.calls.length,approve?4:2);
    if(approve){
      assert.deepEqual(h.calls[1].body,update('dew',7,{'assigned by':'Boss'},{force:['assigned by']}));
      assert.deepEqual(h.calls[3].body,update('o',12,{'assigned by':'Boss'},{force:['assigned by']}));
    }
    for(const i of approve?[0,2]:[0,1]){
      assert.deepEqual(h.calls[i].body.values,{'assigned by':'Boss',status:'Completed'});
      assert.deepEqual(h.calls[i].body.force,['status']);
    }
  });
}

test('removing O cancels its existing row; adding Junior appends Eye and saves all links once',async()=>{
  const h=sheet({replies:[{ok:true},{ok:true,tab:'Eye',row:21}]}),before=shared();
  await sync(h,'sheetSyncEdit',before,{...before,assignees:['dew','junior']});
  assert.deepEqual(h.calls.map(c=>c.body),[
    update('o',12,{status:'CANCELLED'},{force:['status']}),
    {action:'append',who:'junior',cardId:'card-1',values:{task:'Campaign',status:'In progress'},secret:'phrase'}
  ]);
  assert.deepEqual(h.updates,[{id:'card-1',upd:{sheetRows:{...before.sheetRows,junior:{tab:'Eye',row:21,title:'Campaign'}},lastEditedBy:'boss@example.test',lastEditedAt:'stamp'}}]);
  assert.equal(h.notices.length,0);
});

test('an edit never sends an unlinked card, even when people are added or removed',async()=>{
  for(const sheetRows of [undefined,{}]){
    const h=sheet(),before=shared({sheetRows});
    await sync(h,'sheetSyncEdit',before,{...before,assignees:['junior']});
    assert.equal(h.calls.length,0);assert.equal(h.updates.length,0);assert.equal(h.toasts.length,0);
  }
});

test('putting O back restores its existing row status with force instead of appending',async()=>{
  const h=sheet({reply:{ok:true}}),before=shared({assignees:['dew'],status:'waiting'});
  await sync(h,'sheetSyncEdit',before,{...before,assignees:['dew','o']});
  assert.deepEqual(h.calls.map(c=>c.body),[update('o',12,{status:'Blocked'},{force:['status']})]);
  assert.equal(h.updates.length,0);assert.equal(h.notices.length,0);
});

test('a forced removal does not force another member ordinary status change',async()=>{
  const h=sheet({reply:{ok:true}}),before=shared();
  await sync(h,'sheetSyncEdit',before,{...before,assignees:['o'],status:'waiting'});
  assert.deepEqual(h.calls.map(c=>c.body),[
    update('dew',7,{status:'Cancel'},{force:['status']}),
    update('o',12,{status:'Blocked'},{expect:{status:'In progress'}})
  ]);
});

test('delete and Undo force every linked row status without any notice, including former members',async()=>{
  const h=sheet({reply:{ok:true,conflicts:[{key:'status',sheet:'Manual change',card:'Ignored conflict'}]}});
  const before=shared({assignees:['dew'],status:'waiting'});
  await sync(h,'sheetSyncCancel',before);await sync(h,'sheetSyncRestore',before);
  assert.deepEqual(h.calls.map(c=>c.body),[
    update('dew',7,{status:'Cancel'},{force:['status']}),
    update('o',12,{status:'CANCELLED'},{force:['status']}),
    update('dew',7,{status:'Waiting for response'},{force:['status']}),
    update('o',12,{status:'Blocked'},{force:['status']})
  ]);
  assert.equal(h.notices.length,0);assert.equal(h.toasts.length,0);
});

for(const method of ['sheetSyncEdit','sheetSyncCancel','sheetSyncRestore']){
  test(method+' handles every row after failures and reports errors per tab',async()=>{
    const h=sheet({replies:[{ok:false,error:'protected'},{ok:false,error:'network'}]}),before=shared();
    await sync(h,method,before,{...before,status:'waiting'});
    assert.equal(h.calls.length,2);assert.equal(h.toasts.length,2);
    assert.match(h.toasts[0].message,/Google Sheet \(Dew\).*Dew's tab is protected/);
    assert.match(h.toasts[1].message,/Google Sheet \(O\).*Google could not be reached/);
    assert.equal(h.updates.length,0);
  });
}

test('edit append errors name Eye while successful changed row hints are saved once',async()=>{
  const h=sheet({replies:[{ok:true,row:8},{ok:true,row:13},{ok:false,error:'protected'}]}),before=shared();
  await sync(h,'sheetSyncEdit',before,{...before,topic:'New campaign',assignees:['dew','o','junior']});
  assert.equal(h.calls.length,3);assert.equal(h.toasts.length,1);
  assert.match(h.toasts[0].message,/Google Sheet \(Eye\).*Eye's tab is protected/);
  assert.deepEqual(h.updates,[{id:'card-1',upd:{sheetRows:{dew:{tab:'Dew',row:8,title:'New campaign'},o:{tab:'O',row:13,title:'New campaign'}},lastEditedBy:'boss@example.test',lastEditedAt:'stamp'}}]);
});

test('a failed conflict update still preserves changed links and continues to the next member',async()=>{
  const before=shared(),h=sheet({confirm:true,replies:[
    {ok:true,row:8,conflicts:[{key:'task',sheet:'Sheet title',card:'New campaign'}]},
    {ok:false,error:'protected'},{ok:true,row:13}
  ]});
  await sync(h,'sheetSyncEdit',before,{...before,topic:'New campaign'});
  assert.equal(h.calls.length,3);assert.equal(h.notices.length,1);assert.equal(h.toasts.length,1);
  assert.equal(h.calls[2].body.who,'o');assert.equal(h.updates.length,1);
  assert.deepEqual(h.updates[0].upd.sheetRows,{dew:{tab:'Dew',row:8,title:'New campaign'},o:{tab:'O',row:13,title:'New campaign'}});
});

test('an old single link is updated once and carried into the map when a new member is added',async()=>{
  const h=sheet({replies:[{ok:true,row:8},{ok:true,row:12}]}),before=card('dew',{__src:'event'});
  await sync(h,'sheetSyncEdit',before,{...before,topic:'New campaign',assignees:['dew','o']});
  assert.equal(h.calls.length,2);
  assert.deepEqual(h.calls[0].body,update('dew',5,{task:'New campaign'},{expect:{task:'Campaign'}}));
  assert.equal(h.calls[1].body.action,'append');assert.equal(h.calls[1].body.who,'o');
  assert.deepEqual(h.updates,[{id:'card-1',upd:{sheetRows:{dew:{tab:'Dew',row:8,title:'New campaign'},o:{tab:'O',row:12,title:'New campaign'}},lastEditedBy:'boss@example.test',lastEditedAt:'stamp'}}]);
  assert.deepEqual(before.sheetRow,{member:'dew',tab:'Dew',row:5,title:'Campaign'});
});

function between(from,to){
  const at=source.indexOf(from);assert.notEqual(at,-1,from);
  const end=source.indexOf(to,at+from.length);assert.notEqual(end,-1,to);
  return source.slice(at,end);
}
const baseDelete=between('function deleteWithUndo(', '// TASK MODAL');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('afterUndo hears of the press on Undo at once, and gets a promise: is it back?',async()=>{
  for(const fail of [false,true]){
    let undo,resolveSet,rejectSet,restored;
    const events=[];
    const pending=new Promise((resolve,reject)=>{resolveSet=resolve;rejectSet=reject;});
    const colRef={doc:id=>{
      assert.equal(id,'card-1');
      return {get:async()=>({exists:true,data:()=>({...card(),gcalEventId:'event-1',notes:'Written just before'})}),delete:async()=>events.push('delete'),set:data=>{restored=plain(data);events.push('set');return pending;}};
    }};
    const c=vm.createContext({Promise,setTimeout(){},console:{error:()=>{}},document:{querySelectorAll:()=>[]},db:{runTransaction:async run=>{const out=[];await run({get:doc=>doc.get(),delete:doc=>out.push(doc)});for(const doc of out)await doc.delete();}},
      uiToast:(message,options)=>{undo=options?.undo;},
      dbSaveFailed:()=>events.push('failed'),meEmail:()=>'',stampEdit:()=>({})
    });c.window=c;
    vm.runInContext(baseDelete,c);
    const item={id:'card-1',__src:'event',...card()};
    const gone=await c.deleteWithUndo(colRef,'card-1',item,'Task deleted',back=>{events.push('afterUndo');back.then(ok=>events.push(ok));});
    await flush();assert.equal(typeof undo,'function');
    /* What was taken away is the card as it stood in the database, with what this page had not heard of yet; and so it comes back. */
    assert.deepEqual([gone.id,gone.__src,gone.gcalEventId,gone.notes],['card-1','event','event-1','Written just before']);
    undo();assert.deepEqual(events,['delete','set','afterUndo']);
    assert.equal(restored.id,undefined);assert.equal(restored.__src,undefined);
    assert.deepEqual([restored.sheetRow,restored.gcalEventId,restored.notes],[plain(item.sheetRow),'event-1','Written just before']);
    if(fail)rejectSet(new Error('permission denied'));else resolveSet();
    await flush();
    assert.deepEqual(events,['delete','set','afterUndo',...(fail?['failed',false]:[true])]);
  }
});

test('edit, move, menu and done hooks stay in the requested paths and preserve existing behavior',()=>{
  /* The form is closed when the answer comes: what is needed then is kept before. */
  const form=between('  const who=modalState.who,id=modalState.editId,','/* Is this card in the Google Sheet?');
  assert.match(form,/sheetSyncEdit\(who,newId,before,card,ref\)/);
  assert.match(form,/doc.update\(data\).then\(\(\)=>\[old\|\|\{\},data\]\)[\s\S]*?\.then\(\(\[before,put\]\)=>\{saved\(id,Object.assign\(\{\},before,put\),before\);[^}]*\},refused\);/);
  assert.match(form,/carryCard\(taskRef\(old,who\),ref,id,[\s\S]*\.then\(moved=>\{\s*saved\(moved.id,/);
  assert.doesNotMatch(form,/sheetSyncNew\(/);
  /* Step 144: the menus, the tick and its Undo save in one place, which tells the Sheet and the request afterwards. */
  for(const [from,to,times] of [['function setTaskStatus(','function setDesignStatus(',1],['function setDesignStatus(','\n',1],['function toggleTaskDone(','/* Step 65:',2]]){
    const block=between(from,to);
    assert.equal((block.match(/saveStatus\(who,/g)||[]).length,times);
    assert.doesNotMatch(block,/\.update\(|sheetSyncEdit|rcMirrorStatus/);
  }
  const done=between('function saveStatus(','function toggleTaskDone(');
  assert.match(done,/update\(Object.assign\(fields,seen,stampEdit\(now\)\)\).then\(function\(\)\{\s*try\{if\(window.sheetSyncEdit\)sheetSyncEdit\(who,card.id,card,now,ref\)/);
  assert.match(done,/tellRequest\(card,now.status\);\s*\},function\(e\)\{dbSaveFailed\(e,what\);\}\)/);
  assert.match(done,/rcMirrorStatus\(card.requestId/);
  for(const block of [form,done]){
    assert.equal((block.match(/sheetSyncEdit\(/g)||[]).length,
      (block.match(/try\{if\(window.sheetSyncEdit\)sheetSyncEdit\([^\n]+catch\(e\)\{console.error\('\[sheet\] step failed',e\);\}/g)||[]).length);
  }
});

test('the Sheet hears of a deleted card that it has, the calendar of every one, and there is one way to delete with Undo',()=>{
  const deletion=between('function deleteTask(','function duplicateTask(');
  assert.match(deletion,/if\(!ok\)return false;[\s\S]*\.then\(function\(gone\)\{\s*if\(!gone\)return;[\s\S]*if\(!hasSheetLink\(t\)\|\|!window.sheetSyncCancel\)return;[\s\S]*else sheetSyncCancel\(who,id,t\)/);
  assert.match(deletion,/deleteWithUndo\(_cref,id,t,'Task deleted',function\(back\)\{\s*if\(window.gcsRestoreFor\)gcsRestoreFor\(who,t,id,taken,back\);\s*back.then\(function\(ok\)\{\s*if\(ok&&!twin&&hasSheetLink\(t\)&&window.sheetSyncRestore\)sheetSyncRestore\(who,id,t\);/);
  assert.match(baseDelete,/function deleteWithUndo\(colRef,id,item,label,afterUndo\)/);
  assert.match(baseDelete,/set\(data\).then\(function\(\)\{return true;\}/);
  assert.match(baseDelete,/dbSaveFailed\(e,'the restored item'\)/);
  assert.equal((source.match(/deleteWithUndo\s*=/g)||[]).length,0);
});

test('a card is drawn without any helper outside taskCardHTML (the card tests draw it on its own)',()=>{
  const card=source.slice(source.indexOf('function taskCardHTML(task,who,from){'),source.indexOf('function kanbanHTML('));
  assert.match(card,/const inSheet=!!\(task\.sheetRow&&typeof task\.sheetRow==='object'\)\|\|!!\(task\.sheetRows&&/);
  assert.doesNotMatch(card,/hasSheetLink\(/,'taskCardHTML must not call a helper defined elsewhere');
});

test('hasSheetLink understands per-person rows and the older single row (delete and Undo use it)',()=>{
  const start=source.indexOf('function hasSheetLink(t){'),end=source.indexOf('function deleteTask(who,id){');
  assert.ok(start>0&&end>start);
  const context=vm.createContext({});vm.runInContext(source.slice(start,end),context);
  assert.equal(context.hasSheetLink({sheetRows:{dew:{tab:'Dew',row:5,title:'x'}}}),true);
  assert.equal(context.hasSheetLink({sheetRow:{member:'boss',tab:'Boss',row:5,title:'x'}}),true);
  assert.equal(context.hasSheetLink({sheetRows:{}}),false);
  assert.equal(context.hasSheetLink({}),false);
  assert.equal(context.hasSheetLink(null),false);
  assert.doesNotMatch(source,/task\.sheetRow\?|t&&t\.sheetRow/,'no check outside the sheet module looks only at the old single row');
});
