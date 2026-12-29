/* Step 145: the weekly report, for Boss: what was finished in a week, what comes next and what is stuck, out of the boards as
   they are now. A line can be put into other words or left out. Then the report is copied, for an e-mail or for a Google
   Sheet; the app itself sends nothing. */
(function(root){
  'use strict';
  var SAVED = 'mc_report', KINDS = ['done', 'next', 'stuck'];
  var how = {by:'person', lang:'en', head:true}; /* the last choice, kept on this device */
  var chosen = '';         /* the week that is shown, by its Monday: at midnight it stays the same one */
  var own = {}, out = {};  /* the words typed for a line, and the lines left out: until the page is loaded again */
  var shown;               /* what is on the screen, and so what is copied: {week, lines, more: how many were left out} */
  var writing = null;      /* the line whose words are being changed, and its place: {line, box} */
  var timer;

  function el(id){return document.getElementById(id);}
  function tidy(text){return String(text || '').replace(/\s+/g, ' ').trim();}
  function thai(){return how.lang === 'th';}

  /* ---- Its words, in both languages ---- */
  var WORDS = {
    en:{title:'Marcom weekly report, ', done:'Finished', next:'Next', stuck:'Stuck', counts:['finished', 'next', 'stuck'], to:' to ', and:' and ', withOthers:'with ',
      rest:'Everything else', nobody:'Nobody yet', director:'the Director', due:'due ', was:'was due ', late:'late, was due ', going:'in progress', hold:'on hold',
      yes:'waiting for approval by', wait:'waiting for', brief:'waiting for the brief', waiting:'waiting', since:' since ',
      columns:['Week', 'Person', 'Event', 'Task', 'Status', 'Due', 'Finished', 'Note']},
    th:{title:'สรุปงานประจำสัปดาห์ของทีม Marcom ระหว่างวันที่ ', done:'เสร็จแล้ว', next:'งานถัดไป', stuck:'ติดขัด', to:' ถึง ', and:' และ ', withOthers:'ร่วมกับ ',
      rest:'งานอื่น ๆ', nobody:'ยังไม่มีผู้รับผิดชอบ', director:'ท่านผู้อำนวยการ', due:'กำหนดส่ง ', was:'เลยกำหนดส่ง ', late:'เลยกำหนดส่ง ', going:'กำลังดำเนินการ', hold:'พักงานไว้ชั่วคราว',
      yes:'รอการอนุมัติจาก', wait:'รอ', brief:'รอบรีฟ', waiting:'อยู่ระหว่างรอ', since:' ตั้งแต่ ',
      columns:['สัปดาห์', 'ผู้รับผิดชอบ', 'กิจกรรม', 'งาน', 'สถานะ', 'กำหนดส่ง', 'วันที่เสร็จ', 'หมายเหตุ']}
  };
  function say(word){return WORDS[how.lang][word];}
  function people(list){
    var names = list.map(memberName), last = names.pop();
    return names.length ? names.join(', ') + say('and') + last : last;
  }
  function dateOf(day){return new Date(day + 'T00:00:00');}
  function monthTh(date, length){return date.toLocaleDateString('th-TH', {month:length});}
  /* 'Fri 8 Jan'; the year only when it is far away. */
  function near(day){
    var date = dateOf(day);
    return !thai() ? DAYS[date.getDay()].slice(0, 3) + ' ' + fmtNear(day)
      : date.getDate() + ' ' + monthTh(date, 'short') + (Math.abs(daysUntil(day)) > 180 ? ' ' + (date.getFullYear() + 543) : '');
  }
  /* '28 December 2026 to 1 January 2027': what both have in common is said once. */
  function span(from, to){
    var a = dateOf(from), b = dateOf(to), year = a.getFullYear() !== b.getFullYear(), month = year || a.getMonth() !== b.getMonth();
    function words(date, withMonth, withYear){
      return date.getDate() + (withMonth ? ' ' + (thai() ? monthTh(date, 'long') : MONTHS[date.getMonth()]) : '') + (withYear ? ' ' + (date.getFullYear() + (thai() ? 543 : 0)) : '');
    }
    return words(a, month, year) + say('to') + words(b, true, true);
  }

  /* ---- What belongs into it ---- */
  /* The Monday of this week, or of the one before (ago: 1). */
  function monday(ago){
    var today = todayStr();
    return MarcomDays.add(today, -((dateOf(today).getDay() + 6) % 7) - 7 * ago);
  }
  /* From Monday to Sunday. What comes next goes up to the Sunday after that. */
  function weekOf(from){return {from:from, to:MarcomDays.add(from, 6), next:MarcomDays.add(from, 13)};}
  function isLate(card){return !!card.dueDate && card.dueDate < todayStr();}
  /* 'done', 'next', 'stuck', or '' when the week has nothing to say about this card. Finished counts in that week; the rest is
     as it stands today. */
  function kindOf(card, week){
    var status = card.status, day = doneDay(card);
    if(status === 'done')return day >= week.from && day <= week.to ? 'done' : '';
    if(status === 'canceled')return '';
    if(status === 'waiting' || status === 'on-hold' || isLate(card))return 'stuck';
    return status === 'in-progress' || card.dueDate && card.dueDate <= week.next ? 'next' : '';
  }
  /* The event that it is linked to, or else the one with the name that its label says: when several have that name, nobody
     knows which of them is meant. */
  function eventOf(card, events){
    var label = tidy(MarcomEventBoard.labelOf(card)), low = label.toLowerCase(), named = low ? events.filter(function(e){return tidy(e.name).toLowerCase() === low;}) : [];
    var event = events.find(function(e){return card.eventId && e.id === card.eventId;}) || named.length === 1 && named[0];
    return event ? {key:event.id, name:tidy(event.name) || label, date:event.date || ''} : {key:low, name:label, date:''};
  }
  /* A card stays the same one on whichever list it goes, so what was changed here goes with it (carryCard). It is another one when
     its plan is made again, or when it is a copy (evtMigCopy): that one answers to where and when it was copied, for its first id
     goes once it has a row of its own in the Google Sheet. */
  function markOf(card){
    var copy = card.migratedFrom || card.copyOf;
    return [copy ? 'copy of ' + copy + ' ' + (card.migratedAt || {}).seconds : card.firstId || card.id, card.planRun].join(' ');
  }
  /* Every card once. A shared one stands under its first person. */
  function linesOf(week){
    var events = teamEvents(), all = [];
    MarcomWait.each('', function(card, on, names){
      var kind = kindOf(card, week);
      if(kind)all.push({id:markOf(card), card:card, kind:kind, on:names[0] || '', names:names, event:eventOf(card, events)});
    });
    /* As it was finished, as it is due, and what has stood still for the longest time first. */
    function when(card){return doneDay(card) || card.status === 'waiting' && card.waitSince || card.dueDate || '9999';}
    return all.sort(function(a, b){return when(a.card) < when(b.card) ? -1 : when(a.card) > when(b.card) ? 1 : 0;});
  }
  /* In the order of the team, or of the dates of the events. What has no person or no event comes last. */
  function groupsOf(lines){
    var byEvent = how.by === 'event', groups = [];
    lines.forEach(function(line){
      var key = byEvent ? line.event.key : line.on, group = groups.find(function(g){return g.key === key;}), at = MEMBER_ORDER.indexOf(key);
      if(!group)groups.push(group = byEvent ? {key:key, name:line.event.name || say('rest'), date:line.event.date, at:!key ? '~' : line.event.date || '9999'}
        : {key:key, name:key ? memberName(key) : say('nobody'), date:'', at:!key ? '~' : at < 0 ? '9' : String(at)});
      (group[line.kind] = group[line.kind] || []).push(line);
    });
    return groups.sort(function(a, b){return a.at < b.at ? -1 : a.at > b.at ? 1 : a.name.localeCompare(b.name);});
  }

  /* ---- A line ---- */
  function titleOf(card){return tidy(card.topic || card.title) || 'Task';}
  function waitOf(card){
    var asked = MarcomApproval.isOpen(card), name = card.waitWho === 'director' ? say('director') : card.waitWho ? memberName(card.waitWho) : tidy(card.waitFor);
    var days = card.waitSince ? MarcomDays.between(card.waitSince, todayStr()) : 0;
    /* In Thai a name in Latin letters needs a space before it, one in Thai letters has none. */
    return (name ? say(asked ? 'yes' : 'wait') + (thai() && /^[\u0e00-\u0e7f]/.test(name) ? '' : ' ') + name : say(card.dzStatus === 'Waiting for Brief' ? 'brief' : 'waiting'))
      + (days ? thai() ? ' ' + days + ' วันทำการ' : ', ' + days + (days === 1 ? ' working day' : ' working days') : card.waitSince ? say('since') + near(card.waitSince) : '');
  }
  /* What is wrong with it, or when it is due. */
  function noteOf(line){
    var card = line.card, all = [];
    if(line.kind === 'next')return card.dueDate ? say('due') + near(card.dueDate) : say('going');
    if(line.kind === 'done')return '';
    if(card.status === 'waiting')all.push(waitOf(card));
    if(card.status === 'on-hold')all.push(say('hold'));
    if(isLate(card))all.push(say(all.length ? 'was' : 'late') + near(card.dueDate));
    return all.join(', ');
  }
  /* The words of the app. The event is said under the name of a person, unless the title says it. */
  function wordsOf(line){
    var title = titleOf(line.card), event = how.by === 'person' && title.toLowerCase().indexOf(line.event.name.toLowerCase()) < 0 && line.event.name;
    var more = [event, noteOf(line)].filter(Boolean).join(', ');
    return title + (more ? ' (' + more + ')' : '');
  }
  function placeOf(line){return [shown.week.from, how.lang, line.id].join(' ');}
  function saidOf(line){return own[placeOf(line)] || wordsOf(line);}
  /* Who else stands on it. Changing the words of a line does not change this. */
  function before(line){return how.by === 'event' ? (line.names.length ? people(line.names) : say('nobody')) + ': ' : '';}
  function after(line){return how.by === 'person' && line.names.length > 1 ? ', ' + say('withOthers') + people(line.names.slice(1)) : '';}
  function whole(line){return before(line) + saidOf(line) + after(line);}

  /* ---- The report, to be copied ---- */
  function heading(){return say('title') + span(shown.week.from, shown.week.to);}
  function counts(){
    return KINDS.map(function(kind, i){
      var n = shown.lines.filter(function(line){return line.kind === kind;}).length;
      return !n ? '' : thai() ? say(kind) + ' ' + n + ' งาน' : n + ' ' + say('counts')[i];
    }).filter(Boolean).join(', ');
  }
  function nameOf(group){return group.name + (group.date ? ', ' + near(group.date) : '');}
  /* run(group) and run(group, kind, its lines) for all that is on the screen. */
  function walk(ofGroup, ofKind){
    return groupsOf(shown.lines).map(function(group){
      return ofGroup(group, KINDS.filter(function(kind){return group[kind];}).map(function(kind){return ofKind(kind, group[kind]);}).join(''));
    }).join('');
  }
  function asText(){
    return heading() + '\n' + counts() + walk(function(group, rest){return '\n\n' + nameOf(group) + rest;}, function(kind, lines){
      return '\n' + say(kind) + lines.map(function(line){return '\n- ' + whole(line);}).join('');
    });
  }
  /* Without fonts and colours of its own: in the e-mail it looks like the rest of it. */
  function asHTML(){
    return '<p><b>' + escHtml(heading()) + '</b><br>' + escHtml(counts()) + '</p>' + walk(function(group, rest){return '<p><b>' + escHtml(nameOf(group)) + '</b></p>' + rest;}, function(kind, lines){
      return '<p>' + escHtml(say(kind)) + '</p><ul>' + lines.map(function(line){return '<li>' + escHtml(whole(line)) + '</li>';}).join('') + '</ul>';
    });
  }
  /* In a sheet nothing that somebody has typed becomes a formula, a number, a date or a second cell: the apostrophe says that
     it is text, and is not shown there. A date can be written in words, too ('July 20 1969'), but it has none except these. */
  var DATE = /^(?:[^a-z\u0e01-\u0e3a\u0e40-\u0e5b]|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|(?:nov|dec)(?:ember)?|(?:mon|fri|sun)(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|sat(?:urday)?|[ap]m|st|nd|rd|th|e)(?![a-z])|(?:มกรา|มีนา|พฤษภา|กรกฎา|สิงหา|ตุลา|ธันวา)คม|(?:เมษา|มิถุนา|กันยา|พฤศจิกา)ยน|กุมภาพันธ์|(?:มี?|พ|ก|ส|ต|ธ)\.ค\.|ก\.พ\.|(?:เม|มิ|ก|พ)\.ย\.)+$/i;
  function cell(text){
    text = tidy(text);
    return /^[=+\-@']|^(true|false)$/i.test(text) || /\d/.test(text) && DATE.test(text) ? '\'' + text : /^"/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  function asRows(){
    var rows = how.head ? [say('columns')] : [];
    walk(function(){return '';}, function(kind, lines){
      lines.forEach(function(line){
        var card = line.card, said = own[placeOf(line)], others = line.names.slice(1);
        /* The reason is left out where the line has got words of its own: they may say it differently on purpose. */
        rows.push([shown.week.from, line.on ? cell(memberName(line.on)) : '', cell(line.event.name), cell(said || titleOf(card)), say(kind), card.dueDate || '', doneDay(card),
          cell([others.length ? say('withOthers') + people(others) : '', said || kind === 'next' && card.dueDate ? '' : noteOf(line)].filter(Boolean).join(', '))]);
      });
    });
    return rows.map(function(row){return row.join('\t');}).join('\n');
  }

  /* ---- On the screen ---- */
  /* Each button says which line it is for: so the keyboard finds it again when the page is drawn anew (ui-render.js). */
  function lineHTML(line){
    var id = escHtml(JSON.stringify(line.id));
    return '<button type="button" class="rep-words" title="Change the words" aria-label="' + escHtml(whole(line)) + ': change the words" onclick="MarcomReport.write(' + id + ',this)">' + (before(line) ? '<b>' + escHtml(before(line)) + '</b>' : '')
      + escHtml(saidOf(line)) + (after(line) ? '<small>' + escHtml(after(line)) + '</small>' : '') + '</button>'
      + '<button type="button" class="icon-btn rep-out" title="Leave out" aria-label="Leave out: ' + escHtml(titleOf(line.card)) + '" onclick="MarcomReport.leave(' + id + ')"><i class="ti ti-x" aria-hidden="true"></i></button>';
  }
  function pageHTML(){
    var none = shown.more ? 'Every line is left out.' : 'Nothing was finished in this week, and nothing is next or stuck.';
    return '<div class="rep" lang="' + how.lang + '"><h3 class="rep-title">' + escHtml(heading()) + '</h3>' + (shown.lines.length ? '<p class="rep-counts">' + escHtml(counts()) + '</p>' : '<p class="rep-counts" lang="en">' + none + '</p>')
      + walk(function(group, rest){return '<section class="rep-group"><h4>' + escHtml(group.name) + (group.date ? '<small>' + escHtml(', ' + near(group.date)) + '</small>' : '') + '</h4>' + rest + '</section>';}, function(kind, lines){
        return '<div class="rep-part rep-' + kind + '"><b>' + escHtml(say(kind)) + '</b><ul>' + lines.map(function(line){return '<li>' + lineHTML(line) + '</li>';}).join('') + '</ul></div>';
      }) + '</div>' + (shown.more ? '<button type="button" class="rep-back" onclick="MarcomReport.back()"><i class="ti ti-arrow-back-up" aria-hidden="true"></i>Bring back ' + shown.more + (shown.more === 1 ? ' line' : ' lines') + '</button>' : '');
  }
  /* The boards, and the days on which the school is closed, for the working days; the events too, unless they were refused: then a
     card says the name of its event itself. */
  function lists(){
    return MEMBER_ORDER.map(function(w){return w + ' tasks';}).concat('shared', 'closed days', answers.events === false ? [] : 'events');
  }
  function draw(){
    var week = weekOf(chosen), gone = out[week.from] || {}, all;
    clearTimeout(timer);
    if(writing)return; /* it waits until the words are there, see keep */
    all = linesOf(week);
    shown = {week:week, lines:all.filter(function(line){return !gone[line.id];})};
    shown.more = all.length - shown.lines.length;
    document.querySelectorAll('#report-picks button').forEach(function(b){
      b.setAttribute('aria-pressed', b.dataset.pick === 'ago' ? monday(b.dataset.to) === chosen : how[b.dataset.pick] === b.dataset.to);
    });
    el('report-head').checked = how.head;
    MarcomUI.setHTML(el('report-page'), whenHere(lists(), 'report', pageHTML()));
    el('report-mail').disabled = el('report-rows').disabled = !shown.lines.length || !lists().every(function(list){return answers[list];});
  }
  function drawSoon(){
    clearTimeout(timer);
    timer = setTimeout(function(){if(el('report-modal').classList.contains('open'))draw();}, 300);
  }
  function open(){
    if((root.__cur || {}).role !== 'admin')return;
    chosen = monday(dateOf(todayStr()).getDay() === 1 ? 1 : 0); /* on a Monday the week that is over */
    draw();
    el('report-modal').classList.add('open');
  }
  function close(){
    keep();
    el('report-modal').classList.remove('open');
  }
  /* Nothing here gets lost when the dialog is closed, so closing asks nothing. */
  function calm(){MarcomDialogs.clearDirty(el('report-modal'));}
  function remember(){
    calm();
    try{localStorage.setItem(SAVED, JSON.stringify(how));}catch(e){}
  }
  function pick(button){
    keep();
    if(button.dataset.pick === 'ago')chosen = monday(button.dataset.to);
    else how[button.dataset.pick] = button.dataset.to;
    remember();
    draw();
  }
  function head(on){
    how.head = on;
    remember();
  }

  /* ---- Other words, and lines left out ---- */
  /* The line becomes a field where it stands (button: what was pressed there): nothing else moves, so a press on something else
     still meets it. */
  function write(id, button){
    var box = button.closest('li'), line = shown.lines.find(function(one){return one.id === id;}), field;
    keep();
    writing = {line:line, box:box, was:tidy(saidOf(line))};
    box.innerHTML = (before(line) ? '<b>' + escHtml(before(line)) + '</b>' : '') + '<textarea class="form-textarea rep-field" rows="1" maxlength="400" enterkeyhint="done" lang="' + how.lang
      + '" aria-label="The words of this line" oninput="MarcomReport.grow(this)" onblur="MarcomReport.keep()" onkeydown="MarcomReport.key(event)">' + escHtml(saidOf(line)) + '</textarea>';
    field = box.querySelector('textarea');
    grow(field);
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }
  function grow(field){
    calm();
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 2 + 'px';
  }
  /* The words are taken over. An empty field brings back those of the app. Where nothing was changed nothing is kept: a line
     without words of its own goes on following its card, also when the field stood open over night. */
  function keep(asBefore){
    var line, box, text, was;
    if(!writing)return;
    line = writing.line;
    box = writing.box;
    was = writing.was;
    writing = null;
    text = tidy(box.querySelector('textarea').value);
    calm();
    if(!asBefore && text !== was)own[placeOf(line)] = text === wordsOf(line) ? '' : text;
    box.innerHTML = lineHTML(line);
    drawSoon(); /* what has changed on the boards meanwhile */
    return box;
  }
  function key(event){
    var box;
    if(event.key !== 'Enter' && event.key !== 'Escape' || event.isComposing)return;
    event.preventDefault();
    event.stopPropagation();
    box = keep(event.key === 'Escape');
    if(box)box.querySelector('button').focus({preventScroll:true});
  }
  function leave(id){
    var all = Array.from(el('report-page').querySelectorAll('.rep-out')), at = all.indexOf(document.activeElement);
    keep();
    (out[chosen] = out[chosen] || {})[id] = true;
    draw();
    /* The keyboard goes on at the line that comes up in its place. */
    all = el('report-page').querySelectorAll('.rep-out,.rep-back');
    if(all[at])all[at].focus({preventScroll:true});
  }
  function back(){
    keep();
    delete out[chosen];
    draw();
  }

  /* ---- Copying ---- */
  /* With its headings and points where the browser can do that, else as plain text. */
  function put(text, html){
    function byHand(){
      function fill(event){
        event.clipboardData.setData('text/plain', text);
        if(html)event.clipboardData.setData('text/html', html);
        event.preventDefault();
      }
      document.addEventListener('copy', fill, true);
      var ok = legacyCopy(text);
      document.removeEventListener('copy', fill, true);
      return ok;
    }
    var board = navigator.clipboard, done;
    try{
      if(html && board && board.write && root.ClipboardItem)done = board.write([new ClipboardItem({'text/html':new Blob([html], {type:'text/html'}), 'text/plain':new Blob([text], {type:'text/plain'})})]);
      else if(!html && board && board.writeText)done = board.writeText(text);
    }catch(e){}
    return (done || Promise.reject()).then(function(){return true;}, byHand);
  }
  function copy(kind){
    var button = el('report-' + kind), was = button.dataset.words = button.dataset.words || button.innerHTML;
    keep();
    draw(); /* what has changed while the words were being written, and at midnight: what is copied is what is true now, and what is shown */
    if(button.disabled)return;
    put(kind === 'mail' ? asText() : asRows(), kind === 'mail' ? asHTML() : '').then(function(ok){
      button.innerHTML = ok ? '<i class="ti ti-check" aria-hidden="true"></i> Copied' : '<i class="ti ti-alert-triangle" aria-hidden="true"></i> Try again';
      setTimeout(function(){button.innerHTML = was;}, 1800);
    });
  }

  try{Object.assign(how, JSON.parse(localStorage.getItem(SAVED)));}catch(e){}
  root.addEventListener('marcom-answer', drawSoon);
  document.addEventListener('visibilitychange', drawSoon); /* it may have been open over night */
  root.MarcomReport = {open:open, close:close, pick:pick, head:head, write:write, grow:grow, keep:keep, key:key, leave:leave, back:back, copy:copy};
})(window);
