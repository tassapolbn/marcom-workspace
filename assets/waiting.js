/* Step 132: who a card waits for, and since when. A card that comes into Waiting asks "Waiting for whom?";
   the question can be left alone. Saved on the card: waitFor (the name as it was said), waitWho (the key of
   a teammate, or 'director') and waitSince (the day). They are read only while the card waits, so a card
   ticked by mistake and taken back waits on as before. */
(function(root){
  'use strict';
  var LONG = 3; /* working days: from the third a wait is marked */
  var DIRECTOR = 'director';
  /* The card whose question is open: {who, id, from, picks, typed, keys, fresh, here}. from is the column in
     which it stays until it has its answer; a card let go in Waiting, or waiting already, has none. */
  var asked = null;
  var back = null; /* after an answer with the keyboard, for a moment: the card on whose line it goes on */

  function el(id){return document.getElementById(id);}
  function tidy(name){return String(name || '').replace(/\s+/g, ' ').trim();}

  /* ---- Names ---- */
  function nameOf(key){return key === DIRECTOR ? 'The Director' : memberName(key);}
  /* A name typed by hand may be one of us. */
  function keyOf(name){
    var said = name.toLowerCase();
    return [DIRECTOR].concat(MEMBER_ORDER).find(function(key){return said === key || said === nameOf(key).toLowerCase();}) || '';
  }
  function nameOn(card){return card.waitWho ? nameOf(card.waitWho) : card.waitFor || '';}
  function suppliersOf(who, card){
    var all = eventsOf(who) || [], label = tidy(card.eventLabel || card.eventName).toLowerCase();
    var ev = all.find(function(e){return card.eventId && e.id === card.eventId;})
      || all.find(function(e){return label && tidy(e.name).toLowerCase() === label;});
    return (ev && ev.suppliers || []).map(function(s){return s.name;});
  }
  function usedMost(){
    var times = {}, seen = {};
    MEMBER_ORDER.forEach(function(w){
      (tasksOf(w) || []).forEach(function(t){
        var name = nameOn(t);
        if(!name || seen[t.id])return;
        seen[t.id] = true;
        times[name] = (times[name] || 0) + 1;
      });
    });
    return Object.keys(times).sort(function(a, b){return times[b] - times[a];});
  }
  /* The names to press. Up to four from the work: the last answer, who asked for the job, the suppliers of
     its event, the names used most. Then the Director and the team, without the person whose board it is. */
  function picksFor(who, card){
    var names = [], seen = {};
    function add(name, room){
      name = tidy(name);
      var key = keyOf(name), id = key || name.toLowerCase();
      if(!name || seen[id] || key === who || names.length >= room)return;
      seen[id] = true;
      names.push(key ? nameOf(key) : name);
    }
    [nameOn(card), card.dzRequestor || card.assignedBy].concat(suppliersOf(who, card), usedMost()).forEach(function(name){add(name, 4);});
    [DIRECTOR].concat(MEMBER_ORDER).forEach(function(key){add(nameOf(key), 8);});
    el('wait-names').innerHTML = usedMost().slice(0, 50).map(function(name){return '<option value="' + escHtml(name) + '"></option>';}).join('');
    return names;
  }
  function picksHTML(names, now, press){
    return names.map(function(name){
      return '<button type="button" class="tc-ask-name" data-name="' + escHtml(name) + '" aria-pressed="' + (name.toLowerCase() === now.toLowerCase())
        + '" onclick="MarcomWait.' + press + '(this.dataset.name)">' + escHtml(name) + '</button>';
    }).join('');
  }

  /* ---- On the card ---- */
  /* Another name is another wait: it counts from today. */
  function named(card, name){
    var key = keyOf(name), before = nameOn(card);
    if(key)name = nameOf(key);
    return {waitFor:name, waitWho:key, waitSince:(!before || before.toLowerCase() === name.toLowerCase()) && card.waitSince || todayStr()};
  }
  function lineHTML(card, who){
    var name = nameOn(card).replace(/^The (?=\S)/, 'the '), since = card.waitSince, days = since ? MarcomDays.between(since, todayStr()) : 0;
    var when = !since ? '' : since >= todayStr() ? 'since today' : (days ? days + (days === 1 ? ' working day' : ' working days') + ', ' : '')
      + 'since ' + fmtNear(since).replace(/ /g, '\u00a0');
    return '<div class="tc-wait' + (days >= LONG ? ' tc-wait-long' : '') + '"><button type="button" class="tc-wait-line" title="' + (name ? 'Change who is waited for' : 'Say who is waited for')
      + '" onclick="event.stopPropagation();MarcomWait.ask(\'' + who + '\',\'' + card.id + '\')"><i class="ti ti-hourglass" aria-hidden="true"></i><span><b>'
      + (name ? 'Waiting for ' + escHtml(name) : 'Waiting. For whom?') + '</b>' + (when ? '<small>' + when + '</small>' : '') + '</span></button></div>';
  }
  /* The card cannot be dragged while something in the question is pressed: the mouse marks letters there. */
  function askHTML(card){
    var grip = 'this.closest(\'.task-card\').draggable=';
    return '<div class="tc-ask" role="group" aria-label="Waiting for whom?" onclick="event.stopPropagation()" onkeydown="MarcomWait.key(event)"'
      + ' onpointerdown="' + grip + 'false" onpointerup="' + grip + 'true" onpointerleave="' + grip + 'true">'
      + '<div class="tc-ask-head"><b>Waiting for whom?</b><button type="button" class="tc-ask-later" onclick="MarcomWait.close()">Not now</button></div>'
      + '<div class="tc-ask-names">' + picksHTML(asked.picks, nameOn(card), 'answer') + '</div>'
      + '<form class="tc-ask-other" onsubmit="event.preventDefault();MarcomWait.save(this)"><input type="text" class="form-input" list="wait-names" maxlength="60"'
      + ' autocomplete="off" enterkeyhint="done" placeholder="Someone else" aria-label="Someone else" oninput="MarcomWait.typed(this.value)">'
      + '<button class="btn btn-navy btn-sm">Save</button></form></div>';
  }
  /* The question of this card, if one is open. While the new status is on its way the question waits for it;
     a card that has gone on from Waiting (ticked, or moved by somebody else) has none any more. */
  function questionOf(card, who){
    if(!asked || asked.id !== card.id || asked.who !== who)return null;
    if(card.status === 'waiting')asked.here = true;
    else if(asked.here)asked = null;
    return asked && asked.here ? asked : null;
  }
  /* from: the status in which a card is shown that was ticked a moment ago (see taskCardHTML). */
  function cardHTML(card, who, from){
    if(questionOf(card, who))return askHTML(card);
    return card.status === 'waiting' || from === 'waiting' ? lineHTML(card, who) : '';
  }
  function heldFrom(card, who){return questionOf(card, who) ? asked.from : '';}

  /* ---- The question ---- */
  function byKeys(){
    try{return document.activeElement.matches(':focus-visible');}catch(e){return false;}
  }
  function open(who, card, from){
    leave();
    asked = {who:who, id:card.id, from:from, picks:picksFor(who, card), typed:'', keys:byKeys(), fresh:true};
    evRedrawCards(who);
  }
  function ask(who, id){
    var card = tasksOf(who).find(function(t){return t.id === id;});
    if(card && card.status === 'waiting')open(who, card, '');
  }
  /* What is saved with a new status. A card on the screen that comes into Waiting also asks. */
  function begin(who, card, status, dropped){
    if(!card || status !== 'waiting' || card.status === 'waiting')return {};
    if(tcShown(card.id).length)open(who, card, dropped ? '' : card.status || 'pending');
    return {waitFor:'', waitWho:'', waitSince:todayStr()};
  }
  /* The card shows its line where it stands for the moment of a tick, then it goes to Waiting. */
  function close(){
    var q = asked;
    if(!q)return;
    asked = null;
    if(q.from)tcLinger(q.who, q.id, q.from, 0);
    letGo(q);
  }
  function letGo(q){
    /* A field in use holds the page back: see boardBusy and inUse. */
    document.querySelectorAll('.tc-ask input').forEach(function(field){field.value = '';field.blur();});
    evRedrawCards(q.who);
  }
  function answer(name){
    var q = asked, card = q && tasksOf(q.who).find(function(t){return t.id === q.id;}), ref = card && taskRef(card, q.who);
    name = tidy(name);
    if(!ref || !name)return;
    if(byKeys())back = {id:q.id, at:Date.now()};
    close();
    ref.doc(q.id).update(Object.assign(named(card, name), taskSeenFields(card, q.who), stampEdit())).catch(function(e){
      dbSaveFailed(e, 'who is waited for');
      if(asked)return;
      asked = Object.assign(q, {typed:name, fresh:true});
      evRedrawCards(q.who);
    });
  }
  function typed(text){if(asked)asked.typed = text;}
  function save(form){
    if(asked && tidy(asked.typed))answer(asked.typed);
    else form.querySelector('input').focus();
  }
  /* Somebody goes on to something else: a name typed is kept, and the card goes to Waiting at once. */
  function leave(){
    var q = asked;
    if(!q)return;
    if(tidy(q.typed))return answer(q.typed);
    asked = null;
    letGo(q);
  }
  function key(event){
    if(event.key !== 'Escape' || !asked)return;
    event.preventDefault();
    event.stopPropagation();
    back = {id:asked.id, at:Date.now()};
    close();
  }
  /* A card held in its old column was dragged to Waiting. */
  function release(id){
    if(!asked || asked.id !== id || !asked.from)return;
    asked.from = '';
    evRedrawCards(asked.who);
  }
  root.addEventListener('click', function(event){
    var q = asked, card = event.target.closest && event.target.closest('.task-card');
    if(!q || q.fresh || card && card.dataset.id === q.id)return;
    /* after the click has done its work, or what was pressed could move away under it */
    setTimeout(function(){if(asked === q)leave();}, 0);
  }, true);
  /* After a board was drawn: a name half typed is put back; a new question comes into view. */
  function drawn(box){
    var place = box.querySelector('.tc-ask'), field = place && place.querySelector('input'), line;
    if(asked && place && place.getClientRects().length){
      if(asked.typed && !field.value)field.value = asked.typed;
      if(!asked.fresh)return;
      asked.fresh = false;
      if(asked.keys)place.querySelector('.tc-ask-names button').focus({preventScroll:true});
      place.scrollIntoView({block:'nearest', behavior:motionBehavior()});
    }else if(back && Date.now() - back.at < 3000 && document.activeElement === document.body){
      line = box.querySelector('.task-card[data-id="' + back.id + '"] .tc-wait-line');
      if(line)line.focus({preventScroll:true});
    }
  }

  /* ---- In the form, while the status there says Waiting ---- */
  function edited(){
    var s = modalState;
    return s.editId && tasksOf(s.who).find(function(t){return t.id === s.editId;}) || {};
  }
  function fillForm(card, copy){
    var waits = card && card.status === 'waiting', name = waits ? nameOn(card) : '';
    if(waits && !copy && asked && asked.id === card.id && tidy(asked.typed)){name = tidy(asked.typed);answer(name);}
    el('m-wait').value = name;
    el('m-wait-since').value = waits && !copy && card.waitSince || '';
  }
  function mark(){
    var now = tidy(el('m-wait').value).toLowerCase();
    el('m-wait-picks').querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed', b.dataset.name.toLowerCase() === now);});
  }
  /* It stands under the status it belongs to: Dew's design requests have their own. */
  function formSync(){
    var design = modalState.who === 'dew' && modalState.taskType === 'role', status = el(design ? 'm-dz-status' : 'm-status');
    var group = el('m-wait-group'), row = status.closest(design ? '.form-group' : '.form-row'), card = edited(), names;
    group.hidden = (design ? dzToStatus(status.value) : status.value) !== 'waiting';
    if(group.hidden)return;
    if(row.nextElementSibling !== group)row.after(group);
    if(card.status !== 'waiting' && !el('m-wait-since').value)el('m-wait-since').value = todayStr();
    el('m-wait-since').max = todayStr();
    names = picksFor(modalState.who, {waitFor:card.waitFor, waitWho:card.waitWho, eventId:el('m-event').value, eventLabel:el('m-evt-label').value,
      assignedBy:el(design ? 'm-dz-requestor' : 'm-assignedby').value});
    /* Only when they are others: a button made anew under the finger is not pressed. */
    if(el('m-wait-picks').dataset.names !== names.join('\n')){
      el('m-wait-picks').dataset.names = names.join('\n');
      el('m-wait-picks').innerHTML = picksHTML(names, '', 'choose');
    }
    mark();
  }
  function choose(name){
    var field = el('m-wait');
    field.value = tidy(field.value).toLowerCase() === name.toLowerCase() ? '' : name;
    field.dispatchEvent(new Event('input', {bubbles:true})); /* for the draft */
    MarcomDialogs.markDirty(el('modal'));
  }
  /* What saveTask adds for a card that waits. Nothing is said about an old wait nobody touched. */
  function fromForm(before){
    var name = tidy(el('m-wait').value), key = keyOf(name), since = el('m-wait-since').value, today = todayStr();
    if(asked && before && asked.id === before.id)close();
    if(!since && !name && before && before.status === 'waiting')return {};
    return {waitFor:key ? nameOf(key) : name, waitWho:key, waitSince:since && since < today ? since : today};
  }
  el('modal-body').addEventListener('change', formSync);
  el('m-wait').addEventListener('input', mark);

  root.MarcomWait = {begin:begin, ask:ask, answer:answer, typed:typed, save:save, close:close, key:key, release:release, cardHTML:cardHTML,
    heldFrom:heldFrom, drawn:drawn, fillForm:fillForm, formSync:formSync, choose:choose, fromForm:fromForm};
})(window);
