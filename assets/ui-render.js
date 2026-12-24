/* Preserve focused controls and decorated nodes across identical live updates. */
(function(root){
  'use strict';
  var rendered = new WeakMap();
  /* glide: what travels when the list changes, see glide in assets/ui-motion.js (step 121). */
  function setHTML(element, html, glide){
    if(!element || rendered.get(element) === html)return false;
    function draw(){
      element.innerHTML = html;
      rendered.set(element, html);
    }
    if(glide && root.MarcomMotion)root.MarcomMotion.glide(element, draw, glide);
    else draw();
    return true;
  }
  root.MarcomUI = Object.assign(root.MarcomUI || {}, {setHTML:setHTML});
})(window);
