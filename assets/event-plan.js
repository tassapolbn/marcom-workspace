/* Step 140: what a task of a template brings along: on which day before or after the event it is due, who does it, how
   urgent it is, and a ready-made checklist. Here are the words for it and the dialog that asks for it. The templates
   themselves are kept by the Templates page (sop-script in index.html), a task there as {id, title, day, who, priority,
   list}: day counts from the event (-21 is three weeks before, 0 the day itself), who is a list of the team, and what is
   not said is not there.
   Step 141: "Make the plan" turns a template into cards with real dates, all in one go. */
(function(root){
  'use strict';
  var MOST = {d:365, w:52}; /* days and weeks away from the event */
  var asked = null; /* the dialog that is open: the task as it was, and what to do with the answer */

  function el(id){return document.getElementById(id);}
  function many(n, word){return n + ' ' + word + (n === 1 ? '' : 's');}
  function hasDay(task){return Number.isInteger(task.day);}
  /* -21: 3 weeks before, 0: On the day, 10: 10 days after */
  function dayText(day){
    var n = Math.abs(day);
    return !n ? 'On the day' : (n % 7 ? many(n, 'day') : many(n / 7, 'week')) + (day < 0 ? ' before' : ' after');
  }
  /* In the order of the tabs, and without those who have left the team. */
  function has(task, w){return (task && task.who || []).indexOf(w) >= 0;}
  function peopleOf(task){return MEMBER_ORDER.filter(function(w){return has(task, w);});}
  function rank(task){return /^(high|low)$/.test(task.priority) ? task.priority : 'medium';}
  function tidy(text){return String(text || '').replace(/\s+/g, ' ').trim();}

  /* ---- On the Templates page: one quiet line under the title. nobody: what it says when no one is named ---- */
  function marksHTML(task, nobody){
    var who = peopleOf(task), marks = '';
    function mark(icon, text){marks += '<span class="sop-mark"><i class="ti ' + icon + '" aria-hidden="true"></i> ' + escHtml(text) + '</span>';}
    if(hasDay(task))mark('ti-calendar-event', dayText(task.day));
    if(who.length || nobody)mark('ti-user', who.map(memberName).join(', ') || nobody);
    if(task.priority === 'high')mark('ti-arrow-up', 'High priority');
    if(task.priority === 'low')mark('ti-flag-3', 'Low priority');
    if(root.MarcomLists)marks += MarcomLists.markHTML(task.list);
    return marks && '<span class="sop-marks">' + marks + '</span>';
  }

  /* The people as buttons to tick, as in the form. then: what else a press does. */
  function chipsHTML(who, then){
    return MEMBER_ORDER.map(function(w){
      var on = who.indexOf(w) >= 0;
      return '<label class="evt-chip' + (on ? ' on' : '') + '" data-w="' + w + '"><input type="checkbox" value="' + w + '"' + (on ? ' checked' : '') + ' onchange="evtPeopleSync(this);' + (then || '') + '">' + escHtml(memberName(w)) + '</label>';
    }).join('');
  }

  /* ---- The dialog. done(changed, now) gets what was changed, and everything as it stands in the dialog; when it says
     false, the dialog stays open. ---- */
  function open(title, task, done){
    var box = el('ep-modal'), n = Math.abs(task.day), weeks = n && n % 7 === 0, lists = root.MarcomLists ? MarcomLists.all() : [], who = peopleOf(task);
    asked = {task:task, done:done};
    el('ep-title').textContent = title;
    el('ep-name').value = task.title || '';
    el('ep-when').value = !hasDay(task) ? '' : !n ? '0' : (weeks ? 'w' : 'd') + (task.day < 0 ? '-' : '+');
    el('ep-n').value = n ? String(weeks ? n / 7 : n) : '1';
    el('ep-people').innerHTML = chipsHTML(who);
    el('ep-prio').value = rank(task);
    el('ep-list-group').hidden = !lists.length;
    el('ep-list').innerHTML = '<option value="">None</option>' + lists.map(function(l){
      return '<option value="' + l.id + '"' + (l.id === task.list ? ' selected' : '') + '>' + escHtml(l.name) + '</option>';
    }).join('');
    asked.list = el('ep-list').value; /* a list that has been deleted, or is not known yet, is not in the menu */
    when();
    box.classList.add('open');
    if(!task.title)MarcomDialogs.enter(box, el('ep-name'));
  }
  /* The number belongs to days and weeks only, and "1 weeks" is no English. */
  function when(){
    var pick = el('ep-when'), n = el('ep-n'), one = n.value.trim() === '1';
    n.hidden = pick.value.length < 2;
    Array.from(pick.options).forEach(function(o){
      var kind = o.value.charAt(0);
      if(o.value.length === 2)o.textContent = (kind === 'w' ? 'week' : 'day') + (one && !n.hidden ? '' : 's') + (o.value.charAt(1) === '-' ? ' before' : ' after') + ' the event';
    });
    el('ep-hint').textContent = n.hidden ? '' : 'On a weekend or a closed day it moves to the working day ' + (pick.value.charAt(1) === '-' ? 'before' : 'after') + '.';
  }
  function shut(){el('ep-modal').classList.remove('open');}
  function close(){MarcomDialogs.requestClose('ep-modal', 'Discard your changes?', shut);}
  function need(id, text){
    el(id).focus();
    uiToast(text);
  }
  function save(){
    var pick = el('ep-when').value, kind = pick.charAt(0), n = Number(el('ep-n').value), was = asked.task, changed = {}, now;
    now = {title:tidy(el('ep-name').value), day:null, priority:el('ep-prio').value, list:el('ep-list').value,
      who:Array.from(el('ep-people').querySelectorAll('input')).filter(function(c){return c.checked;}).map(function(c){return c.value;})};
    if(!now.title)return need('ep-name', 'Please give the task a title.');
    if(pick === '0')now.day = 0;
    else if(pick){
      if(!Number.isInteger(n) || n < 1 || n > MOST[kind])return need('ep-n', 'Please write how many ' + (kind === 'w' ? 'weeks' : 'days') + ', from 1 to ' + MOST[kind] + '.');
      now.day = n * (kind === 'w' ? 7 : 1) * (pick.charAt(1) === '-' ? -1 : 1);
    }
    Object.keys(now).forEach(function(name){
      var before = {title:tidy(was.title), day:hasDay(was) ? was.day : null, priority:rank(was), who:peopleOf(was), list:asked.list}[name];
      if(String(before) !== String(now[name]))changed[name] = now[name];
    });
    if(!Object.keys(changed).length || asked.done(changed, now) !== false)shut();
  }
  /* What is said goes on the task; what is not said any more leaves it. was: the task as it stood in the dialog when that
     was opened. Only those people are changed whose box was pressed: somebody else may have named another one since. */
  function put(task, said, was){
    Object.keys(said).forEach(function(name){
      var value = said[name];
      if(name === 'who')value = MEMBER_ORDER.filter(function(w){
        var on = has(said, w);
        return on === has(was, w) ? has(task, w) : on;
      });
      if(value === null || value === '' || name === 'priority' && value === 'medium' || Array.isArray(value) && !value.length)delete task[name];
      else task[name] = value;
    });
    return task;
  }

  /* ---- "Make the plan" (step 141). On the page of an event the template is chosen, on the Templates page the event. Every
     task stands there with its day and its people, to be changed or left out. ----
     plan: w (whose tab it is; tasks that name nobody are theirs), by ('event' or 'tpl': which of the two is given), event and
     tpl (their ids), run (no other plan has it: a card of the same task that was made again is another card), said (what was
     changed by hand, by the id of the task: on, due, who), order, shown (what stands there now, and so is what a press
     saves), busy (being saved). */
  var plan = null, LISTS = ['sop', 'ready-made lists', 'closed days', 'events', 'dew events', 'o events', 'junior events', 'shared'], later = 0;

  function may(){return ['boss', 'junior'].indexOf(myBoardKey()) >= 0;}
  function plain(text){return tidy(text).toLowerCase();}
  function dayName(day){return new Date(day + 'T12:00:00').toLocaleDateString('en-GB', {weekday:'short'}) + ' ' + fmtNear(day);}
  /* All templates that have tasks, each with the name of its term. */
  function templates(){
    return root.__sopTerms().reduce(function(all, term){
      return all.concat((term.events || []).filter(function(x){return (x.tasks || []).length;}).map(function(x){return Object.assign({term:term.name}, x);}));
    }, []);
  }
  function byId(list, id){return list.find(function(x){return x.id === id;});}
  function eventNow(){return byId(evSorted(plan.w), plan.event);}
  function templateNow(){return byId(templates(), plan.tpl);}
  /* How well two names fit: the same, or how long the one is that is a part of the other: "Sports Day" and "Sports Day 2027". */
  function fit(a, b){
    a = ' ' + plain(a) + ' ';
    b = ' ' + plain(b) + ' ';
    return a === b ? Infinity : a.indexOf(b) >= 0 || b.indexOf(a) >= 0 ? Math.min(a.length, b.length) : 0;
  }
  function fitting(name, all){
    var best = 0, found = null;
    all.forEach(function(x){
      var n = fit(name, x.name);
      if(n > best){best = n;found = x;}
    });
    return found ? found.id : '';
  }
  /* The title of a card without the name of its event in front, as the cards of a plan have it. */
  function bare(card, names){
    var title = String(card.topic || card.title || ''), whole = tidy(title), front = names.map(function(name){return plain(name) + ': ';}).find(function(x){return plain(whole).indexOf(x) === 0;});
    return front ? whole.slice(front.length) : title;
  }

  /* When a task is due. On a day on which the school is closed it moves away from the event's own day: to the working day
     before, and for what comes after the event to the working day after. moved: from this day. A day that has passed becomes
     the next working day, or today when that would not be before the event any more. passed: that day. free: it may be on a
     closed day. today: as it was on that day (step 142). */
  function dueOf(task, ev, today){
    var way = task.day < 0 ? -1 : 1, now = today || todayStr(), day, due, next;
    if(!ev || evDays(ev) === null || !hasDay(task))return {due:''};
    day = MarcomDays.add(ev.date, task.day);
    due = task.day && !task.free ? MarcomDays.move(day, way) : day;
    if(due < now){
      next = MarcomDays.move(MarcomDays.add(now, 1), 1);
      due = ev.date >= now && next >= ev.date ? now : next;
    }
    return {due:due, passed:day < now ? day : '', moved:due !== day ? day : ''};
  }
  /* Whether a card belongs to this event, or to this template when no event is picked. Without an event picked for it a card
     goes by the name it carries, that of the event or of a template that fits it; then only an open one counts, the others may
     be from last year. */
  function ours(ev, tpl){
    var known = evKnown(), names = (!ev ? [tpl] : fit(ev.name, tpl.name) ? [ev, tpl] : [ev]).map(function(x){return plain(x.name);}).filter(Boolean);
    return function(t){
      if(known.has(t.eventId))return !!ev && t.eventId === ev.id;
      return names.indexOf(plain(MarcomEventBoard.labelOf(t))) >= 0 && !over(t);
    };
  }
  function allCards(){
    return MEMBER_ORDER.reduce(function(all, w){
      return all.concat((ownTasksOf(w) || []).map(function(t){return Object.assign({}, t, {owner:w});}));
    }, eventTasks || []);
  }
  /* The card of a task that is there already: from this plan, or made by hand under the same title, each for one task only. */
  function thereOf(ev, tpl){
    var names = [ev, tpl].map(function(x){return x ? x.name : '';}), cards = allCards().filter(ours(ev, tpl));
    return function(task){
      var title = plain(task.title), at = cards.findIndex(function(t){return t.planTask === task.id;});
      if(at < 0)at = cards.findIndex(function(t){return !t.planTask && plain(bare(t, names)) === title;});
      return at < 0 ? null : cards.splice(at, 1)[0];
    };
  }
  function over(card){return card.status === 'done' || card.status === 'canceled';}
  /* Every task as it would become a card now. */
  function rowsNow(ev, tpl){
    var there = tpl && thereOf(ev, tpl), rows, past = !!ev && evOver(ev);
    rows = (tpl ? tpl.tasks : []).map(function(task){
      var said = plan.said[task.id] || {}, who = peopleOf(task), card = there(task), row = dueOf(task, ev);
      if(card)return {id:task.id, card:card, due:card.dueDate || '', who:taskAssignees(card), task:{title:bare(card, [ev, tpl].map(function(x){return x && x.name;})), priority:card.priority}};
      if('due' in said)row = {due:said.due, hand:true};
      return Object.assign(row, {id:task.id, task:task, on:'on' in said ? said.on : !past || task.day > 0, who:said.who || (who.length ? who : [plan.w])});
    });
    /* By their days, those without one at the end. Once they stand there, none of them changes its place. */
    if(!plan.order)plan.order = rows.slice().sort(function(a, b){return (a.due || '9') < (b.due || '9') ? -1 : (a.due || '9') > (b.due || '9') ? 1 : 0;}).map(function(r){return r.id;});
    function place(r){return (plan.order.indexOf(r.id) + 1) || Infinity;}
    return rows.sort(function(a, b){return place(a) - place(b) || 0;});
  }

  function make(w, event, tpl){
    if(!may())return;
    plan = {w:w, by:event ? 'event' : 'tpl', event:event || '', tpl:tpl || '', run:Math.random().toString(36).slice(2), said:{}, fresh:true};
    show();
  }
  function show(){
    el('plan-list').innerHTML = '';
    draw();
    el('plan-modal').classList.add('open');
  }
  function optionsHTML(){
    var html, name = '', evs, first = plan.by === 'event' ? 'Choose a template' : 'No event yet';
    function group(label, all, text){
      return all.length ? '<optgroup label="' + escHtml(label) + '">' + all.map(function(x){return '<option value="' + escHtml(x.id) + '">' + escHtml(x.name || 'Untitled') + text(x) + '</option>';}).join('') + '</optgroup>' : '';
    }
    function date(ev){return ev.date ? ' \u00b7 ' + fmtDate(ev.date) : '';}
    html = '<option value="">' + first + '</option>';
    if(plan.by === 'event')return html + templates().map(function(x){return x.term;}).filter(function(term, i, all){return all.indexOf(term) === i;}).map(function(term){
      return group(term, templates().filter(function(x){return x.term === term;}), function(x){return ' \u00b7 ' + many(x.tasks.length, 'task');});
    }).join('');
    evs = evSorted(plan.w);
    return html + group('Coming events', evs.filter(function(ev){return !evOver(ev);}), date) + group('Past events', evs.filter(evOver).reverse(), date);
  }
  function hintOf(ev, tpl, rows){
    /* A date that was set by hand is there already; before an event is chosen that says nothing about which tasks get theirs from it. */
    var open = rows.filter(function(r){return !r.card;}), none = open.filter(function(r){return !hasDay(r.task) && !(ev && r.due);}).length;
    if(plan.event && !ev)return 'This event is not there any more.' + (plan.by === 'tpl' ? ' Please choose another one.' : '');
    if(!tpl)return plan.by === 'tpl' ? 'This template is not there any more.' : templates().length ? 'Choose a template, and its tasks stand here with their dates.' : 'No template has any tasks yet. They are added on the Templates page.';
    if(!open.length)return 'All of these cards are there already.';
    if(!ev)return (none === open.length ? 'Without an event' : 'Choose the event, and every ' + (none ? 'task that has a day' : 'card') + ' gets its date. Without one') + ' the cards go to the Event Board as they stand here.';
    if(evDays(ev) === null)return 'This event has no date yet, so the plan cannot say when its cards are due.';
    if(evOver(ev))return 'This event is over, so at first only what comes after it is ticked.';
    return !none ? '' : (none === open.length ? 'The template does not say yet when its tasks are due.' : many(none, 'task') + (none === 1 ? ' does' : ' do') + ' not say yet when ' + (none === 1 ? 'it is' : 'they are') + ' due.')
      + ' Press a task to give it a date here, or say it once in the template, for every year.';
  }
  function lineHTML(r, ev){
    var note = r.card ? 'Already there: ' + (SC[r.card.status] || SC.pending).l : r.passed ? dayName(r.passed) + ' has passed' : r.moved ? 'moved from ' + dayName(r.moved) : '';
    return '<span class="pl-name">' + escHtml(r.task.title || '') + '</span><span class="pl-date">' + (r.due ? dayName(r.due) : r.card || !ev ? 'No date' : 'Set a date') + '</span>' + (r.card ? '' : '<i class="ti ti-chevron-down pl-caret" aria-hidden="true"></i>')
      + marksHTML(Object.assign({}, r.task, {who:r.who}), 'No one yet') + (note ? '<span class="pl-note' + (r.passed ? ' pl-passed' : '') + '">' + escHtml(note) + '</span>' : '');
  }
  function rowHTML(r){
    var id = escHtml(r.id), call = 'MarcomPlan.', task = '(' + escHtml(JSON.stringify(r.id));
    if(r.card)return '<div class="pl-row pl-there" data-row="' + escHtml(rowName(r)) + '"><span class="pl-tick"><i class="ti ti-check" aria-hidden="true"></i></span><div class="pl-line"></div></div>';
    return '<div class="pl-row" data-row="' + escHtml(rowName(r)) + '"><label class="pl-tick"><input type="checkbox" id="pl-on-' + id + '" onchange="' + call + 'tick' + task + ',this.checked)"></label>'
      + '<button type="button" class="pl-line" id="pl-line-' + id + '" aria-expanded="false" onclick="' + call + 'unfold' + task + ')"></button>'
      + '<div class="pl-more"><div class="form-group"><label class="form-label" for="pl-due-' + id + '">Due</label><input type="date" class="form-input" id="pl-due-' + id + '" onchange="' + call + 'setDue' + task + ',this.value)"></div>'
      + '<div class="form-group" role="group" aria-label="Who does it"><div class="form-label">Who does it</div><div class="evt-people">' + chipsHTML(r.who, call + 'setWho' + task + ',this.value,this.checked)') + '</div></div></div></div>';
  }
  /* What somebody writes or ticks stays under the hand: a row stays the same one while others come and go, and only the
     words beside its fields are drawn again. */
  function draw(){
    var wait, ev, tpl, rows, list = el('plan-list'), can, on, tile, lost;
    if(!plan)return;
    wait = whenHere(LISTS.concat(MEMBER_ORDER.map(function(w){return w + ' tasks';})), 'plan', '');
    MarcomUI.setHTML(el('plan-wait'), wait);
    el('plan-body').hidden = !!wait;
    el('plan-body').inert = !!plan.busy; /* what is changed now would not be saved any more */
    if(wait)return button(0);
    if(plan.fresh){
      /* The other half, as well as it can be guessed: a template by the name of the event, or the next event by the name of the template. */
      plan.fresh = false;
      if(plan.by === 'event')plan.tpl = fitting((eventNow() || {}).name, templates());
      else plan.event = fitting((templateNow() || {}).name, evSorted(plan.w).filter(function(x){return !evOver(x);}));
    }
    ev = eventNow();
    tpl = templateNow();
    rows = plan.event && !ev ? [] : rowsNow(ev, tpl);
    tile = evTileColours(plan.by === 'event' && ev || {});
    MarcomUI.setHTML(el('plan-for'), plan.by === 'event' ? ev ? stripHTML(tile, ev.name || 'Untitled', evDays(ev) === null ? 'No date' : dayName(ev.date) + ' \u00b7 ' + evShort(evDays(ev))) : ''
      : tpl ? stripHTML(tile, tpl.name, tpl.term) : '');
    el('plan-pick-name').textContent = plan.by === 'event' ? 'Template' : 'Event';
    MarcomUI.setHTML(el('plan-pick'), optionsHTML());
    el('plan-pick').value = plan.by === 'event' ? tpl ? tpl.id : '' : plan.event; /* nothing is chosen when that event has gone */
    MarcomUI.setHTML(el('plan-hint'), hintOf(ev, tpl, rows)); /* read out only when it is another one */
    can = rows.filter(function(r){return !r.card;});
    on = can.filter(function(r){return r.on;}).length;
    el('plan-days').hidden = !ev || evDays(ev) === null || !can.some(function(r){return !hasDay(r.task) && !r.due;});
    el('plan-every').hidden = !can.length;
    el('plan-all').checked = on > 0 && on === can.length;
    el('plan-all').indeterminate = on > 0 && on < can.length;
    el('plan-count').textContent = on + ' of ' + many(can.length, 'task') + (can.length < rows.length ? ', ' + (rows.length - can.length) + ' already there' : '');
    lost = list.contains(document.activeElement);
    Array.from(list.children).forEach(function(row){
      if(!rows.some(function(r){return rowName(r) === row.dataset.row;}))row.remove();
    });
    if(lost && !list.contains(document.activeElement))el('plan-pick').focus({preventScroll:true});
    rows.forEach(function(r, i){
      var row = Array.from(list.children).find(function(x){return x.dataset.row === rowName(r);}), box, due;
      if(!row){
        row = document.createElement('div');
        row.innerHTML = rowHTML(r);
        row = row.firstElementChild;
      }
      if(list.children[i] !== row)list.insertBefore(row, list.children[i] || null);
      MarcomUI.setHTML(row.querySelector('.pl-line'), lineHTML(r, ev));
      if(r.card)return;
      due = el('pl-due-' + r.id);
      row.classList.toggle('pl-off', !r.on);
      box = el('pl-on-' + r.id);
      box.checked = r.on;
      box.setAttribute('aria-label', 'Add ' + r.task.title);
      if(due !== document.activeElement || due.value === due.was)due.value = due.was = r.due; /* what somebody is just writing stays */
      row.querySelectorAll('.evt-chip').forEach(function(chip){
        var has = r.who.indexOf(chip.dataset.w) >= 0;
        chip.classList.toggle('on', has);
        chip.querySelector('input').checked = has;
      });
    });
    plan.shown = {ev:ev, events:ev && eventRefById(ev.id), tpl:tpl, rows:rows, cards:can.filter(function(r){return r.on;}).map(function(r){return cardOf(r, ev, tpl);})};
    button(on);
  }
  function rowName(r){return (r.card ? 'there ' : '') + r.id;}
  function stripHTML(tile, name, text){
    return '<div class="pl-for" style="--ev:' + tile.fill + ';color:' + tile.text + '"><b>' + escHtml(name) + '</b><span>' + escHtml(text || '') + '</span></div>';
  }
  function button(n){
    el('plan-add').disabled = !n && !plan.busy;
    MarcomUI.setHTML(el('plan-add'), plan.busy ? 'Adding...' : '<i class="ti ti-plus" aria-hidden="true"></i> ' + (n ? 'Add ' + many(n, 'card') : 'Add the cards'));
  }

  function pick(id){
    var before = plan.event, tasks = (templateNow() || {tasks:[]}).tasks;
    plan[plan.by === 'event' ? 'tpl' : 'event'] = id;
    /* A day that was set by hand was meant for the other event. Set before there was one, it stays on a task that gets no day
       from the event. */
    if(plan.by === 'tpl')Object.keys(plan.said).forEach(function(task){
      if(before || hasDay(byId(tasks, task) || {}))delete plan.said[task].due;
    });
    plan.order = null;
    draw();
  }
  function say(id, name, value){
    (plan.said[id] = plan.said[id] || {})[name] = value;
    draw();
  }
  function tick(id, on){say(id, 'on', on);}
  function tickAll(on){
    plan.shown.rows.forEach(function(r){if(!r.card)(plan.said[r.id] = plan.said[r.id] || {}).on = on;});
    draw();
  }
  function setDue(id, day){say(id, 'due', day);}
  function setWho(id, w, on){
    var who = byId(plan.shown.rows, id).who;
    say(id, 'who', MEMBER_ORDER.filter(function(x){return x === w ? on : who.indexOf(x) >= 0;}));
  }
  function unfold(id){
    var line = el('pl-line-' + id), open = line.getAttribute('aria-expanded') !== 'true';
    line.setAttribute('aria-expanded', String(open));
    if(root.MarcomMotion)MarcomMotion.toggle(line.parentNode, 'pl-open', open, {reveal:'.pl-more'});
    else line.parentNode.classList.toggle('pl-open', open);
  }

  function away(){
    el('plan-modal').classList.remove('open');
    plan = null;
  }
  /* What was only chosen or looked at needs no question. stay: when it stays open after all. */
  function leave(then, stay){
    function go(){
      away();
      if(then)then();
    }
    if(plan.busy || !Object.keys(plan.said).some(function(id){return Object.keys(plan.said[id]).length;}))return go();
    MarcomDialogs.markDirty(el('plan-modal')); /* also when it came back with everything in it */
    MarcomDialogs.requestClose('plan-modal', 'Discard your changes?', go, stay);
  }
  function toTemplate(){
    var id = plan.tpl;
    leave(function(){root.__sopShow(id);});
  }

  /* What the form would put on it, with the id it has in every plan of this event. A shared card for one or for several people:
     that is how the cards of a template have always been. planDue: the date that the plan has given it, and planDay: how far
     from the event that is meant to be. As long as it is due then, it moves along by its plan (event-cards.js). */
  function cardOf(r, ev, tpl){
    var name = tidy((ev || tpl).name), steps = r.task.list && root.MarcomChecks ? MarcomChecks.ofList(r.task.list) : {}, data;
    data = {topic:(name && name + ': ') + tidy(r.task.title), description:'', dueDate:r.due, status:'pending', category:'', priority:rank(r.task), assignedBy:'', assignedDate:todayStr(),
      attachment:'', notes:'', done:false, links:[], eventId:ev ? ev.id : '', eventName:ev ? ev.name || '' : '', eventLabel:name, assignees:r.who, planTask:r.id, planRun:plan.run};
    if(r.due && !r.hand)Object.assign(data, {planDay:r.task.day, planDue:r.due});
    if(Object.keys(steps).length)data.checks = steps;
    return {id:('p_' + (ev ? ev.id : '0') + '_' + r.id).replace(/[^\w-]/g, ''), data:data};
  }
  /* The place of a card of a plan: an id of its own, so that a second press, or the other one of the two at the same moment,
     finds it there (null) and makes no double. When that one was given to another event since, or was the work of last time in
     a plan without an event, the next one; so too when it went to the board of one person, where it has another id (firstId: the
     one from its plan, to which its rows in the Google Sheet still answer). */
  function place(turn, ref, id, mine, n){
    var doc = ref.doc(id + (n > 1 ? '_' + n : ''));
    if(allCards().some(function(t){return t.firstId === doc.id;}))return place(turn, ref, id, mine, n + 1);
    return turn.get(doc).then(function(was){
      return !was.exists ? doc : mine(was.data()) ? null : place(turn, ref, id, mine, n + 1);
    });
  }
  /* The cards in words, to see whether they are still the same. Their steps get a new name each time they are written down. */
  function words(cards){
    return JSON.stringify(cards, function(name, x){return name === 'checks' ? Object.keys(x).map(function(id){return x[id].text;}) : x;});
  }
  /* All of them or none: what stands in the dialog, as long as the event is where it was. */
  function add(){
    var p = plan, ref = eventTasksRef || db.collection('event_tasks'), before, ev, cards, mine, made, day;
    if(!p || p.busy)return;
    before = words(p.shown.cards);
    draw(); /* with what has come in a moment ago */
    cards = p.shown.cards;
    if(words(cards) !== before)return uiToast('Something in this plan has changed a moment ago. Please look at it once more.', {duration:9000});
    if(!cards.length)return;
    ev = p.shown.ev;
    day = todayStr();
    mine = ours(ev, p.shown.tpl);
    cards.forEach(function(c){newCard(c.data, p.w, true);});
    p.busy = true;
    draw();
    function again(e){
      function back(){
        plan = p;
        show();
      }
      if(plan)leave(back, function(){refused(e);}); /* when the other plan stays, this one can still be had */
      else back();
    }
    function refused(e){
      var action = plan === p ? undefined : function(){again(e);};
      if(!e || !e.moved && !e.night)return dbSaveFailed(e, 'the plan', action);
      uiToast(e.night ? 'A new day has begun, so no card was added yet. Please look at the dates once more.' : e.gone ? 'Somebody has deleted this event in the meantime, so no card was added.' : 'Somebody has just moved this event to another day, so no card was added yet. Please look at the dates again.',
        {duration:9000, action:e.gone && p.by === 'event' ? undefined : action, actionLabel:'Open again'});
    }
    db.runTransaction(function(turn){
      return (ev ? turn.get(p.shown.events.doc(ev.id)) : Promise.resolve()).then(function(doc){
        if(doc && (!doc.exists || (doc.data().date || '') !== (ev.date || '')))throw {gone:!doc.exists, moved:true};
        return Promise.all(cards.map(function(c){return place(turn, ref, c.id, mine, 1);}));
      }).then(function(docs){
        if(todayStr() !== day)throw {night:true}; /* the dates count from today */
        made = [];
        docs.forEach(function(doc, i){
          if(!doc)return;
          turn.set(doc, cards[i].data);
          made.push({id:doc.id, data:cards[i].data});
        });
      });
    }).then(function(){
      p.busy = false;
      if(plan === p)away();
      added(p, ev, ref, made, cards.length - made.length);
    }, function(e){
      p.busy = false;
      if(plan === p)draw();
      refused(e);
    });
  }
  /* A card in one order of its fields, without what the app itself writes on it: its Google Sheet rows, who has seen it. */
  function content(x){
    if(!x || typeof x !== 'object' || Array.isArray(x))return x;
    return Object.keys(x).sort().filter(function(name){return !/^(createdAt|lastEdited|sheetRow|newFor)/.test(name);}).map(function(name){return [name, content(x[name])];});
  }
  function added(p, ev, ref, made, rest){
    var sent = made.length && root.sheetSyncMany ? sheetSyncMany(made.map(function(c){return {who:p.w, id:c.id, task:Object.assign({__src:'event'}, c.data), ref:ref};})) : Promise.resolve([]);
    /* Only what is still as it was made: a card on which somebody has worked since stays. */
    function undo(){
      var gone, stay;
      db.runTransaction(function(turn){
        return Promise.all(made.map(function(c){return turn.get(ref.doc(c.id));})).then(function(docs){
          gone = [];
          stay = 0;
          made.forEach(function(c, i){
            if(!docs[i].exists)return;
            if(JSON.stringify(content(docs[i].data())) !== JSON.stringify(content(c.data)))return stay++;
            turn.delete(ref.doc(c.id));
            gone.push(c.id);
          });
        });
      }).then(function(){
        if(gone.length && root.sheetCancelMany)sheetCancelMany(sent, gone);
        if(stay)uiToast(many(stay, 'card') + (stay === 1 ? ' stays' : ' stay') + ': somebody has worked on ' + (stay === 1 ? 'it' : 'them') + ' in the meantime.', {duration:8000});
      }, function(e){dbSaveFailed(e, 'the change', undo, 'Try again');});
    }
    if(!made.length)return uiToast('All of these cards are there already.');
    uiToast(many(made.length, 'card') + ' added to ' + (ev ? ev.name || 'the event' : 'the Event Board') + (rest ? '. ' + rest + (rest === 1 ? ' was' : ' were') + ' there already.' : ''), {duration:10000, undo:undo});
    if(ev)runUp(p.w, ev.id, made[0].id, 20);
  }
  /* Their run-up is shown once they are on the page: then the bars grow out of today's line. */
  function runUp(w, event, card, tries){
    if(!tries || eventTasks.some(function(t){return t.id === card;}))evwsPlanned(w, event);
    else root.setTimeout(function(){runUp(w, event, card, tries - 1);}, 50);
  }

  root.addEventListener('marcom-answer', function(){
    if(!later)later = root.setTimeout(function(){later = 0;draw();}, 300); /* it is said before the list is kept */
  });

  root.MarcomPlan = {dayText:dayText, peopleOf:peopleOf, marksHTML:marksHTML, open:open, when:when, close:close, save:save, put:put,
    may:may, make:make, pick:pick, tick:tick, tickAll:tickAll, setDue:setDue, setWho:setWho, unfold:unfold, leave:leave, toTemplate:toTemplate, add:add, bare:bare,
    /* for the cards of an event that are there already (event-cards.js) */
    many:many, tidy:tidy, plain:plain, rank:rank, over:over, dayName:dayName, dueOf:dueOf, templates:templates, stripHTML:stripHTML};
})(window);
