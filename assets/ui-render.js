/* Preserve focused controls and decorated nodes across identical live updates. */
(function(root){
  'use strict';
  var rendered = new WeakMap();
  /* The keyboard stays on its button, known by what it does, while element is drawn again (step 127), also in several
     parts, one after the other (step 141). */
  function keepFocus(element, draw){
    var on = root.document && root.document.activeElement, does;
    if(on && on !== element && element.contains(on) && on.matches(':focus-visible'))does = on.getAttribute('onclick');
    draw();
    on = does && Array.prototype.find.call(element.querySelectorAll('[onclick]'), function(el){return el.getAttribute('onclick') === does;});
    if(on)on.focus({preventScroll:true});
  }
  /* glide: what travels when the list changes, see glide in assets/ui-motion.js (step 121).
     A row that is pushed along sideways, named by its data-keep, stays where it was. */
  function setHTML(element, html, glide){
    if(!element || rendered.get(element) === html)return false;
    /* Not the shapes of what is to come (step 128): nobody has pushed them along, and asking where a row
       stands makes the browser work out the whole page. */
    function rows(run){
      if(element.querySelectorAll)Array.prototype.forEach.call(element.querySelectorAll('[data-keep]'), function(row){if(!row.closest('.gh-box'))run(row);});
    }
    function draw(){
      var at = {};
      rows(function(row){at[row.dataset.keep] = row.scrollLeft;});
      keepFocus(element, function(){element.innerHTML = html;});
      rendered.set(element, html);
      rows(function(row){if(at[row.dataset.keep])row.scrollLeft = at[row.dataset.keep];});
    }
    if(glide && root.MarcomMotion)root.MarcomMotion.glide(element, draw, glide);
    else draw();
    return true;
  }
  /* Between a press and its click the boards stand still (step 168). What is pressed would move away from under the pointer, and
     the click would go to something else: a step typed on a card is added by the very press that leaves its field. press says that
     somebody is pressing just now; when no end of it is heard, it counts for a second. */
  var held = [], timer = 0;
  function over(ms){
    clearTimeout(timer);
    timer = setTimeout(function(){
      root.MarcomUI.press = false;
      held.splice(0).forEach(function(run){run();});
    }, ms);
  }
  /* At once, or as soon as what is being pressed has done its work. */
  function afterPress(run){
    if(root.MarcomUI.press)held.push(run);
    else run();
  }
  if(root.addEventListener){
    root.addEventListener('mousedown', function(){root.MarcomUI.press = true;over(1000);}, true);
    root.addEventListener('mouseup', function(){over(0);}, true);
    root.addEventListener('dragend', function(){over(0);}, true);
    root.addEventListener('click', function(){root.MarcomUI.press = false;}, true); /* what the click does is seen at once */
  }
  root.MarcomUI = Object.assign(root.MarcomUI || {}, {setHTML:setHTML, keepFocus:keepFocus, afterPress:afterPress, press:false});
})(window);
