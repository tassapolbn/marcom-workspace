/* The names and positions of the team, one place for both (plan 28).
   Step 164: Boss changes them in Team Settings. They are kept in dept_settings/team, for each place of the team (boss, dew,
   o, junior): names, positions, and before, the names that place had earlier, the oldest first, each with until (the moment
   it was changed) and same: the same person is called otherwise now, or somebody new has come. The standard ones are in
   MEMBERS in index.html, where memberName and memberRole answer every other script. */
(function(root){
  'use strict';
  var LETTERS = {names:24, positions:60}, EARLIER = 20; /* so many names from before are kept for each place */
  var shown = {};    /* what the app has put into the fields of the form */
  var is = {};       /* what was said there to "Who is it?": 'same' or 'new', by place */
  var saving = false;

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
      var from = saved(part, who), to = wanted(part, who);
      if(from !== to)list.push({part:part, who:who, from:from, to:to});
    });
    return list;
  }
  /* Settings have been opened: all fields show what is saved. */
  function fill(){
    if(!el('set-team').firstChild)el('set-team').innerHTML = MEMBER_ORDER.map(rowHTML).join('');
    each(function(part, who){field(part, who).value = shown[part + who] = saved(part, who);});
    is = {};
    say('');
    ask();
  }
  /* A name or a position has come from the database. A field in which something else stands by now keeps that. */
  function heard(){
    if(!el('set-team') || !el('set-team').firstChild)return;
    each(function(part, who){
      var now = saved(part, who);
      if(now === shown[part + who])return;
      if(field(part, who).value === shown[part + who])field(part, who).value = now;
      if(part === 'names')delete is[who]; /* that was said of another name */
      shown[part + who] = now;
    });
    ask(true);
  }
  function say(words){el('set-team-msg').textContent = words;}

  /* Another name can mean two things, and only Boss knows which. It decides what stands on everything from before. It is asked
     once the field has been left: until then it is not clear how the name ends. typing: only the questions that stand there
     already go along, and the fields are left as they are. */
  function ask(typing){
    if(!typing)each(function(part, who){field(part, who).value = wanted(part, who);});
    MEMBER_ORDER.forEach(function(who){
      var box = el('set-who-' + who), from = saved('names', who), to = wanted('names', who), other = !alike(from, to), words = is[who];
      el('set-row-' + who).setAttribute('aria-label', from);
      if(!other)delete is[who];
      box.hidden = !other || (!!typing && box.hidden);
      if(box.hidden)return;
      el('set-asks-' + who).textContent = to + ' was ' + from + ' until now. Who is it?';
      ['same', 'new'].forEach(function(which){
        var button = el('set-' + which + '-' + who);
        button.classList.toggle('on', words === which);
        button.setAttribute('aria-pressed', String(words === which));
      });
      box.querySelector('p').textContent = words === 'same' ? 'Old messages, ticks and approvals show the new name too.'
        : words === 'new' ? 'Old messages, ticks and approvals keep the name ' + from + '. Everything from now on says ' + to + '.' : '';
    });
  }
  function typed(){
    say('');
    ask(true);
  }
  function left(){ask();}
  function pick(who, which){
    is[who] = which;
    say('');
    ask();
  }

  /* ---- Saving ---- */
  /* Answers with yes when everything that stands in the fields is saved, also when nothing had to be. */
  function save(){
    var list = changes(), names, twice, open;
    if(saving || !editable(['team'], 'The names and positions'))return Promise.resolve(false);
    ask();
    say('');
    if(!list.length){
      say('Nothing has been changed.');
      return Promise.resolve(true);
    }
    list.forEach(function(c){if(c.part === 'names')c.is = alike(c.from, c.to) ? 'same' : is[c.who];});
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
  function busy(on){
    saving = on;
    el('set-team-save').setAttribute('aria-busy', String(on));
    MarcomUI.setHTML(el('set-team-save'), on ? 'Saving...' : '<i class="ti ti-check" aria-hidden="true"></i> Save names and positions');
  }
  function put(list){
    var at = Date.now();
    busy(true);
    return inOneGo(list, at).then(function(late){
      busy(false);
      if(late){
        say(late.from + ' has been changed to ' + late.now + ' in the meantime, on another computer. Please look at it once more.');
        return false;
      }
      uiToast('Names and positions saved', {undo:function(){back(list, at);}});
      return true;
    }, function(e){
      busy(false);
      dbSaveFailed(e, 'the names and positions', function(){put(list);}, 'Try again');
      return false;
    });
  }
  function back(list, at){
    return inOneGo(list.map(function(c){return {part:c.part, who:c.who, from:c.to, to:c.from};}), at, true).then(function(late){
      uiToast(late ? late.from + ' has been changed to ' + late.now + ' in the meantime, so nothing was put back.' : 'The names and positions are back');
    }, function(e){
      dbSaveFailed(e, 'the names and positions', function(){back(list, at);}, 'Try again');
    });
  }
  /* Only what was changed is written, and only when it is still what the form has shown: two computers never write over each
     other. Otherwise nothing is, and the answer is what has become of it. undo: the name from before, which was put down at
     that moment, goes out again. */
  function inOneGo(list, at, undo){
    return MarcomOnce.save(function(turn){
      return turn.get(teamRef).then(function(there){
        var data = there.exists && there.data() || {}, out = {}, late = null;
        list.forEach(function(c){
          var now = tidy((data[c.part] || {})[c.who]) || standard(c.part, c.who), before = (data.before || {})[c.who] || [];
          if(now === c.to)return; /* saved already */
          if(now !== c.from){
            late = late || {from:c.from, now:now};
            return;
          }
          out[c.part + '.' + c.who] = c.to;
          if(c.part !== 'names')return;
          out['before.' + c.who] = undo ? before.filter(function(b){return b.until !== at;})
            : before.concat({name:now, until:at, same:c.is === 'same'}).slice(-EARLIER);
        });
        if(late || !Object.keys(out).length)return late;
        if(there.exists)turn.update(teamRef, out);
        else turn.set(teamRef, whole(out));
        return null;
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
