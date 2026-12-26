/* Step 140: what a task of a template brings along: on which day before or after the event it is due, who does it, how
   urgent it is, and a ready-made checklist. Here are the words for it and the dialog that asks for it. The templates
   themselves are kept by the Templates page (sop-script in index.html), a task there as {id, title, day, who, priority,
   list}: day counts from the event (-21 is three weeks before, 0 the day itself), who is a list of the team, and what is
   not said is not there. */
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

  /* ---- On the Templates page: one quiet line under the title ---- */
  function marksHTML(task){
    var who = peopleOf(task), marks = '';
    function mark(icon, text){marks += '<span class="sop-mark"><i class="ti ' + icon + '" aria-hidden="true"></i> ' + escHtml(text) + '</span>';}
    if(hasDay(task))mark('ti-calendar-event', dayText(task.day));
    if(who.length)mark('ti-user', who.map(memberName).join(', '));
    if(task.priority === 'high')mark('ti-arrow-up', 'High priority');
    if(task.priority === 'low')mark('ti-flag-3', 'Low priority');
    if(root.MarcomLists)marks += MarcomLists.markHTML(task.list);
    return marks && '<span class="sop-marks">' + marks + '</span>';
  }

  /* ---- The dialog. done(changed, now) gets what was changed, and everything as it stands in the dialog; when it says
     false, the dialog stays open. ---- */
  function open(title, task, done){
    var box = el('ep-modal'), n = Math.abs(task.day), weeks = n && n % 7 === 0, lists = root.MarcomLists ? MarcomLists.all() : [], who = peopleOf(task);
    asked = {task:task, done:done, lists:lists.length > 0};
    el('ep-title').textContent = title;
    el('ep-name').value = task.title || '';
    el('ep-when').value = !hasDay(task) ? '' : !n ? '0' : (weeks ? 'w' : 'd') + (task.day < 0 ? '-' : '+');
    el('ep-n').value = n ? String(weeks ? n / 7 : n) : '1';
    el('ep-people').innerHTML = MEMBER_ORDER.map(function(w){
      var on = who.indexOf(w) >= 0;
      return '<label class="evt-chip' + (on ? ' on' : '') + '" data-w="' + w + '"><input type="checkbox" value="' + w + '"' + (on ? ' checked' : '') + ' onchange="evtPeopleSync(this)">' + escHtml(memberName(w)) + '</label>';
    }).join('');
    el('ep-prio').value = rank(task);
    el('ep-list-group').hidden = !asked.lists;
    el('ep-list').innerHTML = '<option value="">None</option>' + lists.map(function(l){
      return '<option value="' + l.id + '"' + (l.id === task.list ? ' selected' : '') + '>' + escHtml(l.name) + '</option>';
    }).join('');
    asked.list = el('ep-list').value; /* one that has been deleted is not in the menu */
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
    now = {title:tidy(el('ep-name').value), day:null, priority:el('ep-prio').value,
      who:Array.from(el('ep-people').querySelectorAll('input')).filter(function(c){return c.checked;}).map(function(c){return c.value;})};
    if(!now.title)return need('ep-name', 'Please give the task a title.');
    if(pick === '0')now.day = 0;
    else if(pick){
      if(!Number.isInteger(n) || n < 1 || n > MOST[kind])return need('ep-n', 'Please write how many ' + (kind === 'w' ? 'weeks' : 'days') + ', from 1 to ' + MOST[kind] + '.');
      now.day = n * (kind === 'w' ? 7 : 1) * (pick.charAt(1) === '-' ? -1 : 1);
    }
    if(asked.lists)now.list = el('ep-list').value;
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

  root.MarcomPlan = {dayText:dayText, peopleOf:peopleOf, marksHTML:marksHTML, open:open, when:when, close:close, save:save, put:put};
})(window);
