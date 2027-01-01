/* Render the real functions with a fake database: no credentials or network calls. */
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';

const require_=createRequire(import.meta.url);
const boardActions=require_('../netlify/functions/lib/board-actions.js');
const team_=require_('../netlify/functions/lib/team.js');
const TEAM={names:{boss:'Boss',dew:'Dew',o:'O',junior:'Eye'}};

export function sampleBoardData(){
  const date=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
  const titles=['Prepare the September newsletter','Review the open day campaign assets','Confirm the venue and production schedule','Plan next month’s content calendar'];
  const data={event_tasks:[
    {topic:'School Open Day · launch campaign',status:'in-progress',dueDate:date(2),assignees:['boss','dew','junior'],description:'Coordinate campaign messaging, creative assets and event logistics.',eventName:'School Open Day'},
    {topic:'Campus photography and video brief',status:'waiting',assignees:['boss','o'],description:'Confirm the shot list and locations before production.'}
  ]};
  for(const member of ['boss','dew','o','junior'])data[member+'_tasks']=titles.map((topic,index)=>({
    topic,status:['in-progress','waiting','pending','on-hold'][index],dueDate:index===3?'':date(index-1),
    priority:index===0?'high':'medium',description:'Coordinate the next steps with the team.\nReview the brief and prepare assets for approval.',
    links:[{title:'Example creative brief',url:'https://example.com/brief'}]
  }));
  /* Two cards that ask the Director for approval: one for the first time, one for the second. */
  const asked=(by,on,more={})=>({waitFor:'The Director',waitWho:'director',waitSince:date(on),approval:{state:'asked',of:'director',by,on:date(on),round:1,
    link:'https://example.com/draft',say:'',last:{},log:[{did:'asked',by,on:date(on),round:1,of:'director'}],...more}});
  Object.assign(data.dew_tasks[1],asked('dew',-3,{round:2,say:'The cover only, please. The inside pages follow on Monday.',
    last:{state:'changes',of:'director',by:'dew',at:date(-6),name:'Khun Miki',note:'Please make the school logo larger.'}}));
  Object.assign(data.event_tasks[1],asked('o',-1));
  return data;
}

/* A small Firestore stand-in: documents by id, collections as arrays, equality
   filters, and an add() that records what a function tried to write. */
function fakeDb(collections,documents,written){
  const docsOf=name=>(collections[name]||[]).map((item,index)=>({
    id:item.__id||(name+'-'+index),data:()=>item
  }));
  const query=(name,filters)=>({
    where:(field,op,value)=>query(name,filters.concat([[field,value]])),
    limit:()=>query(name,filters),
    get:async()=>{
      const docs=docsOf(name).filter(doc=>filters.every(([field,value])=>(doc.data()||{})[field]===value));
      return {docs,size:docs.length,empty:docs.length===0};
    }
  });
  const put=(name,record)=>{const list=(written[name]=written[name]||[]);list.push(record);return list.length;};
  /* In a transaction everything is read first; what is written goes out at its end. */
  return {runTransaction:async run=>{
    const out=[],result=await run({get:ref=>{if(out.length)throw Error('read after a write');return ref.get();},set:(ref,record)=>{out.push(()=>ref.set(record));}});
    out.forEach(write=>write());return result;
  },collection:name=>Object.assign(query(name,[]),{
    doc:id=>({id,get:async()=>{
      if(documents[id] instanceof Error)throw documents[id];
      if(Object.prototype.hasOwnProperty.call(documents,id))return {exists:Boolean(documents[id]),data:()=>documents[id]};
      const hit=docsOf(name).filter(doc=>doc.id===id)[0];
      return {exists:Boolean(hit),data:()=>hit&&hit.data()};
    },set:record=>put(name,Object.assign({__id:id},record))}),
    add:async record=>({id:name+'-added-'+put(name,record)})
  })};
}

function runFunction(file,{collections,documents,written,now}){
  const db=fakeDb(collections,documents,written);
  const Clock=now?class extends Date{constructor(...args){super(...(args.length?args:[now]));}}:Date;
  const adminStub={firestore:{FieldValue:{serverTimestamp:()=>'server-timestamp'}}};
  const context=vm.createContext({exports:{},console,Date:Clock,JSON,URL,require:name=>{
    if(name==='./lib/admin')return {admin:adminStub,getDb:()=>db,rateLimited:()=>false,clientIp:()=>'fixture',
      json:(statusCode,body)=>({statusCode,body:JSON.stringify(body)})};
    if(name==='./lib/board-actions')return boardActions;
    if(name==='./lib/team')return team_;
    throw Error('Unexpected dependency '+name);
  }});
  vm.runInContext(readFileSync(new URL('../netlify/functions/'+file,import.meta.url),'utf8'),context);
  return context.exports.handler;
}

/* team: what stands in dept_settings/team; an Error: it cannot be read. */
export async function renderTeamBoard({collections=sampleBoardData(),token='fixture-only',enabled=true,now=null,notes=[],team=TEAM}={}){
  const documents={board_share:{enabled,token:'fixture-only'},team};
  const all=Object.assign({},collections,{director_notes:notes});
  const handler=runFunction('team-board.js',{collections:all,documents,written:{},now});
  return handler({queryStringParameters:{token}});
}

/* Post one Director action and report both the reply and everything written. */
export async function sendBoardAction({collections=sampleBoardData(),token='fixture-only',enabled=true,
  method='POST',notes=[],body={},team=TEAM}={}){
  const documents={board_share:{enabled,token:'fixture-only'},team};
  const written={};
  const all=Object.assign({},collections,{director_notes:notes});
  const handler=runFunction('board-action.js',{collections:all,documents,written,now:null});
  const reply=await handler({httpMethod:method,headers:{},body:JSON.stringify(Object.assign({token},body))});
  return {statusCode:reply.statusCode,body:JSON.parse(reply.body),written};
}

export {boardActions};
