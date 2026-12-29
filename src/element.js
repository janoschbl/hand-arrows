// <hand-arrow for="#start" line="curl">click here!</hand-arrow>
// The same note as annotate(), written as an element, so it works in every framework and in plain HTML.
import { annotate } from './index.js';

const TEXT = ['side', 'container', 'shape', 'color', 'font', 'line', 'pen', 'head', 'avoid'], NUMBER = ['radius', 'thumb', 'size', 'stroke', 'gap', 'tilt', 'seed', 'delay'];
const KEBAB = { 'z-index': 'zIndex' }, OFF = { 'no-animation': 'animate', 'no-auto-avoid': 'autoAvoid' };
const words = v => { const l = v.split(/[\s,]+/).filter(Boolean); return l.length > 1 ? l : l[0]; };
const Base = globalThis.HTMLElement ?? class {}; // on a server there is nothing to define

/** The drawing appears next to the target, the element is only its source. A style sheet instead of an inline style, so that hydration finds the markup unchanged. */
let sheet;
function hideSource(root) {
  if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync('hand-arrow{display:none!important}'); }
  if (root.adoptedStyleSheets && !root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}

export class HandArrow extends Base {
  static observedAttributes = ['for', 'text', 'hidden', ...TEXT, ...NUMBER, ...Object.keys(KEBAB), ...Object.keys(OFF)];

  /** The note behind this element, with inspect() and update(). null while the element is not in the page. */
  note = null;
  #queued = false;
  #watch = null;
  #target;

  /** An element, a selector or a function, for targets that no selector can name. Wins over `for`. */
  get target() { return this.#target; }
  set target(v) { this.#target = v; this.#later(); }

  connectedCallback() {
    // a property set before the element was defined
    if (Object.hasOwn(this, 'target')) { const v = this.target; delete this.target; this.target = v; }
    hideSource(this.getRootNode());
    this.#watch = new MutationObserver(() => this.#later());
    this.#watch.observe(this, { childList: true, characterData: true, subtree: true });
    this.#later();
  }
  disconnectedCallback() {
    this.#watch?.disconnect();
    // frameworks move elements by removing and adding them
    queueMicrotask(() => { if (!this.isConnected) { this.note?.destroy(); this.note = null; } });
  }
  attributeChangedCallback() { this.#later(); }

  #later() {
    if (this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => { this.#queued = false; if (this.isConnected) this.#apply(); });
  }
  #apply() {
    const o = { text: this.getAttribute('text') ?? this.textContent.trim().replace(/[ \t]*\n[ \t]*/g, ' '), target: this.#target ?? this.#named() };
    for (const k of TEXT) o[k] = this.hasAttribute(k) ? (k === 'side' || k === 'line' ? words(this.getAttribute(k)) : this.getAttribute(k)) : undefined;
    for (const k of NUMBER) o[k] = this.hasAttribute(k) ? +this.getAttribute(k) : undefined;
    for (const k in KEBAB) o[KEBAB[k]] = this.hasAttribute(k) ? +this.getAttribute(k) : undefined;
    for (const k in OFF) o[OFF[k]] = this.hasAttribute(k) ? false : undefined;
    if (!o.text) { this.note?.destroy(); this.note = null; return; }
    if (this.note) this.note.update(o); else this.note = annotate(o);
    if (this.hidden) this.note.hide(); else this.note.show();
  }
  /** `for` takes a selector or, like a label, a bare id. Without it the element before this one is meant. */
  #named() {
    const v = this.getAttribute('for');
    if (!v) return this.previousElementSibling;
    if (/^[\w-]+$/.test(v) && document.getElementById(v)) return '#' + CSS.escape(v);
    return v;
  }
}
if (globalThis.customElements && !customElements.get('hand-arrow')) customElements.define('hand-arrow', HandArrow);
