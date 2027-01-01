/* Step 172: each part names its project, so switching the project off and on leaves the parts in place. */
(function(root){
  'use strict';

  /* A card gets a new id on another list. See carryCard in index.html. */
  function keyOf(card){return card ? card.firstId || card.id : '';}
  function isProject(card){return !!card && card.project === true;}

  /* Read the lists themselves: a shared card can stand on several tabs or on none. Stop when run returns true. */
  function walk(run){
    function list(cards, owner){
      return cards.some(function(card){return run(card, owner);});
    }
    if(!list(eventTasks, ''))MEMBER_ORDER.some(function(w){return list(ownTasksOf(w), w);});
  }
  function tab(people){
    var me = myBoardKey();
    return people.indexOf(me) >= 0 ? me : people[0] || '';
  }
  function find(key){
    var found = null;
    if(!key)return null;
    walk(function(card, owner){
      if(!isProject(card) || keyOf(card) !== key)return;
      found = {who:owner || tab(taskAssignees(card)), card:card};
      return true;
    });
    return found;
  }
  function of(card){return card && card.projectId && !isProject(card) ? find(card.projectId) : null;}

  function stateOf(card){
    var status = card && card.status;
    if(status === 'done')return 'done';
    if(status === 'canceled')return 'out';
    return !status || status === 'pending' ? 'todo' : 'busy';
  }
  function number(value){return typeof value === 'number' && isFinite(value) ? value : 0;}
  function created(at){return at && typeof at.toMillis === 'function' ? at.toMillis() : number(at);}
  function parts(project){
    var key = keyOf(project), found = [], seen = new Set(), named;
    if(!isProject(project) || !key)return [];
    named = Array.isArray(project.projectOrder) ? project.projectOrder : [];
    function rank(id){
      var i = named.indexOf(id);
      return i < 0 ? named.length : i;
    }
    walk(function(card, owner){
      var id, people;
      if(card.projectId !== key || isProject(card))return;
      id = keyOf(card);
      if(seen.has(id))return;
      seen.add(id);
      people = owner ? [owner] : taskAssignees(card);
      found.push({who:tab(people), card:card, people:people, state:stateOf(card)});
    });
    /* Two people can add a part at the same moment. Break ties the same way on every screen. */
    return found.sort(function(a, b){
      var x = a.card, y = b.card, left = keyOf(x), right = keyOf(y);
      return rank(left) - rank(right) || number(x.projectAt) - number(y.projectAt) || created(x.createdAt) - created(y.createdAt)
        || (left < right ? -1 : left > right ? 1 : 0);
    });
  }
  function progress(card){
    var list = parts(card), states = [], done = 0, all;
    list.forEach(function(part){
      if(part.state === 'out')return;
      states.push(part.state);
      if(part.state === 'done')done++;
    });
    all = states.length;
    return {all:all, done:done, states:states, full:all > 0 && done === all,
      text:all ? done + ' of ' + all + ' done' : list.length ? 'All parts are canceled' : 'No parts yet'};
  }
  function may(at){
    var me = myBoardKey();
    return !!(me && at && at.card && (root.__cur.role === 'admin' || me === at.who || isEventTask(at.card)));
  }

  function on(){return {project:true};}
  function off(){return {project:false};}
  function into(project){return {projectId:keyOf(project), projectAt:Date.now()};}
  function out(){return {projectId:''};}
  function order(keys){return {projectOrder:Array.from(new Set(keys))};}

  root.MarcomProjects = {keyOf:keyOf, isProject:isProject, find:find, of:of, parts:parts, stateOf:stateOf, progress:progress, may:may,
    on:on, off:off, into:into, out:out, order:order};
})(window);
