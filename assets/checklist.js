/* Step 134: the small steps of a job, on its card and in the form. Every step is saved by itself, as checks.<id> on
   the card: {text, place, done, by, on}. So two people can tick, add and change at the same moment. by is the key of
   the teammate who ticked it, on the day. */
(function(root){
  'use strict';
  var MOST = 60, LETTERS = 160, LAST = 1e6; /* steps on a card, letters in a step, the place of a step that has none */
  var shown = {}; /* the cards whose steps are open, by person and card */

  function el(id){return document.getElementById(id);}
  function spaced(text){return String(text || '').replace(/\s+/g, ' ').trim();}
  function tidy(text){return Array.from(spaced(text)).slice(0, LETTERS).join('');}
  function newStep(text){return {id:'s' + Math.random().toString(36).slice(2, 10), text:text || '', done:false, by:'', on:''};}
  /* In their order. A step without words is none: somebody took it off while somebody else ticked it. */
  function stepsOf(card){
    var all = card && card.checks || {};
    return Object.keys(all).filter(function(id){return /^\w+$/.test(id) && all[id] && tidy(all[id].text);})
      .map(function(id){return Object.assign({place:LAST, done:false, by:'', on:''}, all[id], {id:id, text:tidy(all[id].text)});})
      .sort(function(a, b){return a.place - b.place || (a.id < b.id ? -1 : 1);});
  }
  function words(card){return stepsOf(card).map(function(s){return s.text;}).join('\n');}
  function ticked(steps){return steps.filter(function(s){return s.done;}).length;}
  function byMe(done){return done ? {done:true, by:myBoardKey() || meName(), on:todayStr()} : {done:false, by:'', on:''};}
  /* A list from a letter or a chat: one step in each line, without its dots, boxes and numbers. A line may be too long: see
     fits. */
  function linesOf(text){
    return text.split(/[\r\n\u2028]+/).map(function(line){
      return spaced(line.replace(/^\s*(?:(?:[-*\u2013\u2014\u2022\u2023\u25aa\u25cf\u25cb\u25e6\u2610\u2611\u2713\u2714]|\[[ xX]?\]|\(?[\d\u0e50-\u0e59]{1,2}[.)])\s+)+/, ''));
    }).filter(Boolean);
  }
  function full(more){uiToast('A card holds ' + MOST + ' steps at most' + (more || '') + '.');}
  /* What does not fit is said before anything is changed: here too many lines, or one that is too long. room: for how many
     more steps there is place. */
  function fits(lines, room){
    var long = lines.find(function(line){return Array.from(line).length > LETTERS;});
    if(long)uiToast('A step has ' + LETTERS + ' letters at most, so nothing was added. This line is longer: \u201c' + Array.from(long).slice(0, 40).join('') + '...\u201d', {duration:9000});
    else if(lines.length > room)full(room > 0 && lines.length > 1 ? ', and there is room for only ' + room + ' of these ' + lines.length + ', so nothing was added' : ', so ' + these(lines, 'was', 'were') + ' not added');
    else return true;
    return false;
  }
  /* New steps in a message: one with its words, several by their number. */
  function these(texts, one, more){return texts.length > 1 ? 'these ' + texts.length + ' steps ' + more : '\u201c' + texts[0] + '\u201d ' + one;}

  /* ---- On the card ---- */
  function stepHTML(step, press){
    var name = MEMBER_ORDER.indexOf(step.by) >= 0 ? nameAt(step.by, step.on) : step.by;
    var who = [name, !step.on ? '' : step.on === todayStr() ? 'today' : fmtNear(step.on).replace(/ /g, '\u00a0')].filter(Boolean).join(', ');
    return '<button type="button" class="tc-step" role="checkbox" aria-checked="' + !!step.done + '" onclick="event.stopPropagation();MarcomChecks.tick(this,' + press + ',\'' + step.id + '\')">'
      + '<span class="tc-step-box"><i class="ti ti-check" aria-hidden="true"></i></span><span class="tc-step-words"><span>' + escHtml(step.text) + '</span>'
      + (step.done && who ? ' <small>' + escHtml(who) + '</small>' : '') + '</span></button>';
  }
  /* What is typed is added with Enter, or by going on to something else: on an iPhone "Done" only closes the keyboard.
     Another window in front is no such thing. The card cannot be dragged while the field is pressed: the mouse marks
     letters there. */
  function listHTML(steps, press){
    var grip = 'this.closest(\'.task-card\').draggable=';
    return '<div class="tc-checks-list"><div class="tc-steps" role="group" aria-label="Checklist">' + steps.map(function(s){return stepHTML(s, press);}).join('') + '</div>'
      + (steps.length < MOST ? '<form class="tc-step-add" onsubmit="event.preventDefault();MarcomChecks.add(this,' + press + ')" onpointerdown="' + grip + 'false" onpointerup="' + grip + 'true" onpointerleave="' + grip + 'true">'
        + '<i class="ti ti-plus" aria-hidden="true"></i><input type="text" class="form-input" maxlength="' + LETTERS + '" autocomplete="off" enterkeyhint="next" placeholder="Add a step" aria-label="Add a step"'
        + ' onblur="document.activeElement===this||MarcomChecks.add(this.form,' + press + ')" onkeydown="MarcomChecks.leave(event)" onpaste="MarcomChecks.paste(event,' + press + ')"></form>' : '') + '</div>';
  }
  function cardHTML(card, who){
    var steps = stepsOf(card), all = steps.length, done = ticked(steps), key = who + '_' + card.id, open = !!shown[key], press = '\'' + who + '\',\'' + card.id + '\'';
    if(!all)return '';
    return '<div class="tc-checks' + (done === all ? ' tc-checks-full' : '') + (open ? ' open' : '') + '" onclick="event.stopPropagation()">'
      + '<button type="button" class="tc-checks-head" aria-expanded="' + open + '" aria-label="Checklist, ' + done + ' of ' + all + ' done" onclick="event.stopPropagation();MarcomChecks.fold(this,' + press + ')">'
      + '<i class="ti ti-list-check" aria-hidden="true"></i><b>' + done + ' of ' + all + '</b><span class="tc-checks-track"><span class="tc-checks-fill" data-bar="' + key + '" style="--done:'
      + +(done / all).toFixed(3) + '"></span></span><i class="ti ti-chevron-down" aria-hidden="true"></i></button>' + (open ? listHTML(steps, press) : '')
      + (done === all && card.status !== 'done' && card.status !== 'canceled' ? '<div class="tc-checks-all"><span>All steps are ticked.</span><button type="button" onclick="event.stopPropagation();MarcomChecks.finish(this,'
        + press + ')"><i class="ti ti-check" aria-hidden="true"></i>Mark as done</button></div>' : '') + '</div>';
  }

  /* What is pressed on the card answers at once and in its place, so the bar fills on, the keyboard stays where it is
     and a second step can be typed. When the board is drawn again a moment later, the card is what would be drawn and
     stays the very same element (see boardPainted in index.html). */
  function alike(a, b){
    Array.from(a.attributes).forEach(function(at){if(!b.hasAttribute(at.name))a.removeAttribute(at.name);});
    Array.from(b.attributes).forEach(function(at){if(a.getAttribute(at.name) !== at.value)a.setAttribute(at.name, at.value);});
    var kids = Array.from(b.childNodes);
    kids.forEach(function(kid, i){
      var mine = a.childNodes[i];
      if(!mine)a.appendChild(kid);
      else if(mine.localName !== kid.localName)mine.replaceWith(kid);
      else if(kid.localName)alike(mine, kid);
      else if(mine.data !== kid.data)mine.data = kid.data;
    });
    Array.from(a.childNodes).slice(kids.length).forEach(function(kid){kid.remove();});
  }
  function made(html){
    var box = document.createElement('template');
    box.innerHTML = html;
    return box.content.firstElementChild;
  }
  function paint(at, card, who){
    var box = at.closest('.tc-checks'), now = made(cardHTML(card, who));
    if(!box || !box.isConnected || !now)return;
    alike(box, now);
    box.closest('.task-card').__painted = true;
  }
  /* The card in this page has a change before the database has answered, so the next press goes on from there. */
  function keep(card, item, step){
    card.checks = Object.assign({}, card.checks);
    if(step)card.checks[item] = step;
    else delete card.checks[item];
  }
  function parts(item, change){
    var out = {};
    Object.keys(change).forEach(function(name){out['checks.' + item + '.' + name] = change[name];});
    return out;
  }

  function fold(head, who, id){
    var key = who + '_' + id, box = head.closest('.tc-checks'), old = box.querySelector('.tc-checks-list'), open = shown[key] = !shown[key];
    if(open){
      if(old)old.remove();
      head.after(made(listHTML(stepsOf(cardOn(who, id, true)), '\'' + who + '\',\'' + id + '\'')));
      box.closest('.task-card').__painted = true;
    }
    head.setAttribute('aria-expanded', String(open));
    if(root.MarcomMotion)root.MarcomMotion.toggle(box, 'open', open, {reveal:'.tc-checks-list'});
    else box.classList.toggle('open', open);
  }
  /* It does what the box shows, not what the card says by now: a board waits while somebody types on it. When a teammate was
     quicker, there is nothing left to do but to show it. */
  function tick(button, who, id, item){
    var card = cardOn(who, id, true), step = card && (card.checks || {})[item], ref = step && taskRef(card, who), want = button.getAttribute('aria-checked') !== 'true', was, now;
    if(card && (!step || !!step.done === want))paint(button, card, who);
    if(!ref || !!step.done === want)return;
    was = {done:!!step.done, by:step.by || '', on:step.on || ''};
    now = byMe(want);
    keep(card, item, Object.assign({}, step, now));
    paint(button, card, who);
    ref.doc(id).update(Object.assign(parts(item, now), taskSeenFields(card, who), stampEdit(card))).catch(function(e){
      card = cardOn(who, id, true) || card;
      keep(card, item, Object.assign({}, (card.checks || {})[item], was));
      paint(button, card, who);
      dbSaveFailed(e, 'the tick');
    });
  }
  /* The keyboard goes to the round tick: there the same key takes it back (step 122). */
  function finish(button, who, id){
    var card = cardOn(who, id, true);
    button.closest('.task-card').querySelector('.task-check').focus({preventScroll:true});
    if(!card || card.status !== 'canceled')return toggleTaskDone(who, id, false);
    uiToast('Somebody else has canceled this card in the meantime.');
    evRedrawCards(who);
  }
  /* Answers false when nothing was added; then the words are still where they were typed. */
  function put(at, who, id, texts){
    var card = cardOn(who, id, true), ref = card && taskRef(card, who), steps = stepsOf(card), place = steps.length ? steps[steps.length - 1].place : 0, change = {}, added = [];
    if(!ref)uiToast('This card is not there any more, so ' + these(texts, 'was', 'were') + ' not added.', {duration:9000});
    if(!ref || !fits(texts, MOST - steps.length))return false;
    texts.forEach(function(text){
      var key = newStep().id;
      change['checks.' + key] = {text:text, place:++place, done:false};
      keep(card, key, change['checks.' + key]);
      added.push(key);
    });
    if(at)MarcomUI.afterPress(function(){paint(at, cardOn(who, id, true) || card, who);}); /* what was pressed to leave the field stays where it is */
    ref.doc(id).update(Object.assign(change, taskSeenFields(card, who), stampEdit(card))).catch(function(e){
      var box = boxOf(at, id), field;
      card = cardOn(who, id, true) || card;
      added.forEach(function(key){keep(card, key);});
      if(box)paint(box, card, who);
      /* What was typed is not lost. It stands in the field again when somebody still is there and has not typed on; else the
         same can be added once more, line by line. */
      field = box && box.querySelector('.tc-step-add input');
      if(texts.length === 1 && field && document.activeElement === field && !field.value){
        field.value = texts[0];
        return dbSaveFailed(e, 'the new step');
      }
      dbSaveFailed(e, texts.length > 1 ? 'the ' + texts.length + ' new steps' : 'the new step \u201c' + texts[0] + '\u201d', function(){put(boxOf(at, id), who, id, texts);}, 'Try again');
    });
    return true;
  }
  /* The checklist in which something was typed, or that of the same card as it stands there now. */
  function boxOf(at, id){
    return at && at.isConnected ? at.closest('.tc-checks') : tcShown(id).map(function(card){return card.querySelector('.tc-checks');}).find(Boolean);
  }
  function add(form, who, id){
    var field = form.querySelector('input'), text = tidy(field.value);
    field.value = '';
    if(text && !put(form, who, id, [text]))field.value = text;
  }
  function leave(event){
    if(event.key !== 'Escape' || event.isComposing || event.keyCode === 229)return; /* one that only puts away the words of a keyboard for Thai or Chinese */
    event.stopPropagation();
    event.target.value = '';
    event.target.blur();
  }
  /* One line stands where the cursor is, as in any field. But there a browser would cut off what goes over the limit, and say
     nothing: so a longer one is looked at here. */
  function oneLine(event, head, rest){
    var field = event.target, whole = head + event.clipboardData.getData('text') + rest, text = spaced(whole), at = text.length - spaced(rest).length;
    if(whole.length <= LETTERS)return;
    event.preventDefault();
    if(!fits([text], 1))return;
    field.value = text; /* only blanks were too many */
    field.setSelectionRange(at, at);
    field.dispatchEvent(new root.Event('input', {bubbles:true}));
  }
  function paste(event, who, id){
    var field = event.target, typed = field.value, head = typed.slice(0, field.selectionStart), rest = typed.slice(field.selectionEnd), lines = linesOf(head + event.clipboardData.getData('text') + rest);
    if(lines.length < 2)return oneLine(event, head, rest);
    event.preventDefault();
    field.value = '';
    if(!put(field.form, who, id, lines))field.value = typed;
  }

  /* ---- In the form ---- */
  var steps = [], before = {}; /* the steps in the form, and those of the card when the form was opened */
  var grows = !!(root.CSS && root.CSS.supports && root.CSS.supports('field-sizing', 'content'));

  function rowHTML(step){
    return '<div class="ck-row" role="group" data-step="' + step.id + '"><button type="button" class="ck-grip" title="Drag it, or use the arrow keys" aria-label="Move this step"'
      + ' onpointerdown="MarcomChecks.grab(event)" ontouchstart="event.stopPropagation()" onkeydown="MarcomChecks.nudge(event)"><i class="ti ti-grip-vertical" aria-hidden="true"></i></button>'
      + '<button type="button" class="ck-tick" role="checkbox" aria-checked="' + !!step.done + '" aria-label="Done" onclick="MarcomChecks.mark(this)"><span class="tc-step-box"><i class="ti ti-check" aria-hidden="true"></i></span></button>'
      + '<textarea class="form-textarea ck-text" rows="1" maxlength="' + LETTERS + '" enterkeyhint="next" aria-label="Step" placeholder="A step, then Enter"'
      + ' oninput="MarcomChecks.typed(this)" onkeydown="MarcomChecks.key(event)" onpaste="MarcomChecks.pasteRows(event)"></textarea>'
      + '<button type="button" class="icon-btn ck-del" title="Remove this step" aria-label="Remove this step" onclick="MarcomChecks.drop(this)"><i class="ti ti-x" aria-hidden="true"></i></button></div>';
  }
  function rows(){return Array.from(el('ck-rows').children);}
  function indexOf(node){
    var id = node.closest('.ck-row').dataset.step;
    return steps.findIndex(function(s){return s.id === id;});
  }
  function fieldOf(i){return rows()[i].querySelector('.ck-text');}
  /* A long step takes the lines it needs; browsers that cannot do that by themselves are told. */
  function fit(field){
    if(grows)return;
    field.style.height = 'auto';
    if(field.scrollHeight)field.style.height = field.scrollHeight + 2 + 'px';
  }
  function tally(){
    var some = steps.filter(function(s){return tidy(s.text);});
    el('ck-count').textContent = some.length ? ticked(some) + ' of ' + some.length : '';
    el('ck-more').hidden = steps.length >= MOST;
    offer();
    rows().forEach(function(row, i){row.setAttribute('aria-label', 'Step ' + (i + 1) + ' of ' + steps.length);});
  }
  function draw(){
    el('ck-rows').innerHTML = steps.map(rowHTML).join('');
    steps.forEach(function(s, i){fieldOf(i).value = s.text;});
    el('m-checks-add').classList.toggle('tf-hidden', steps.length > 0);
    el('m-checks-wrap').classList.toggle('tf-hidden', !steps.length);
    tally();
    /* once the form is on the screen */
    root.requestAnimationFrame(function(){rows().forEach(function(row){fit(row.querySelector('.ck-text'));});});
  }
  /* Step 135: the ready-made lists (ready-lists.js). While there is only the first row they are offered at once, later
     behind "Use a list". */
  var asked = false, offered = '';
  function offer(){
    var lists = root.MarcomLists ? root.MarcomLists.all() : [], first = steps.length < 2, html;
    html = (first ? '<span>Or use a list</span>' : '') + lists.map(function(l){
      return '<button type="button" class="tc-ask-name" title="' + escHtml(l.steps.join(', ')) + '" onclick="MarcomChecks.useList(\'' + l.id + '\')">' + escHtml(l.name) + '</button>';
    }).join('');
    if(html !== offered)el('ck-lists').innerHTML = offered = html;
    el('ck-lists').hidden = !lists.length || !(first || asked);
    el('ck-use').hidden = !lists.length || first;
    el('ck-use').setAttribute('aria-expanded', String(asked));
  }
  function choose(){
    asked = !asked;
    offer();
  }
  /* Its steps come after those that are there already; one that is there with the same words does not come twice.
     quiet: the list came along with a template, so nothing was changed by hand yet. */
  function useList(id, quiet){
    var list = root.MarcomLists && root.MarcomLists.get(id), mine = steps, have = {}, fresh, room;
    if(!list)return;
    steps.forEach(function(s){have[tidy(s.text).toLowerCase()] = true;});
    fresh = list.steps.filter(function(text){return !have[tidy(text).toLowerCase()];});
    if(!fresh.length)return uiToast('All the steps of "' + list.name + '" are there already.');
    room = Math.max(0, MOST - steps.filter(function(s){return tidy(s.text);}).length);
    if(fresh.length > room)full();
    if(!room)return; /* the form stays as it is, also a step that is empty just now */
    for(var i = steps.length; i--;)if(!tidy(steps[i].text))steps.splice(i, 1);
    fresh = fresh.slice(0, room).map(function(text){return newStep(tidy(text));});
    fresh.forEach(function(s){steps.push(s);});
    asked = false;
    draw();
    if(quiet)return;
    touched();
    el(steps.length < MOST ? 'ck-more' : 'ck-use').focus({preventScroll:true});
    arrive(fresh);
    uiToast('Added "' + list.name + '", ' + fresh.length + (fresh.length > 1 ? ' steps' : ' step'), {undo:function(){
      if(steps !== mine || !el('modal').classList.contains('open'))return uiToast('The form is closed by now, so nothing was changed.');
      fresh.forEach(function(s){
        var i = steps.indexOf(s);
        if(i >= 0)steps.splice(i, 1);
      });
      if(!steps.length)steps.push(newStep());
      draw();
      touched();
    }});
  }
  /* The steps of a ready-made list, as a new card keeps them (step 141). */
  function ofList(id){
    var list = root.MarcomLists && root.MarcomLists.get(id), all = {};
    if(list)list.steps.forEach(function(text, i){all[newStep().id] = {text:tidy(text), place:i + 1, done:false};});
    return all;
  }
  /* The new rows come in one after the other. */
  function arrive(list){
    if(!root.MarcomMotion || root.MarcomMotion.reduced())return;
    rows().filter(function(row){return list.some(function(s){return s.id === row.dataset.step;});}).forEach(function(row, i){
      row.animate([{opacity:0, transform:'translateY(-8px)'}, {opacity:1, transform:'none'}], {duration:240, delay:Math.min(i, 10) * 30, easing:'cubic-bezier(.2,.8,.2,1)', fill:'backwards'}); /* --m-move, --m-enter */
    });
  }
  /* A change that was not typed also counts as one that is not saved yet, and goes into the draft. */
  function touched(){
    tally();
    MarcomDialogs.markDirty(el('modal'));
    el('ck-rows').dispatchEvent(new root.Event('change', {bubbles:true}));
  }
  function toField(i, at){
    var field = fieldOf(i);
    field.focus();
    if(at === undefined)at = field.value.length;
    field.setSelectionRange(at, at);
  }
  function write(i, text){
    var field = fieldOf(i);
    steps[i].text = field.value = text;
    fit(field);
  }
  function insert(i, step){
    var row = made(rowHTML(step));
    steps.splice(i, 0, step);
    el('ck-rows').insertBefore(row, rows()[i] || null);
    write(i, step.text);
  }
  /* This row takes the first of the lines, the others follow in rows of their own. above: what stood in the row comes last, so
     the row stays with that line, with its tick and its name, and the others come above it. */
  function spread(i, lines, at, above){
    var own = above ? lines.length - 1 : 0;
    write(i, lines[own]);
    lines.forEach(function(line, n){if(n !== own)insert(i + n, newStep(line));});
    touched();
    toField(i + lines.length - 1, at);
  }

  function fillForm(card, copied){
    before = {};
    asked = false;
    steps = stepsOf(card).map(function(s){
      if(copied)return newStep(s.text);
      before[s.id] = s;
      return Object.assign({}, s);
    });
    draw();
  }
  /* The form is saved onto another card than the one it was opened with: one that was made again, or a new one (null). That one
     gets the steps as they stand here, instead of its own. */
  function onto(card){
    before = {};
    stepsOf(card).forEach(function(s){before[s.id] = s;});
  }
  /* What stands in the form, for a draft or because it could not be saved: see assets/task-draft.js. Every step keeps its name.
     were: the steps that the card had when it was opened for what stands here, so that only what was changed then is written.
     Without them the card that is in the form now gets these steps instead of its own. All of them come back, also when two people
     who added at one time have given the card more than the form lets in: one that is missing here would be deleted. */
  function inForm(){return steps.filter(function(s){return tidy(s.text);}).map(function(s){return Object.assign({}, s);});}
  function putBack(list, were){
    if(were){
      before = {};
      were.forEach(function(s){before[s.id] = s;});
    }
    steps = (Array.isArray(list) ? list : []).filter(function(s){return s && tidy(s.text);}).map(function(s){
      return Object.assign(newStep(tidy(s.text)), /^\w+$/.test(s.id || '') ? {id:s.id} : {}, {done:!!s.done, by:String(s.by || ''), on:String(s.on || '')});
    });
    draw();
  }
  function begin(){
    var wrap = el('m-checks-wrap');
    steps = [newStep()];
    draw();
    if(root.MarcomMotion){
      wrap.classList.add('tf-hidden');
      root.MarcomMotion.toggle(wrap, 'tf-hidden', false, {reveal:':scope>*'});
    }
    toField(0);
    bringUp(wrap);
  }
  /* As long as it opens, the form moves up, until the lists under the first row are seen too (step 135): how far, is said
     by the scroll-margin of the field. */
  function bringUp(wrap){
    if(steps.length)fieldOf(0).scrollIntoView({block:'nearest'});
    if(wrap.getAnimations && wrap.getAnimations().length)root.requestAnimationFrame(function(){bringUp(wrap);});
  }
  function more(){
    var last = steps.length - 1;
    if(tidy(steps[last].text)){insert(++last, newStep());tally();}
    toField(last);
  }
  function typed(field){
    var i = indexOf(field), lines = field.value.split('\n');
    steps[i].text = field.value;
    /* The Enter of some phones is seen only by the line it makes. */
    if(lines.length > 1 && lines.length - 1 <= MOST - steps.length)return spread(i, lines, 0, lines.length < 3 && !tidy(lines[0]));
    fit(field);
    tally();
  }
  function key(event){
    var field = event.target, i = indexOf(field), value = field.value, start = field.selectionStart, end = field.selectionEnd, up = event.key === 'ArrowUp', to = i + (up ? -1 : 1);
    if(event.isComposing || event.keyCode === 229)return; /* an Enter that ends a word */
    if(event.key === 'Enter'){
      event.preventDefault();
      if(!tidy(value))return;
      if(end === value.length && steps[i + 1] && !tidy(steps[i + 1].text))toField(i + 1);
      else if(!end && i && !tidy(steps[i - 1].text))toField(i - 1);
      else if(steps.length >= MOST)full();
      else spread(i, [value.slice(0, start), value.slice(end)], 0, !tidy(value.slice(0, start)));
    }else if(event.key === 'Backspace' && !value && steps.length > 1){
      event.preventDefault();
      take(i);
      toField(Math.max(0, i - 1));
    }else if((up || event.key === 'ArrowDown') && steps[to]){
      if(event.altKey){
        event.preventDefault();
        move(i, to);
      }else if(start === end && (up ? !start : end === value.length)){
        event.preventDefault();
        toField(to);
      }
    }
  }
  function pasteRows(event){
    var field = event.target, head = field.value.slice(0, field.selectionStart), rest = field.value.slice(field.selectionEnd), lines = linesOf(head + event.clipboardData.getData('text') + rest);
    if(lines.length < 2)return oneLine(event, head, rest);
    event.preventDefault();
    if(fits(lines, MOST - steps.length + 1))spread(indexOf(field), lines, undefined, !tidy(head) && !!tidy(rest));
  }
  function take(i){
    rows()[i].remove();
    steps.splice(i, 1);
    touched();
  }
  function drop(button){
    var i = indexOf(button), step = steps[i], mine = steps, field;
    take(i);
    if(!steps.length)draw();
    field = steps.length ? rows()[Math.min(i, steps.length - 1)].querySelector('.ck-del') : el('m-checks-add');
    field.focus({preventScroll:true});
    if(tidy(step.text))uiToast('Step removed', {undo:function(){
      var empty = steps.findIndex(function(s){return !tidy(s.text);});
      if(steps !== mine || !el('modal').classList.contains('open'))return uiToast('The form is closed by now, so the step was not put back.');
      if(steps.length >= MOST && empty < 0)return full(', so ' + these([tidy(step.text)], 'was') + ' not put back');
      if(steps.length >= MOST)steps.splice(empty, 1);
      steps.splice(Math.min(i, steps.length), 0, step);
      draw();
      touched();
    }});
  }
  function mark(button){
    var step = steps[indexOf(button)], was = before[step.id];
    /* A slip of the finger, taken back, keeps the name of the one who ticked it. */
    Object.assign(step, was && was.done !== step.done ? {done:was.done, by:was.by, on:was.on} : byMe(!step.done));
    button.setAttribute('aria-checked', String(step.done));
    touched();
  }

  /* ---- Another order: the grip is dragged with the mouse or a finger, or moved with the arrow keys. The step itself
     stays where it is in the page, the others are put around it, so it keeps the finger and the keyboard. ---- */
  function pass(i, to){
    var list = el('ck-rows'), all = rows(), step = steps.splice(i, 1)[0];
    steps.splice(to, 0, step);
    list.insertBefore(all[to], to < i ? all[i].nextElementSibling : all[i]);
  }
  function move(i, to){
    pass(i, to);
    touched();
    el('ck-said').textContent = 'Now step ' + (to + 1) + ' of ' + steps.length;
  }
  function nudge(event){
    var i = indexOf(event.target), to = i + (event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0);
    if(to === i)return;
    event.preventDefault();
    if(steps[to])move(i, to);
  }
  var held = null;
  function grab(event){
    var grip = event.target.closest('.ck-grip'), row = grip.closest('.ck-row');
    if(event.button || held || steps.length < 2)return;
    held = {row:row, grip:grip, y:event.clientY, at:event.clientY - row.getBoundingClientRect().top, box:row.closest('.modal'), moved:false};
    grip.setPointerCapture(event.pointerId);
    grip.onpointermove = function(e){held.y = e.clientY;follow();};
    grip.onpointerup = grip.onpointercancel = letGo;
    row.classList.add('ck-held');
    root.requestAnimationFrame(edge);
  }
  function follow(){
    var row = held.row, list = el('ck-rows'), want = held.y - held.at - list.getBoundingClientRect().top, i = indexOf(row), way, other, from;
    want = Math.max(-6, Math.min(want, list.offsetHeight - row.offsetHeight + 6));
    /* It changes places with the next one when its edge has reached the middle of that one. */
    way = want < row.offsetTop ? -1 : 1;
    while((other = rows()[i + way]) && way * (want + (way > 0 ? row.offsetHeight : 0) - other.offsetTop - other.offsetHeight / 2) >= 0){
      from = other.offsetTop;
      pass(i, i + way);
      i += way;
      held.moved = true;
      if(root.MarcomMotion && !root.MarcomMotion.reduced())other.animate([{transform:'translateY(' + (from - other.offsetTop) + 'px)'}, {transform:'none'}], {duration:160, easing:'cubic-bezier(.2,.8,.2,1)'}); /* --m-small, --m-enter */
    }
    held.by = want - row.offsetTop;
    row.style.transform = 'translateY(' + held.by + 'px)';
  }
  /* At the heading and at the buttons of the form a long list goes on by itself, half a pixel in a thousandth of a
     second on every screen, whether it draws 60 or 120 pictures in a second. */
  function edge(now){
    if(!held)return;
    var box = held.box, was = box.scrollTop, by = Math.min(now - held.drawn || 0, 50) / 2;
    held.drawn = now;
    if(held.y < box.querySelector('.modal-header').getBoundingClientRect().bottom + 24)box.scrollTop -= by;
    else if(held.y > box.querySelector('.modal-footer').getBoundingClientRect().top - 24)box.scrollTop += by;
    if(box.scrollTop !== was)follow();
    root.requestAnimationFrame(edge);
  }
  function letGo(){
    var was = held;
    if(!was)return;
    held = null;
    was.grip.onpointermove = was.grip.onpointerup = was.grip.onpointercancel = null;
    was.row.style.transform = '';
    was.row.classList.remove('ck-held');
    if(was.by && root.MarcomMotion && !root.MarcomMotion.reduced())was.row.animate([{transform:'translateY(' + was.by + 'px)'}, {transform:'none'}], {duration:160, easing:'cubic-bezier(.2,.8,.2,1)'}); /* --m-small, --m-enter */
    if(was.moved)touched();
  }

  /* What goes on the card with "Save": only what was changed here, so that a step which somebody ticked, added or took
     off in the meantime stays as it is. */
  function changed(){
    var list = steps.filter(function(s){return tidy(s.text);}), place = 0, kept = {}, out;
    var places = list.map(function(s){return place = before[s.id] ? before[s.id].place : place + 1;});
    if(places.some(function(p, i){return i && p <= places[i - 1];}))places = list.map(function(s, i){return i + 1;});
    out = list.map(function(s, i){
      var was = before[s.id], now = {text:tidy(s.text), place:places[i], done:s.done}, change = {};
      if(s.done || was)Object.assign(now, {by:s.by, on:s.on});
      kept[s.id] = true;
      Object.keys(now).forEach(function(name){if(!was || now[name] !== was[name])change[name] = now[name];});
      return {id:s.id, was:was, now:now, change:change};
    });
    return out.concat(Object.keys(before).filter(function(id){return !kept[id];}).map(function(id){return {id:id, was:before[id], off:true};}));
  }
  /* there: this step on the card by now. One that somebody has taken off is there again only with new words, and then all of
     it; one that somebody has given other words is not taken off by a form that has not seen them. */
  function holds(s, there){
    var text = tidy(there && there.text);
    return s.off ? text === s.was.text : !!text || !s.was || 'text' in s.change;
  }
  function gone(there){return !tidy(there && there.text);}
  /* Somebody else has given it other words as well. */
  function reworded(s, there){return 'text' in (s.change || {}) && !gone(there) && [s.now.text, (s.was || {}).text].indexOf(tidy(there.text)) < 0;}
  /* What is written of a step that is there. Words that somebody else has given it stay. A new one that is there already has come
     with a saving of which only the answer was lost: it stays as it is by now. */
  function mine(s, there){
    var change = Object.assign({}, s.was && s.change);
    if(reworded(s, there))delete change.text;
    return change;
  }
  /* The card is read once more in the moment in which it is saved, when the form is closed already, and maybe more than once. lay(card,
     its steps) says what is written there then. tell: words that did not go there, once it is saved. */
  function laid(list, lay){
    var lost;
    function run(card){
      var all = card.checks || {};
      lost = list.filter(function(s){return reworded(s, all[s.id]);}).map(function(s){return {id:s.id, mine:s.now.text, theirs:tidy(all[s.id].text)};});
      return lay(card, all);
    }
    run.tell = function(who, id){lost.forEach(function(words){notTaken(who, id, words);});};
    return run;
  }
  function notTaken(who, id, words){
    uiToast('Somebody else has changed a step to \u201c' + words.theirs + '\u201d in the meantime, so your words for it are not saved: \u201c' + words.mine + '\u201d.',
      {duration:12000, actionLabel:'Save mine', action:function(){saveMine(who, id, words);}});
  }
  /* Only over the words that were said there. When the step has got others again by now, those are said. */
  function saveMine(who, id, words){
    var card = cardOn(who, id, true), ref = card && taskRef(card, who);
    (!ref ? Promise.resolve('') : MarcomOnce.save(function(turn){
      return turn.get(ref.doc(id)).then(function(is){
        var now = tidy(((is.exists && is.data().checks || {})[words.id] || {}).text);
        if(now === words.theirs)turn.update(ref.doc(id), Object.assign(parts(words.id, {text:words.mine}), taskSeenFields(card, who), stampEdit(card)));
        return now;
      });
    })).then(function(now){
      if(!now)uiToast('This step is not there any more.');
      else if(now !== words.theirs && now !== words.mine)notTaken(who, id, {id:words.id, mine:words.mine, theirs:now});
    }, function(e){dbSaveFailed(e, 'the step \u201c' + words.mine + '\u201d', function(){saveMine(who, id, words);}, 'Try again');});
  }
  /* null when the steps are as they were. Else a function that says what to write on the card. */
  function fromForm(){
    var list = changed().filter(function(s){return s.off || Object.keys(s.change).length;});
    return !list.length ? null : laid(list, function(card, all){
      var out = {};
      list.forEach(function(s){
        var there = all[s.id];
        if(!holds(s, there))return;
        if(s.off)out['checks.' + s.id] = firebase.firestore.FieldValue.delete();
        else if(gone(there))out['checks.' + s.id] = s.now;
        else Object.assign(out, parts(s.id, mine(s, there)));
      });
      return out;
    });
  }
  /* The same for a card that is written as a whole: a new one, or one that goes to another list. The function lays what was
     changed over the steps it has. */
  function toWhole(){
    var list = changed();
    return laid(list, function(card, all){
      all = Object.assign({}, all);
      list.forEach(function(s){
        var there = all[s.id];
        if(!holds(s, there))return;
        if(s.off)delete all[s.id];
        else all[s.id] = gone(there) ? s.now : Object.assign({}, there, mine(s, there));
      });
      if(Object.keys(all).length || card.checks)card.checks = all;
      return card;
    });
  }

  root.MarcomChecks = {cardHTML:cardHTML, words:words, fold:fold, tick:tick, finish:finish, add:add, leave:leave, paste:paste,
    lines:linesOf, offer:offer, choose:choose, useList:useList, ofList:ofList,
    fillForm:fillForm, onto:onto, inForm:inForm, putBack:putBack, fromForm:fromForm, toWhole:toWhole, begin:begin, more:more, typed:typed, key:key, pasteRows:pasteRows, drop:drop, mark:mark, nudge:nudge, grab:grab};
})(window);
