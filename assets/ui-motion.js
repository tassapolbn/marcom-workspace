/* Shared folding and gliding motion, rolling counts, a finished job's moment, dialogs that open out of a card, a card in the hand, a card swiped aside, a new look that opens as a circle, a bell that swings, and keyboard-friendly dropdown behavior. */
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
     opts.rings    rings that fill on from where they were, each named by its data-ring
     opts.bars     the same for bars, each named by its data-bar
     opts.around   other blocks of the same tab, which close the gap with it */
  var across = {duration:320, easing:'cubic-bezier(.34,1.36,.5,1)'}; /* --m-large, --m-spring */
  var away = {duration:160, easing:'cubic-bezier(.2,.8,.2,1)', fill:'forwards'}; /* --m-small, --m-enter: gone before the next one is there */
  var inside = {duration:320, easing:'cubic-bezier(.4,0,1,1)', fill:'forwards'}; /* --m-large, --m-leave */
  var filling = {duration:600, easing:'cubic-bezier(.2,.8,.2,1)'}; /* --m-fill, --m-enter */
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
    return !box || !selector ? [] : Array.prototype.filter.call(box.querySelectorAll(selector), function(el){return !el.closest('.m-leaving,.gh-box');});
  }
  /* A picture of a piece in its old surroundings (shell). Without its id, so nobody takes it for the
     real one. */
  function stage(shell, picture, r){
    [picture].concat(pieces(picture, '[data-id]')).forEach(function(el){el.removeAttribute('data-id');});
    shell.classList.add('m-leaving');
    shell.style.width = r.width+'px';
    shell.style.height = r.height+'px';
    shell.appendChild(picture);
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
    var waited = box.querySelector('.gh-box'); /* what takes the place of its shapes comes as one, see below */
    var before = new Map(), counts = new Map(), filled = new Map(), lengths = new Map(), leaving = [], start = [], fresh = 0;
    var held = hand && hand.put && box.contains(hand.piece) ? hand : null;
    function there(r){return r.width || r.height;}
    function seen(r){return r.top < height+60 && r.bottom > -60;}
    function read(el){
      var key = opts.key(el);
      return {el:el, key:key, group:opts.group ? opts.group(el) : '', above:el.classList.contains('m-above'),
        r:held && held.key === key ? held.place() : el.getBoundingClientRect()};
    }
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
    pieces(box, opts.rings).forEach(function(el){filled.set(el.dataset.ring, root.getComputedStyle(el).strokeDashoffset);});
    pieces(box, opts.bars).forEach(function(el){if(there(el.getBoundingClientRect()))lengths.set(el.dataset.bar, root.getComputedStyle(el).transform);});
    /* A piece that is still on its way is taken off it now that its place is known: its next place is
       read right, and it is not taken for a changed one. */
    nodes.forEach(free);
    around.forEach(function(block){free(block.el);});
    if(held){held.end();held = null;} /* its place in the hand is read: from here on the card itself moves */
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
      else if(!waited && seen(piece.r))start.push(function(){
        play(piece.el, {opacity:0, transform:shift(0, 10, .97)},
          {duration:timing.duration, easing:timing.easing, delay:Math.min(fresh++, 7)*24, fill:'backwards'});
      });
    });
    before.forEach(function(piece){leaving.push(piece);});
    leaving = leaving.filter(function(piece){
      piece.shell = opts.shell && seen(piece.r) ? opts.shell(piece.el, piece.group, box) : null;
      if(!piece.shell)return false;
      /* What fades is a copy if the piece itself is still in use, e.g. in a folded shelf. */
      stage(piece.shell, piece.el.isConnected ? piece.el.cloneNode(true) : piece.el, piece.r);
      piece.shell.setAttribute('aria-hidden', 'true');
      piece.shell.inert = true;
      if(piece.into)piece.shell.classList.add('m-above');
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
    pieces(box, opts.rings).forEach(function(el){
      var was = filled.get(el.dataset.ring);
      if(was !== undefined && was !== root.getComputedStyle(el).strokeDashoffset)el.animate([{strokeDashoffset:was, offset:0}], filling);
    });
    pieces(box, opts.bars).forEach(function(el){
      var was = lengths.get(el.dataset.bar);
      if(was !== undefined && was !== root.getComputedStyle(el).transform)el.animate([{transform:was, offset:0}], filling);
    });
  }

  /* Step 124: a card in the hand. A browser shows only a pale picture of what is dragged. Here the
     card itself seems to come along: its picture, above everything, hangs from the mouse and leans
     into the movement, while its own place stays, pale. Put down on another column it waits there
     until the board is drawn again, and glide takes it from the hand to its new place. Let go
     anywhere else it goes back. A finger's long press is left alone: there the phone or tablet lifts
     the card itself.
     piece  what is dragged, key and opts as in glide */
  var hand = null, blank = typeof root.Image === 'function' ? new root.Image() : null;
  if(blank)blank.src = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  function carry(piece, key, event, opts){
    var data = event.dataTransfer, page = piece.ownerDocument, shell = null, frame = 0, wait = 0, last = 0, at;
    if(hand)hand.end();
    if(still(piece) || !blank || !data || !data.setDragImage || !root.matchMedia('(hover:hover) and (pointer:fine)').matches)return;
    var r = piece.getBoundingClientRect(), picture = piece.cloneNode(true);
    var from = {x:event.clientX, y:event.clientY}, to = {x:0, y:0}, now = {x:0, y:0, lean:0, size:1};
    data.setDragImage(blank, 0, 0); /* so the browser draws nothing of its own */
    var me = hand = {piece:piece, key:key, put:false, place:place, home:home, end:end, shell:function(){return shell;}, stay:stay};

    function place(){
      var left = r.left+now.x, top = r.top+now.y;
      return {left:left, top:top, width:r.width, height:r.height, right:left+r.width, bottom:top+r.height};
    }
    /* A moment later than the drag: a browser may give it up when the page changes in the middle of its start. */
    function lift(time){
      if(!piece.isConnected)return end();
      shell = opts.shell(piece, opts.group(piece), piece.closest('.kanban-board'));
      stage(shell, picture, r);
      picture.setAttribute('aria-hidden', 'true');
      picture.inert = true;
      shell.classList.add('m-above', 'm-carry');
      if(shell.showPopover){shell.setAttribute('popover', 'manual');shell.showPopover();} /* above the page's own heading and widgets too */
      at = shell.getBoundingClientRect();
      picture.style.transformOrigin = (from.x-r.left)+'px '+(from.y-r.top)+'px';
      piece.classList.add('m-held');
      draw(last = time);
    }
    /* It follows with the shortest delay that still smooths the steps in which a browser reports a
       drag, and leans the more the faster it goes sideways. */
    function draw(time){
      if(!piece.isConnected)return end();
      var step = Math.min(50, time-last), near = 1-Math.exp(-step/24), ease = 1-Math.exp(-step/(me.put ? 30 : 70)), was = now.x;
      last = time;
      now.x += (to.x-now.x)*near;
      now.y += (to.y-now.y)*near;
      now.lean += ((me.put ? 0 : 1.5+Math.max(-5.5, Math.min(5.5, (now.x-was)/(step || 16)*7)))-now.lean)*ease;
      now.size += ((me.put ? 1 : 1.03)-now.size)*ease;
      shell.style.transform = shift(r.left+now.x-at.left, r.top+now.y-at.top);
      picture.style.transform = 'rotate('+now.lean+'deg) scale('+now.size+')';
      frame = root.requestAnimationFrame(draw);
    }
    /* The whole page takes the card while it is carried. Otherwise a Mac keeps it in the air for half a
       second after it is let go outside the board, and a field would take its number as a text. */
    function over(event){
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      to = {x:event.clientX-from.x, y:event.clientY-from.y};
    }
    function drop(event){event.preventDefault();}
    function home(){
      var own = shell && piece.isConnected && !still(piece) ? piece.getBoundingClientRect() : null;
      if(!own)return end();
      root.cancelAnimationFrame(frame);
      root.clearTimeout(wait);
      me.put = false;
      shell.classList.add('m-put');
      picture.animate([{transform:picture.style.transform}, {transform:'none'}], across);
      shell.animate([{transform:shell.style.transform}, {transform:shift(own.left-at.left, own.top-at.top)}], across).onfinish = end;
      shell.style.transform = shift(own.left-at.left, own.top-at.top);
      picture.style.transform = 'none';
    }
    function end(){
      if(hand === me)hand = null;
      root.cancelAnimationFrame(frame);
      root.clearTimeout(wait);
      page.removeEventListener('dragover', over, true);
      page.removeEventListener('drop', drop);
      if(shell)shell.remove();
      piece.classList.remove('m-held');
    }
    /* If nothing on the board changes after all, it goes back. */
    function stay(){
      me.put = true;
      if(shell)shell.classList.add('m-put');
      wait = root.setTimeout(home, 900);
    }
    page.addEventListener('dragover', over, true);
    page.addEventListener('drop', drop);
    frame = root.requestAnimationFrame(lift);
  }
  /* put: it was dropped on another column. Without it, it goes back, unless it was put down already. */
  function letGo(put){
    if(!hand)return;
    if(put)hand.stay();
    else if(!hand.put)hand.home();
  }
  /* The picture in the hand, for what else belongs on it. */
  function carried(){return hand && hand.shell();}

  /* Step 124: a swipe across a card on a phone. Pushed to the right or to the left it uncovers a word:
     what happens when it is let go there. Let go too early, it only comes back. The page scrolls as
     freely as before: the style sheet leaves nothing but the sideways movement to us (touch-action),
     and a finger that the browser takes for itself after all ends the swipe (pointercancel).
     opts.items        the cards
     opts.right, left  {text, icon, run(card)} */
  var far = 84;
  function swipe(page, opts){
    var phone = root.matchMedia('(max-width:600px)'), now = null, until = 0;
    function down(event){
      var card = event.pointerType === 'touch' && phone.matches && event.target.closest(opts.items);
      if(now)return up(event); /* a second finger */
      /* The edges of the screen belong to the browser: there it goes a page back or forward. */
      if(!card || !event.isPrimary || event.clientX < 24 || event.clientX > root.innerWidth-24 || event.target.closest('input,select,textarea'))return;
      now = {card:card, id:event.pointerId, x:event.clientX, y:event.clientY, by:0};
    }
    function start(event, x){
      var card = now.card, piece = now.piece = card.closest('.ews-ownwrap') || card, height = card.offsetHeight;
      if(moving.get(piece))moving.get(piece)();
      now.x += x > 0 ? 14 : -14; /* from here on the card sticks to the finger */
      now.under = page.createElement('div');
      now.under.className = 'm-under';
      now.under.setAttribute('aria-hidden', 'true');
      now.under.style.cssText = 'left:'+card.offsetLeft+'px;top:'+card.offsetTop+'px;width:'+card.offsetWidth+'px;height:'+height+'px;';
      /* In the middle of the card; on a tall one, beside the finger. */
      now.under.style.setProperty('--m-at', (height < 240 ? height/2 : Math.max(40, Math.min(height-40, event.clientY-card.getBoundingClientRect().top)))+'px');
      card.offsetParent.appendChild(now.under);
      card.classList.add('m-swipe');
      piece.classList.add('m-move'); /* solid, as on every move */
    }
    function move(event){
      if(!now || event.pointerId !== now.id)return;
      var x = event.clientX-now.x, y = Math.abs(event.clientY-now.y), way = Math.abs(x), to;
      if(!now.under){
        if(y > 12 && way < 1.5*y || !now.card.isConnected)now = null; /* up or down: the page scrolls; or the board was drawn again */
        if(!now || way < 14 || way < 1.5*y)return;
        start(event, x);
        x = event.clientX-now.x;
        way = Math.abs(x);
      }
      to = x > 0 ? 'right' : 'left';
      if(now.to !== to){
        now.to = to;
        now.under.innerHTML = '<span><i class="ti '+opts[to].icon+'"></i>'+opts[to].text+'</span>';
        now.under.classList.toggle('m-left', to === 'left');
      }
      now.by = (way < 130 ? way : 130+(way-130)*.3)*.92; /* further than that there is nothing to see */
      now.under.classList.toggle('m-far', now.by >= far);
      now.card.style.transform = shift(to === 'left' ? -now.by : now.by, 0);
    }
    function up(event){
      var was = now;
      now = null;
      if(!was || !was.under)return;
      until = event.timeStamp+300;
      function end(){
        was.card.classList.remove('m-swipe');
        was.piece.classList.remove('m-move');
        was.under.remove();
      }
      var from = was.card.style.transform;
      was.card.style.transform = '';
      if(still(was.card))end();
      else was.card.animate([{transform:from}, {transform:'none'}], timing).onfinish = end;
      if(event.type === 'pointerup' && event.pointerId === was.id && was.by >= far)opts[was.to].run(was.card);
    }
    page.addEventListener('pointerdown', down);
    page.addEventListener('pointermove', move);
    page.addEventListener('pointerup', up);
    page.addEventListener('pointercancel', up);
    /* The end of a swipe is not a press on the card. */
    page.addEventListener('click', function(event){
      if(!event.isTrusted || event.timeStamp > until)return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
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

  /* Step 128: the whole page changes its look at once, and the new look opens as a circle out of what
     was pressed, like an iris in a film. The browser keeps a picture of the page as it was and lays the
     new one over it. Where it cannot do that, or with less motion, the page simply changes. */
  var opening = {duration:600, easing:'cubic-bezier(.4,0,1,1)', pseudoElement:'::view-transition-new(root)'}; /* --m-fill, --m-leave: the edge leaves the screen */
  function iris(change, from){
    var doc = root.document, page = doc.documentElement, w = root.innerWidth, h = root.innerHeight;
    if(reduced() || typeof doc.startViewTransition !== 'function'){change();return;}
    var r = from ? from.getBoundingClientRect() : {width:0};
    var x = r.width ? r.left + r.width/2 : w/2, y = r.width ? r.top + r.height/2 : 0;
    /* A little more than to the farthest corner: on a phone the picture goes on behind the address bar. */
    var all = 1.1*Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
    function circle(size){return 'circle('+size+'px at '+x+'px '+y+'px)';}
    doc.startViewTransition(function(){
      /* A colour that fades would still be fading inside the circle, so none does. */
      page.classList.add('m-iris');
      change();
      page.getBoundingClientRect();
      page.classList.remove('m-iris');
    }).ready.then(function(){page.animate({clipPath:[circle(0), circle(all)]}, opening);}, function(){});
  }

  /* Step 128: what has come takes the place of its shapes (ghosts in index.html) and fades in once,
     whoever draws it. What stood beside them and is still the same stays still. Asking the browser
     whether a list can be seen makes it work out the whole page, and at the start twenty lists come one
     after the other: so they are asked together, just before the next picture. */
  var came = new Map();
  function arrived(change){
    var gone = Array.prototype.slice.call(change.removedNodes), list = came.get(change.target);
    if(!list && !gone.some(function(node){return node.classList && node.classList.contains('gh-box');}))return;
    if(!came.size)root.requestAnimationFrame(show);
    if(!list)came.set(change.target, list = {stood:gone.map(function(node){return node.outerHTML;}), fresh:[]});
    change.addedNodes.forEach(function(node){list.fresh.push(node);});
  }
  function show(){
    var seen = [];
    came.forEach(function(list, box){if(!still(box))seen.push(list);});
    came.clear();
    seen.forEach(function(list){
      list.fresh.forEach(function(node){
        if(node.animate && node.isConnected && list.stood.indexOf(node.outerHTML) < 0)node.animate([{opacity:0, offset:0}], timing);
      });
    });
  }
  if(typeof root.MutationObserver === 'function')new root.MutationObserver(function(changes){changes.forEach(arrived);})
    .observe(root.document.body, {childList:true, subtree:true});

  /* Step 128: a bell swings once. Says whether anybody could see it. */
  function swing(bell){
    if(still(bell))return false;
    bell.firstElementChild.animate({transform:[0, 17, -14, 9, -5, 2, 0].map(function(lean){return 'rotate('+lean+'deg)';}), easing:'ease-in-out'}, filling.duration);
    return true;
  }
  root.MarcomMotion = {reduced:reduced, toggle:toggle, glide:glide, count:count, finish:finish, carry:carry, carried:carried, letGo:letGo, swipe:swipe, grow:grow, rise:rise, menu:menu, iris:iris, swing:swing};
})(window);
