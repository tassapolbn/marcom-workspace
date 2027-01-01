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
  /* when: for what was done on an earlier day. */
  function nameOf(key, when){return key === DIRECTOR ? 'The Director' : nameAt(key, when);}
  /* A name typed by hand may be one of us, also with "Khun" in front or by a name from before: whoever is called that now comes
     first. when: it was typed then. A wait goes with the place, so it is for whoever has come there since. */
  function keyOf(name, when){
    var said = name.toLowerCase(), one = asWritten(name, when);
    return one.here || when && MEMBER_ORDER.indexOf(one.who) >= 0 ? one.who : said === nameOf(DIRECTOR).toLowerCase() ? DIRECTOR : /^(director|boss)$/.test(said) ? said : '';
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
     its event, the names used most. Then the Director and the team, without the person whose board it is. Each one is {key, name}:
     one of us is meant by the place in the team, whatever the name is when it is pressed. An empty key is somebody from outside. */
  function picksFor(who, card){
    var picks = [], seen = {}, asks = nameOnCard(card, askerOf(card) ? 'dzRequestor' : 'assignedBy');
    function add(name, room, key){
      name = tidy(name);
      key = key || keyOf(name);
      var id = key ? '#' + key : name.toLowerCase();
      if(!name || seen[id] || key === who || picks.length >= room)return;
      seen[id] = true;
      picks.push({key:key, name:name});
    }
    add(nameOn(card), 4, card.waitWho);
    add(asks.name + (!asks.here && keyOf(asks.name) ? ' (requester)' : ''), 4, asks.here && asks.who); /* not another one who is called the same */
    suppliersOf(who, card).concat(usedMost()).forEach(function(name){add(name, 4);});
    [DIRECTOR].concat(MEMBER_ORDER).forEach(function(key){add(nameOf(key), 8, key);});
    el('wait-names').innerHTML = usedMost().slice(0, 50).map(function(name){return '<option value="' + escHtml(name) + '"></option>';}).join('');
    return picks;
  }
  function isIt(pick, now){return pick.key || now.key ? pick.key === now.key : bareName(pick.name) === bareName(now.name);}
  /* The number only tells the buttons of the others apart: the one that has the keyboard is found again by what it does (setBoardHTML). */
  function picksHTML(picks, now, press){
    return picks.map(function(p, i){
      return '<button type="button" class="tc-ask-name" data-key="' + p.key + '" data-name="' + escHtml(p.name) + '" aria-pressed="' + isIt(p, now)
        + '" onclick="MarcomWait.' + press + '(this.dataset.name,' + (p.key ? '\'' + p.key + '\'' : i) + ')">' + (MEMBER_ORDER.indexOf(p.key) >= 0 ? nameHTML(p.key) : escHtml(p.name)) + '</button>';
    }).join('');
  }

  /* ---- On the card ---- */
  /* Somebody else is another wait: it counts from today. key: as in picksFor; without it, who is called that. */
  function named(card, name, key){
    var before = {key:card.waitWho || '', name:nameOn(card)};
    if(key === undefined)key = keyOf(name);
    if(key)name = nameOf(key);
    return {waitFor:name, waitWho:key, waitSince:(!before.name || isIt({key:key, name:name}, before)) && card.waitSince || todayStr()};
  }
  function inLine(card){return nameOn(card).replace(/^The (?=\S)/, 'the ');}
  function daysOf(card){return card.waitSince ? MarcomDays.between(card.waitSince, todayStr()) : 0;}
  function sinceOf(card){
    var since = card.waitSince;
    return !since ? '' : 'since ' + (since >= todayStr() ? 'today' : fmtNear(since).replace(/ /g, '\u00a0'));
  }
  function whenOf(card){
    var days = daysOf(card);
    return (days ? days + (days === 1 ? ' working day' : ' working days') + ', ' : '') + sinceOf(card);
  }
  function isLong(card){return daysOf(card) >= LONG;}
  function remindHTML(card, who){
    var name = inLine(card);
    return !name || card.waitWho === myBoardKey() ? '' : '<button type="button" class="tc-remind" title="Write a polite reminder" aria-label="Remind ' + escHtml(name)
      + '" onclick="event.stopPropagation();MarcomWait.remind(\'' + who + '\',\'' + card.id + '\')"><i class="ti ti-send" aria-hidden="true"></i>Remind</button>';
  }
  function lineHTML(card, who){
    var name = inLine(card), when = whenOf(card);
    return '<div class="tc-wait' + (isLong(card) ? ' tc-wait-long' : '') + '"><button type="button" class="tc-wait-line" title="' + (name ? 'Change who is waited for' : 'Say who is waited for')
      + '" onclick="event.stopPropagation();MarcomWait.ask(\'' + who + '\',\'' + card.id + '\')"><i class="ti ti-hourglass" aria-hidden="true"></i><span><b>'
      + (name ? 'Waiting for ' + escHtml(name) : 'Waiting. For whom?') + '</b>' + (when ? '<small>' + when + '</small>' : '') + '</span></button>'
      + remindHTML(card, who) + '</div>';
  }
  /* The card cannot be dragged while something in the question is pressed: the mouse marks letters there. */
  function askHTML(card){
    var grip = 'this.closest(\'.task-card\').draggable=';
    return '<div class="tc-ask" role="group" aria-label="Waiting for whom?" onclick="event.stopPropagation()" onkeydown="MarcomWait.key(event)"'
      + ' onpointerdown="' + grip + 'false" onpointerup="' + grip + 'true" onpointerleave="' + grip + 'true">'
      + '<div class="tc-ask-head"><b>Waiting for whom?</b><button type="button" class="tc-ask-later" onclick="MarcomWait.close()">Not now</button></div>'
      + '<div class="tc-ask-names">' + picksHTML(asked.picks, {key:card.waitWho || '', name:nameOn(card)}, 'answer') + '</div>'
      + '<form class="tc-ask-other" onsubmit="event.preventDefault();MarcomWait.save(this)"><input type="text" class="form-input" list="wait-names" maxlength="60"'
      + ' autocomplete="off" enterkeyhint="done" placeholder="Someone else" aria-label="Someone else" oninput="MarcomWait.typed(this.value)">'
      + '<button class="btn btn-navy btn-sm">Save</button></form>'
      + (root.MarcomApproval ? '<button type="button" class="tc-ask-later" onclick="MarcomApproval.open(\'' + asked.who + '\',\'' + card.id + '\')"><i class="ti ti-rubber-stamp" aria-hidden="true"></i>Or ask for approval</button>' : '') + '</div>';
  }
  /* The question of this card, if one is open. While the new status is on its way the question waits for it;
     a card that has gone on from Waiting (ticked, or moved by somebody else) has none any more. */
  function questionOf(card, who){
    if(!asked || asked.id !== card.id || asked.who !== who)return null;
    if(card.status === 'waiting')asked.here = true;
    else if(asked.here)asked = null;
    return asked && asked.here ? asked : null;
  }
  /* A card that asks for an approval has a line of its own (approval.js). */
  function approves(card){return !!root.MarcomApproval && root.MarcomApproval.isOpen(card);}
  /* from: the status in which a card is shown that was ticked a moment ago (see taskCardHTML). */
  function cardHTML(card, who, from){
    if(approves(from ? Object.assign({}, card, {status:from}) : card))return '';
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
    var card = cardOn(who, id);
    if(card && card.status === 'waiting')open(who, card, '');
  }
  /* What is saved with a new status. A card on the screen that comes into Waiting also asks. */
  function begin(who, card, status, dropped){
    if(!card || status !== 'waiting' || card.status === 'waiting')return {};
    if(tcShown(card.id).length)open(who, card, dropped ? '' : card.status || 'pending');
    return {waitFor:'', waitWho:'', waitSince:todayStr()};
  }
  /* The name that stands typed in the question of this card, of one of us the one of now. */
  function typedOn(who, card){return !asked || asked.who !== who || asked.id !== card.id ? '' : asked.means ? nameOf(asked.means) : tidy(asked.typed);}
  /* A card goes on from Waiting while its question is open (fields: what is saved). A name typed there goes along: when a tick is
     taken back, it is waited for. */
  function moved(who, card, fields){
    var name = typedOn(who, card);
    if(!name || card.status !== 'waiting' || fields.status === 'waiting')return {};
    if(!approves(card))return named(card, name, asked.means);
    root.MarcomApproval.notKept(card, '', name);
    return {};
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
  /* Answers whether the name is on its way. key: as for named; of a button that stands for nobody of ours it is a number. */
  function answer(name, key){
    var q = asked, card = q && cardOn(q.who, q.id, true), ref = card && taskRef(card, q.who); /* also when somebody else has been given it since */
    if(typeof key === 'number')key = '';
    name = key ? nameOf(key) : tidy(name);
    if(!ref || !name)return false;
    if(byKeys())back = {id:q.id, at:Date.now()};
    close();
    /* While it was typed the board stood still, and an approval was asked for. The card waits for that answer, and nobody else takes
       its place. When this page has not even heard of it yet, see giveBack in approval.js. */
    if(approves(card)){
      root.MarcomApproval.notKept(card, '', name);
      return false;
    }
    ref.doc(q.id).update(Object.assign(named(card, name, key), taskSeenFields(card, q.who), stampEdit())).catch(function(e){
      function again(){
        asked = Object.assign(q, {typed:name, means:key, fresh:true});
        evRedrawCards(q.who);
      }
      /* Another question may be open by now: this one comes back when it is asked for. */
      dbSaveFailed(e, 'who is waited for', asked && function(){leave();showTask(q.who, q.id);again();});
      if(!asked)again();
    });
    return true;
  }
  /* means: who that is, as long as nothing else is typed. */
  function typed(text){
    if(asked)Object.assign(asked, {typed:text, means:keyOf(tidy(text))});
  }
  function save(form){
    if(asked && tidy(asked.typed))answer(asked.typed, asked.means);
    else form.querySelector('input').focus();
  }
  /* Somebody goes on to something else: a name typed is kept, and the card goes to Waiting at once. */
  function leave(){
    var q = asked;
    if(!q)return;
    if(tidy(q.typed))return answer(q.typed, q.means);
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
      if(asked.typed && !field.value)field.value = asked.means ? nameOf(asked.means) : asked.typed;
      if(!asked.fresh)return;
      asked.fresh = false;
      if(asked.keys)place.querySelector('.tc-ask-names button').focus({preventScroll:true});
      place.scrollIntoView({block:'nearest', behavior:motionBehavior()});
    }else if(back && Date.now() - back.at < 3000 && document.activeElement === document.body){
      line = box.querySelector('.task-card[data-id="' + back.id + '"] .tc-wait-line');
      if(line)line.focus({preventScroll:true});
    }
  }

  /* ---- A polite reminder: a text to copy, to share from the phone or to open in an e-mail. The app itself
     sends nothing. ---- */
  var THAI = /[\u0e00-\u0e7f]/;
  var DAYS_TH = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  var MONTHS_TH = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  /* A name with a title of its own, a firm and an office get no "Khun" (KHUN is in index.html). */
  var TITLED = /^(?:mr|mrs|ms|miss|dr|prof|professor|ajarn|khru|kru|teacher|coach|principal|director|headteacher|headmaster|headmistress|sister|brother|father)\b|^(?:นาย|นาง|ครู|อาจารย์|อ\.|ดร\.|ผศ\.|รศ\.|ผอ\.|พี่|น้อง|ลุง|ป้า|ท่าน|ช่าง)(?![\u0e30-\u0e3a\u0e47-\u0e4e])/i;
  var OFFICE = /^(?:accounts?|accounting|admin|admissions?|agency|cent(?:er|re)|committee|company|department|finance|library|maintenance|marketing|office|parents|printers?|purchasing|reception|school|security|shop|staff|store|studio|suppliers?|support|students|teachers)$|.\s(?:agency|cent(?:er|re)|co\.?|committee|company|department|dept\.?|desk|group|ltd\.?|office|print|printing|school|services?|shop|store|studio|support|team|unit)$|^(?:ผู้|ฝ่าย|แผนก|ทีม.|ห้อง|ร้าน|บริษัท|บจก|หจก|โรง|สำนัก|ศูนย์|กลุ่ม)/i;
  var touch = typeof root.matchMedia === 'function' ? root.matchMedia('(pointer:coarse)') : {matches:false};
  var letter = null; /* the reminder on the screen: {job, lang, en, th} */

  function greeting(card, th){
    /* "Khun Somchai, banners" is Khun Somchai. */
    var whole = nameOn(card), name = tidy(whole.split(/[,(\/|:;]|\s-/)[0]) || whole, bare = name.replace(KHUN, '');
    if(card.waitWho === DIRECTOR)return th ? 'ท่านผู้อำนวยการ' : 'Director';
    if(!card.waitWho && /^the\s|@/i.test(name))return th ? 'ท่านผู้เกี่ยวข้อง' : 'Sir or Madam';
    if(TITLED.test(name) || !card.waitWho && (OFFICE.test(name) || /^(?:HR|IT|PTA)$/.test(name)))return name; /* one of us may be "Dr Lee" */
    return th ? 'คุณ' + (THAI.test(bare.charAt(0)) ? '' : ' ') + bare : 'Khun ' + bare;
  }
  function longDay(day, th){
    var d = new Date(day + 'T00:00:00'), far = Math.abs(daysUntil(day)) > 180; /* as in fmtNear */
    return th ? 'วัน' + DAYS_TH[d.getDay()] + 'ที่ ' + d.getDate() + ' ' + MONTHS_TH[d.getMonth()] + (far ? ' ' + (d.getFullYear() + 543) : '')
      : DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + (far ? ' ' + d.getFullYear() : '');
  }
  /* A date is said only when there is one, and never that a wait began today. */
  function words(card, th){
    var job = '\u201c' + tidy(card.topic || card.title) + '\u201d', left = daysUntil(card.dueDate), by = left === null ? '' : longDay(card.dueDate, th);
    var yes = approves(card), draft = yes ? safeUrl(card.approval.link) : '#'; /* an approval is waited for */
    var board = yes && card.waitWho === DIRECTOR && root.tbShareOn && tbShareOn(); /* there it can be answered */
    var since = card.waitSince && card.waitSince < todayStr() ? longDay(card.waitSince, th) : '', need;
    if(th){
      need = left === null ? '' : left < 0 ? (since ? ' และงานมีกำหนดใช้งานเมื่อ' : ' ซึ่งมีกำหนดใช้งานเมื่อ') + by
        : (since ? ' และจำเป็นต้องใช้งานภายใน' : ' ทางทีมจำเป็นต้องใช้งานภายใน') + (left ? by : 'วันนี้');
      return 'เรียน ' + greeting(card, th) + '\n\n' + (yes ? 'ขออนุญาตติดตามผลการอนุมัติงาน ' : 'ขออนุญาตสอบถามความคืบหน้าของงาน ') + job + (since ? ' ทางทีมรอมาตั้งแต่' + since : '') + need
        + (draft === '#' ? '' : '\n\nดูแบบร่างได้ที่ ' + draft) + (board ? '\n\nท่านสามารถแจ้งผลได้ที่ Team Board ใต้หัวข้อ \u201cWaiting for your approval\u201d' : '') + '\n\nขอขอบคุณล่วงหน้ามา ณ ที่นี้';
    }
    need = left === null ? '' : left < 0 ? 'had hoped to have it by ' + by : left ? 'need it by ' + by : 'need it today';
    return 'Dear ' + greeting(card) + ',\n\nI hope you are well. May I ask ' + (yes ? 'for your approval of ' + job + '?' : 'how ' + job + ' is coming along?')
      + (since ? ' We have been waiting since ' + since + (need && ' and ' + need) + '.' : need && ' We ' + need + '.')
      + (draft === '#' ? '' : '\n\nThe draft is here: ' + draft) + (board ? '\n\nYou can answer on the Team Board, under \u201cWaiting for your approval\u201d.' : '') + '\n\nThank you very much for your help.';
  }
  /* On a computer it opens in Gmail, on a phone in the app for e-mail. */
  function link(){
    var subject = (letter.lang === 'th' ? 'สอบถามความคืบหน้า: ' : 'Following up: ') + Array.from(letter.job).slice(0, 100).join('');
    var a = el('remind-mail'), text = encodeURIComponent(subject) + '&body=' + encodeURIComponent(el('remind-text').value.replace(/\n/g, '\r\n'));
    a.href = touch.matches ? 'mailto:?subject=' + text : 'https://mail.google.com/mail/?view=cm&fs=1&su=' + text;
    a.target = touch.matches ? '' : '_blank';
  }
  function show(lang){
    var field = el('remind-text');
    if(letter.lang)letter[letter.lang] = field.value; /* what was changed by hand stays */
    letter.lang = lang;
    field.value = letter[lang];
    field.lang = lang;
    document.querySelectorAll('#remind-langs button').forEach(function(b){b.setAttribute('aria-pressed', b.lang === lang);});
    link();
  }
  /* A name in Thai letters is written to in Thai; anybody else in the language that was used last. */
  function remind(who, id){
    var card = cardOn(who, id), name = card && inLine(card), lang = 'en', shares = !!navigator.share && touch.matches;
    if(!name)return;
    try{lang = localStorage.getItem('mc_remind_lang') || lang;}catch(e){}
    letter = {job:tidy(card.topic || card.title), en:words(card), th:words(card, true)};
    el('remind-title').textContent = 'Remind ' + name;
    el('remind-share').hidden = !shares;
    el('remind-copy').className = 'btn ' + (shares ? 'btn-ghost' : 'btn-navy');
    show(THAI.test(name) ? 'th' : lang);
    el('remind-modal').classList.add('open');
  }
  function speak(lang){
    try{localStorage.setItem('mc_remind_lang', lang);}catch(e){}
    show(lang);
  }
  function remindClose(){el('remind-modal').classList.remove('open');}
  function used(){MarcomDialogs.clearDirty(el('remind-modal'));} /* the words are on their way: closing asks nothing */
  function copy(){
    var text = el('remind-text').value, button = el('remind-copy');
    function say(ok){
      button.innerHTML = ok ? '<i class="ti ti-check" aria-hidden="true"></i> Copied' : '<i class="ti ti-alert-triangle" aria-hidden="true"></i> Try again';
      setTimeout(function(){button.innerHTML = '<i class="ti ti-copy" aria-hidden="true"></i> Copy';}, 1800);
      if(ok)used();
    }
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject())
      .then(function(){say(true);}, function(){say(legacyCopy(text));});
  }
  function share(){
    navigator.share({text:el('remind-text').value}).then(function(){used();remindClose();}, function(e){
      if(!e || e.name !== 'AbortError')uiToast('Sharing did not work. Please copy the text instead.');
    });
  }

  /* ---- "Waiting for you": the cards on any board that wait for this person, the longest wait first ---- */
  var showAll = {};
  /* Every card once: run(card, its board, its people). A shared card stands on the board of this person if it is
     theirs too, else on the first one's. */
  function each(who, run){
    MEMBER_ORDER.forEach(function(w){ownTasksOf(w).forEach(function(t){run(t, w, [w]);});});
    eventTasks.forEach(function(t){
      var all = taskAssignees(t);
      run(t, all.indexOf(who) >= 0 ? who : all[0] || '', all);
    });
  }
  function waits(who){
    var found = [];
    each(who, function(card, on, names){
      if(card.status !== 'waiting' || card.waitWho !== who)return;
      found.push({card:card, who:on, key:on + '/' + card.id, name:card.topic || card.title || 'Task',
        sub:[names.filter(function(w){return w !== who;}).map(memberName).join(' and '), sinceOf(card)].filter(Boolean).join(', ')});
    });
    return found.sort(function(a, b){return (a.card.waitSince || '') < (b.card.waitSince || '') ? -1 : (a.card.waitSince || '') > (b.card.waitSince || '') ? 1 : 0;});
  }
  /* Those that ask for an approval stand in "To approve". */
  function forYou(who){return waits(who).filter(function(x){return !approves(x.card);});}
  /* The card where it stands; one without an owner is in the list of the events. */
  function go(who, id){
    if(who)showTask(who, id);
    else evbShowTask(id);
  }
  /* In Today on a person's tab. */
  function dayHTML(who){
    var all = forYou(who), rest = showAll[who] || all.length < 5 ? 0 : all.length - 3;
    if(!all.length)return '';
    return '<div class="md-wait"><div class="myday-label">Waiting for ' + (who === myBoardKey() ? 'you' : escHtml(memberName(who))) + '</div>'
      + all.slice(0, all.length - rest).map(function(x){
        return '<button type="button" class="myday-row' + (isLong(x.card) ? ' md-long' : '') + '" onclick="MarcomWait.go(\'' + x.who + '\',\'' + x.card.id + '\')"><i class="ti ti-hourglass" aria-hidden="true"></i><span class="md-title">'
          + escHtml(x.name) + '</span><span class="md-sub">' + escHtml(x.sub) + '</span></button>';
      }).join('') + (rest ? '<button type="button" class="md-wait-all" onclick="MarcomWait.more(\'' + who + '\')">Show ' + rest + ' more</button>' : '') + '</div>';
  }

  function more(who){
    showAll[who] = true;
    renderMyDay(who);
  }

  /* ---- In the form, while the status there says Waiting ---- */
  function edited(){
    var s = modalState;
    return s.editId && cardOn(s.who, s.editId, true) || {};
  }
  /* The wait the form was opened with, and the day (set) that it has put there last: another one was set by hand. */
  var first = {};
  /* Who stands in the field, {key, name}. One of us stays the one who is meant, also when the name changes while the form is open.
     was: who stood there already, {key, said}, and is still meant when only the spelling is put right, whoever else is called that.
     As in the other fields with names (meantIn in index.html), that is known as long as the name stands there, and somebody from
     outside may have a note in brackets behind it. */
  var meant = {key:'', name:'', was:{key:'', said:''}};
  function standsThere(key, name){meant = {key:key, name:name, was:{key:key, said:key ? bareName(name) : saidAs(name)}};}
  function setDay(day){first.set = el('m-wait-since').value = day;}
  function inField(){
    var name = tidy(el('m-wait').value), was = meant.was;
    if(name === meant.name)return meant;
    if(bareName(name).indexOf(was.said) < 0)was = {key:'', said:''};
    meant = {key:(was.key ? bareName(name) : saidAs(name)) === was.said ? was.key : keyOf(name), name:name, was:was};
    return meant;
  }
  /* As in namesInForm in index.html: not under the fingers of somebody who types there. */
  root.addEventListener('nameschanged', function(){
    var field = el('m-wait'), shown = field.value, opened = (modalState.first || {}).fields || {};
    if(!inField().key || field === document.activeElement)return;
    standsThere(meant.key, nameOf(meant.key));
    field.value = meant.name;
    if(opened['m-wait'] === shown)opened['m-wait'] = field.value;
  });
  /* For a draft: one of us by the place, anybody else by the name. And back from there; one from before step 167 has only the name. */
  function inForm(){
    var now = inField();
    return {key:now.key, name:now.key ? '' : now.name};
  }
  function putBack(draft){
    var name = tidy((draft.fields || {})['m-wait']), who = draft.wait || name && {key:keyOf(name, draft.savedAt), name:name};
    if(!who)return;
    standsThere(who.key, who.key ? nameOf(who.key) : who.name);
    el('m-wait').value = meant.name;
  }
  function fillForm(card, copy){
    var now = card && card.status === 'waiting' ? card : {}, q = !copy && asked && asked.id === now.id && tidy(asked.typed) ? asked : null;
    if(q && answer(q.typed, q.means))now = Object.assign({}, now, named(now, tidy(q.typed), q.means));
    first = {waitFor:nameOn(now), waitWho:now.waitWho || '', waitSince:!copy && now.waitSince || ''};
    standsThere(first.waitWho, first.waitFor);
    el('m-wait').value = first.waitFor;
    setDay(first.waitSince);
  }
  function mark(){
    var now = inField();
    /* As on the card, another name begins a new wait, and the old one has its day back. */
    if(el('m-wait-since').value === first.set)setDay(now.name ? named(first, now.name, now.key).waitSince : first.waitSince || first.set);
    el('m-wait-picks').querySelectorAll('button').forEach(function(b){b.setAttribute('aria-pressed', isIt(b.dataset, now));});
  }
  /* It stands under the status it belongs to: Dew's design requests have their own. */
  function formSync(){
    var design = modalState.who === 'dew' && modalState.taskType === 'role', status = el(design ? 'm-dz-status' : 'm-status');
    var group = el('m-wait-group'), row = status.closest(design ? '.form-group' : '.form-row'), card = edited(), by = design ? 'm-dz-requestor' : 'm-assignedby', picks, those;
    group.hidden = (design ? dzToStatus(status.value) : status.value) !== 'waiting';
    if(group.hidden)return;
    if(row.nextElementSibling !== group)row.after(group);
    if(card.status !== 'waiting' && !el('m-wait-since').value)setDay(todayStr());
    el('m-wait-since').max = todayStr();
    picks = picksFor(modalState.who, {waitFor:card.waitFor, waitWho:card.waitWho, eventId:el('m-event').value, eventLabel:el('m-evt-label').value,
      assignedBy:el(by).value, meant:{assignedBy:meantIn(by)}});
    /* Only when they are others: a button made anew under the finger is not pressed. */
    those = picks.map(function(p){return p.key ? '#' + p.key : p.name;}).join('\n');
    if(el('m-wait-picks').dataset.names !== those){
      el('m-wait-picks').dataset.names = those;
      el('m-wait-picks').innerHTML = picksHTML(picks, {key:'', name:''}, 'choose');
    }
    mark();
  }
  /* What was changed there by hand, in words: the name, the day, or both. null: nothing. */
  function byHand(){
    var now = inField(), day = el('m-wait-since').value, renamed = !isIt(now, {key:first.waitWho, name:first.waitFor}), moved = day !== first.set;
    return !renamed && !moved ? null : [renamed && now.name, moved && day && 'since ' + fmtNear(day)].filter(Boolean).join(' ');
  }
  function choose(name, key){
    var field = el('m-wait'), pick = typeof key === 'string' ? {key:key, name:nameOf(key)} : {key:'', name:name};
    if(isIt(pick, inField()))pick = {key:'', name:''}; /* pressed once more, it is let go */
    standsThere(pick.key, pick.name);
    field.value = meant.name;
    field.dispatchEvent(new Event('input', {bubbles:true})); /* for the draft */
    MarcomDialogs.markDirty(el('modal'));
  }
  /* What saveTask adds for a card that waits. Nothing is said about an old wait nobody touched. */
  function fromForm(before){
    var name = inField().name, key = meant.key, since = el('m-wait-since').value, today = todayStr();
    if(asked && before && asked.id === before.id)close();
    if(!name && !since && !first.waitFor && !first.waitSince && before && before.status === 'waiting')return {};
    return {waitFor:key ? nameOf(key) : name, waitWho:key, waitSince:since && since < today ? since : name || since ? today : ''};
  }
  el('modal-body').addEventListener('change', formSync);
  el('m-wait').addEventListener('input', mark);

  root.MarcomWait = {nameOf:nameOf, nameOn:nameOn, whenOf:whenOf, isLong:isLong, remindHTML:remindHTML, each:each, waits:waits, begin:begin, moved:moved, typedOn:typedOn, ask:ask, answer:answer, typed:typed, save:save, close:close, key:key, release:release, cardHTML:cardHTML,
    heldFrom:heldFrom, drawn:drawn, fillForm:fillForm, formSync:formSync, inForm:inForm, putBack:putBack, byHand:byHand, choose:choose, fromForm:fromForm, remind:remind, speak:speak, link:link,
    used:used, copy:copy, share:share, remindClose:remindClose, forYou:forYou, dayHTML:dayHTML, go:go, more:more};
})(window);
