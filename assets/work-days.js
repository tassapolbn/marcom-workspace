/* Step 132: the school's working days. A day is written '2026-12-25'. Saturdays, Sundays and the closed days
   do not count. The closed days are one list for the team, which Boss can change in Settings. */
(function(root){
  'use strict';
  var DAY = 86400000;
  /* The school year 2026 to 2027, as Boss confirmed it; used until a list is saved. */
  var closed = {}, SCHOOL = ['2026-10-16', '2026-12-07', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29',
    '2026-12-30', '2026-12-31', '2027-01-01', '2027-02-19', '2027-04-07', '2027-04-08', '2027-04-09', '2027-04-12',
    '2027-04-13', '2027-04-14', '2027-04-15', '2027-06-04'];

  /* Counted in UTC, where every day has 24 hours. */
  function time(day){return Date.parse(day + 'T00:00:00Z');}
  function text(ms){return new Date(ms).toISOString().slice(0, 10);}
  /* The day at the school of a moment as the server writes it down ('2026-12-16T19:00:00.000Z'): in Bangkok it is seven hours
     later all the year round, so that is the 17th. */
  function dayOf(moment){
    var ms = Date.parse(moment);
    return ms ? text(ms + 7 * 3600000) : '';
  }
  function add(day, n){return text(time(day) + n * DAY);}
  function off(day){return new Date(time(day)).getUTCDay() % 6 === 0 || !!closed[day];}
  /* The day itself when the school is open, else the nearest one that is: before it (-1) or after it (1). */
  function move(day, way){
    while(off(day))day = add(day, way);
    return day;
  }
  /* The working days after the first day, the last one included: a wait that began today has lasted none.
     Not further back than three years, so a year typed wrongly does not hold the page up. */
  function between(from, to){
    var n = 0, end = time(to);
    for(var t = Math.max(time(from), end - 1100 * DAY) + DAY; t <= end; t += DAY)if(!off(text(t)))n++;
    return n;
  }
  function set(days){
    closed = {};
    (days || SCHOOL).forEach(function(day){closed[day] = true;});
  }
  function list(){return Object.keys(closed).sort();}
  set();

  /* ---- Closed days in Settings, for Boss ---- */
  var LIST = 'closed days';
  /* Days with nothing but a weekend between them are one holiday. */
  function holidays(){
    return list().reduce(function(all, day){
      var last = all[all.length - 1];
      if(last && between(last.to, day) === 0){last.to = day;last.days.push(day);}
      else all.push({from:day, to:day, days:[day]});
      return all;
    }, []);
  }
  function name(holiday){return fmtDate(holiday.from) + (holiday.to === holiday.from ? '' : ' to ' + fmtDate(holiday.to));}
  function rowsHTML(){
    var coming = holidays().filter(function(h){return h.to >= todayStr();});
    if(!coming.length)return '<div class="cd-none">All the closed days here have passed. Please add those of the new school year.</div>';
    return coming.map(function(h){
      return '<div class="cd-row"><span>' + name(h) + '</span><small>' + h.days.length + (h.days.length === 1 ? ' day' : ' days') + '</small>'
        + '<button type="button" class="icon-btn del" title="Remove" aria-label="Remove ' + name(h) + '" onclick="MarcomDays.remove(\'' + h.from + '\')"><i class="ti ti-trash" aria-hidden="true"></i></button></div>';
    }).join('');
  }
  function draw(){
    var rows = document.getElementById('cd-rows');
    if(rows)rows.innerHTML = rowsHTML();
  }
  /* These days are put into the list or taken out of it, as it stands in the database at that moment, and nothing else in it is
     touched: so Undo leaves alone what has come since. The first time there is no list yet, and the one of the app begins it. */
  function save(days, closes, said, undo){
    var doc = db.collection('dept_settings').doc('closed_days');
    return MarcomOnce.save(function(turn){
      return turn.get(doc).then(function(there){
        var now = there.exists ? there.data().days || [] : SCHOOL;
        turn.set(doc, {days:now.filter(function(day){return days.indexOf(day) < 0;}).concat(closes ? days : []).sort()}, {merge:true});
      });
    }).then(function(){
      uiToast(said, undo ? {undo:function(){save(days, !closes, 'The closed days are back');}} : undefined);
      return true;
    }, function(e){
      dbSaveFailed(e, 'the closed days');
      return false;
    });
  }
  function say(message){document.getElementById('cd-msg').textContent = message;}
  function addDays(){
    var from = document.getElementById('cd-from'), to = document.getElementById('cd-to'), days = [];
    var first = from.value, until = to.value, last = until || first;
    function half(field){return !!field.validity && field.validity.badInput;} /* a date that is not complete has no value */
    if(!editable([LIST], 'The closed days'))return;
    if(!first)return say(half(from) ? 'The first day is not complete.' : 'Please choose the first day.');
    if(half(to))return say('The last day is not complete. Please finish it, or empty it for a single day.');
    if(last < first)return say('The last day is before the first.');
    if(time(last) - time(first) > 100 * DAY)return say('That is more than 100 days. Please check the year.');
    for(var day = first; day <= last; day = add(day, 1))if(!off(day))days.push(day);
    if(!days.length)return say('The school is already closed on those days.');
    say('');
    from.value = to.value = '';
    save(days, true, days.length === 1 ? 'Closed day added' : days.length + ' closed days added', true).then(function(ok){
      if(ok || from.value || to.value)return;
      from.value = first; /* to try once more */
      to.value = until;
    });
  }
  function remove(first){
    var holiday = holidays().filter(function(h){return h.from === first;})[0];
    if(!holiday || !editable([LIST], 'The closed days'))return;
    save(holiday.days, false, 'Removed: ' + name(holiday), true);
  }
  function inject(){
    var body = document.querySelector('#settings-modal .modal-body'), box;
    if(!body || document.getElementById('closed-days') || (root.__cur || {}).role !== 'admin')return draw();
    box = document.createElement('div');
    box.id = 'closed-days';
    box.innerHTML = '<div class="form-label"><i class="ti ti-calendar-off" aria-hidden="true"></i> Closed days</div>'
      + '<div class="cd-hint">Days on which the school is closed do not count as working days, and neither do weekends. This is for the whole team.</div>'
      + '<div id="cd-rows"></div>'
      + '<div class="form-row"><div class="form-group"><label class="form-label" for="cd-from">First day</label><input type="date" class="form-input" id="cd-from"></div>'
      + '<div class="form-group"><label class="form-label" for="cd-to">Last day <span class="form-hint">if there are more</span></label><input type="date" class="form-input" id="cd-to"></div></div>'
      + '<button type="button" class="btn btn-navy btn-sm" onclick="MarcomDays.addDays()"><i class="ti ti-plus" aria-hidden="true"></i> Add</button>'
      + '<div id="cd-msg" role="status"></div>';
    body.insertBefore(box, document.getElementById('users-panel'));
    draw();
  }
  var open = root.openSettings, drawnAs = list().join();
  root.openSettings = function(){open();inject();};
  whenAuthed(function(){
    listen(LIST, db.collection('dept_settings').doc('closed_days'), function(doc){
      set(doc.exists ? doc.data().days : null);
    }, function(){
      draw();
      if(drawnAs === list().join())return;
      drawnAs = list().join();
      evRedrawCards();
    });
  });

  root.MarcomDays = {off:off, add:add, move:move, between:between, dayOf:dayOf, set:set, list:list, addDays:addDays, remove:remove};
})(window);
