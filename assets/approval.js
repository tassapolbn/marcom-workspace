/* Step 137: an approval. A card asks Boss or the Director, with a link to the draft and a line, and waits for the
   answer: approved, or changes wanted in a few words. Kept on the card as approval: state ('asked', 'approved' or
   'changes'), of (who is asked), by (who asks), on (the day), round, link and say; from the answer at, name (of the
   Director) and note; and log, a line for every move. A design goes through its stages with it: Review, then Approved
   or Revision Required.
   Step 138: how it is asked and answered: on the card, and for Boss also in Today, on the Overview and on the bell.
   Step 139: the Director answers on the Team Board, and the app puts the answer on the card. */
(function(root){
  'use strict';
  var LINES = 40, LINK = 2000, WORDS = 600; /* moves kept on a card; letters of a link, and of what is said */
  var busy = {}; /* the cards with a move on its way */
  var form = {}; /* the card in the form, as it stood when the form was opened */

  function el(id){return document.getElementById(id);}
  function tidy(text, most){return Array.from(String(text || '').trim()).slice(0, most).join('');}
  function theOne(key){return key === 'director' ? 'the Director' : memberName(key);}
  /* It asks as long as it waits for that person. A tick leaves the question: taken back, the card asks on. */
  function isOpen(card){
    var a = card && card.approval;
    return !!a && a.state === 'asked' && card.status === 'waiting' && card.waitWho === a.of;
  }
  /* How far the approval of a card has come. questionOf in netlify/functions/lib/board-actions.js says the same
     of a question to the Director. */
  function stand(card){
    var a = card.approval || {};
    return [a.state, a.round, (a.log || []).length].join('.');
  }
  /* The approval without a question that has had no answer. */
  function answered(a){
    a = Object.assign({}, a && a.state === 'asked' ? a.last : a);
    delete a.log;
    return a;
  }
  function logged(log, a, did, by, more){
    return (log || []).concat(Object.assign({did:did, by:by, on:todayStr(), round:a.round}, more)).slice(-LINES);
  }
  function ended(a, did){return Object.assign({state:''}, answered(a), {log:logged(a.log, a, did, myBoardKey())});}

  /* ---- What each move makes of a card: the fields to save, or null when the card is not there for it any more ---- */
  function asks(card, who, of, link, say){
    var last = answered(card.approval), now;
    if(isOpen(card) || card.status === 'done' || card.status === 'canceled' || of === myBoardKey())return null;
    now = {state:'asked', of:of, by:myBoardKey(), on:todayStr(), round:(last.round || 0) + 1, link:tidy(link, LINK), say:tidy(say, WORDS), last:last,
      was:{status:card.status || 'pending', dzStatus:card.dzStatus || '', waitFor:card.waitFor || '', waitWho:card.waitWho || '', waitSince:card.waitSince || ''}};
    now.log = logged(card.approval && card.approval.log, now, 'asked', now.by, {of:of});
    return Object.assign({approval:now, status:'waiting', done:false, waitFor:MarcomWait.nameOf(of), waitWho:of, waitSince:todayStr()},
      who === 'dew' || card.dzStatus ? {dzStatus:'Review'} : {});
  }
  /* note: what should change; null approves. name: the Director's, as it was written on the Team Board. */
  function answers(card, of, note, name){
    var a = card.approval, yes = note === null, now;
    if(!isOpen(card) || a.of !== of)return null;
    now = {state:yes ? 'approved' : 'changes', of:of, by:a.by, on:a.on, round:a.round, link:a.link, say:a.say, at:todayStr(), name:tidy(name, 60), note:tidy(note, WORDS)};
    now.log = logged(a.log, a, now.state, of, {name:now.name, note:now.note});
    return Object.assign({approval:now, status:'in-progress', done:false},
      !card.dzStatus ? {} : yes ? {dzStatus:'Approved'} : {dzStatus:'Revision Required', dzRevisions:(Math.max(0, card.dzRevisions) || 0) + 1});
  }
  /* The card is again what it was before the question. */
  function takes(card){
    var a = card.approval, was;
    if(!isOpen(card))return null;
    was = a.was || {};
    return Object.assign({approval:ended(a, 'back'), status:was.status || 'in-progress', done:false, waitFor:was.waitFor || '', waitWho:was.waitWho || '', waitSince:was.waitSince || ''},
      card.dzStatus ? {dzStatus:was.dzStatus || ''} : {});
  }
  /* What a status or a stage set by hand (data) means for the question. Boss may answer with the stage too, as
     before; a tick leaves it; anything else that takes the card away from the one who is asked ends it. */
  function moved(who, card, data){
    var a = card && card.approval, open = isOpen(card), stage = data.dzStatus, out;
    if(!a || a.state !== 'asked' || data.status === 'done' || (!stage || stage === 'Review') && isOpen(Object.assign({}, card, data)))return {};
    if(open && a.of === myBoardKey() && (stage === 'Approved' || stage === 'Revision Required'))return answers(card, a.of, stage === 'Approved' ? null : '');
    out = {approval:ended(a, 'left')};
    if((!stage || stage === 'Review') && card.dzStatus === 'Review' && a.was)out.dzStatus = statusToDz(data.status, a.was.dzStatus);
    if(open && data.status === 'waiting' && data.waitWho === undefined)Object.assign(out, MarcomWait.begin(who, Object.assign({}, card, {status:''}), 'waiting', true));
    return out;
  }

  /* The Google Sheet and the request of a card follow it. */
  function follow(who, id, before, after, list){
    try{if(root.sheetSyncEdit)sheetSyncEdit(who, id, before, after, list);}catch(e){console.error('[sheet] step failed', e);}
    try{if(before.requestId && root.rcMirrorStatus)rcMirrorStatus(before.requestId, after.status);}catch(e){}
  }

  /* ---- Saved. The card is read again at that moment, so an answer counts once: who comes second is told ---- */
  /* make: the fields out of the card as it stands now. words: what is saved, what is said then, and what is said to
     who comes too late. was: only for Undo, the card as it is again. */
  function save(who, id, make, words, was){
    var here = cardOn(who, id, true), list = here && taskRef(here, who), key = here && isEventTask(here) ? id : who + '/' + id, from;
    if(!list || busy[key])return Promise.resolve(false);
    busy[key] = true;
    return MarcomOnce.save(function(turn){
      return turn.get(list.doc(id)).then(function(doc){
        var card = doc.exists ? Object.assign({id:id}, doc.data(), here.__src ? {__src:here.__src} : {}) : null, fields;
        /* When this is asked for once more (see once.js) and the approval has gone on since, that is somebody's answer: it stays. */
        from = from || card && stand(card);
        fields = card && stand(card) === from && make(card);
        if(!fields)throw {late:true, card:card};
        turn.update(list.doc(id), Object.assign({}, fields, taskSeenFields(card, who), stampEdit()));
        return {card:card, fields:fields};
      });
    }).then(function(done){
      delete busy[key];
      follow(who, id, done.card, was || Object.assign({}, done.card, done.fields), list);
      uiToast(words.said, was ? {} : {undo:function(){undo(who, id, done);}, duration:6000});
      return true;
    }, function(e){
      delete busy[key];
      if(e && e.late)uiToast('Nothing was changed: ' + (!e.card ? 'the card was deleted.' : words.late || lateFor(e.card)));
      else dbSaveFailed(e, words.what);
      return false;
    });
  }
  function lateFor(card){
    var a = card.approval || {};
    return isOpen(card) ? memberName(a.by) + ' has already asked for approval.' : a.state === 'approved' ? theOne(a.of) + ' has approved it already.'
      : a.state === 'changes' ? theOne(a.of) + ' has asked for changes already.' : 'the card does not ask for approval any more.';
  }
  /* Everything as it was, as long as nobody has gone on from there. */
  function undo(who, id, done){
    save(who, id, function(card){
      var back = {};
      if(stand(card) !== stand(done.fields) || card.status !== done.fields.status)return null;
      Object.keys(done.fields).forEach(function(name){back[name] = name in done.card ? done.card[name] : firebase.firestore.FieldValue.delete();});
      return back;
    }, {what:'the change back', said:'Put back as it was', late:'somebody has gone on with the card.'}, done.card);
  }
  function short(text){
    var title = Array.from(String(text || 'Task'));
    return title.length > 40 ? title.slice(0, 40).join('') + '\u2026' : title.join('');
  }
  function titleOf(who, id){
    var card = cardOn(who, id, true);
    return short(card && (card.topic || card.title));
  }
  function ask(who, id, of, link, say){
    return save(who, id, function(card){return asks(card, who, of, link, say);},
      {what:'the question', said:'Asked ' + theOne(of) + ' to approve: ' + titleOf(who, id)});
  }
  function approve(who, id){
    return save(who, id, function(card){return answers(card, myBoardKey(), null);}, {what:'your approval', said:'Approved: ' + titleOf(who, id)});
  }
  function change(who, id, note){
    if(!tidy(note, WORDS))return Promise.resolve(false);
    return save(who, id, function(card){return answers(card, myBoardKey(), note);}, {what:'your answer', said:'Changes asked for: ' + titleOf(who, id)});
  }
  function back(who, id){
    return save(who, id, takes, {what:'the change', said:'Taken back: ' + titleOf(who, id)});
  }

  /* ---- The Director's answers. The Team Board has no login and never edits a card, so an answer lies with the
     Director's requests (director_notes) until the app of the card's owner, or of Boss, puts it on the card. Note and
     card are changed together: with several apps open it counts once. What cannot be put there stays a request, so
     that somebody reads it. ---- */
  var heard = {}; /* the answers seen here, by the id of their note: '' for on its way or done, else why it is not */

  function whyNot(n){return n.question ? heard[n.id] : undefined;}
  /* show: draws the requests again. */
  function hear(n, show){
    var list = n.question && db.collection(n.taskColl), who = (n.owners || [])[0] || '';
    function put(){
      var note = db.collection('director_notes').doc(n.id), ref = list.doc(n.taskId);
      MarcomOnce.save(function(turn){
        return Promise.all([turn.get(note), turn.get(ref)]).then(function(docs){
          var card = Object.assign({id:n.taskId}, docs[1].exists && docs[1].data(), n.taskColl === 'event_tasks' ? {__src:'event'} : {}), fields;
          if(!docs[0].exists || docs[0].data().status !== 'new')return null; /* another app was first */
          fields = stand(card) === 'asked.' + n.question && answers(card, 'director', n.action === 'approve' ? null : n.note, n.from);
          if(!fields)throw {late:true};
          turn.update(ref, Object.assign({}, fields, stampEdit())); /* a card that is new to somebody stays new */
          turn.update(note, {status:'done', handledBy:meEmail(), handledAt:firebase.firestore.FieldValue.serverTimestamp()});
          return {card:card, fields:fields};
        });
      }).then(function(done){
        heard[n.id] = '';
        if(!done)return;
        uiToast((done.fields.approval.state === 'approved' ? 'The Director has approved: ' : 'The Director asks for changes: ') + short(n.taskTopic));
        /* Straight after opening the app the settings of the Google Sheet may still be on their way. */
        return Promise.resolve(root.sheetReady).then(function(){follow(who, n.taskId, done.card, Object.assign({}, done.card, done.fields), list);});
      }, function(e){
        var late = e && e.late;
        heard[n.id] = late ? ' (the card did not ask any more)' : ' (not on the card yet)';
        if(!late){
          console.error('[approval] the answer was not put on the card', e);
          setTimeout(put, 60000);
        }
        show();
      });
    }
    if(!list || n.id in heard)return;
    heard[n.id] = '';
    put();
  }

  /* ---- What is seen on a card: what it asks, or the answer. A press on the line opens what was said so far ---- */
  var shown = {};

  function dayOf(on){return fmtNear(on).replace(/ /g, '\u00a0');}
  function button(look, icon, words, press){
    return '<button type="button" class="' + look + '" onclick="event.stopPropagation();MarcomApproval.' + press + '"><i class="ti ' + icon + '" aria-hidden="true"></i>' + words + '</button>';
  }
  function linkHTML(a){
    var url = safeUrl(a.link);
    return url === '#' ? '' : '<a class="ap-link" draggable="false" href="' + escHtml(url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()"><i class="ti ti-link" aria-hidden="true"></i>Open the draft</a>';
  }
  function sayHTML(a){return a.say ? '<p class="ap-say">' + escHtml(a.say) + '</p>' : '';}
  /* The two answers, wherever they are asked for. */
  function answerHTML(a, card){
    return '<div class="ap-acts">' + linkHTML(a) + button('ap-yes', 'ti-check', 'Approve', 'yes(this,' + card + ')') + button('tc-remind', 'ti-pencil', 'Ask for changes', 'no(' + card + ')') + '</div>';
  }
  function saidHTML(a){
    var did = {approved:'approved', changes:'asked for changes', back:'took it back', left:'went on without an answer'};
    return '<ul class="ap-said">' + (a.log || []).map(function(l){
      return '<li>' + dayOf(l.on) + ': ' + escHtml(theOne(l.by) + (l.name ? ' (' + l.name + ')' : '') + ' ' + (l.did === 'asked' ? 'asked ' + theOne(l.of) : did[l.did]) + ', round ' + l.round + (l.note ? ': ' + l.note : '')) + '</li>';
    }).join('') + '</ul>';
  }
  function whenOf(card, from){
    var a = card.approval;
    return [from && 'from ' + memberName(a.by), a.round > 1 && 'round ' + a.round, MarcomWait.whenOf(card)].filter(Boolean).join(', ');
  }
  /* On their own board everybody can ask, for a card on which they are at work. */
  function cardHTML(card, who){
    var a = card.approval || {}, me = myBoardKey(), over = card.status === 'done' || card.status === 'canceled', open = isOpen(card), mine = open && a.of === me;
    var at = '\'' + who + '\',\'' + card.id + '\'', key = who + '_' + card.id, look = '', icon, line, small, acts = '', more = '', again = who === me && !over;
    if(open){
      look = MarcomWait.isLong(card) ? ' tc-wait-long' : '';
      icon = 'ti-rubber-stamp';
      line = 'Waiting for ' + (mine ? 'your' : theOne(a.of) + '\u2019s') + ' approval';
      small = whenOf(card, mine);
      acts = mine ? sayHTML(a) + answerHTML(a, at) : MarcomWait.remindHTML(card, who);
      more = mine ? '' : button('ap-back', 'ti-arrow-back-up', 'Take it back', 'takeBack(this,' + at + ')');
    }else if(a.state === 'changes' && !over){
      look = ' tc-wait-long';
      icon = 'ti-pencil';
      line = 'Changes wanted' + (a.note ? ': ' + a.note : '');
      small = [MarcomWait.nameOf(a.of), dayOf(a.at), a.round > 1 && 'round ' + a.round].filter(Boolean).join(', ');
      acts = again ? button('tc-remind', 'ti-rubber-stamp', 'Ask again', 'open(' + at + ')') : '';
    }else if(a.state === 'approved' && card.status !== 'canceled'){
      look = ' tc-appr-yes';
      icon = 'ti-circle-check';
      line = 'Approved by ' + theOne(a.of) + ', ' + dayOf(a.at);
      small = card.dzStatus === 'Approved' && !over ? 'Ready for the final files' : '';
      more = again ? button('ap-back', 'ti-rubber-stamp', 'Ask for one more approval', 'open(' + at + ')') : '';
    }else return again && card.status === 'in-progress' ? button('tc-appr-ask', 'ti-rubber-stamp', 'Ask for approval', 'open(' + at + ')') : '';
    return '<div class="tc-wait tc-appr' + look + (shown[key] ? ' open' : '') + '"><button type="button" class="tc-wait-line" title="What was said so far" aria-expanded="' + !!shown[key]
      + '" onclick="event.stopPropagation();MarcomApproval.fold(this,' + at + ')"><i class="ti ' + icon + '" aria-hidden="true"></i><span><b>' + escHtml(line) + '</b>' + (small ? '<small>' + escHtml(small) + '</small>' : '')
      + '</span><i class="ti ti-chevron-down" aria-hidden="true"></i></button>' + acts + '<div class="tc-appr-more">' + (mine ? '' : sayHTML(a) + linkHTML(a)) + saidHTML(a) + more + '</div></div>';
  }
  function fold(line, who, id){
    var box = line.closest('.tc-appr'), open = shown[who + '_' + id] = !shown[who + '_' + id];
    line.setAttribute('aria-expanded', String(open));
    line.closest('.task-card').__painted = true; /* it is what would be drawn: see boardPainted in index.html */
    if(root.MarcomMotion)root.MarcomMotion.toggle(box, 'open', open, {reveal:'.tc-appr-more'});
    else box.classList.toggle('open', open);
  }

  /* ---- "To approve": every card that asks this person, the longest wait first ---- */
  var whole = {}; /* the places that show the whole list */
  var GLIDE = {items:'.ap-row', key:function(row){return row.dataset.key;}, around:'.ov-first,.ov-soon,.ov-grid,.ov-more'};
  var painted = '';

  function toApprove(who){return MarcomWait.waits(who).filter(function(x){return isOpen(x.card);});}
  /* go: what opens the card from there. place: where the rows stand, for "Show 2 more". */
  function rowsHTML(list, go, place){
    var rest = whole[place] || list.length < 5 ? 0 : list.length - 3;
    return '<div class="ap-list">' + list.slice(0, list.length - rest).map(function(x){
      var at = '\'' + x.who + '\',\'' + x.card.id + '\'', a = x.card.approval;
      return '<div class="ap-row' + (MarcomWait.isLong(x.card) ? ' ap-long' : '') + '" data-key="' + escHtml(x.key) + '"><button type="button" class="ap-name" title="Show the card" onclick="' + go + '(' + at + ')"><i class="ti ti-rubber-stamp" aria-hidden="true"></i><span><b>'
        + escHtml(x.name) + '</b><small>' + escHtml(whenOf(x.card, true)) + '</small></span></button>' + sayHTML(a) + answerHTML(a, at) + '</div>';
    }).join('') + (rest ? '<button type="button" class="md-wait-all" onclick="MarcomApproval.more(\'' + place + '\')">Show ' + rest + ' more</button>' : '') + '</div>';
  }
  function more(place){
    whole[place] = true;
    if(place === 'ov')overview();
    else root.dispatchEvent(new Event('uxp-rccounts')); /* Today and the bell */
  }
  /* First in Today. */
  function dayHTML(who){
    var list = who === myBoardKey() ? toApprove(who) : [];
    return list.length ? '<div class="md-wait"><div class="myday-label">To approve</div>' + rowsHTML(list, 'MarcomWait.go', who) + '</div>' : '';
  }
  /* On the Overview, only while there is something to approve. */
  function overview(){
    var card = el('ov-approve'), list = card ? toApprove(myBoardKey()) : [], html = list.length ? rowsHTML(list, 'MarcomWait.go', 'ov') : '';
    if(!card || html === painted)return;
    function draw(){
      painted = html;
      card.hidden = !list.length;
      MarcomUI.setHTML(el('ov-approve-list'), html);
    }
    if(root.MarcomMotion)root.MarcomMotion.glide(el('ov-approve-list'), draw, GLIDE);
    else draw();
  }
  /* It follows every board, once for several answers, as Today and the bell do. */
  var soon = 0;
  root.addEventListener('marcom-answer', function(){
    if(!soon)soon = setTimeout(function(){soon = 0;overview();}, 300);
  });
  /* On the bell: what to approve, and the answers to what this person has asked: changes as long as they are wanted,
     a yes on that day and the working day after it. */
  function bellItems(who){
    var out = toApprove(who).map(function(x){return {k:'approve ' + x.key + ' ' + x.card.approval.round, g:'To approve', x:x};});
    MarcomWait.each(who, function(card, on){
      var a = card.approval || {}, name = card.topic || card.title || 'Task', item = {k:'answer ' + on + '/' + card.id + ' ' + a.round, g:'Your approvals', go:on, id:card.id};
      if(a.by !== who || card.status === 'done' || card.status === 'canceled')return;
      if(a.state === 'changes')out.push(Object.assign(item, {cls:'warn', ic:'ti-pencil', t:'Changes wanted: ' + name, s:a.note || 'from ' + theOne(a.of)}));
      if(a.state === 'approved' && MarcomDays.between(a.at, todayStr()) < 2)out.push(Object.assign(item, {cls:'ok', ic:'ti-circle-check', t:'Approved: ' + name, s:'by ' + theOne(a.of) + ', ' + dayOf(a.at)}));
    });
    return out;
  }

  /* ---- The two questions: who should approve, and what should change ---- */
  var about = null; /* the card they are about: {who, id} */

  /* An answer on its way: what was pressed waits with it, and cannot be pressed again. */
  function sent(pressed, move){
    pressed.setAttribute('aria-busy', 'true');
    return move.then(function(ok){
      pressed.removeAttribute('aria-busy');
      return ok;
    });
  }
  function yes(pressed, who, id){sent(pressed, approve(who, id));}
  function takeBack(pressed, who, id){sent(pressed, back(who, id));}
  function show(modal, who, id, field){
    var card = cardOn(who, id, true);
    if(!card)return;
    about = {who:who, id:id};
    el(modal).querySelector('.ap-for').textContent = card.topic || card.title || 'Task';
    el(modal).classList.add('open');
    if(field)MarcomDialogs.enter(el(modal), field);
  }
  /* The link to the draft: the one of the last round, else the newest on the card. */
  function open(who, id){
    var card = cardOn(who, id, true), links = (card && card.links || []).filter(function(l){return l.url;}), boss = myBoardKey() === 'boss';
    MarcomWait.close();
    el('ask-link').value = card && (card.approval && card.approval.link || links.length && links[links.length - 1].url) || '';
    el('ask-say').value = '';
    el('ask-boss').hidden = boss;
    el('ask-boss').textContent = 'Ask ' + memberName('boss');
    el('ask-director').className = 'btn ' + (boss ? 'btn-navy' : 'btn-ghost');
    show('ask-modal', who, id);
  }
  function no(who, id){
    var bell = el('uxp-bell-panel');
    if(bell && bell.classList.contains('open'))uxpBellToggle(true); /* it would lie over the question */
    el('change-note').value = '';
    show('change-modal', who, id, el('change-note'));
  }
  function shut(modal){el(modal).classList.remove('open');}
  function close(modal){MarcomDialogs.requestClose(modal, 'Discard what you wrote?', function(){shut(modal);});}
  /* What was typed stays until it is saved. */
  function send(pressed, of){
    var link = el('ask-link'), here = about;
    if(tidy(link.value, LINK) && safeUrl(link.value) === '#'){
      link.focus();
      return uiToast('This link cannot be opened. It should begin with https://');
    }
    sent(pressed, ask(here.who, here.id, of, link.value, el('ask-say').value)).then(function(ok){if(ok && about === here)shut('ask-modal');});
  }
  function sendChange(pressed){
    var note = el('change-note'), here = about;
    if(!tidy(note.value, WORDS)){
      note.focus();
      return uiToast('Please say in a few words what should change.');
    }
    sent(pressed, change(here.who, here.id, note.value)).then(function(ok){if(ok && about === here)shut('change-modal');});
  }

  /* ---- In the form ---- */
  function fillForm(card){
    form = {id:card.id, stand:stand(card), status:el('m-status').value, stage:el('m-dz-status').value, waitWho:card.waitWho};
  }
  /* What saveTask adds. A question or an answer that came while the form was open stands, unless the status was
     changed there. */
  function fromForm(who, card, data){
    var design = 'dzStatus' in data, out = {}, touched = design ? el('m-dz-status').value !== form.stage
      : data.status !== form.status || data.status === 'waiting' && data.waitWho !== form.waitWho;
    if(!card || !card.approval)return out;
    if(form.id !== card.id || form.stand === stand(card) || touched)out = moved(who, card, data);
    else ['status', 'done', 'dzStatus', 'dzRevisions', 'waitFor', 'waitWho', 'waitSince'].forEach(function(name){if(name in data && name in card)out[name] = card[name];});
    if(out.dzRevisions && design)out.dzRevisions = Math.max(out.dzRevisions, data.dzRevisions); /* a number typed by hand counts too */
    return out;
  }
  /* A copy of a card that asks is the card before the question. */
  function unasked(card){return isOpen(card) ? Object.assign({}, card, takes(card)) : card;}

  root.MarcomApproval = {isOpen:isOpen, moved:moved, ask:ask, approve:approve, change:change, back:back, fillForm:fillForm, fromForm:fromForm, unasked:unasked,
    cardHTML:cardHTML, fold:fold, dayHTML:dayHTML, overview:overview, bellItems:bellItems, rowsHTML:rowsHTML, more:more, yes:yes, no:no, takeBack:takeBack, open:open,
    send:send, sendChange:sendChange, close:close, hear:hear, whyNot:whyNot};
})(window);
