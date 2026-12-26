/* Step 142: the cards of an event that are there already. When the event gets another day, its open cards may move along.
   When it is over, they can be kept as a template for the next time. Both show the cards in one dialog, each with a tick. */
(function(root){
  'use strict';
  var plan = root.MarcomPlan, many = plan.many;
  var PHOTO = ['mdTaken', 'mdUpload'], LISTS = ['sop', 'ready-made lists', 'closed days', 'shared'];
  /* ask: the question that is open. w (whose tab it is), ev (the event as it was), off (the cards that lost their tick), rows (what
     stands there now, and so is what a press saves). To move them: now (the event with its new day), ref (where it is kept),
     saved (its own save), refused, busy, before (how it stood when its form was opened), had (the dates of its cards when the
     question came up), others (cards that only somebody else can move). For a template: keep, and its term. */
  var ask = null, later = 0, before;

  function el(id){return document.getElementById(id);}
  function isDay(day){return evDays({date:day}) !== null;}
  /* Read as UTC, where every day has 24 hours. */
  function apart(from, to){return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);}
  function peopleOf(card){return card.__src === 'event' ? taskAssignees(card) : [card.__own];}
  /* Dew, O and Eye */
  function names(who){
    var all = who.filter(function(w, i){return who.indexOf(w) === i;}).map(memberName);
    return all.length < 2 ? all.join('') : all.slice(0, -1).join(', ') + ' and ' + all[all.length - 1];
  }
  function on(row){return !ask.off[row.id];}
  /* By their day, those without one at the end. */
  function byDay(list, day){return list.sort(function(a, b){return (day(a) === null) - (day(b) === null) || (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0);});}
  /* The task of a template that a card came out of. */
  function taskOf(card){
    var task;
    if(card.planTask)plan.templates().forEach(function(t){task = task || t.tasks.find(function(k){return k.id === card.planTask;});});
    return task;
  }
  /* The same, as long as the card is due where its plan has put it. */
  function planned(card, ev){
    var task = taskOf(card);
    return task && plan.dueOf(task, ev, card.assignedDate).due === (card.dueDate || '') ? task : null;
  }

  /* ---- The event has another day ---- */
  /* What changes on a card. One that is where its plan has put it goes where the plan puts it now. Any other one keeps its distance
     to the event, also to a weekend when it was on one before. Where that day has passed, it comes as near as it can, but never
     later than it was; what is late already stays as it is, and so does a shoot or an upload that has been. */
  function newDates(card, ev, to){
    var now = todayStr(), set = {}, passed = {};
    function next(name, task){
      var day = card[name], due = plan.dueOf(task || {day:apart(ev.date, day), free:MarcomDays.off(day)}, {date:to});
      if(due.due === day || due.passed && due.due > day)return;
      set[name] = due.due;
      passed[name] = due.passed;
    }
    if(isDay(card.dueDate))next('dueDate', planned(card, ev));
    PHOTO.forEach(function(name){if(isDay(card[name]) && card[name] >= now)next(name);});
    if(set.mdUpload && isDay(card.mdWatermark))set.mdWatermark = MarcomDays.add(card.mdWatermark, apart(card.mdUpload, set.mdUpload));
    return {set:set, passed:passed};
  }
  /* The dates of each card, to see whether somebody has changed them since. */
  function datesOf(cards){
    var all = {};
    cards.forEach(function(card){all[card.id] = [card.dueDate, card.mdTaken, card.mdUpload, card.mdWatermark].join();});
    return all;
  }
  /* The form of an event is opened. */
  function opened(w, ev){before = isDay(ev.date) ? {date:ev.date, had:datesOf(evwsCards(w, ev.id))} : {had:{}};}
  /* A member can write on the shared cards and on the own board, Boss on all of them. */
  function mayMove(card){return card.__src === 'event' || myBoardKey() === 'boss' || card.__own === myBoardKey();}
  function moves(a){
    var cards = evwsCards(a.w, a.ev.id, a.ev), at = datesOf(cards);
    /* A card that comes in later, or that somebody moves while the question is open, may have been given its day with the new
       one of the event in mind: it stays where it is. */
    a.had = a.had || at;
    a.others = [];
    return byDay(cards.reduce(function(rows, card){
      /* Somebody else may have moved the event while its form was open here. A card that has stayed where it was since then
         still counts from the day that the form has shown. */
      var from = a.before.had[card.id] === at[card.id] ? a.before : a.ev;
      var to = plan.over(card) || a.had[card.id] !== at[card.id] ? {set:{}} : newDates(card, from, a.now.date), first = ['dueDate'].concat(PHOTO).find(function(name){return to.set[name];}), has = {}, passed;
      if(!first)return rows;
      if(!mayMove(card)){
        a.others.push(card.__own);
        return rows;
      }
      Object.keys(to.set).forEach(function(name){has[name] = card[name];});
      passed = to.passed[first];
      rows.push({id:card.id, card:card, set:to.set, has:has, day:to.set[first], date:plan.dayName(to.set[first]), passed:passed,
        note:'was ' + plan.dayName(card[first]) + (passed ? ' \u00b7 ' + plan.dayName(passed) + ' has passed' : ''),
        task:{who:peopleOf(card), priority:card.priority}, photo:(to.set.mdTaken ? mark('ti-camera', 'Shoot ' + plan.dayName(to.set.mdTaken)) : '') + (to.set.mdUpload ? mark('ti-cloud-up', 'Upload ' + plan.dayName(to.set.mdUpload)) : '')});
      return rows;
    }, []), function(r){return r.day;});
  }
  function mark(icon, text){return '<span class="sop-mark"><i class="ti ' + icon + '" aria-hidden="true"></i> ' + text + '</span>';}
  /* Of cards on the boards of others. */
  function boards(who){return 'on the board' + (names(who) === memberName(who[0]) ? '' : 's') + ' of ' + names(who);}
  function onlyThey(n){return ' Only the owner or Boss can move ' + (n === 1 ? 'it.' : 'them.');}

  /* From the form of the event, as soon as its own save is on the way. */
  function moved(w, ev, now, ref, saved){
    var a = {w:w, ev:ev, now:now, ref:ref, saved:saved, off:{}, before:before};
    if(!isDay(ev.date) || !isDay(now.date) || now.date < todayStr())return;
    saved.catch(function(){
      a.refused = true; /* the form says so */
      if(ask === a)away();
    });
    show(a);
  }

  /* ---- An event that is over becomes a template ---- */
  /* "Sports Day 2026" is "Sports Day" in every year. */
  function noYear(name){return plan.tidy(String(name || '').replace(/[\s(\[\/-]*\b(19|20|25)\d\d(\s*[\/-]\s*(\d\d){1,2})?\b[)\]]*/g, ' ')) || plan.tidy(name);}
  /* The day as somebody would say it: that of its template, or full weeks when these lead to the same date. */
  function dayOf(card, ev){
    var task = planned(card, ev), n, week;
    if(task)return Number.isInteger(task.day) ? task.day : null;
    if(!isDay(card.dueDate))return null;
    n = apart(ev.date, card.dueDate);
    week = [Math.floor(n / 7) * 7, Math.ceil(n / 7) * 7].find(function(day){return plan.dueOf({day:day}, ev, '0').due === card.dueDate;}); /* '0': as if no day had passed yet */
    return Math.abs(n) > 365 ? null : week === undefined ? n : week;
  }
  /* The ready-made list a card has: that of its template, or the one with the same steps. */
  function listOf(card){
    var task = taskOf(card), checks = card.checks || {}, steps = Object.keys(checks).map(function(id){return checks[id];}).sort(function(a, b){return a.place - b.place;}).map(function(s){return s.text;});
    var same = steps.length && root.MarcomLists && MarcomLists.all().find(function(l){return l.steps.join('\n') === steps.join('\n');});
    return task && task.list || (same ? same.id : '');
  }
  function tasks(a){
    return byDay(evwsCards(a.w, a.ev.id).filter(function(card){return card.status !== 'canceled';}).map(function(card){
      var day = dayOf(card, a.ev);
      return {id:card.id, card:card, day:day, date:day === null ? 'No day' : plan.dayText(day), note:'', task:{title:plan.tidy(card.topic), who:peopleOf(card), priority:plan.rank(card), list:listOf(card)}};
    }), function(r){return r.day;});
  }
  function twin(a){
    var term = root.__sopTerms().find(function(t){return t.id === a.term;}), name = plan.plain(el('cards-name').value);
    return !!term && !!name && (term.events || []).some(function(x){return (x.tasks || []).length && plan.plain(x.name) === name;});
  }
  function keep(w, id){
    var ev = evSorted(w).find(function(x){return x.id === id;}), terms = root.__sopTerms(), name = ev && noYear(ev.name), term;
    if(!ev || !plan.may() || !editable(['sop'], 'The templates'))return;
    /* The term that has it already, else somebody has to say it. */
    term = terms.length === 1 ? terms[0] : terms.find(function(t){return (t.events || []).some(function(x){return plan.plain(x.name) === plan.plain(name);});});
    el('cards-name').value = name;
    show({w:w, ev:ev, keep:true, term:term ? term.id : '', off:{}});
  }
  /* On the page of an event that is over, for the two who look after the templates. */
  function offerHTML(w, ev, cards){
    var n = cards.filter(function(card){return card.status !== 'canceled';}).length;
    return !n || !evOver(ev) || !plan.may() ? '' : '<div class="ews-card"><div class="ews-card-h"><i class="ti ti-clipboard-check" aria-hidden="true"></i> For next time</div>'
      + '<div class="ews-desc ews-keep">The event is over. ' + (n === 1 ? 'Its card' : 'Its ' + n + ' cards') + ' can be the plan of the next one, each with its day and its people.</div>'
      + '<button type="button" class="btn btn-ghost btn-sm" onclick="MarcomCards.keep(' + escHtml(JSON.stringify(w) + ',' + JSON.stringify(ev.id)) + ')"><i class="ti ti-clipboard-check" aria-hidden="true"></i> Save as a template</button></div>';
  }

  /* ---- The dialog ---- */
  function show(a){
    ask = a;
    draw();
    if(ask)el('cards-modal').classList.add('open');
  }
  function away(){
    el('cards-modal').classList.remove('open');
    ask = null;
  }
  function rowHTML(r){
    var id = escHtml(r.id);
    return '<label class="pl-row"><span class="pl-tick"><input type="checkbox" id="cards-on-' + id + '" onchange="MarcomCards.tick(' + escHtml(JSON.stringify(r.id)) + ',this.checked)"></span>'
      + '<span class="pl-line"><span class="pl-name">' + escHtml(r.task.title || r.card.topic || 'Untitled') + '</span><span class="pl-date">' + escHtml(r.date) + '</span>'
      + '<span class="cards-marks">' + plan.marksHTML(r.task, 'No one yet') + (r.photo || '') + '</span>' + (r.note ? '<span class="pl-note' + (r.passed ? ' pl-passed' : '') + '">' + escHtml(r.note) + '</span>' : '') + '</span></label>';
  }
  function hintOf(a){
    var n = (a.others || []).length;
    if(a.keep)return !root.__sopTerms().length ? 'There is no term yet. Please add one on the Templates page first.' : twin(a) ? 'There is a template with this name in this term already. This one is added beside it.' : '';
    return n ? (n === 1 ? '1 more card is ' : n + ' more cards are ') + boards(a.others) + '.' + onlyThey(n) : '';
  }
  function draw(){
    var a = ask, list = el('cards-list'), wait, rows, n, held;
    if(!a)return;
    wait = whenHere(LISTS.concat(MEMBER_ORDER.map(function(w){return w + ' tasks';})), 'cards', '');
    if(!a.busy)a.rows = wait ? [] : a.keep ? tasks(a) : moves(a);
    rows = a.rows;
    if(!wait && !rows.length && !a.keep){
      /* Nothing to ask, or not any more. */
      n = a.others.length;
      away();
      if(n)uiToast((n === 1 ? 'Its open card is ' : 'Its ' + n + ' open cards are ') + boards(a.others) + ', so ' + (n === 1 ? 'it stays where it is.' : 'they stay where they are.') + onlyThey(n), {duration:9000});
      return;
    }
    n = rows.filter(on).length;
    el('cards-title').textContent = a.keep ? 'Save as a template' : 'Move its ' + (rows.length === 1 ? 'open card' : (rows.length ? rows.length + ' ' : '') + 'open cards') + ' too?';
    MarcomUI.setHTML(el('cards-wait'), wait);
    el('cards-body').hidden = !!wait;
    el('cards-body').inert = !!a.busy;
    MarcomUI.setHTML(el('cards-for'), plan.stripHTML(evTileColours(a.now || a.ev), (a.now || a.ev).name || 'Untitled', plan.dayName(a.now && a.before.date || a.ev.date) + (a.now ? ' to ' + plan.dayName(a.now.date) : '')));
    el('cards-fields').hidden = !a.keep;
    if(a.keep){
      MarcomUI.setHTML(el('cards-term'), '<option value="">Choose a term</option>' + root.__sopTerms().map(function(t){return '<option value="' + escHtml(t.id) + '">' + escHtml(t.name) + '</option>';}).join(''));
      el('cards-term').value = a.term;
    }else MarcomDialogs.clearDirty(el('cards-modal')); /* a tick is nothing that could be lost: "Move them" brings it back */
    if(el('cards-hint').textContent !== hintOf(a))el('cards-hint').textContent = hintOf(a);
    el('cards-all').checked = n > 0 && n === rows.length;
    el('cards-all').indeterminate = n > 0 && n < rows.length;
    el('cards-count').textContent = n + ' of ' + many(rows.length, 'card');
    held = list.contains(document.activeElement) && document.activeElement.id;
    if(MarcomUI.setHTML(list, rows.map(rowHTML).join('')) && held)(el(held) || el('cards-all')).focus({preventScroll:true});
    rows.forEach(function(r){
      var box = el('cards-on-' + r.id);
      box.checked = on(r);
      box.closest('.pl-row').classList.toggle('pl-off', !on(r));
    });
    el('cards-leave').textContent = a.keep ? 'Cancel' : a.busy ? 'Close' : 'Leave them';
    el('cards-go').disabled = !n;
    MarcomUI.setHTML(el('cards-go'), a.busy ? 'Moving...' : '<i class="ti ti-' + (a.keep ? 'check' : 'calendar-event') + '" aria-hidden="true"></i> ' + (a.keep ? 'Save ' + many(n, 'task') : 'Move ' + many(n, 'card')));
  }
  function tick(id, yes){
    if(yes)delete ask.off[id];
    else ask.off[id] = true;
    draw();
  }
  function tickAll(yes){
    ask.off = {};
    if(!yes)ask.rows.forEach(function(r){ask.off[r.id] = true;});
    draw();
  }
  function term(id){
    ask.term = id;
    draw();
  }
  function again(a){if(!a.refused)show(a);}
  function leave(){
    var a = ask;
    if(a.keep)return MarcomDialogs.requestClose('cards-modal', 'Discard your changes?', away);
    away();
    if(!a.busy)uiToast('Its open cards stay where they are.', {duration:9000, action:function(){again(a);}, actionLabel:'Move them'});
  }
  function need(id, text){
    el(id).focus();
    uiToast(text);
  }

  /* ---- The press ---- */
  /* New dates for cards that still have those they are meant to have (has), all in one go. Answers with the cards that were
     changed, each as it was and as it is now. first: what has to be right before anything is written. */
  function write(cards, first, again){
    var done;
    return db.runTransaction(function(turn){
      return first(turn).then(function(){
        return Promise.all(cards.map(function(c){return turn.get(c.ref.doc(c.id));}));
      }).then(function(docs){
        done = [];
        docs.forEach(function(doc, i){
          var c = cards[i], was = doc.exists ? doc.data() : {}; /* one that has gone has no dates either */
          if(plan.over(was) || Object.keys(c.has).some(function(name){return was[name] !== c.has[name];}))return;
          turn.update(c.ref.doc(c.id), Object.assign({}, c.set, stampEdit()));
          done.push({id:c.id, ref:c.ref, who:c.who, has:c.has, set:c.set, before:Object.assign({}, was, {__src:c.src}), after:Object.assign({}, was, {__src:c.src}, c.set)});
        });
      });
    }).then(function(){
      if(done.length && root.sheetMoveMany)sheetMoveMany(done);
      if(done.length && root.gcsMoveMany)gcsMoveMany(done);
      return done;
    }, function(e){
      /* A card that is deleted at this very moment is refused like one that may not be changed: the next look finds it gone. */
      if(again || e.code !== 'permission-denied')throw e;
      return write(cards, first, true);
    });
  }
  function stayed(n){return n === 1 ? '1 stays where it is: somebody has changed it in the meantime.' : n + ' stay where they are: somebody has changed them in the meantime.';}
  function move(a){
    var wait, remove = firebase.firestore.FieldValue.delete(), name = a.now.name || 'the event', cards = a.rows.filter(on).map(function(r){
      /* A place that was given by hand goes with the old day, as in the form of a card. */
      return {id:r.id, ref:taskRef(r.card, r.card.__own), who:r.card.__own, src:r.card.__src, has:r.has, set:Object.assign({sortOrder:remove}, r.set)};
    });
    if(a.busy || !cards.length)return;
    a.busy = true;
    draw();
    /* Without a connection the event itself is not saved yet, and nobody can say how long that takes. */
    wait = root.setTimeout(function(){uiToast('Still waiting for the connection. The cards move as soon as the event is saved.', {duration:9000});}, 8000);
    a.saved.then(function(){
      root.clearTimeout(wait);
      return write(cards, function(turn){
        return turn.get(a.ref.doc(a.ev.id)).then(function(doc){
          if(!doc.exists || doc.data().date !== a.now.date)throw {moved:true, gone:!doc.exists};
        });
      });
    }).then(function(done){
      var rest = cards.length - done.length;
      if(ask === a)away();
      if(!done.length)return uiToast('No card was moved: somebody has changed ' + (rest === 1 ? 'it' : 'them') + ' in the meantime.', {duration:9000});
      uiToast(many(done.length, 'card') + ' moved along with ' + name + (rest ? '. ' + stayed(rest) : ''), {duration:10000, undo:function(){back(done);}});
    }, function(e){
      root.clearTimeout(wait);
      a.busy = false;
      if(a.refused)return;
      if(e && e.moved){
        if(ask === a)away();
        return uiToast('Somebody has ' + (e.gone ? 'deleted this event' : 'moved this event to another day') + ' in the meantime, so its cards stay where they are.', {duration:9000});
      }
      if(ask === a)draw();
      dbSaveFailed(e, 'the new dates', ask === a ? undefined : function(){again(a);});
    });
  }
  /* Undo: only what still has the dates it got. */
  function back(done){
    write(done.map(function(c){
      var has = {}, set = {sortOrder:'sortOrder' in c.before ? c.before.sortOrder : firebase.firestore.FieldValue.delete()};
      Object.keys(c.has).forEach(function(name){has[name] = c.set[name];set[name] = c.has[name];});
      return {id:c.id, ref:c.ref, who:c.who, src:c.before.__src, has:has, set:set};
    }), function(){return Promise.resolve();}).then(function(list){
      if(list.length < done.length)uiToast(stayed(done.length - list.length), {duration:8000});
    }, function(e){dbSaveFailed(e, 'the change', function(){back(done);}, 'Try again');});
  }
  function go(){
    var a = ask, name = plan.tidy(el('cards-name').value), list = a.rows.filter(on);
    if(!a.keep)return move(a);
    if(!name)return need('cards-name', 'Please give the template a name.');
    if(!a.term)return need('cards-term', 'Please choose a term.');
    if(!list.length || !editable(['sop'], 'The templates'))return;
    away();
    root.__sopKeep(a.term, name, list.map(function(r){return Object.assign({day:r.day}, r.task);}));
  }

  root.addEventListener('marcom-answer', function(){
    if(!later)later = root.setTimeout(function(){later = 0;draw();}, 300); /* it is said before the list is kept */
  });

  root.MarcomCards = {opened:opened, moved:moved, keep:keep, offerHTML:offerHTML, tick:tick, tickAll:tickAll, term:term, typed:draw, leave:leave, go:go};
})(window);
