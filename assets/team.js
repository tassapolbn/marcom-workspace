/* The names and positions of the team, one place for both (plan 28).
   Step 164: Boss changes them in Team Settings. They are kept in dept_settings/team, for each place of the team (boss, dew,
   o, junior): names, positions, and before, the names that place had earlier, the oldest first, each with until (the moment
   it was changed) and same: the same person is called otherwise now, or somebody new has come. The standard ones are in
   MEMBERS in index.html, where memberName and memberRole answer every other script. */
(function(root){
  'use strict';
  var LETTERS = {names:24, positions:60}, EARLIER = 20; /* so many names from before are kept for each place */
  var shown = {};    /* what is saved, as far as the form has heard: from there its fields are changed */
  var before = {};   /* what a field was changed from before another computer has changed it as well, until that is said */
  var is = {};       /* what was said there to "Who is it?", by place: {it: 'same' or 'new', of: the name until now} */
  var saving = false;
  var opened = 0;    /* how often the form has been filled: each time Settings are opened */

  function el(id){return document.getElementById(id);}
  function tidy(text){return String(text == null ? '' : text).replace(/\s+/g, ' ').trim();}
  function alike(a, b){return a.toLowerCase() === b.toLowerCase();} /* only written otherwise */
  function standard(part, who){return part === 'names' ? MEMBERS[who].def : MEMBERS[who].role;}
  function saved(part, who){return tidy(part === 'names' ? memberName(who) : memberRole(who));}

  /* ---- The fields in Team Settings ---- */
  function field(part, who){return el('set-' + part + '-' + who);}
  function each(run){
    MEMBER_ORDER.forEach(function(who){
      run('names', who);
      run('positions', who);
    });
  }
  function fieldHTML(part, who, label){
    return '<div class="form-group"><label class="form-label" for="set-' + part + '-' + who + '">' + label + '</label>'
      + '<input type="text" class="form-input" id="set-' + part + '-' + who + '" maxlength="' + LETTERS[part] + '" autocomplete="off"'
      + ' oninput="MarcomTeam.typed()" onchange="MarcomUI.afterPress(MarcomTeam.left)"></div>';
  }
  function pickHTML(who, which, words){
    return '<button type="button" class="evt-chip" id="set-' + which + '-' + who + '" onclick="MarcomTeam.pick(\'' + who + '\',\'' + which + '\')">'
      + '<i class="ti ti-check" aria-hidden="true"></i>' + words + '</button>';
  }
  function rowHTML(who){
    return '<div class="tm-row" role="group" id="set-row-' + who + '">'
      + fieldHTML('names', who, '<span class="set-dot" style="background:var(--member-' + who + ');"></span> Name') + fieldHTML('positions', who, 'Position')
      + '<div class="tm-who" role="group" id="set-who-' + who + '" aria-labelledby="set-asks-' + who + '" hidden><b id="set-asks-' + who + '"></b>'
      + '<div>' + pickHTML(who, 'same', 'The same person') + pickHTML(who, 'new', 'Somebody new') + '</div><p role="status"></p></div></div>';
  }
  /* What would be saved for a field. An empty one gives the standard one back. */
  function wanted(part, who){return tidy(field(part, who).value) || standard(part, who);}
  function changes(){
    var list = [];
    each(function(part, who){
      var was = shown[part + who], to = wanted(part, who);
      if(was !== to)list.push({part:part, who:who, from:was, to:to});
    });
    return list;
  }
  /* Another computer has changed it too, and the form does not say so: another position, or the name that stands typed here, in
     another spelling or with another answer. Beside any other name the question has the one from there. */
  function unsaid(part, who){
    var now = shown[part + who], to = wanted(part, who);
    return before[part + who] !== undefined && (part === 'positions' ? to !== now : alike(to, now) && (to !== now || !!is[who] && is[who].it !== answered(who)));
  }
  function answered(who){return (namesBefore(who).slice(-1)[0] || {}).same ? 'same' : 'new';} /* on the other computer */
  function from(part, who){return (unsaid(part, who) ? before : shown)[part + who];}
  /* Settings have been opened: all fields show what is saved. */
  function fill(){
    opened++;
    el('set-team').innerHTML = MEMBER_ORDER.map(rowHTML).join('');
    each(function(part, who){show(part, who, saved(part, who), true);});
    say('');
    ask();
    busy(saving);
  }
  /* That is saved now. A field in which something else stands by now keeps that (all: whatever stands there). */
  function show(part, who, now, all){
    var box = field(part, who);
    if(all || box.value === shown[part + who])box.value = now;
    if(part === 'names')delete is[who]; /* that was said of another name */
    shown[part + who] = now;
    delete before[part + who];
  }
  /* A name or a position has come from the database. The question beside a name that is being changed here shows what it has
     become, and is asked anew. What the form does not say by itself is said before it is written over: see unsaid. That is seen
     when it is saved, for a name that is being typed has not come to its end yet. */
  function heard(){
    if(!el('set-team') || !el('set-team').firstChild)return;
    each(function(part, who){
      var id = part + who, now = saved(part, who), was = id in before ? before[id] : shown[id];
      if(now === shown[id])return;
      if(field(part, who).value === shown[id])return show(part, who, now);
      shown[id] = now;
      before[id] = was;
      if(was === now)delete before[id];
    });
    ask(true);
  }
  function say(words){el('set-team-msg').textContent = words;}
  function isOpen(){return el('settings-modal').classList.contains('open');}

  /* Another name can mean two things, and only Boss knows which. It decides what stands on everything from before. It is asked
     once the field has been left: until then it is not clear how the name ends. typing: only the questions that stand there
     already go along, and the fields are left as they are. */
  function ask(typing){
    if(!typing)each(function(part, who){field(part, who).value = wanted(part, who);});
    MEMBER_ORDER.forEach(function(who){
      var box = el('set-who-' + who), was = from('names', who), to = wanted('names', who), other = !alike(was, to), words = said(who);
      el('set-row-' + who).setAttribute('aria-label', was);
      if(!other)delete is[who];
      box.hidden = !other || (!!typing && box.hidden);
      if(box.hidden)return;
      el('set-asks-' + who).textContent = to + ' was ' + was + ' until now. Who is it?';
      ['same', 'new'].forEach(function(which){
        var button = el('set-' + which + '-' + who);
        button.classList.toggle('on', words === which);
        button.setAttribute('aria-pressed', String(words === which));
      });
      box.querySelector('p').textContent = words === 'same' ? 'Old messages, ticks and approvals show the new name too.'
        : words === 'new' ? 'Old messages, ticks and approvals keep the name ' + was + '. Everything from now on says ' + to + '.' : '';
    });
  }
  function typed(){
    say('');
    ask(true);
  }
  function left(){ask();}
  /* The answer that stands there; one that was given about another name is none. */
  function said(who){return is[who] && is[who].of === from('names', who) ? is[who].it : '';}
  function pick(who, which){
    is[who] = {it:which, of:from('names', who)};
    say('');
    ask();
  }

  /* ---- Saving ---- */
  /* Answers with yes when everything that stands in the fields is saved, also when nothing had to be. */
  function save(){
    var list = changes(), late, names, twice, open;
    if(saving || !editable(['team'], 'The names and positions'))return Promise.resolve(false);
    ask();
    say('');
    each(function(part, who){if(!late && unsaid(part, who))late = {part:part, who:who, from:before[part + who], to:shown[part + who], is:part === 'names' && answered(who)};});
    if(late)return Promise.resolve(tell(late));
    if(!list.length){
      before = {};
      say('Nothing has been changed.');
      return Promise.resolve(true);
    }
    list.forEach(function(c){if(c.part === 'names')c.is = alike(c.from, c.to) ? 'same' : said(c.who);});
    open = list.filter(function(c){return c.part === 'names' && !c.is;})[0];
    if(open){
      say('Please choose who ' + open.to + ' is.');
      el('set-same-' + open.who).focus();
      return Promise.resolve(false);
    }
    names = MEMBER_ORDER.map(function(who){return wanted('names', who);});
    twice = names.filter(function(name, i){return names.some(function(other, j){return i !== j && alike(name, other);});});
    if(!twice.length || !list.some(function(c){return c.part === 'names' && twice.indexOf(c.to) >= 0;}))return put(list);
    return uiConfirm({title:'Two people with one name', message:'Two people would be called ' + twice[0] + '. Nobody could tell them apart by their name.', okLabel:'Save anyway', cancelLabel:'Back'})
      .then(function(yes){return yes ? put(list) : false;});
  }
  /* Nothing can be changed there while it is on its way: what is saved is what stands there. */
  function busy(on){
    saving = on;
    each(function(part, who){field(part, who).readOnly = on;});
    el('set-team').querySelectorAll('.tm-who button').forEach(function(button){button.disabled = on;});
    el('set-team-save').setAttribute('aria-busy', String(on));
    MarcomUI.setHTML(el('set-team-save'), on ? 'Saving...' : '<i class="ti ti-check" aria-hidden="true"></i> Save names and positions');
  }
  function put(list){
    var at = Date.now(), form = opened;
    busy(true);
    return inOneGo(list, at).then(function(done){
      busy(false);
      if(done.late)return tell(done.late);
      before = {};
      list.forEach(function(c){show(c.part, c.who, c.to);});
      ask(true);
      uiToast('Names and positions saved', done.made.length ? {undo:function(){back(done.made, at);}} : {});
      return true;
    }, function(e){
      busy(false);
      dbSaveFailed(e, 'the names and positions', function(){again(list, form);}, 'Try again');
      return false;
    });
  }
  /* Another computer has changed it from late.from to late.to: that is said, and from there it can be changed here. Where nothing
     else is typed, it stands there. Answers with no: nothing is saved yet. */
  function tell(late){
    var words = late.from + ' has been changed to ' + late.to + (!late.is ? '' : late.is === 'same' ? ' (the same person)' : ' (somebody new)') + ' in the meantime, on another computer. Please look at it once more.';
    shown[late.part + late.who] = late.from;
    show(late.part, late.who, late.to);
    ask(true);
    if(isOpen())say(words);
    else uiToast(words, {duration:12000});
    return false;
  }
  /* After a save that was refused: what stands in the form by now is saved, for it may have been corrected there. In one that was
     opened anew, what was to be saved comes back first, where nothing else has been typed. Without the form it is that alone. */
  function again(list, form){
    if(!isOpen())return put(list);
    if(form !== opened)list.forEach(function(c){
      var box = field(c.part, c.who);
      if(box.value !== shown[c.part + c.who])return;
      box.value = c.to;
      shown[c.part + c.who] = c.from;
      if(c.is)is[c.who] = {it:c.is, of:c.from};
    });
    return save();
  }
  /* made: what the save of that moment has changed itself. What another computer had saved already is not taken back. */
  function back(made, then){
    return inOneGo(made.map(function(c){return {part:c.part, who:c.who, from:c.to, to:c.from, is:'same'};}), Date.now(), then).then(function(done){
      uiToast(done.late ? 'Somebody has changed them in the meantime, on another computer, so nothing was put back.' : 'The names and positions are back');
    }, function(e){
      dbSaveFailed(e, 'the names and positions', function(){back(made, then);}, 'Try again');
    });
  }
  /* Only what was changed is written, and only when it is still what the form has shown: two computers never write over each
     other. Otherwise nothing is. Answers with made, the changes that were written here, and late, what has become of one in the
     meantime. undo: the moment of the save that is taken back, as long as it is the last one of that name. It was the same person
     all the time, then, and the name from in between stays known: somebody may have written it down since. */
  function inOneGo(list, at, undo){
    return MarcomOnce.save(function(turn){
      return turn.get(teamRef).then(function(there){
        var data = there.exists && there.data() || {}, out = {}, done = {made:[], late:null};
        list.forEach(function(c){
          var now = tidy((data[c.part] || {})[c.who]) || standard(c.part, c.who), before = (data.before || {})[c.who] || [], last = before[before.length - 1] || {};
          /* Another computer has saved the same already. Of a name it has to have said the same, too. */
          if(now === c.to && !undo && (c.part !== 'names' || !!last.same === (c.is === 'same')))return;
          if(now !== c.from || undo && c.part === 'names' && last.until !== undo){
            done.late = done.late || {part:c.part, who:c.who, from:c.from, to:now, is:c.part === 'names' && alike(now, c.to) && (last.same ? 'same' : 'new')};
            return;
          }
          done.made.push(c);
          out[c.part + '.' + c.who] = c.to;
          if(c.part !== 'names')return;
          if(undo)before = before.slice(0, -1).concat(Object.assign({}, last, {same:true}));
          out['before.' + c.who] = before.concat({name:now, until:at, same:c.is === 'same'}).slice(-EARLIER);
        });
        if(done.late || !done.made.length)return done;
        if(there.exists)turn.update(teamRef, out);
        else turn.set(teamRef, whole(out));
        return done;
      });
    });
  }
  /* 'names.dew' as part of a document that is not there yet. */
  function whole(out){
    return Object.keys(out).reduce(function(data, path){
      var at = path.split('.');
      (data[at[0]] = data[at[0]] || {})[at[1]] = out[path];
      return data;
    }, {});
  }

  root.MarcomTeam = {fill:fill, heard:heard, typed:typed, left:left, pick:pick, save:save};
})(window);
