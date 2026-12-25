/* Shared folding and gliding motion, rolling counts, a finished job's moment, dialogs that open out of a card, and keyboard-friendly dropdown behavior. */
(function(root){
  'use strict';
  var running = new WeakMap();
  var timing = {duration:240, easing:'cubic-bezier(.2,.8,.2,1)'}; /* --m-move, --m-enter */

  function reduced(){
    return typeof root.matchMedia === 'function' && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function toggle(el, className, force, opts){
    opts = opts || {};
    var previous = running.get(el);
    var current = previous && previous.className === className ? previous.state : el.classList.contains(className);
    var state = typeof force === 'boolean' ? force : !current;
    if(typeof force === 'boolean' && state === current)return state;
    var animate = opts.animate || el;
    var instant = reduced() || typeof animate.animate !== 'function';
    var h1 = instant ? 0 : animate.getBoundingClientRect().height;
    if(previous)previous.cancel();
    var before = el.classList.contains(className);
    el.classList.toggle(className, state);
    if(instant)return state;
    var h2 = animate.getBoundingClientRect().height;
    if(h1 === h2)return state;
    if(h2 < h1)el.classList.toggle(className, before);
    var overflow = animate.style.overflow;
    var animations = [];
    var record = {className:className, state:state, cancel:cancel};
    running.set(el, record);
    animate.style.overflow = 'hidden';
    function finish(){
      if(running.get(el) !== record)return;
      running.delete(el);
      el.classList.toggle(className, state);
      animate.style.overflow = overflow;
    }
    function cancel(){
      if(running.get(el) !== record)return;
      finish();
      animations.forEach(function(animation){animation.cancel();});
    }
    var height = animate.animate([{height:h1+'px'}, {height:h2+'px'}], timing);
    animations.push(height);
    height.onfinish = finish;
    height.oncancel = cancel;
    if(h2 > h1 && opts.reveal){
      Array.prototype.forEach.call(el.querySelectorAll(opts.reveal), function(node){
        if(typeof node.animate === 'function'){
          animations.push(node.animate([
            {opacity:0, transform:'translateY(-4px)'},
            {opacity:1, transform:'none'}
          ], timing));
        }
      });
    }
    return state;
  }

  /* Step 121: things travel instead of jumping. Where is everything, change the page, where is it
     now: each piece slides from the first place to the second. Only what is on screen moves, and a
     change in the middle of a move picks every piece up where it is at that moment.
     box           the part of the page that is drawn again
     opts.items    what travels in it, e.g. cards and headings
     opts.key      the same piece before and after, e.g. a card's id
     opts.group    the column it is in; a piece that changes its column travels above the others
     opts.into     for a piece whose new place is folded away: what it shrinks into
     opts.shell    for a piece that is gone, and the group it was in: a new empty box in its old
                   surroundings to fade in
     opts.numbers  counts that roll, with opts.numberKey
     opts.around   other blocks of the same tab, which close the gap with it */
  var across = {duration:320, easing:'cubic-bezier(.34,1.36,.5,1)'}; /* --m-large, --m-spring */
  var away = {duration:160, easing:'cubic-bezier(.2,.8,.2,1)', fill:'forwards'}; /* --m-small, --m-enter: gone before the next one is there */
  var inside = {duration:320, easing:'cubic-bezier(.4,0,1,1)', fill:'forwards'}; /* --m-large, --m-leave */
  var moving = new WeakMap(), rolling = new WeakMap();

  /* No motion where nobody can see it: under the loading cover, in a tab or window in the
     background, in a folded part. */
  function still(box){
    var tab = box.closest('.tab-panel'), cover = box.ownerDocument.getElementById('boot-cover');
    return reduced() || typeof box.animate !== 'function' || box.ownerDocument.visibilityState === 'hidden' ||
      (cover && !cover.classList.contains('done')) || (tab && !tab.classList.contains('active')) || !box.getClientRects().length;
  }
  function shift(x, y, size){return 'translate('+x+'px,'+y+'px)'+(size ? ' scale('+size+')' : '');}
  function pieces(box, selector){
    return !box || !selector ? [] : Array.prototype.filter.call(box.querySelectorAll(selector), function(el){return !el.closest('.m-leaving');});
  }
  /* Only the start is given: each piece ends in whatever look its own style gives it. */
  function play(el, from, options, looks){
    from.offset = 0;
    var animation = el.animate([from], options);
    function end(){
      if(moving.get(el) !== end)return;
      moving.delete(el);
      el.classList.remove('m-move', 'm-above');
      animation.cancel();
    }
    moving.set(el, end);
    (looks || []).forEach(function(name){el.classList.add(name);});
    animation.onfinish = animation.oncancel = end;
  }
  function glide(box, change, opts){
    if(still(box))return change();
    var height = root.innerHeight, top = box.getBoundingClientRect().top;
    if(top > height)return change();
    var before = new Map(), counts = new Map(), leaving = [], start = [], fresh = 0;
    function there(r){return r.width || r.height;}
    function seen(r){return r.top < height+60 && r.bottom > -60;}
    function read(el){return {el:el, key:opts.key(el), group:opts.group ? opts.group(el) : '', above:el.classList.contains('m-above'), r:el.getBoundingClientRect()};}
    function free(el){if(moving.get(el))moving.get(el)();}
    function travel(el, was, now, other){
      var x = was.r.left-now.left, y = was.r.top-now.top, off, looks = was.key === undefined ? [] : other ? ['m-move', 'm-above'] : ['m-move'];
      if(Math.abs(x)+Math.abs(y) < 1 || !(seen(was.r) || seen(now)))return;
      /* Too far to follow with the eye: it leaves in that direction and is there at the other end. */
      if(Math.abs(y) > height*.7){
        off = y < 0 ? 46 : -46;
        if(was.key !== undefined){was.away = off; leaving.push(was);}
        start.push(function(){play(el, {opacity:0, transform:shift(0, -off)}, timing);});
      }else start.push(function(){play(el, {transform:shift(x, y)}, other ? across : timing, looks);});
    }
    /* How far everything on the screen moved, if it all moved by the same distance: then only
       something above the screen changed. */
    function drift(){
      var by = null, same = true;
      function add(was, now){
        if(!there(was) || was.top >= height || was.bottom <= 0 || was.left >= root.innerWidth || was.right <= 0)return;
        var y = now && there(now) && Math.abs(now.left-was.left) < 1 ? now.top-was.top : NaN;
        if(by === null)by = y;
        if(!(Math.abs(y-by) < 1))same = false;
      }
      before.forEach(function(was){
        var now = after.find(function(piece){return piece.key === was.key;});
        add(was.r, now && now.group === was.group && now.r);
      });
      around.forEach(function(block){add(block.r, block.now);});
      return same && Math.abs(by) >= 1 ? by : 0;
    }
    function measure(){
      after = nodes.map(read);
      around.forEach(function(block){block.now = block.el.getBoundingClientRect();});
    }

    var around = pieces(box.closest('.tab-panel'), opts.around).filter(function(el){return !el.contains(box);})
      .map(function(el){return {el:el, r:el.getBoundingClientRect()};});
    var nodes = pieces(box, opts.items), after, by;
    nodes.map(read).forEach(function(piece){if(there(piece.r))before.set(piece.key, piece);});
    pieces(box, opts.numbers).forEach(function(el){counts.set(opts.numberKey(el), el.textContent);});
    /* A piece that is still on its way is taken off it now that its place is known: its next place is
       read right, and it is not taken for a changed one. */
    nodes.forEach(free);
    around.forEach(function(block){free(block.el);});
    change();
    nodes = pieces(box, opts.items);
    measure();
    /* What you are reading stays where it is: the page scrolls by the difference instead. Where the
       browser does this itself there is no difference left. */
    if(top < 0 && (by = drift())){
      root.scrollBy({top:by, behavior:'instant'});
      measure();
    }

    around.forEach(function(block){if(there(block.r) && there(block.now))travel(block.el, block, block.now);});
    after.forEach(function(piece){
      var was = before.get(piece.key), other = was && (was.above || was.group !== piece.group);
      if(!there(piece.r)){
        if(other && opts.into)was.into = opts.into(piece.el).getBoundingClientRect();
        return;
      }
      before.delete(piece.key);
      if(was)travel(piece.el, was, piece.r, other);
      else if(seen(piece.r))start.push(function(){
        play(piece.el, {opacity:0, transform:shift(0, 10, .97)},
          {duration:timing.duration, easing:timing.easing, delay:Math.min(fresh++, 7)*24, fill:'backwards'});
      });
    });
    before.forEach(function(piece){leaving.push(piece);});
    leaving = leaving.filter(function(piece){
      piece.shell = opts.shell && seen(piece.r) ? opts.shell(piece.el, piece.group, box) : null;
      if(!piece.shell)return false;
      piece.shell.classList.add('m-leaving');
      if(piece.into)piece.shell.classList.add('m-above');
      piece.shell.setAttribute('aria-hidden', 'true');
      piece.shell.inert = true;
      piece.shell.style.width = piece.r.width+'px';
      piece.shell.style.height = piece.r.height+'px';
      /* What fades is a picture: a copy if the piece itself is still in use, e.g. in a folded shelf.
         Without its id, so nobody takes it for the real one. */
      var picture = piece.el.isConnected ? piece.el.cloneNode(true) : piece.el;
      [picture].concat(pieces(picture, '[data-id]')).forEach(function(el){el.removeAttribute('data-id');});
      piece.shell.appendChild(picture);
      return true;
    });
    leaving.forEach(function(piece){piece.at = piece.shell.getBoundingClientRect();});

    start.forEach(function(run){run();});
    leaving.forEach(function(piece){
      var r = piece.r, x = r.left-piece.at.left, y = r.top-piece.at.top, to = piece.into, from = {opacity:1, transform:shift(x, y, 1)};
      piece.shell.animate(to ? [from, {opacity:.95, offset:.6}, {opacity:0, transform:shift(to.left+to.width/2-r.width/2-piece.at.left,
        Math.min(to.top+to.height/2, height+30)-r.height/2-piece.at.top, .12)}] :
        [from, {opacity:0, transform:shift(x, y+(piece.away || 0), piece.away ? 1 : .94)}], to ? inside : away);
      root.setTimeout(function(){piece.shell.remove();}, to ? inside.duration : away.duration);
    });
    pieces(box, opts.numbers).forEach(function(el){
      var was = counts.get(opts.numberKey(el));
      if(was !== undefined && was !== el.textContent)roll(el, was);
    });
  }

  /* The old number rolls out and the new one in: upwards when it grows. The text is the new number
     from the first moment; the old one is only drawn. The motion is step 121 in workspace-ui.css. */
  function roll(el, was){
    var now = el.textContent, inner = el.ownerDocument.createElement('span');
    inner.textContent = now;
    el.textContent = '';
    el.appendChild(inner);
    el.setAttribute('data-was', was);
    el.classList.toggle('m-down', Number(now) < Number(was));
    el.classList.add('m-roll');
    function end(){
      if(rolling.get(el) !== end)return;
      rolling.delete(el);
      el.classList.remove('m-roll', 'm-down');
      el.removeAttribute('data-was');
      if(inner.parentNode === el)el.textContent = now;
    }
    rolling.set(el, end);
    root.setTimeout(end, across.duration);
  }
  /* One number on its own, wherever it stands. */
  function count(el, value){
    var was = el ? el.textContent : '';
    value = String(value);
    if(!el || was === value)return;
    if(rolling.get(el))rolling.get(el)();
    el.textContent = value;
    if(/^\d+$/.test(was) && /^\d+$/.test(value) && !still(el))roll(el, was);
  }

  /* Step 122: a finished job gets its moment. The motion is step 122 in workspace-ui.css; this only
     starts it, once, and clears it away before the card leaves. since: how long ago it was ticked, so
     that a card drawn again in the meantime goes on where the old one was. */
  var moment = 1000;
  function finish(el, since){
    since = Math.round(since);
    if(since >= moment || el.classList.contains('m-done') || still(el))return;
    el.style.setProperty('--m-since', since+'ms');
    el.classList.add('m-done');
    root.setTimeout(function(){
      el.classList.remove('m-done');
      el.style.removeProperty('--m-since');
    }, moment-since);
  }

  /* Step 123: a dialog comes out of what was pressed and goes back into it. It starts cut to the size
     of that card, row or button and opens from there; back is the way home. The page below is not
     touched: the dialog fades in over the card, and out over it again.
     from: where it may come out of; the first of them that can be seen is taken. */
  var out = {duration:320, easing:timing.easing}; /* --m-large, --m-enter */
  var home = {duration:240, easing:timing.easing, fill:'forwards'}; /* --m-move, --m-enter */
  var grown = new WeakMap();
  function onScreen(el){
    if(!el || !el.isConnected || still(el) || el.closest('.modal-overlay:not(.open),.cmdk-overlay:not(.open)'))return null;
    var r = el.getBoundingClientRect();
    return r.width && r.bottom > 0 && r.top < root.innerHeight && r.right > 0 && r.left < root.innerWidth ? r : null;
  }
  function grow(box, from, back){
    var before = grown.get(box), looks = root.getComputedStyle(box), rest = {transform:'none', clipPath:'inset(-48px round 16px)'};
    var now = before && before.playState === 'running' ? {transform:looks.transform, clipPath:looks.clipPath} : null, r = null;
    if(before)before.cancel();
    grown.delete(box);
    from = from.find(function(el){return (r = onScreen(el));});
    if(!r)return false;
    /* Its own place, whatever movement it is in. */
    var over = box.parentNode.getBoundingClientRect(), left = over.left+box.offsetLeft, top = over.top+box.offsetTop;
    var w = box.offsetWidth, h = box.offsetHeight, origin = looks.transformOrigin.split(' ').map(parseFloat);
    /* Never larger than itself: out of a long row it opens at its full width. */
    var size = Math.min(1, Math.max(.2, r.width/w)), slack = r.width-w*size;
    var x = r.left+(slack > 0 ? Math.min(slack, Math.max(0, left+w*(1-size)/2-r.left)) : slack/2);
    var small = {
      transform:shift(x-left-origin[0]*(1-size), r.top-top-origin[1]*(1-size), size),
      clipPath:'inset(0 0 '+Math.max(0, h-r.height/size)+'px round '+Math.min(r.height/2, parseFloat(root.getComputedStyle(from).borderTopLeftRadius) || 0)/size+'px)'
    };
    grown.set(box, box.animate(back ? [now || rest, small] : [now || small, rest], back ? home : out));
    return true;
  }
  /* On a phone it is a sheet that comes up from the bottom. It starts to move only now, when a field
     may have the cursor already: an iPhone looks at that moment where the field is, and would push the
     page after a field that is still below the screen. Leaving is in the style sheet (step 123); back
     only turns a sheet round that is still on its way up. */
  function rise(box, back){
    var before = grown.get(box), on = before && before.playState === 'running';
    if(on && (before.playbackRate < 0) !== !!back)before.reverse();
    if(on || back)return;
    if(before)before.cancel();
    grown.delete(box);
    if(still(box) || root.getComputedStyle(box).transform !== 'none')return; /* opened again while it was leaving: the style sheet brings it back */
    grown.set(box, box.animate([{transform:'translateY(100%)'}, {transform:'none'}], {duration:out.duration, easing:out.easing, fill:'backwards'}));
  }

  function menu(trigger, panel, opts){
    opts = opts || {};
    var doc = panel.ownerDocument;
    function isOpen(){return panel.classList.contains('open');}
    function items(){return panel.querySelectorAll('button, a[href], [role=menuitem]');}
    function open(){
      if(isOpen())return;
      panel.classList.add('open');
      trigger.setAttribute('aria-expanded', 'true');
      doc.addEventListener('pointerdown', outside, true);
      doc.addEventListener('keydown', keydown, true);
      if(opts.focusFirst){
        var first = items()[0];
        if(first)first.focus();
      }
      if(typeof opts.onOpen === 'function')opts.onOpen();
    }
    function close(){
      if(!isOpen())return;
      panel.classList.remove('open');
      trigger.setAttribute('aria-expanded', 'false');
      doc.removeEventListener('pointerdown', outside, true);
      doc.removeEventListener('keydown', keydown, true);
      if(typeof opts.onClose === 'function')opts.onClose();
    }
    function outside(event){
      if(!trigger.contains(event.target) && !panel.contains(event.target))close();
    }
    function keydown(event){
      if(event.key === 'Escape'){
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        trigger.focus();
      }else if((event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
               (panel.contains(event.target) || trigger.contains(event.target))){
        var nodes = items();
        if(!nodes.length)return;
        var index = Array.prototype.indexOf.call(nodes, doc.activeElement);
        var next = index < 0 ? (event.key === 'ArrowDown' ? 0 : nodes.length-1) :
          (index + (event.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length;
        event.preventDefault();
        nodes[next].focus();
      }
    }
    return {open:open, close:close, toggle:function(){if(isOpen())close();else open();}, isOpen:isOpen};
  }
  root.MarcomMotion = {reduced:reduced, toggle:toggle, glide:glide, count:count, finish:finish, grow:grow, rise:rise, menu:menu};
})(window);
