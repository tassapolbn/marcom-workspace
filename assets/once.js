/* What belongs together is saved in one go, all of it or nothing (a transaction of the database), and it counts once.
   When everything has arrived and only the answer of the database was lost on its way, the same is asked for once more, all
   by itself. A tool would then find its own work, take it for that of somebody else who was quicker, and tell neither the
   Google Sheet nor the calendar. So before it is asked again, it is looked whether all that it wrote the last time is there. */
(function(root){
  'use strict';

  function timeOf(x){return x.toMillis ? x.toMillis() : +x;}
  /* Is this what was written? What the database fills in itself, the moment of the saving, only has to be there. */
  function same(mine, there){
    var own = firebase.firestore.FieldValue, names;
    if(typeof own === 'function' && mine instanceof own)return mine.isEqual(own.delete()) === (there === undefined);
    if(mine == null || there == null)return mine == there; /* empty or not there at all is the same to the app */
    if(typeof mine !== 'object' || typeof there !== 'object')return mine === there;
    if(mine.toMillis || mine.getTime)return timeOf(mine) === timeOf(there);
    names = Object.keys(mine);
    return names.length === Object.keys(there).length && names.every(function(name){return same(mine[name], there[name]);});
  }
  /* In a change of parts "a.b" is the part b of a. */
  function partOf(there, name){return name.split('.').reduce(function(at, key){return at == null ? undefined : at[key];}, there);}
  function arrived(turn, out){
    return Promise.all(out.map(function(w){return turn.get(w.ref);})).then(function(docs){
      return out.length > 0 && docs.every(function(doc, i){
        var data = out[i].data, there = doc.exists && doc.data();
        return data ? !!there && Object.keys(data).every(function(name){return same(data[name], partOf(there, name));}) : !there;
      });
    });
  }

  /* A plain change of this page (an update) goes to the database on another road. One that is still on its way there would come in
     after what is saved here, and write over it although it is the older one. So those go first. Nobody waits for them longer than
     ten seconds: without a connection nothing can be saved here either, and that has to be said. */
  function othersFirst(){
    return new Promise(function(go){
      setTimeout(go, 10000);
      db.waitForPendingWrites().then(go, go);
    });
  }

  /* step(turn): reads first and then writes, as in a transaction, and may be asked more than once: somebody else can have been
     quicker. Answers with what the step has answered in the run that was saved. */
  function save(step){
    return db.waitForPendingWrites && navigator.onLine !== false ? othersFirst().then(function(){return run(step);}) : run(step);
  }
  function run(step){
    var last = {out:[]};
    return db.runTransaction(function(turn){
      return arrived(turn, last.out).then(function(yes){
        var out = [];
        if(yes)return last.answer;
        return step({
          get:function(ref){return turn.get(ref);},
          set:function(ref, data, how){out.push({ref:ref, data:data}); turn.set(ref, data, how || {});},
          update:function(ref, data){out.push({ref:ref, data:data}); turn.update(ref, data);},
          delete:function(ref){out.push({ref:ref}); turn.delete(ref);}
        }).then(function(answer){
          last = {out:out, answer:answer};
          return answer;
        });
      });
    });
  }

  root.MarcomOnce = {save:save, same:same};
})(window);
