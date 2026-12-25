/* Preserve focused controls and decorated nodes across identical live updates. */
(function(root){
  'use strict';
  var rendered = new WeakMap();
  /* glide: what travels when the list changes, see glide in assets/ui-motion.js (step 121).
     A row that is pushed along sideways, named by its data-keep, stays where it was, and the keyboard
     stays on its button, known by what it does (step 127). */
  function setHTML(element, html, glide){
    if(!element || rendered.get(element) === html)return false;
    /* Not the shapes of what is to come (step 128): nobody has pushed them along, and asking where a row
       stands makes the browser work out the whole page. */
    function rows(run){
      if(element.querySelectorAll)Array.prototype.forEach.call(element.querySelectorAll('[data-keep]'), function(row){if(!row.closest('.gh-box'))run(row);});
    }
    function draw(){
      var at = {}, on = root.document && root.document.activeElement, does;
      if(on && on !== element && element.contains(on) && on.matches(':focus-visible'))does = on.getAttribute('onclick');
      rows(function(row){at[row.dataset.keep] = row.scrollLeft;});
      element.innerHTML = html;
      rendered.set(element, html);
      rows(function(row){if(at[row.dataset.keep])row.scrollLeft = at[row.dataset.keep];});
      on = does && Array.prototype.find.call(element.querySelectorAll('[onclick]'), function(el){return el.getAttribute('onclick') === does;});
      if(on)on.focus({preventScroll:true});
    }
    if(glide && root.MarcomMotion)root.MarcomMotion.glide(element, draw, glide);
    else draw();
    return true;
  }
  root.MarcomUI = Object.assign(root.MarcomUI || {}, {setHTML:setHTML});
})(window);
