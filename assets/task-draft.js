/* Keep unfinished new tasks in this browser, separately for each member. The same words carry what somebody typed over the
   moment in which it could not be saved: see openTyped in index.html. */
(function(root){
  'use strict';
  var prefix = 'marcom_task_draft_v1_';
  var timer = null;
  var pending = null;
  var banner = null;
  var meaningful = ['m-topic','m-desc','m-notes','m-attach','m-assignedby',
    'm-evt-label','m-md-event','m-md-location','m-md-file',
    'm-dz-type','m-dz-requestor','m-dz-brand','m-dz-file'];
  var times = ['m-md-start','m-md-end','m-dz-start','m-dz-end'];

  function remove(who){
    try{root.localStorage.removeItem(prefix + who);}catch(error){}
  }
  function read(who){
    try{
      var draft = JSON.parse(root.localStorage.getItem(prefix + who));
      return draft && draft.v === 1 && draft.who === who &&
        typeof draft.savedAt === 'number' && isFinite(draft.savedAt) &&
        draft.fields && typeof draft.fields === 'object' &&
        Array.isArray(draft.people) && Array.isArray(draft.links) ? draft : null;
    }catch(error){return null;}
  }
  function copyLinks(links){
    return Array.isArray(links) ? links.filter(function(link){return !!link;}).map(function(link){
      return {title:link.title, url:link.url};
    }) : [];
  }
  function hasText(value){return typeof value === 'string' && value.trim() !== '';}
  /* A new card from the start. The form of one that was deleted while it was open (gone: saveTask) keeps no draft, like
     that of any other card: each person has one place, and an older draft of a new card may be in it. */
  function fresh(state){return !!state && !state.editId && !state.gone;}
  /* All that stands in the form now. "For" is asked for a new card alone: in the form of another one it is hidden, and may still
     name the person of the last new one. */
  function take(){
    var fields = {}, people = typeof evtPeopleGet === 'function' ? evtPeopleGet() : [];
    Array.prototype.forEach.call(document.getElementById('modal-body').querySelectorAll('input, textarea, select'), function(field){
      if(field.id && field.id.indexOf('m-') === 0 && !(field.id === 'm-for' && modalState.editId)){
        fields[field.id] = field.type === 'checkbox' ? field.checked : field.value;
      }
    });
    return {who:modalState.who, taskType:modalState.taskType, fields:fields, people:Array.isArray(people) ? people.slice() : [],
      links:copyLinks(typeof modalLinks !== 'undefined' ? modalLinks : []), checks:root.MarcomChecks ? root.MarcomChecks.inForm() : [],
      meant:typeof meantIn === 'function' ? NAMED.reduce(function(all, id){all[id] = meantIn(id);return all;}, {}) : {}, wait:root.MarcomWait ? root.MarcomWait.inForm() : null};
  }
  /* What was changed in the form of a card since it was opened (first). Its steps go along with those that the card had then:
     so a step which somebody has added or ticked since stays as it is. */
  function changes(first, now){
    var out = {who:now.who, fields:{}};
    Object.keys(now.fields).forEach(function(id){if(now.fields[id] !== first.fields[id])out.fields[id] = now.fields[id];});
    ['taskType', 'people', 'links', 'checks', 'wait'].forEach(function(name){
      if(JSON.stringify(now[name]) !== JSON.stringify(first[name]))out[name] = now[name];
    });
    if(out.checks)out.were = first.checks;
    /* The words and who is meant go together: "Khun" in front of a name is the same one as before, and the same name can be
       another one. */
    Object.keys(now.meant).forEach(function(id){if(peopleIn(now.meant[id]) !== peopleIn(first.meant[id]))out.fields[id] = now.fields[id];});
    if('m-wait' in out.fields)out.wait = now.wait;
    out.meant = now.meant;
    return out;
  }
  function save(state){
    if(typeof modalState === 'undefined' || modalState !== state || !fresh(state) || !document.getElementById('modal-body'))return;
    var draft = Object.assign({v:1, savedAt:Date.now()}, take());
    if(!draft.checks.length && !meaningful.some(function(id){return hasText(draft.fields[id]);}) &&
       !draft.links.some(function(link){return hasText(link.url);})){remove(state.who);return;}
    if(!draft.checks.length)delete draft.checks;
    try{root.localStorage.setItem(prefix + state.who, JSON.stringify(draft));}catch(error){}
  }
  function cancel(){
    if(timer !== null)root.clearTimeout(timer);
    timer = null;
    pending = null;
  }
  function flush(){
    var state = pending;
    cancel();
    if(state)save(state);
  }
  function schedule(event){
    var modal = document.getElementById('modal');
    if(!modal || !modal.classList.contains('open') || !event.target ||
       !modal.contains(event.target) || typeof modalState === 'undefined' ||
       !fresh(modalState))return;
    cancel();
    pending = modalState;
    timer = root.setTimeout(flush, 400);
  }
  document.addEventListener('input', schedule, true);
  document.addEventListener('change', schedule, true);
  root.addEventListener('pagehide', flush);

  function hideOffer(){
    if(banner && banner.parentNode)banner.parentNode.removeChild(banner);
    banner = null;
  }
  function clear(who){
    cancel();
    remove(who);
    hideOffer();
  }
  function restore(draft){
    if(!draft || typeof modalState === 'undefined' || !modalState ||
       modalState.editId || draft.who !== modalState.who)return;
    cancel();
    put(Object.assign({}, draft, {people:draft.people || [], links:draft.links || [], checks:draft.checks || []}));
    hideOffer();
  }
  /* Into the form that is open. What is not in it stays as it stands there. */
  function put(draft){
    if(draft.taskType && typeof setTaskType === 'function')setTaskType(draft.taskType);
    Object.keys(draft.fields || {}).forEach(function(id){
      if(id.indexOf('m-') !== 0)return;
      var field = document.getElementById(id);
      if(!field)return;
      if(times.indexOf(id) !== -1 && typeof t24Set === 'function')t24Set(id, draft.fields[id]);
      else if(id === 'm-cat' && typeof setTaskCategory === 'function')setTaskCategory(draft.fields[id]); /* one that is not in the menu any more, too */
      else if(field.type === 'checkbox')field.checked = !!draft.fields[id];
      else field.value = draft.fields[id];
    });
    /* A name means the same person as it did then, whatever that one is called by now. */
    if(typeof namesBack === 'function')namesBack(draft);
    if(root.MarcomWait)root.MarcomWait.putBack(draft);
    if(typeof evtToggle === 'function')evtToggle();
    if(draft.people && typeof evtPeopleSet === 'function')evtPeopleSet(draft.people);
    if(draft.links && typeof modalLinks !== 'undefined')modalLinks = copyLinks(draft.links);
    if(typeof renderModalLinks === 'function')renderModalLinks();
    if(typeof autoGrowDesc === 'function')autoGrowDesc();
    if(draft.checks && root.MarcomChecks)root.MarcomChecks.putBack(draft.checks, draft.were);
    markDirty();
    Promise.resolve().then(markDirty); /* the form may just have been opened: that makes it clean once more */
    if(typeof root.tfSync === 'function')root.tfSync();
  }
  function markDirty(){
    if(typeof root.MarcomDialogs !== 'undefined' && root.MarcomDialogs &&
       typeof root.MarcomDialogs.markDirty === 'function'){
      root.MarcomDialogs.markDirty(document.getElementById('modal'));
    }
  }
  function offer(who){
    hideOffer();
    if(typeof modalState === 'undefined' || !modalState || modalState.editId)return;
    var draft = read(who);
    if(!draft)return;
    if(Date.now() - draft.savedAt >= 7 * 24 * 60 * 60 * 1000){remove(who);return;}
    var body = document.getElementById('modal-body');
    if(!body)return;
    var saved = new Date(draft.savedAt);
    var today = new Date();
    var time = saved.toLocaleTimeString('en-GB', {hour:'2-digit', minute:'2-digit', hour12:false});
    var stamp = saved.toDateString() === today.toDateString() ? time :
      saved.toLocaleDateString('en-GB', {day:'numeric', month:'short'}) + ', ' + time;
    banner = document.createElement('div');
    banner.className = 'task-draft-banner';
    banner.setAttribute('role', 'status');
    var icon = document.createElement('i');
    icon.className = 'ti ti-history';
    icon.setAttribute('aria-hidden', 'true');
    banner.appendChild(icon);
    var message = document.createElement('span');
    message.textContent = 'You have an unsaved task from ' + stamp + '.';
    banner.appendChild(message);
    var restoreButton = document.createElement('button');
    restoreButton.type = 'button';
    restoreButton.className = 'btn btn-navy btn-sm';
    restoreButton.textContent = 'Restore';
    restoreButton.addEventListener('click', function(){restore(draft);});
    banner.appendChild(restoreButton);
    var discardButton = document.createElement('button');
    discardButton.type = 'button';
    discardButton.className = 'btn btn-ghost btn-sm';
    discardButton.textContent = 'Discard';
    discardButton.addEventListener('click', function(){clear(who);});
    banner.appendChild(discardButton);
    body.insertBefore(banner, body.firstChild);
  }
  root.MarcomDraft = {offer:offer, hideOffer:hideOffer, restore:restore, clear:clear, read:read, flush:flush, take:take, changes:changes, put:put};
})(window);
