/* A very small page for tests: enough of the DOM to run the real drawing and movement code together.
   Positions come from layout(el), which the test gives. Animations are only written down: they run
   when the test says so, and, as in a browser, a cancelled one is reported later, not at once. */
const VOID = new Set(['input', 'br', 'img', 'hr']);
const unescape = text => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const empty = { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };

export function miniDom({ layout = () => null } = {}) {
  const later = [];
  let focused = null;
  class Text {
    constructor(data) { this.data = data; this.parentNode = null; }
    get textContent() { return this.data; }
    get outerHTML() { return escape(this.data); }
    get nextSibling() { return sibling(this); }
    remove() { detach(this); }
  }
  const detach = node => {
    if (node.parentNode) node.parentNode.childNodes.splice(node.parentNode.childNodes.indexOf(node), 1);
    node.parentNode = null;
  };
  const sibling = node => node.parentNode ? node.parentNode.childNodes[node.parentNode.childNodes.indexOf(node) + 1] || null : null;
  class Element {
    constructor(tag) {
      this.localName = tag; this.tagName = tag.toUpperCase(); this.map = new Map(); this.childNodes = []; this.parentNode = null;
      this.animations = []; this.offset = { x: 0, y: 0 }; this.ownerDocument = document;
      this.style = { setProperty(name, value) { this[name] = value; }, getPropertyValue(name) { return this[name] ?? ''; }, removeProperty(name) { delete this[name]; } };
      if (tag === 'template') this.content = new Element('fragment');
    }
    get children() { return this.childNodes.filter(node => node instanceof Element); }
    get firstChild() { return this.childNodes[0] || null; }
    get firstElementChild() { return this.children[0] || null; }
    get lastElementChild() { return this.children.at(-1) || null; }
    get nextSibling() { return sibling(this); }
    get nextElementSibling() { const all = this.parentNode ? this.parentNode.children : []; return all[all.indexOf(this) + 1] || null; }
    get previousElementSibling() { const all = this.parentNode ? this.parentNode.children : []; return all[all.indexOf(this) - 1] || null; }
    get isConnected() { for (let el = this; el; el = el.parentNode) if (el === document.body) return true; return false; }
    getAttribute(name) { return this.map.has(name) ? this.map.get(name) : null; }
    setAttribute(name, value) { this.map.set(name, String(value)); }
    removeAttribute(name) { this.map.delete(name); }
    hasAttribute(name) { return this.map.has(name); }
    get attributes() { return [...this.map].map(([name, value]) => ({ name, value })); }
    get className() { return this.getAttribute('class') || ''; }
    set className(value) { this.setAttribute('class', value); }
    get id() { return this.getAttribute('id') || ''; }
    set id(value) { this.setAttribute('id', value); }
    get lang() { return this.getAttribute('lang') || ''; }
    set lang(value) { this.setAttribute('lang', value); }
    get hidden() { return this.map.has('hidden'); }
    set hidden(value) { if (value) this.map.set('hidden', ''); else this.map.delete('hidden'); }
    get draggable() { return this.held ?? this.getAttribute('draggable') === 'true'; }
    set draggable(value) { this.held = value; }
    get defaultSelected() { return this.map.has('selected'); }
    get options() { return this.querySelectorAll('option'); }
    get selectedIndex() { return this.chosen ?? Math.max(0, this.options.findIndex(option => option.defaultSelected)); }
    set selectedIndex(value) { this.chosen = value; }
    get dataset() {
      const name = key => 'data-' + key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
      return new Proxy({}, { get: (_, key) => this.getAttribute(name(key)) ?? undefined, set: (_, key, value) => { this.setAttribute(name(key), value); return true; } });
    }
    get classList() {
      const el = this, names = () => el.className.split(/\s+/).filter(Boolean), put = list => { el.className = list.join(' '); };
      return {
        contains: name => names().includes(name),
        add: (...add) => put([...new Set([...names(), ...add])]),
        remove: (...gone) => put(names().filter(name => !gone.includes(name))),
        toggle(name, force = !names().includes(name)) { if (force) this.add(name); else this.remove(name); return force; },
      };
    }
    get textContent() { return this.childNodes.map(node => node.textContent).join(''); }
    set textContent(value) { [...this.childNodes].forEach(detach); if (value !== '') this.appendChild(new Text(String(value))); }
    get outerHTML() {
      return '<' + this.localName + [...this.map].map(([name, value]) => ' ' + name + '="' + escape(value) + '"').join('') + '>'
        + (VOID.has(this.localName) ? '' : this.innerHTML + '</' + this.localName + '>');
    }
    get innerHTML() { return this.childNodes.map(node => node.outerHTML).join(''); }
    set innerHTML(html) {
      const into = this.content || this;
      [...into.childNodes].forEach(detach);
      let at = into;
      for (const m of html.matchAll(/<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)((?:\s+[a-zA-Z-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
        if (m[5] !== undefined) at.appendChild(new Text(unescape(m[5])));
        else if (m[1]) { if (at.localName !== m[2]) throw Error('unexpected </' + m[2] + '> in <' + at.localName + '>'); at = at.parentNode; }
        else if (m[2]) {
          const el = at.appendChild(new Element(m[2]));
          for (const [, name, value = ''] of m[3].matchAll(/([a-zA-Z-]+)(?:="([^"]*)")?/g)) el.setAttribute(name, unescape(value));
          if (!VOID.has(m[2]) && !m[4]) at = el; /* <circle/> closes itself */
        }
      }
      if (at !== into) throw Error('<' + at.localName + '> is not closed');
    }
    appendChild(node) { return this.insertBefore(node, null); }
    insertBefore(node, before) {
      detach(node);
      this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node);
      node.parentNode = this;
      return node;
    }
    removeChild(node) { detach(node); return node; }
    after(node) { this.parentNode.insertBefore(node, this.nextSibling); }
    remove() { detach(this); }
    replaceWith(node) { this.parentNode.insertBefore(node, this); detach(this); }
    contains(node) { for (; node; node = node.parentNode) if (node === this) return true; return false; }
    cloneNode() { const copy = new Element('template'); copy.innerHTML = this.outerHTML; return copy.content.firstElementChild; }
    isEqualNode(node) { return this.outerHTML === node.outerHTML; }
    matches(selector) {
      /* What stands in brackets is put aside first, so that a comma or a space in it does not count. */
      const aside = [], short = selector.replace(/\[(?:"(?:\\.|[^"\\])*"|[^\]"])*\]|:not\([^()]*\)|:focus-visible/g, part => '\0' + (aside.push(part) - 1) + '\0');
      return short.split(',').some(one => {
        const steps = one.trim().split(/\s*(>)\s*|\s+/), last = steps.pop();
        const back = text => text.replace(/\0(\d+)\0/g, (_, i) => aside[i]);
        if (steps.length) { /* a > b: straight inside; a b: anywhere inside */
          const straight = steps.pop() === '>', outer = back(steps.map(step => step ?? ' ').join(''));
          let up = this.parentNode;
          while (!straight && up instanceof Element && !up.matches(outer)) up = up.parentNode;
          if (!(up instanceof Element && up.matches(outer))) return false;
        }
        const m = last.match(/^(\*|[a-z0-9]*)((?:[.#][\w-]+)*)((?:\0\d+\0)*)$/);
        if (!m) throw Error('selector not known here: ' + selector);
        return (!m[1] || m[1] === '*' || m[1] === this.localName)
          && (m[2].match(/[.#][\w-]+/g) || []).every(name => name[0] === '#' ? this.id === name.slice(1) : this.classList.contains(name.slice(1)))
          && [...m[3].matchAll(/\0(\d+)\0/g)].every(([, i]) => {
            if (aside[i] === ':focus-visible') return document.activeElement === this && !document.byMouse;
            if (aside[i][0] === ':') return !this.matches(aside[i].slice(5, -1));
            const [, name, quoted, value = quoted] = aside[i].match(/^\[([\w-]+)(?:="((?:\\.|[^"\\])*)"|=([\w-]+))?\]$/) || [];
            if (!name) throw Error('selector not known here: ' + selector);
            return this.map.has(name) && (value === undefined || this.map.get(name) === value.replace(/\\(.)/g, '$1'));
          });
      });
    }
    closest(selector) { for (let el = this; el instanceof Element; el = el.parentNode) if (el.matches(selector)) return el; return null; }
    querySelectorAll(selector) { return this.children.flatMap(el => [...(el.matches(selector) ? [el] : []), ...el.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
    getBoundingClientRect() {
      const r = this.isConnected && layout(this);
      if (!r) return { ...empty };
      const left = r.left + this.offset.x, top = r.top + this.offset.y;
      return { left, top, width: r.width, height: r.height, right: left + r.width, bottom: top + r.height };
    }
    focus(options) { focused = this; this.lastFocus = options; }
    blur() { if (focused === this) focused = document.body; }
    getClientRects() { const r = this.getBoundingClientRect(); return r.width || r.height ? [r] : []; }
    animate(frames, options) {
      const el = this, animation = { el, frames: JSON.parse(JSON.stringify(frames)), options: typeof options === 'number' ? { duration: options } : { ...options }, state: 'running',
        cancel() { if (this.state === 'idle') return; this.state = 'idle'; el.offset = { x: 0, y: 0 }; later.push(() => this.oncancel?.()); },
        finish() { this.state = 'finished'; el.offset = { x: 0, y: 0 }; this.onfinish?.(); } };
      this.animations.push(animation);
      return animation;
    }
  }
  const document = {
    visibilityState: 'visible',
    /* As in a browser: what leaves the page takes the focus with it. */
    get activeElement() { return focused && focused.isConnected === false ? document.body : focused; },
    set activeElement(el) { focused = el; },
    createElement: tag => new Element(tag),
    getElementById: id => find(document.body, id),
    querySelector: selector => document.body.querySelector(selector),
    querySelectorAll: selector => document.body.querySelectorAll(selector),
  };
  const find = (el, id) => el.id === id ? el : el.children.reduce((found, child) => found || find(child, id), null);
  document.body = new Element('body');
  return { document, Element, reports() { while (later.length) later.shift()(); } };
}
