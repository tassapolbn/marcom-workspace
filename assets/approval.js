/* Step 137: an approval. A card asks Boss or the Director, with a link to the draft and a line, and waits for the
   answer: approved, or changes wanted in a few words. Kept on the card as approval: state ('asked', 'approved' or
   'changes'), of (who is asked), by (who asks), on (the day), round, link and say; from the answer at, name (of the
   Director) and note; and log, a line for every move. A design goes through its stages with it: Review, then Approved
   or Revision Required. */
(function(root){
  'use strict';
  var LINES = 40, LINK = 2000, WORDS = 600; /* moves kept on a card; letters of a link, and of what is said */
  var busy = {}; /* the cards with a move on its way */
  var form = {}; /* the card in the form, as it stood when the form was opened */

  function el(id){return document.getElementById(id);}
  function tidy(text, most){return Array.from(String(text || '').trim()).slice(0, most).join('');}
  function cardOf(who, id){
    function it(t){return t.id === id;}
    return (tasksOf(who) || []).find(it) || (eventTasks || []).find(it);
  }
  /* It asks as long as it waits for that person. A tick leaves the question: taken back, the card asks on. */
  function isOpen(card){
    var a = card && card.approval;
    return !!a && a.state === 'asked' && card.status === 'waiting' && card.waitWho === a.of;
  }
  /* How far the approval of a card has come. */
  function stand(card){
    var a = card.approval || {};
    return [a.state, a.round, (a.log || []).length].join(' ');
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

  /* ---- Saved. The card is read again at that moment, so an answer counts once: who comes second is told ---- */
  /* make: the fields out of the card as it stands now. words: what is saved, what is said then, and what is said to
     who comes too late. was: only for Undo, the card as it is again. */
  function save(who, id, make, words, was){
    var here = cardOf(who, id), list = here && taskRef(here, who), key = here && isEventTask(here) ? id : who + '/' + id;
    if(!list || busy[key])return Promise.resolve(false);
    busy[key] = true;
    return db.runTransaction(function(turn){
      return turn.get(list.doc(id)).then(function(doc){
        var card = doc.exists ? Object.assign({id:id}, doc.data(), here.__src ? {__src:here.__src} : {}) : null, fields = card && make(card);
        if(!fields)throw {late:true, card:card};
        turn.update(list.doc(id), Object.assign({}, fields, taskSeenFields(card, who), stampEdit()));
        return {card:card, fields:fields};
      });
    }).then(function(done){
      delete busy[key];
      try{if(root.sheetSyncEdit)sheetSyncEdit(who, id, done.card, was || Object.assign({}, done.card, done.fields), list);}catch(e){console.error('[sheet] step failed', e);}
      try{if(done.card.requestId && root.rcMirrorStatus)rcMirrorStatus(done.card.requestId, done.fields.status);}catch(e){}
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
    var a = card.approval || {}, of = a.of === 'boss' ? memberName('boss') : 'the Director';
    return isOpen(card) ? memberName(a.by) + ' has already asked for approval.' : a.state === 'approved' ? of + ' has approved it already.'
      : a.state === 'changes' ? of + ' has asked for changes already.' : 'the card does not ask for approval any more.';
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
  function titleOf(who, id){
    var card = cardOf(who, id), title = Array.from(String(card && (card.topic || card.title) || 'Task'));
    return title.length > 40 ? title.slice(0, 40).join('') + '\u2026' : title.join('');
  }
  function ask(who, id, of, link, say){
    return save(who, id, function(card){return asks(card, who, of, link, say);},
      {what:'the question', said:'Asked ' + (of === 'boss' ? memberName('boss') : 'the Director') + ' to approve: ' + titleOf(who, id)});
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

  root.MarcomApproval = {isOpen:isOpen, moved:moved, ask:ask, approve:approve, change:change, back:back, fillForm:fillForm, fromForm:fromForm, unasked:unasked};
})(window);
