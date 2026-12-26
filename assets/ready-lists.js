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
  /* Until the database has answered nobody knows the lists. */
  function all(){
    var from = answers[LIST] ? saved || FIRST : {};
    return Object.keys(from).filter(function(id){return /^\w+$/.test(id) && from[id] && tidy(from[id].name) && Array.isArray(from[id].steps);})
      .map(function(id){return {id:id, name:tidy(from[id].name), place:from[id].place || 0, steps:from[id].steps.map(tidy).filter(Boolean)};})
      .sort(function(a, b){return a.place - b.place || (a.name < b.name ? -1 : 1);});
  }
  function get(id){return all().find(function(l){return l.id === id;});}
  /* A task that brings a list along has to wait until the lists are here. When they were refused it goes without. */
  function wait(id){
    if(!id || LIST in answers)return false;
    uiToast('The checklists are still loading. Please try again in a moment.');
    return true;
  }
  /* The same two who look after the templates: Boss and the junior coordinator (firestore.rules). */
  function mine(){
    var me = root.__cur;
    return !!(answers[LIST] && me && (me.role === 'admin' || me.workspace === 'boss' || me.workspace === 'junior'));
  }

  /* ---- In the database. value: null takes the list away ---- */
  function write(id, value){
    var ref = db.collection('sop_templates').doc('lists'), change = {};
    if(saved){
      change['lists.' + id] = value || firebase.firestore.FieldValue.delete();
      return ref.update(change);
    }
    change = Object.assign({}, FIRST);
    if(value)change[id] = value;
    else delete change[id];
    return ref.set({lists:change}, {merge:true});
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

  /* ---- The dialog: a name, and one step in each line. typed: what could not be saved a moment ago. ---- */
  function open(id, typed){
    var list = id && get(id), may = mine(), box = el('list-modal');
    if(!list){
      if(id && !typed)return;
      id = ''; /* somebody took it off in the meantime: what was typed becomes a new one */
    }
    shown = list || {};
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
    var name = tidy(el('list-name').value), text = el('list-steps').value, steps = MarcomChecks.lines(text), list = shown, last = all().pop();
    var long = text.split('\n').find(function(line){return Array.from(tidy(line)).length > LETTERS;});
    if(!name)return need('list-name', 'Please give the checklist a name.');
    if(!steps.length)return need('list-steps', 'Please write at least one step.');
    if(steps.length > MOST)return need('list-steps', 'A checklist holds ' + MOST + ' steps at most. These are ' + steps.length + '.');
    if(long)return need('list-steps', 'A step has ' + LETTERS + ' letters at most: "' + Array.from(tidy(long)).slice(0, 40).join('') + '..."');
    if(all().some(function(l){return l.id !== list.id && l.name.toLowerCase() === name.toLowerCase();}))return need('list-name', 'There is already a checklist with this name.');
    shut();
    write(list.id || 'l' + Math.random().toString(36).slice(2, 10), {name:name, place:list.id ? list.place : last ? last.place + 1 : 1, steps:steps}).catch(function(e){
      dbSaveFailed(e, 'the checklist', function(){open(list.id, {name:name, steps:text});});
    });
  }
  function remove(){
    var list = shown, uses = root.__sopUses ? root.__sopUses(list.id) : 0;
    return uiConfirm({title:'Delete checklist', okLabel:'Delete', danger:true, message:'"' + list.name + '" will be deleted. Cards that already have its steps stay as they are.'
      + (uses ? ' ' + (uses > 1 ? uses + ' template tasks bring' : 'One template task brings') + ' it along and will come without a checklist.' : '')}).then(function(ok){
      if(!ok)return;
      shut();
      write(list.id, null).catch(function(e){dbSaveFailed(e, 'the change');});
      uiToast('Checklist deleted', {undo:function(){
        write(list.id, {name:list.name, place:list.place, steps:list.steps}).catch(function(e){dbSaveFailed(e, 'the checklist');});
      }});
    });
  }

  root.MarcomLists = {all:all, get:get, wait:wait, barHTML:barHTML, markHTML:markHTML, open:open, close:close, count:count, save:save, remove:remove};

  whenAuthed(function(){
    listen(LIST, db.collection('sop_templates').doc('lists'), function(doc){
      saved = doc.exists && doc.data().lists || (doc.exists ? {} : null);
    }, draw);
  });
})(window);
