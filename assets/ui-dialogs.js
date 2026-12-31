/* Protect unfinished dialogs while keeping save and cleanup paths unconditional.
   Step 123: where a dialog comes from and goes back to, the keyboard's place in it, and the sheet on a phone. */
(function(root){
  'use strict';
  var dirty = new WeakSet();
  var notified = new WeakSet();
  var pressedOverlay = null;
  var asking = false;

  function isDirty(el){return !!el && dirty.has(el);}
  function markDirty(el){if(el)dirty.add(el);}
  function clearDirty(el){if(el)dirty.delete(el);}
  function isOverlay(el){
    return !!el && !!el.classList && el.classList.contains('modal-overlay');
  }
  function trackChange(event){
    if(event.isTrusted === false)return;
    var target = event.target;
    var overlay = target && typeof target.closest === 'function' ? target.closest('.modal-overlay') : null;
    if(overlay && overlay.classList.contains('open'))markDirty(overlay);
  }
  document.addEventListener('input', trackChange, true);
  document.addEventListener('change', trackChange, true);

  if(typeof MutationObserver === 'function'){
    new MutationObserver(function(records){
      records.forEach(function(record){
        var overlay = record.target;
        if(!isOverlay(overlay))return;
        var wasOpen = /(^|\s)open(\s|$)/.test(record.oldValue || '');
        if(wasOpen !== overlay.classList.contains('open')){
          clearDirty(overlay);
          notified.delete(overlay);
          if(wasOpen)closed(overlay);else opened(overlay);
        }
      });
    }).observe(document.documentElement, {
      subtree:true, attributes:true, attributeFilter:['class'], attributeOldValue:true
    });
  }

  function shake(overlay){
    var box = overlay.querySelector('.modal');
    if(!box || box.classList.contains('ui-shake'))return;
    var timer;
    function clearShake(event){
      if(event && (event.target !== box || event.animationName !== 'ui-shake'))return;
      box.classList.remove('ui-shake');
      box.removeEventListener('animationend', clearShake);
      root.clearTimeout(timer);
    }
    box.classList.add('ui-shake');
    box.addEventListener('animationend', clearShake);
    timer = root.setTimeout(clearShake, 450);
  }
  /* Pointer events also cover touch screens that skip compatibility mouse events. */
  function rememberPress(event){
    pressedOverlay = isOverlay(event.target) ? event.target : null;
  }
  root.addEventListener('pointerdown', rememberPress, true);
  root.addEventListener('mousedown', rememberPress, true);
  root.addEventListener('click', function(event){
    if(event.isTrusted === false)return;
    var overlay = event.target;
    if(!isOverlay(overlay) || !overlay.classList.contains('open') ||
       overlay.id === 'uxp-modal' || overlay.id === 'links-hub-modal')return;
    if(pressedOverlay !== overlay){
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if(!isDirty(overlay))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    shake(overlay);
    if(!notified.has(overlay)){
      notified.add(overlay);
      if(typeof uiToast === 'function'){
        uiToast('You have unsaved changes. Press Cancel or \u00d7 to close without saving.', {duration:5000});
      }
    }
  }, true);

  /* stay: when the dialog stays open after all, also because something else is being asked just now. */
  function requestClose(id, title, close, stay){
    if(asking){
      if(stay)stay();
      return;
    }
    if(!isDirty(document.getElementById(id))){close();return;}
    asking = true;
    if(typeof uiConfirm === 'function'){
      try{
        return uiConfirm({title:title, message:'What you typed will be lost.',
          okLabel:'Discard', cancelLabel:'Keep editing', danger:true}).then(function(discard){
          asking = false;
          if(discard === true)close();
          else if(stay)stay();
        }, function(){asking = false;});
      }catch(error){asking = false;}
    }else{
      try{
        if(typeof root.confirm === 'function' && root.confirm('Discard your changes?') === true)close();
      }finally{asking = false;}
    }
  }
  /* then: what comes in its place, stay: as above. */
  root.requestCloseModal = function(then, stay){
    var editing = task().editId || task().gone; /* gone: a form without a draft, see task-draft.js */
    var discardDraft = !editing && isDirty(document.getElementById('modal'));
    return requestClose('modal', editing ? 'Discard your changes?' : 'Discard this task?', function(){
      if(discardDraft && typeof modalState !== 'undefined' && modalState &&
         typeof root.MarcomDraft !== 'undefined' && root.MarcomDraft &&
         typeof root.MarcomDraft.clear === 'function')root.MarcomDraft.clear(modalState.who);
      if(typeof closeModal === 'function')closeModal();
      if(then)then();
    }, stay);
  };
  root.requestCloseEventModal = function(){
    var editing = typeof eventEditId !== 'undefined' && eventEditId;
    return requestClose('event-modal', editing ? 'Discard your changes?' : 'Discard this event?', function(){
      if(typeof closeEventModal === 'function')closeEventModal();
    });
  };

  /* ---- Step 123: a card opens out of itself ----
     A dialog grows out of what was pressed and goes back into it (grow in ui-motion.js). On a phone it
     is a sheet from the bottom, which can be pulled down. The looks are step 123 in workspace-ui.css.
     The question on top of a dialog (uxp-modal) stays as it is: it has its own keys. */
  var phone = typeof root.matchMedia === 'function' ? root.matchMedia('(max-width:600px)') : {matches:false};
  var press = {at:0};         /* what was pressed last, and where the keyboard was */
  var origins = new WeakMap(); /* the same, for each open dialog */
  var stack = [];              /* the open dialogs, the one on top last */

  function task(){return typeof modalState !== 'undefined' && modalState || {};}
  function rememberOrigin(event){
    var el = event.type === 'click' && event.target.closest ? event.target.closest('.task-card,.note-card,.link-card') ||
      event.target.closest('[onclick]:not(.modal-overlay),button,a,[role="button"]') : null;
    press = {el:el, code:el && el.getAttribute('onclick'), focus:document.activeElement, at:Date.now()};
  }
  root.addEventListener('click', rememberOrigin, true);
  root.addEventListener('keydown', rememberOrigin, true);

  /* Where a dialog may come out of, best first: what was pressed, the same thing if it was drawn again
     in the meantime, and the card of the task that is open (from the search, for example). */
  function placesOf(overlay){
    var from = origins.get(overlay) || {}, places = [from.el], id = overlay.id === 'modal' && task().editId;
    function add(selector){places = places.concat(Array.from(document.querySelectorAll(selector)));}
    if(from.code && !from.el.isConnected)add('[onclick="'+from.code.replace(/["\\]/g, '\\$&')+'"]');
    if(id)add('.task-card[data-id="'+String(id).replace(/["\\]/g, '\\$&')+'"]');
    return places;
  }
  function focusOn(el){if(el && typeof el.focus === 'function')el.focus({preventScroll:true});}
  /* Now and then the browser refuses the cursor: a dialog that opens again just after it closed is not
     drawn yet. So it is offered for a few frames more, until the dialog has it. */
  function enter(overlay, el, frames){
    root.requestAnimationFrame(function(){
      var active = document.activeElement, box = overlay.querySelector('.modal');
      if(stack[stack.length-1] !== overlay || (overlay.contains(active) && (el === box || active !== box)))return;
      focusOn(el);
      if(frames !== 1)enter(overlay, el, (frames || 6)-1);
    });
  }
  function opened(overlay){
    var box = overlay.querySelector('.modal'), from = Date.now()-press.at < 2000 ? press : {}, last, title;
    if(!box || overlay.id === 'uxp-modal')return;
    stack.push(overlay);
    /* One that takes the place of another dialog goes back to where that one came from. */
    last = from.focus && from.focus.closest('.modal-overlay:not(.open)');
    origins.set(overlay, last && origins.get(last) || from);
    if(root.MarcomMotion && phone.matches)root.MarcomMotion.rise(box);
    overlay.classList.toggle('m-home', !phone.matches && !!root.MarcomMotion && root.MarcomMotion.grow(box, placesOf(overlay)));
    /* On the sheet only, not on the page: there every scroll would have to wait for it. */
    overlay.addEventListener('touchstart', pullStart, {passive:true});
    overlay.addEventListener('touchmove', pullMove, {passive:false});
    overlay.addEventListener('touchend', pullEnd);
    overlay.addEventListener('touchcancel', pullEnd);
    if(!box.hasAttribute('role')){
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      title = box.querySelector('.modal-title');
      if(title){
        title.id = title.id || overlay.id+'-name';
        box.setAttribute('aria-labelledby', title.id);
      }
    }
    /* The keyboard goes along into the dialog. A dialog that wants the cursor in a field has put it
       there already; the others get it on the dialog itself, which opens no keyboard on a phone. */
    box.tabIndex = -1;
    if(!overlay.contains(document.activeElement))focusOn(box);
    enter(overlay, box);
    fitKeyboard();
  }
  function closed(overlay){
    var box = overlay.querySelector('.modal'), from = origins.get(overlay) || {}, active = document.activeElement;
    stack = stack.filter(function(other){return other !== overlay;});
    if(!box || overlay.id === 'uxp-modal')return;
    if(overlay.classList.contains('m-home'))root.MarcomMotion.grow(box, placesOf(overlay), true);
    else if(root.MarcomMotion)root.MarcomMotion.rise(box, true);
    if(!active || active === document.body || overlay.contains(active)){
      if(active && active.blur)active.blur(); /* the keyboard of a phone leaves with the sheet */
      if(from.focus && from.focus !== document.body && !/^(INPUT|SELECT|TEXTAREA)$/.test(from.focus.tagName))
        focusOn(from.focus.isConnected ? from.focus : placesOf(overlay).find(function(el){return el && el.isConnected;})); /* the page may have been drawn again */
    }
    fitKeyboard();
  }
  /* The Tab key goes round inside the dialog on top, not through the page under it. */
  root.addEventListener('keydown', function(event){
    var overlay = event.key === 'Tab' && !event.defaultPrevented && stack[stack.length-1], active = document.activeElement, stops, at;
    if(!overlay || (active !== document.body && !overlay.contains(active)) ||
       document.querySelector('#uxp-modal.open,.cmdk-overlay.open'))return; /* a question and the search have their own keys */
    stops = Array.from(overlay.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')).filter(function(el){
      return !el.disabled && el.tabIndex >= 0 && el.getClientRects().length;
    });
    at = stops.indexOf(active);
    if(!stops.length || (event.shiftKey ? at > 0 : at >= 0 && at < stops.length-1) || (at < 0 && !event.shiftKey && active !== document.body))return;
    event.preventDefault();
    stops[event.shiftKey ? stops.length-1 : 0].focus();
  });

  /* The sheet follows a finger that pulls it down, by its heading or, when its content is at the top,
     anywhere. Far enough or fast enough and it closes; else it goes back up. */
  var pull = null;
  function pullStart(event){
    var el = event.target, touch = event.touches[0], node;
    var box = phone.matches && event.touches.length === 1 && el.closest ? el.closest('.modal-overlay.open>.modal') : null;
    if(pull)pullEnd(event); /* a second finger: the sheet goes back */
    if(!box || (el === document.activeElement && el !== box))return; /* in a field in use the finger moves the cursor */
    for(node = el; node !== box; node = node.parentNode)if(node.scrollTop > 0)return;
    pull = {box:box, head:!!el.closest('.modal-header'), x:touch.clientX, y:touch.clientY, by:0, way:[], on:false};
  }
  function pullMove(event){
    var touch = event.touches[0], x, y, down;
    if(!pull)return;
    x = touch.clientX-pull.x;
    y = touch.clientY-pull.y;
    if(!pull.on){
      /* Anything but one finger straight down from the top is scrolling, and stays so. An iPhone starts
         to scroll unless the very first move is held back, long before the way is clear. */
      down = event.touches.length === 1 && event.cancelable && y > Math.abs(x) && (pull.head || pull.box.scrollTop <= 0);
      if(down)event.preventDefault();
      if(Math.abs(x)+Math.abs(y) < 5)return;
      if(!down){pull = null;return;}
      pull.on = true;
      pull.y = touch.clientY;
      y = 0;
      pull.box.getAnimations().forEach(function(movement){movement.finish();}); /* caught on its way up */
      pull.box.parentNode.classList.add('m-pull');
    }
    event.preventDefault();
    pull.by = Math.max(0, y);
    pull.way.push({at:event.timeStamp, by:pull.by});
    pull.box.style.transform = 'translateY('+pull.by+'px)';
  }
  function pullEnd(event){
    var was = pull, overlay, since, last, speed;
    pull = null;
    if(!was || !was.on)return;
    overlay = was.box.parentNode;
    overlay.classList.remove('m-pull');
    was.box.style.transform = '';
    /* Its speed at the end: over the last twentieth of a second, or a little more when the phone reports few touches. */
    since = last = was.way[0];
    was.way.forEach(function(point){if(event.timeStamp-point.at >= 50)since = point;last = point;});
    speed = (last.by-since.by)/(last.at-since.at || 1);
    if(event.type === 'touchend' && speed > -.1 && (was.by > 110 || (was.by > 30 && speed > .4)))putAway(overlay);
  }
  /* A pull never loses what was typed: a new task keeps its draft, anything else asks first. */
  function putAway(overlay){
    var x = overlay.querySelector('.modal-close'), draft = root.MarcomDraft;
    if(overlay.id === 'modal' && isDirty(overlay) && !task().editId && !task().gone && draft){
      draft.flush();
      if(draft.read(task().who)){
        closeModal();
        if(typeof uiToast === 'function')uiToast('Draft kept. Press Add Task to restore it.');
        return;
      }
    }
    if(/^(modal|event-modal|list-modal|ep-modal|plan-modal|cards-modal|ask-modal|change-modal)$/.test(overlay.id) || !isDirty(overlay))x.click(); /* these ask themselves */
    else requestClose(overlay.id, 'Discard your changes?', function(){x.click();});
  }

  /* The keyboard of a phone covers the page, or pushes it up, without making it smaller. The sheet
     takes the part that can still be seen, so its buttons stay in view, and the field in use is
     brought back between them. */
  var view = root.visualViewport;
  function fitKeyboard(){
    var active = document.activeElement;
    document.querySelectorAll('.modal-overlay.open').forEach(function(overlay){
      var keys = !!view && phone.matches && Math.abs(view.scale-1) < .05 && overlay.clientHeight-view.height > 100; /* less is only the browser's own bars */
      overlay.style.setProperty('--m-keys', (keys ? Math.max(0, Math.round(overlay.clientHeight-view.offsetTop-view.height)) : 0)+'px');
      overlay.style.setProperty('--m-top', (keys ? Math.max(0, Math.round(view.offsetTop)) : 0)+'px');
      overlay.classList.toggle('m-keys', keys);
      if(keys && overlay.contains(active) && active !== overlay.querySelector('.modal'))active.scrollIntoView({block:'nearest'});
    });
    placeToasts();
  }
  /* A message stands above the buttons of a dialog, not on them. On a computer this matters only for a long one, which
     reaches down to where the messages are. Over a low sheet there is room enough: there it covers no field either
     (step 138). */
  function placeToasts(){
    var host = document.getElementById('uxp-toasts'), overlay = stack[stack.length-1], foot, under, box;
    if(!host)return;
    foot = overlay && overlay.id !== 'settings-modal' && overlay.querySelector('.modal-footer'); /* there the buttons are not at the bottom */
    if(overlay && phone.matches){
      box = overlay.querySelector('.modal');
      if(box.offsetTop-(parseFloat(overlay.style.getPropertyValue('--m-top')) || 0) > 110){
        host.style.bottom = overlay.clientHeight-box.offsetTop+10+'px';
        return;
      }
      under = parseFloat(overlay.style.getPropertyValue('--m-keys')) || 0;
    }else if(foot){
      box = foot.closest('.modal');
      under = root.innerHeight-box.offsetTop-box.offsetHeight;
    }
    host.style.bottom = overlay && (phone.matches || under < 90) ? under+(foot ? foot.offsetHeight : 0)+10+'px' : '';
  }
  if(view){
    view.addEventListener('resize', fitKeyboard);
    view.addEventListener('scroll', fitKeyboard);
  }

  root.MarcomDialogs = {isDirty:isDirty, markDirty:markDirty, clearDirty:clearDirty, enter:enter, placeToasts:placeToasts, requestClose:requestClose};
})(window);
