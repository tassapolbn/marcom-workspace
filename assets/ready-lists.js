/* Step 135: ready-made lists. A list has a name and its steps. One press puts it into the checklist of a task ("Use a
   list" in the form, see checklist.js), and a task of a template can bring one along. What a card gets is a copy, so a
   list that is changed later leaves the cards alone. The lists are kept in sop_templates/lists, each by itself as
   lists.<id> = {name, place, steps}, so two people can change two of them at the same moment. The three below are
   there until somebody changes one for the first time. */
(function(root){
  'use strict';
  var LIST = 'ready-made lists', MOST = 60, LETTERS = 160; /* steps in a list, letters in a step: as on a card */
  var FIRST = {
    design:{name:'Design', place:1, steps:['Brief', 'First draft', 'Thai proof', 'Approval', 'Final files', 'Print or post']},
    photo:{name:'Photo and video', place:2, steps:['Shot list', 'Equipment', 'Shoot', 'Select and edit', 'Upload', 'Send the link']},
    event:{name:'Event', place:3, steps:['Venue', 'Suppliers', 'Signs', 'Run sheet', 'Photographer', 'Thank-you post']}
  };
  var saved = null; /* what the database holds; nothing until a list is changed for the first time */
  var shown = null; /* the list in the dialog, {} for a new one */

  function el(id){return document.getElementById(id);}
  function tidy(text){return String(text || '').replace(/\s+/g, ' ').trim();}
  /* In their order, without what does not look like a list. */
  function listed(from){
    return Object.keys(from).filter(function(id){return /^\w+$/.test(id) && from[id] && tidy(from[id].name) && Array.isArray(from[id].steps);})
      .map(function(id){return {id:id, name:tidy(from[id].name), place:from[id].place || 0, steps:from[id].steps.map(tidy).filter(Boolean)};})
      .sort(function(a, b){return a.place - b.place || (a.name < b.name ? -1 : 1);});
  }
  /* Until the database has answered nobody knows the lists. */
  function all(){return listed(answers[LIST] ? saved || FIRST : {});}
  function get(id){return all().find(function(l){return l.id === id;});}
  /* A task that brings a list along has to wait until the lists are here. When they were refused it goes without, and that is
     said. */
  function wait(id){
    if(!id || answers[LIST])return false;
    if(LIST in answers)uiToast('The checklists could not be loaded, so this card comes without its steps.', {duration:9000});
    else uiToast('The checklists are still loading. Please try again in a moment.');
    return !(LIST in answers);
  }
  /* The same two who look after the templates: Boss and the junior coordinator (firestore.rules). */
  function mine(){
    var me = root.__cur;
    return !!(answers[LIST] && me && (me.role === 'admin' || me.workspace === 'boss' || me.workspace === 'junior'));
  }

  /* ---- In the database: one list, as it stands there at that moment. how(now, others) says what becomes of it: the new list,
     null for none, or nothing to leave it. Answers with what stood there. ---- */
  function write(id, how){
    var ref = db.collection('sop_templates').doc('lists');
    return MarcomOnce.save(function(turn){
      return turn.get(ref).then(function(doc){
        var there = doc.exists ? doc.data().lists || {} : Object.assign({}, FIRST), lists = listed(there), now = lists.find(function(l){return l.id === id;}), next = how(now, lists), change = {};
        if(next === undefined)return now;
        change['lists.' + id] = next || firebase.firestore.FieldValue.delete();
        if(doc.exists)turn.update(ref, change);
        else{
          if(next)there[id] = next;
          else delete there[id];
          turn.set(ref, {lists:there}, {merge:true});
        }
        return now;
      });
    });
  }
  function draw(){
    if(root.__sopDraw)root.__sopDraw();
    if(root.MarcomChecks)root.MarcomChecks.offer();
  }

  /* ---- On the Templates page: one line of names. ---- */
  function barHTML(who){
    return whenHere([LIST], 'checklists', '<span class="sop-lists-name" id="sop-' + who + '-lists-name"><i class="ti ti-list-check" aria-hidden="true"></i> Checklists</span>'
      + all().map(function(l){
        return '<button type="button" class="tc-ask-name" onclick="MarcomLists.open(\'' + l.id + '\')">' + escHtml(l.name) + ' <small>' + l.steps.length + '</small></button>';
      }).join('') + (mine() ? '<button type="button" class="tc-ask-name sop-list-new" onclick="MarcomLists.open()"><i class="ti ti-plus" aria-hidden="true"></i> New checklist</button>' : ''));
  }
  /* Under a task of a template: the list it brings along. */
  function markHTML(id){
    var list = id && get(id);
    return list ? '<span class="sop-mark"><i class="ti ti-list-check" aria-hidden="true"></i> ' + escHtml(list.name) + '</span>' : '';
  }

  /* ---- The dialog: a name, and one step in each line. typed: what could not be saved a moment ago, with the list that its
     author had seen (from): it is still compared with that one, so what somebody else has changed since is not written over. ---- */
  function open(id, typed){
    var list = id && get(id), may = mine(), box = el('list-modal');
    if(!list){
      if(id && !typed)return;
      id = ''; /* somebody took it off in the meantime: what was typed becomes a new one */
    }
    shown = typed && typed.from || list || {}; /* so one that has gone comes back as the same, for the templates that bring it along */
    el('list-title').textContent = !id ? 'New checklist' : may ? 'Change this checklist' : 'Checklist';
    el('list-name').value = typed ? typed.name : list ? list.name : '';
    el('list-steps').value = typed ? typed.steps : list ? list.steps.join('\n') : '';
    el('list-name').readOnly = el('list-steps').readOnly = !may;
    el('list-hint').textContent = may ? 'One step in each line.' + (id ? ' Cards that already have these steps stay as they are.' : '') : memberName('boss') + ' and ' + memberName('junior') + ' look after the checklists.';
    el('list-del').hidden = !may || !id;
    el('list-save').hidden = !may;
    el('list-cancel').textContent = may ? 'Cancel' : 'Close';
    count();
    box.classList.add('open');
    if(!id)MarcomDialogs.enter(box, el('list-name'));
    if(typed)root.setTimeout(function(){MarcomDialogs.markDirty(box);}, 0); /* once it is open */
  }
  function shut(){el('list-modal').classList.remove('open');}
  function close(){MarcomDialogs.requestClose('list-modal', 'Discard your changes?', shut);}
  function count(){
    var steps = MarcomChecks.lines(el('list-steps').value).length;
    el('list-count').textContent = steps ? String(steps) : '';
  }
  function need(id, text){
    el(id).focus();
    uiToast(text);
  }
  function save(){
    var name = tidy(el('list-name').value), text = el('list-steps').value, steps = MarcomChecks.lines(text), list = shown;
    var long = steps.find(function(line){return Array.from(line).length > LETTERS;});
    if(!name)return need('list-name', 'Please give the checklist a name.');
    if(!steps.length)return need('list-steps', 'Please write at least one step.');
    if(steps.length > MOST)return need('list-steps', 'A checklist holds ' + MOST + ' steps at most. These are ' + steps.length + '.');
    if(long)return need('list-steps', 'A step has ' + LETTERS + ' letters at most: "' + Array.from(long).slice(0, 40).join('') + '..."');
    if(taken(all(), list.id, name))return need('list-name', TAKEN);
    shut();
    put(list, {name:name, steps:steps}, text);
  }
  var TAKEN = 'There is already a checklist with this name.';
  function taken(lists, id, name){return lists.some(function(l){return l.id !== id && l.name.toLowerCase() === name.toLowerCase();});}
  function alike(a, b){return JSON.stringify(a) === JSON.stringify(b);}
  /* list: as it was when it was opened, mine: as it is to be. What was not changed here stays as somebody else has left it by
     now. When both have changed the same, it is asked whose is to stay. text: the steps as they were typed. */
  function put(list, mine, text){
    var theirs, from = list;
    function again(){back(list.id, {name:mine.name, steps:text, from:from});}
    return write(list.id || 'l' + Math.random().toString(36).slice(2, 10), function(now, lists){
      var last = lists[lists.length - 1], next = {name:mine.name, place:now ? now.place : list.place || (last ? last.place + 1 : 1), steps:mine.steps};
      theirs = null;
      if(now)['name', 'steps'].forEach(function(part){
        if(alike(mine[part], list[part]))next[part] = now[part];
        else if(!alike(now[part], list[part]) && !alike(now[part], mine[part]))theirs = now;
      });
      if(!theirs && !alike(next.name, now && now.name) && taken(lists, now && now.id, next.name))throw {taken:true}; /* made in the meantime */
      if(!theirs)return next;
      if(!alike(next.steps, mine.steps))text = next.steps.join('\n');
      mine = {name:next.name, steps:next.steps};
    }).then(function(){
      if(theirs)return uiConfirm({title:'Somebody else has changed it', okLabel:'Save mine', cancelLabel:'Keep theirs',
        message:'While you had this checklist open, somebody else has saved it as "' + theirs.name + '", with these steps: ' + theirs.steps.join(', ') + '.'}).then(function(yes){
        if(yes)return put(theirs, mine, text);
        from = theirs; /* that one has been read by now */
        uiToast('Your changes to "' + mine.name + '" were not saved.', {duration:12000, actionLabel:'Open again', action:again});
      });
    }, function(e){
      if(e && e.taken)return uiToast('"' + mine.name + '" is not saved yet: ' + TAKEN, {duration:12000, actionLabel:'Open again', action:again});
      dbSaveFailed(e, 'the checklist', again);
    });
  }
  /* What was not saved can be opened again, but never over another one that is being changed. */
  function back(id, typed){
    MarcomDialogs.requestClose('list-modal', 'Discard your changes?', function(){open(id, typed);}, function(){
      uiToast('"' + typed.name + '" is not saved yet.', {duration:12000, actionLabel:'Open again', action:function(){back(id, typed);}});
    });
  }
  function remove(){
    var list = shown, uses = root.__sopUses ? root.__sopUses(list.id) : 0;
    return uiConfirm({title:'Delete checklist', okLabel:'Delete', danger:true, message:'"' + list.name + '" will be deleted. Cards that already have its steps stay as they are.'
      + (uses ? ' ' + (uses > 1 ? uses + ' template tasks bring' : 'One template task brings') + ' it along and will come without a checklist.' : '')}).then(function(ok){
      if(!ok)return;
      shut();
      write(list.id, function(now){return now ? null : undefined;}).then(function(was){
        if(!was)return uiToast('Somebody else has deleted this checklist already.');
        uiToast('Checklist deleted', {undo:function(){restore(was);}});
      }, function(e){dbSaveFailed(e, 'the change');});
    });
  }
  /* As it was in the moment it was deleted, which may be newer than what stood in the dialog. Another list may have its name by
     now: then it needs another one, and is still the same list for the templates that bring it along. */
  function restore(was){
    write(was.id, function(now, lists){
      if(now)return undefined;
      if(taken(lists, was.id, was.name))throw {taken:true};
      return {name:was.name, place:was.place, steps:was.steps};
    }).catch(function(e){
      if(e && e.taken)return uiToast('"' + was.name + '" is not back yet: ' + TAKEN, {duration:12000, actionLabel:'Open again', action:function(){back(was.id, {name:was.name, steps:was.steps.join('\n'), from:was});}});
      dbSaveFailed(e, 'the checklist', function(){restore(was);}, 'Try again');
    });
  }

  root.MarcomLists = {all:all, get:get, wait:wait, barHTML:barHTML, markHTML:markHTML, open:open, close:close, count:count, save:save, remove:remove};

  whenAuthed(function(){
    listen(LIST, db.collection('sop_templates').doc('lists'), function(doc){
      saved = doc.exists && doc.data().lists || (doc.exists ? {} : null);
    }, draw);
  });
})(window);
