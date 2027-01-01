/* Step 137: an approval. A card asks Boss or the Director, with a link to the draft and a line, and waits for the
   answer: approved, or changes wanted in a few words. Kept on the card as approval: state ('asked', 'approved' or
   'changes'), of (who is asked), by (who asks), on (the day), round, link and say; from the answer at (the day), came
   (the day it reached the card, when that was a later one), name (of the Director) and note; and log, a line for every
   move, that of a question with its words, its link and a key of its own. A design goes through its stages with it:
   Review, then Approved or Revision Required.
   Step 138: how it is asked and answered: on the card, and for Boss also in Today, on the Overview and on the bell.
   Step 139: the Director answers on the Team Board, and the app puts the answer on the card.
   Step 170: an answer goes to the question that was on the screen, and to no other. */
(function(root){
  'use strict';
  var LINES = 40, LINK = 2000, WORDS = 600; /* moves kept on a card; letters of a link, and of what is said */
  var busy = {}; /* the cards with a move on its way */
  var form = {}; /* the card in the form, as it stood when the form was opened */

  function el(id){return document.getElementById(id);}
  function tidy(text, most){return Array.from(String(text || '').trim()).slice(0, most).join('');}
  function theOne(key, when){return key === 'director' ? 'the Director' : nameAt(key, when);} /* when: for what was done on an earlier day */
  /* It asks as long as it waits for that person. A tick leaves the question: taken back, the card asks on. */
  function isOpen(card){
    var a = card && card.approval;
    return !!a && a.state === 'asked' && card.status === 'waiting' && card.waitWho === a.of;
  }
  function lastLine(a){return (a && a.log || []).slice(-1)[0] || {};}
  /* The mark of a question: the round, how much was said, and the key it got when it was asked, so it can never be taken
     for another one. questionOf in netlify/functions/lib/board-actions.js reads the same. */
  function markOf(a){return [a.round || 1, (a.log || []).length].concat(lastLine(a).key || []).join('.');}
  /* How far the approval of a card has come. */
  function stand(card){
    var a = card.approval || {};
    return (a.state || '') + '.' + markOf(a);
  }
  function asksThis(card, question){return isOpen(card) && stand(card) === 'asked.' + question;}
  /* The approval without a question that has had no answer. */
  function answered(a){
    a = Object.assign({}, a && a.state === 'asked' ? a.last : a);
    delete a.log;
    return a;
  }
  function logged(log, a, did, by, more){
    return log.concat(Object.assign({did:did, by:by, on:todayStr(), round:a.round}, more)).slice(-LINES);
  }
  /* Where the question of this round stands in the log. */
  function askedAt(a){return (a.log || []).map(function(l){return l.did === 'asked' && l.round === a.round;}).lastIndexOf(true);}
  /* What was said so far. A question from before step 170 has its words and its draft on the approval itself only, and they would
     go with the next round: so they come to its line. */
  function logOf(a){
    var log = (a && a.log || []).slice(), at = a ? askedAt(a) : -1;
    if(at >= 0)log[at] = Object.assign({}, log[at], a.link && {link:a.link}, a.say && {say:a.say});
    return log;
  }
  function ended(a, did){return Object.assign({state:''}, answered(a), {log:logged(logOf(a), a, did, myBoardKey())});}

  /* ---- What each move makes of a card: the fields to save, or null when the card is not there for it any more ---- */
  function asks(card, who, of, link, say){
    var last = answered(card.approval), now;
    if(isOpen(card) || card.status === 'done' || card.status === 'canceled' || of === myBoardKey())return null;
    now = {state:'asked', of:of, by:myBoardKey(), on:todayStr(), round:(last.round || 0) + 1, link:tidy(link, LINK), say:tidy(say, WORDS), last:last,
      was:{status:card.status || 'pending', dzStatus:card.dzStatus || '', waitFor:card.waitFor || '', waitWho:card.waitWho || '', waitSince:card.waitSince || ''}};
    now.log = logged(logOf(card.approval), now, 'asked', now.by,
      Object.assign({of:of, key:Math.random().toString(36).slice(2, 10)}, now.link && {link:now.link}, now.say && {say:now.say}));
    return Object.assign({approval:now, status:'waiting', done:false, waitFor:MarcomWait.nameOf(of), waitWho:of, waitSince:todayStr()},
      who === 'dew' || card.dzStatus ? {dzStatus:'Review'} : {});
  }
  /* note: what should change; null approves. name: the Director's, as it was written on the Team Board. day: when it was
     answered there; without it, today. */
  function answers(card, of, note, name, day){
    var a = card.approval, yes = note === null, today = todayStr(), now;
    if(!isOpen(card) || a.of !== of)return null;
    now = {state:yes ? 'approved' : 'changes', of:of, by:a.by, on:a.on, round:a.round, link:a.link, say:a.say, at:day || today, name:tidy(name, 60), note:tidy(note, WORDS)};
    if(now.at < today)now.came = today;
    now.log = logged(logOf(a), a, now.state, of, {name:now.name, note:now.note, on:now.at});
    return Object.assign({approval:now, status:'in-progress', done:false},
      !card.dzStatus ? {} : yes ? {dzStatus:'Approved'} : {dzStatus:'Revision Required', dzRevisions:revised(card)});
  }
  function revised(card){return (Math.max(0, card.dzRevisions) || 0) + 1;}
  /* The card is again what it was before the question. */
  function takes(card){
    var a = card.approval, was;
    if(!isOpen(card))return null;
    was = a.was || {};
    return Object.assign({approval:ended(a, 'back'), status:was.status || 'in-progress', done:false, waitFor:was.waitFor || '', waitWho:was.waitWho || '', waitSince:was.waitSince || ''},
      card.dzStatus ? {dzStatus:was.dzStatus || ''} : {});
  }
  /* A tick leaves the question, and so does what keeps the card waiting for the one who is asked. */
  function leaves(card, data){return data.status === 'done' || (!data.dzStatus || data.dzStatus === 'Review') && isOpen(Object.assign({}, card, data));}
  /* What a status or a stage set by hand (data) means for the question. Boss may answer with the stage too, as
     before; anything else that takes the card away from the one who is asked ends it. */
  function moved(who, card, data){
    var a = card && card.approval, open = isOpen(card), stage = data.dzStatus, out;
    if(!a || a.state !== 'asked' || leaves(card, data))return {};
    if(open && a.of === myBoardKey() && (stage === 'Approved' || stage === 'Revision Required'))return answers(card, a.of, stage === 'Approved' ? null : '');
    out = {approval:ended(a, 'left')};
    if((!stage || stage === 'Review') && card.dzStatus === 'Review' && a.was)out.dzStatus = statusToDz(data.status, a.was.dzStatus);
    if(open && data.status === 'waiting' && data.waitWho === undefined)Object.assign(out, MarcomWait.begin(who, Object.assign({}, card, {status:''}), 'waiting', true));
    return out;
  }

  /* The Google Sheet and the request of a card follow it. */
  function follow(who, id, before, after, list){
    try{if(root.sheetSyncEdit)sheetSyncEdit(who, id, before, after, list);}catch(e){console.error('[sheet] step failed', e);}
    tellRequest(before, after.status);
  }

  /* ---- Saved. The card is read again at that moment, so an answer counts once: who comes second is told ---- */
  function stored(doc, here){return Object.assign({id:here.id}, doc.data(), here.__src ? {__src:here.__src} : {});}
  /* make: the fields out of the card as it stands now. words: what is saved (what), what is said then (said), to who comes too
     late (late, else what lateFor says) and while another change of the card is on its way (wait, else nothing).
     more.from: how the card has to stand still, else as it is found the first time. more.was: only for Undo, the card as it is
     again. more.late: hears how the card stands for who comes too late. */
  function save(who, id, make, words, more){
    more = more || {};
    var here = cardOn(who, id, true), list = here && taskRef(here, who), key = here && isEventTask(here) ? id : who + '/' + id, from = more.from;
    if(!list || busy[key]){
      if(!list)uiToast('Nothing was changed: this card is not there any more. Somebody has deleted or moved it.', {duration:9000});
      else if(words.wait)uiToast(words.wait);
      return Promise.resolve(false);
    }
    busy[key] = true;
    return MarcomOnce.save(function(turn){
      return turn.get(list.doc(id)).then(function(doc){
        var card = doc.exists ? stored(doc, here) : null, fields;
        /* When this is asked for once more (see once.js) and the approval has gone on since, that is somebody's answer: it stays. */
        from = from || card && stand(card);
        fields = card && stand(card) === from && make(card);
        if(!fields)throw {late:true, card:card};
        turn.update(list.doc(id), Object.assign({}, fields, taskSeenFields(card, who), stampEdit()));
        return {card:card, fields:fields};
      });
    }).then(function(done){
      delete busy[key];
      follow(who, id, done.card, more.was || Object.assign({}, done.card, done.fields), list);
      uiToast(words.said, more.was ? {} : {undo:function(){undo(who, id, done);}, duration:6000});
      return true;
    }, function(e){
      delete busy[key];
      if(e && e.late)uiToast('Nothing was changed: ' + (!e.card ? 'the card was deleted.' : words.late || lateFor(e.card)), {duration:7000});
      else dbSaveFailed(e, words.what);
      if(e && e.card && more.late)more.late(e.card);
      return false;
    });
  }
  /* Why an answer, or a step of the asker, comes too late for this card. */
  function lateFor(card){
    var a = card.approval || {};
    if(isOpen(card))return memberName(a.by) + ' has asked ' + (a.of === myBoardKey() ? 'again in the meantime. Please look at the new draft first.' : theOne(a.of) + ' in the meantime.');
    return a.state === 'approved' ? theOne(a.of, a.at) + ' has approved it already.' : a.state === 'changes' ? theOne(a.of, a.at) + ' has asked for changes already.'
      : 'the card does not ask for approval any more.';
  }
  /* Everything as it was, as long as nobody has changed what would be put back. */
  function undo(who, id, done){
    var names = Object.keys(done.fields);
    save(who, id, function(card){
      var back = {};
      if(!names.every(function(name){return MarcomOnce.same(done.fields[name], card[name]);}))return null;
      names.forEach(function(name){back[name] = name in done.card ? done.card[name] : firebase.firestore.FieldValue.delete();});
      return back;
    }, {what:'the change back', said:'Put back as it was', late:'somebody has gone on with the card.'}, {was:done.card});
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
  /* Boss's answer to the question with this mark: it goes to no other one, and it follows the card to another list. */
  function answer(who, id, question, note, what, did, late){
    var at = !cardOn(who, id, true) && placeOf({question:question}) || {who:who, id:id};
    return save(at.who, at.id, function(card){return answers(card, myBoardKey(), note);}, {what:what, said:did + ': ' + titleOf(at.who, at.id)},
      {from:question && 'asked.' + question, late:late});
  }
  function approve(who, id, question){return answer(who, id, question, null, 'your approval', 'Approved');}
  function change(who, id, note, question, late){
    return tidy(note, WORDS) ? answer(who, id, question, note, 'your answer', 'Changes asked for', late) : Promise.resolve(false);
  }
  function back(who, id){
    return save(who, id, takes, {what:'the change', said:'Taken back: ' + titleOf(who, id)});
  }
  /* A status or a stage set by hand that answers a question or leaves it (fields: with what moved has made of it). It is saved like
     a press on the buttons: an answer that this page has not heard of yet stays, and it can be undone. */
  function goOn(who, card, fields, what){
    var did = {approved:'Approved: ', changes:'Changes asked for: '}[lastLine(fields.approval).did];
    return save(who, card.id, function(there){
      return did && !isOpen(there) ? null : Object.assign({}, fields, 'dzRevisions' in fields ? {dzRevisions:revised(there)} : {});
    }, {what:what, said:(did || 'Went on without an answer: ') + titleOf(who, card.id), wait:'The last change of this card is still on its way. Please try again in a moment.'}, {from:stand(card)}).then(function(ok){
      if(!ok)menusBack(card.id);
      return ok;
    });
  }

  /* A question ends with its answer, or by the hand of somebody who has seen it (then moved ends it). What somebody else has chosen
     (where) or typed (name) for its card is not kept, and that is said. */
  function notKept(card, where, name){
    if(where || name)uiToast('An approval has been asked for on \u201c' + short(card.topic || card.title) + '\u201d in the meantime'
      + (where ? '. The card waits for that answer, so it did not go to \u201c' + where + '\u201d' : '') + (where && name ? ', and' : name ? ', so' : '.')
      + (name ? ' \u201c' + name + '\u201d was not saved.' : ''), {duration:9000});
  }
  function labelOf(status){return (SC[status] || SC.pending).l;}
  /* A board stands still while one of its menus is open or a card is in the hand (at): then a question may have come, or a later one,
     that its card does not show yet. What is chosen there does not answer it and does not end it, but for Done and Canceled, as in
     the form. */
  function unseen(who, card, data, at){
    var line = at.closest('.task-card').querySelector('.tc-appr'), typed;
    if(!isOpen(card) || leaves(card, data) || data.status === 'canceled' || line && line.dataset.question === markOf(card.approval))return false;
    typed = MarcomWait.typedOn(who, card);
    notKept(card, data.dzStatus || labelOf(data.status), typed);
    if(typed)MarcomWait.close();
    menusBack(card.id);
    return true;
  }
  /* ---- A question that came in the very moment in which its card was changed here. A status, a name or a form that was saved
     before this page had heard of it takes the card away from the one who is asked, and nobody would know. So the page that has
     done it puts the card back as soon as it hears of the question. One that was canceled stays canceled. ---- */
  var giving = {};
  function takenAway(card){
    var a = card.approval;
    return !!a && a.state === 'asked' && card.status !== 'canceled' && card.lastEditedBy === meEmail()
      && !isOpen(card.status === 'done' ? Object.assign({}, card, {status:'waiting'}) : card);
  }
  function giveBack(who, here){
    var id = here.id, list = taskRef(here, who);
    if(giving[id])return;
    giving[id] = true;
    MarcomOnce.save(function(turn){
      return turn.get(list.doc(id)).then(function(doc){
        var card = stored(doc, here), a = card.approval, over = card.status === 'done', fields;
        if(!takenAway(card))return null;
        fields = Object.assign({waitFor:MarcomWait.nameOf(a.of), waitWho:a.of, waitSince:a.on}, over ? {} : {status:'waiting', done:false}, over || !card.dzStatus ? {} : {dzStatus:'Review'});
        turn.update(list.doc(id), Object.assign({}, fields, stampEdit(card)));
        return {card:card, fields:fields};
      });
    }).then(function(back){
      var card = back && back.card;
      delete giving[id];
      if(!card)return;
      if(back.fields.status)follow(who, id, card, Object.assign({}, card, back.fields), list);
      notKept(card, back.fields.status && card.status !== 'waiting' ? labelOf(card.status) : '',
        card.waitWho === card.approval.of ? '' : card.waitWho ? MarcomWait.nameOf(card.waitWho) : card.waitFor);
    }, function(e){
      delete giving[id];
      console.error('[approval] the question was not put back', e); /* the next answer of the lists tries it again */
    });
  }

  /* ---- Where the card of a request or an answer from the Team Board stands ---- */
  /* In another list a card has another id. There it is known by the one it was made with (firstId, see carryCard in
     index.html), and by the key of the question. */
  function isAbout(n, card, place){
    var key = String(n.question || '').split('.')[2];
    return n.taskKey === place || (n.firstId || String(n.taskKey).split('/')[1]) === (card.firstId || card.id)
      || !!key && (card.approval && card.approval.log || []).some(function(l){return l.key === key;});
  }
  /* {who, coll, id, card}; null: it is not there any more; undefined: nobody knows, for a list is still on its way or was refused. */
  function placeOf(n){
    var found = null;
    MarcomWait.each(myBoardKey(), function(card, on){
      var coll = isEventTask(card) ? 'event_tasks' : on + '_tasks', place = coll + '/' + card.id;
      if(isAbout(n, card, place) && (!found || n.taskKey === place))found = {who:on, coll:coll, id:card.id, card:card};
    });
    return found || (tasksAnswered() && !tasksRefused() ? null : undefined);
  }

  /* ---- The Director's answers. The Team Board has no login and never edits a card, so an answer lies with the
     Director's requests (director_notes) until an app puts it on the card: that of Boss, or of somebody it is for, on a
     board which that person may change. Note and card are read and changed together, so with several apps open it counts
     once, and the card gets what the answer says at that moment. What cannot be put there stays a request, so that
     somebody reads it. ---- */
  var heard = {}; /* the answers seen here, by the id of their note: {n, show, why, going, waits, timer} */
  var LATE = ' (the card did not ask any more)', NOT_YET = ' (not on the card yet)', GONE = ' (the card is not there any more)';

  /* Why it is not on its card: '' while it is on its way, and once it is there. */
  function whyNot(n){return n.question && heard[n.id] ? heard[n.id].why : undefined;}
  /* It will still be put there. */
  function waiting(n){return whyNot(n) === NOT_YET;}
  function settle(h, why){
    var before = h.why;
    h.why = why;
    if(why !== before)h.show();
  }
  function put(h){
    var n = h.n, at = placeOf(n) || {who:(n.owners || [])[0] || '', coll:n.taskColl, id:n.taskId}, me = myBoardKey();
    var note = db.collection('director_notes').doc(n.id), list = db.collection(at.coll), ref = list.doc(at.id);
    clearTimeout(h.timer);
    h.timer = h.waits = 0;
    if(me !== 'boss' && at.coll !== me + '_tasks' && at.coll !== 'event_tasks'){
      settle(h, ''); /* it has gone to the board of somebody else: Boss's app puts the answer there */
      return Promise.resolve(false);
    }
    h.going = true;
    return MarcomOnce.save(function(turn){
      return Promise.all([turn.get(note), turn.get(ref)]).then(function(docs){
        var said = docs[0].exists ? docs[0].data() : {}, card, fields;
        if(said.status !== 'new')return null; /* another app was first */
        if(!docs[1].exists)throw {late:true, gone:true};
        card = Object.assign({id:at.id}, docs[1].data(), at.coll === 'event_tasks' ? {__src:'event'} : {});
        fields = asksThis(card, said.question) && answers(card, 'director', said.action === 'approve' ? null : said.note, said.from, MarcomDays.dayOf(said.createdAtIso));
        if(!fields)throw {late:true};
        turn.update(ref, Object.assign({}, fields, stampEdit())); /* a card that is new to somebody stays new */
        turn.update(note, {status:'done', handledBy:meEmail(), handledAt:firebase.firestore.FieldValue.serverTimestamp()});
        return {card:card, fields:fields};
      });
    }).then(function(done){
      h.going = false;
      h.why = '';
      if(!done)return true;
      uiToast((done.fields.approval.state === 'approved' ? 'The Director has approved: ' : 'The Director asks for changes: ') + short(n.taskTopic));
      /* Straight after opening the app the settings of the Google Sheet may still be on their way. */
      return Promise.resolve(root.sheetReady).then(function(){
        follow(at.who, at.id, done.card, Object.assign({}, done.card, done.fields), list);
        return true;
      });
    }, function(e){
      var gone = !!(e && e.gone), now = gone ? placeOf(n) : undefined;
      h.going = false;
      if(now && now.coll + now.id !== at.coll + at.id)return put(h); /* it has just gone there */
      if(gone && (now || !tasksAnswered()))h.waits = true; /* the lists will say where it is: see lookAgain */
      else if(now === null)settle(h, GONE);
      else if(e && e.late && !gone)settle(h, LATE);
      else{
        console.error('[approval] the answer was not put on the card', e);
        h.timer = setTimeout(function(){put(h);}, 60000);
        settle(h, NOT_YET);
      }
      return false;
    });
  }
  /* show: draws the requests again. An answer that was given anew has the same note and another moment. */
  function hear(n, show){
    var h = heard[n.id];
    if(!n.question || h && h.n.createdAtIso === n.createdAtIso)return;
    if(h)clearTimeout(h.timer);
    put(heard[n.id] = {n:n, show:show, why:''});
  }
  /* A card asks that question again (a tick was taken back), or the list with the card has come. And a question that was
     taken away here comes back. */
  function lookAgain(){
    Object.keys(heard).forEach(function(id){
      var h = heard[id], at = !h.going && !h.timer && (h.waits || h.why) ? placeOf(h.n) : undefined;
      if(at ? h.waits || asksThis(at.card, h.n.question) : at === null && h.waits)put(h);
    });
    MarcomWait.each(myBoardKey(), function(card, on){if(takenAway(card))giveBack(on, card);});
  }
  function again(pressed, id){
    if(heard[id] && !heard[id].going)sent(pressed, put(heard[id])).then(function(ok){
      if(!ok && heard[id].why === NOT_YET)uiToast('It is not on the card yet. The app tries again by itself every minute. Please check the connection.', {duration:9000});
    });
  }

  /* ---- What is seen on a card: what it asks, or the answer. A press on the line opens what was said so far ---- */
  var shown = {};

  function dayOf(on){return fmtNear(on).replace(/ /g, '\u00a0');}
  function button(look, icon, words, press){
    return '<button type="button" class="' + look + '" onclick="event.stopPropagation();MarcomApproval.' + press + '"><i class="ti ' + icon + '" aria-hidden="true"></i>' + words + '</button>';
  }
  function linkHTML(a, words){
    var url = safeUrl(a.link);
    return url === '#' ? '' : '<a class="ap-link" draggable="false" href="' + escHtml(url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation()"><i class="ti ti-link" aria-hidden="true"></i>' + (words || 'Open the draft') + '</a>';
  }
  function sayHTML(a){return a.say ? '<p class="ap-say">' + escHtml(a.say) + '</p>' : '';}
  /* The two answers, wherever they are asked for, with the mark of the question that is on the screen. */
  function answerHTML(a, card){
    return '<div class="ap-acts" data-question="' + escHtml(markOf(a)) + '">' + linkHTML(a) + button('ap-yes', 'ti-check', 'Approve', 'yes(this,' + card + ')') + button('tc-remind', 'ti-pencil', 'Ask for changes', 'no(this,' + card + ')') + '</div>';
  }
  /* A line for every move, a question with its words and its draft; those of the question that stands above are not said twice. */
  function saidHTML(a){
    var did = {approved:'approved', changes:'asked for changes', back:'took it back', left:'went on without an answer'}, log = a.log || [];
    var above = askedAt(a);
    return '<ul class="ap-said">' + log.map(function(l, i){
      var words = l.did === 'asked' && i !== above ? l.say : l.note;
      return '<li>' + dayOf(l.on) + ': ' + escHtml(theOne(l.by, l.on) + (l.name ? ' (' + l.name + ')' : '') + ' ' + (l.did === 'asked' ? 'asked ' + theOne(l.of, l.on) : did[l.did]) + ', round ' + l.round + (words ? ': ' + words : ''))
        + (l.did === 'asked' && i !== above ? linkHTML(l, 'Draft of round ' + l.round) : '') + '</li>';
    }).join('') + '</ul>';
  }
  function whenOf(card, from){
    var a = card.approval;
    return [from && 'from ' + nameAt(a.by, a.on), a.round > 1 && 'round ' + a.round, MarcomWait.whenOf(card)].filter(Boolean).join(', ');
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
      small = [MarcomWait.nameOf(a.of, a.at), dayOf(a.at), a.round > 1 && 'round ' + a.round].filter(Boolean).join(', ');
      acts = again ? button('tc-remind', 'ti-rubber-stamp', 'Ask again', 'open(' + at + ')') : '';
    }else if(a.state === 'approved' && card.status !== 'canceled'){
      look = ' tc-appr-yes';
      icon = 'ti-circle-check';
      line = 'Approved by ' + theOne(a.of, a.at) + ', ' + dayOf(a.at);
      small = card.dzStatus === 'Approved' && !over ? 'Ready for the final files' : '';
      more = again ? button('ap-back', 'ti-rubber-stamp', 'Ask for one more approval', 'open(' + at + ')') : '';
    }else return again && card.status === 'in-progress' ? button('tc-appr-ask', 'ti-rubber-stamp', 'Ask for approval', 'open(' + at + ')') : '';
    return '<div class="tc-wait tc-appr' + look + (shown[key] ? ' open' : '') + '"' + (open ? ' data-question="' + escHtml(markOf(a)) + '"' : '') + '><button type="button" class="tc-wait-line" title="What was said so far" aria-expanded="' + !!shown[key]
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
    if(!soon)soon = setTimeout(function(){soon = 0;overview();lookAgain();}, 300);
  });
  /* On the bell: what to approve, and the answers to what this person has asked: changes as long as they are wanted,
     a yes on the day it reached the card and the working day after it. */
  function bellItems(who){
    var out = toApprove(who).map(function(x){return {k:'approve ' + x.key + ' ' + markOf(x.card.approval), g:'To approve', x:x};});
    MarcomWait.each(who, function(card, on){
      var a = card.approval || {}, name = card.topic || card.title || 'Task', item = {k:'answer ' + on + '/' + card.id + ' ' + markOf(a), g:'Your approvals', go:on, id:card.id};
      if(a.by !== who || card.status === 'done' || card.status === 'canceled')return;
      if(a.state === 'changes')out.push(Object.assign(item, {cls:'warn', ic:'ti-pencil', t:'Changes wanted: ' + name, s:a.note || 'from ' + theOne(a.of, a.at)}));
      if(a.state === 'approved' && MarcomDays.between(a.came || a.at, todayStr()) < 2)out.push(Object.assign(item, {cls:'ok', ic:'ti-circle-check', t:'Approved: ' + name, s:'by ' + theOne(a.of, a.at) + ', ' + dayOf(a.at)}));
    });
    return out;
  }

  /* ---- The two questions: who should approve, and what should change ---- */
  var about = null; /* the card they are about: {who, id}, and for an answer the question */

  /* An answer on its way: what was pressed waits with it, and cannot be pressed again. */
  function sent(pressed, move){
    pressed.setAttribute('aria-busy', 'true');
    return move.then(function(ok){
      pressed.removeAttribute('aria-busy');
      return ok;
    });
  }
  function markOn(pressed){return pressed.closest('.ap-acts').dataset.question;}
  function yes(pressed, who, id){sent(pressed, approve(who, id, markOn(pressed)));}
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
    el('ask-director').className = 'btn ' + (boss ? 'btn-navy' : 'btn-ghost');
    show('ask-modal', who, id);
  }
  function no(pressed, who, id){
    var bell = el('uxp-bell-panel'), question = markOn(pressed), card = cardOn(who, id, true);
    if(bell && bell.classList.contains('open'))uxpBellToggle(true); /* it would lie over the question */
    el('change-note').value = '';
    show('change-modal', who, id, el('change-note'));
    if(card)toAnswer(card, question);
  }
  /* The question that Send answers, with its words and its draft. */
  function toAnswer(card, question){
    about.question = question;
    el('change-about').innerHTML = sayHTML(card.approval || {}) + linkHTML(card.approval || {});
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
    sent(pressed, change(here.who, here.id, note.value, here.question, function(card){
      /* Somebody has asked again. Now the new question stands here, and the next press answers it. */
      if(about === here && isOpen(card) && card.approval.of === myBoardKey())toAnswer(card, markOf(card.approval));
    })).then(function(ok){if(ok && about === here)shut('change-modal');});
  }

  /* ---- In the form ---- */
  var ANSWERED = ['status', 'done', 'dzStatus', 'dzRevisions', 'waitFor', 'waitWho', 'waitSince']; /* what a question or an answer changes */

  function fillForm(card){
    form = {id:card.id, stand:stand(card), asked:isOpen(card), status:el('m-status').value, stage:el('m-dz-status').value, waitWho:card.waitWho, revisions:el('m-dz-revisions').value};
  }
  /* What saveTask adds. A question that came while the form was open was not seen there, so it stands whatever was chosen, but for
     Done and Canceled. An answer that came stands too, unless the status was changed there, or the name or the day of a wait that was
     no question. */
  function fromForm(who, card, data){
    var design = 'dzStatus' in data, stage = el('m-dz-status').value, typed = data.status === 'waiting' ? MarcomWait.byHand() : null, out = {}, came;
    form.touched = (design ? stage !== form.stage : data.status !== form.status) || typed !== null && (!form.asked || data.waitWho !== form.waitWho);
    form.counted = design && el('m-dz-revisions').value !== form.revisions; /* a number set by hand */
    if(!card || !card.approval)return out;
    came = form.id === card.id && form.stand !== stand(card);
    if(came && isOpen(card) && data.status !== 'done' && data.status !== 'canceled'){
      notKept(card, data.status === 'waiting' || !form.touched ? '' : design && !/^__/.test(stage) ? stage : labelOf(data.status), typed);
      form.touched = false;
    }
    if(!came || form.touched)out = moved(who, card, data);
    else ANSWERED.forEach(function(name){if(name in data && name in card)out[name] = card[name];});
    if(form.counted && out.dzRevisions)out.dzRevisions = Math.max(out.dzRevisions, data.dzRevisions); /* a number typed by hand counts too */
    if(design && !form.counted && !out.dzRevisions && 'dzRevisions' in card)out.dzRevisions = card.dzRevisions; /* else that of the card, whatever stood in the form */
    return out;
  }
  /* The answer may stand on the card before this page has heard of it. So the form of a card that asks is saved with a look at the
     card as it is at that moment (there), and this gives the fields that are saved then: what has become of the question stays,
     unless its status was changed in the form. data is still being filled when this is asked for. null: for any other card. */
  function fitting(card, data){
    var a = card && card.approval, from = a && a.state === 'asked' && stand(card), answer = !!data.approval && lastLine(data.approval).did !== 'left';
    var stage = form.touched && 'dzStatus' in data && !/^__/.test(el('m-dz-status').value);
    var leave = ANSWERED.filter(function(name){return !(name === 'dzRevisions' ? form.counted : name === 'dzStatus' ? stage : form.touched);}).concat('approval');
    return !from ? null : function(there){
      var out = Object.assign({}, data), same = stand(there) === from;
      if(answer && !(same && isOpen(there)))throw {late:true, card:there}; /* the form answers a question that does not stand there any more */
      if(same)return data;
      leave.forEach(function(name){delete out[name];});
      return out;
    };
  }
  /* A copy of a card that asks is the card before the question. */
  function unasked(card){return isOpen(card) ? Object.assign({}, card, takes(card)) : card;}

  root.MarcomApproval = {isOpen:isOpen, moved:moved, unseen:unseen, goOn:goOn, ask:ask, approve:approve, change:change, back:back, fillForm:fillForm, fromForm:fromForm, fitting:fitting, lateFor:lateFor, unasked:unasked,
    cardHTML:cardHTML, notKept:notKept, fold:fold, dayHTML:dayHTML, overview:overview, bellItems:bellItems, rowsHTML:rowsHTML, more:more, yes:yes, no:no, takeBack:takeBack, open:open,
    send:send, sendChange:sendChange, close:close, hear:hear, whyNot:whyNot, again:again, waiting:waiting, isAbout:isAbout, placeOf:placeOf};
})(window);
