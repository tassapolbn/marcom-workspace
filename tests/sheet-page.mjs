/* The Google Sheet part of index.html on a small page, with a database of its own and the real script of the Sheet behind it
   (the fixture of ui-sheet-script.test.mjs), for the tests of steps 141 and 142. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {transactions} from './small-db.mjs';

export function read(path){return readFileSync(new URL(path,import.meta.url),'utf8');}
export function plain(value){return JSON.parse(JSON.stringify(value));}
export function tick(){return new Promise(function(resolve){setImmediate(resolve);});}
var html=read('../index.html'), marker='<script id="sheet-script">', start=html.indexOf(marker)+marker.length;
var script=html.slice(start,html.indexOf('</script>',start)), helper=read('../assets/sheet-sync.js');

// The sheet fixture is private. Load just its setup, without registering the other tests.
var sheetTests=read('./ui-sheet-script.test.mjs');
var setup=sheetTests.slice(sheetTests.indexOf('const SAMPLE ='),sheetTests.indexOf('\ntest('));
export var fixture=vm.compileFunction(setup+'\nreturn fixture;', ['original','assert','vm'])(
  read('../google-apps-script/marcom-sheet-sync.gs'),assert,vm);

export function added(body){
  return {ok:true,results:body.cards.map(function(item,i){
    return {cardId:item.cardId,who:item.who,result:'added',row:body.check?0:i+5};
  })};
}
export function page(answer=added,db=new Map()){
  var h={calls:[],updates:[],reads:[],looks:[],toasts:[],errors:[],inFlight:0,saving:0,reading:0,maxReads:0,maxCalls:0,maxSaves:0}, lists={};
  // A list of the app: its cards are in db, as list/id.
  function list(name){
    return lists[name]=lists[name]||{id:name,doc:function(key){
      var path=name+'/'+key;
      return {path:path,update:async function(change){
        h.updates.push({collection:name,id:key,change:plain(change)});
        h.maxSaves=Math.max(h.maxSaves,++h.saving);
        try{
          await tick();
          if(h.save)await h.save(key,change);
          if(!db.has(path))throw Object.assign(new Error('gone'),{code:'not-found'});
          // A key with dots names a part of the card, as in Firestore.
          Object.entries(plain(change)).forEach(function(entry){
            var parts=entry[0].split('.'), last=parts.pop(), at=parts.reduce(function(x,part){return x[part]=x[part]||{};},db.get(path));
            at[last]=entry[1];
          });
        }
        finally{h.saving--;}
      },get:async function(){
        h.reads.push({path,saving:h.saving,calls:h.calls.length});
        h.maxReads=Math.max(h.maxReads,++h.reading);
        try{
          await tick();
          if(h.read)await h.read(key);
          var data=db.get(path);
          return {exists:!!data,data:function(){return plain(data);}};
        }finally{h.reading--;}
      }};
    },where:function(field,op,value){
      return {get:async function(){
        h.looks.push([name,field,op,value]);
        await tick();
        if(h.look)await h.look(name);
        return {docs:Array.from(db).filter(function(x){return x[0].startsWith(name+'/')&&x[1][field]===value;}).map(function(x){
          return {id:x[0].split('/')[1],data:function(){return plain(x[1]);}};
        })};
      }};
    }};
  }
  var w=vm.createContext({
    MEMBER_ORDER:['boss','dew','o','junior'],refOf:function(who){return list(who+'_tasks');},eventTasksRef:list('event_tasks'),
    document:{readyState:'complete'},whenAuthed:function(){},
    console:{error:function(){h.errors.push(Array.from(arguments));},info:function(){}},
    uiToast:function(message,options){h.toasts.push([message,plain(options)]);},
    stampEdit:function(){return {lastEditedBy:'editor',lastEditedAt:'stamp'};}
  });
  w.window=w;
  // What a transaction reads is not counted with h.reads: those are the looks at the cards themselves.
  w.firebase={firestore:function(){return transactions(async function(ref){await tick();return db.get(ref.path);});}};
  vm.runInContext(helper,w);
  vm.runInContext(script,w);
  w.sheetReady=Promise.resolve();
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
    var ref=list(task.__src==='event'?'event_tasks':who+'_tasks'), data=plain(task);
    delete data.__src;
    db.set(ref.id+'/'+id,data);
    return {id,who,task,ref};
  };
  h.cards=function(count){
    return Array.from({length:count},function(_,i){return h.card('p'+i);});
  };
  // As the page does it: the cards are gone before the Sheet hears of it.
  h.undo=function(sent,ids){
    Array.from(db.keys()).forEach(function(path){if(!ids||ids.includes(path.split('/')[1]))db.delete(path);});
    return w.sheetCancelMany(sent,ids);
  };
  h.w=w;h.db=db;
  return h;
}
