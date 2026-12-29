// hand-arrows: hand-drawn notes with an arrow that is always placed by measurement. See README.md.
import { convex, distance, draw, hash, label, outline, polygonOutline, random, rectShape, sideCosts, solve, again } from './place.js';
import { HEADS, LINES, PENS } from './lines.js';
import { inspectNote, findViolations } from './check.js';

const SVG = 'http://www.w3.org/2000/svg', OWN = 'data-hand-arrow';
const FONT = 'Hand, "Gochi Hand", cursive';
/** The page did not bring the handwriting: load the copy that lies next to this file. */
function bringFont() {
  if (!document.fonts?.add || [...document.fonts].some(f => /^["']?(Hand|Gochi Hand)["']?$/.test(f.family))) return;
  document.fonts.add(new FontFace('Hand', `url(${new URL('./fonts/hand.woff2', import.meta.url).href})`, { display: 'block' }));
}
const CONTROL = 'button,input,select,textarea,video,iframe,[role=button],[role=slider],[role=switch]';
const QUIET = 200; // ms without scroll or resize before a note may change its place for a nicer one

/** All notes on the page, in creation order. Shared when the module is loaded twice. */
const page = (globalThis.__handArrows ||= { notes: [] }), first = page.annotate && { ...page };
const notes = page.notes;

/* ---------- reading the page ---------- */

const num = v => parseFloat(v) || 0;
const viewport = () => {
  const d = document.documentElement;
  return [d.clientWidth, document.compatMode === 'CSS1Compat' ? d.clientHeight : innerHeight];
};
const find = v => typeof v === 'string' ? document.querySelector(v) : v;
/** Runs a function of the page. An error in it must not stop the other notes. */
const failed = new WeakSet();
const ask = f => { try { return f(); } catch (e) { if (!failed.has(f)) { failed.add(f); console.error('hand-arrows: a target or avoid function failed', e); } return null; } };
const isRoot = el => el === document.body || el === document.documentElement;

/** Computed corner radii [tl, tr, br, bl] as [rx, ry], reduced like CSS does when they do not fit. */
function cornerRadii(cs, w, h) {
  const r = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(c => {
    const p = cs[`border${c}Radius`].split(' '), px = (v, s) => v.endsWith('%') ? num(v) / 100 * s : num(v);
    return [px(p[0], w), px(p[1] || p[0], h)];
  });
  const f = Math.min(1, w / (r[0][0] + r[1][0]), w / (r[2][0] + r[3][0]), h / (r[0][1] + r[3][1]), h / (r[1][1] + r[2][1]));
  return r.map(([x, y]) => [x * f || 0, y * f || 0]);
}
function shapeRadii(shape, radius, w, h) {
  const r = shape === 'circle' ? [w / 2, h / 2] : shape === 'pill' ? Array(2).fill(Math.min(w, h) / 2) : Array(2).fill(Math.min(radius || 0, w / 2, h / 2));
  return [r, r, r, r];
}

/** Border box of an element with its real rotation and scale: {w, h, map(point in box) -> viewport}. */
function elementBox(el) {
  const rects = el.getClientRects();
  // an inline link over two lines: aim at its largest piece
  const r = rects.length > 1 ? [...rects].sort((a, b) => b.width * b.height - a.width * a.height)[0] : el.getBoundingClientRect();
  const plain = { w: r.width, h: r.height, k: 1, map: p => [r.left + p[0], r.top + p[1]] };
  let w = el.offsetWidth, h = el.offsetHeight;
  if (rects.length > 1 || w === undefined || !w || !h || Math.min(w, h) > 60 && Math.abs(w - r.width) < .6 && Math.abs(h - r.height) < .6) return plain;
  let m = new DOMMatrix();
  for (let e = el; e; e = e.parentElement || e.getRootNode().host) {
    const cs = getComputedStyle(e);
    if (cs.transform === 'none' && cs.rotate === 'none' && cs.scale === 'none') continue;
    const t = new DOMMatrix();
    if (cs.rotate !== 'none') { const a = cs.rotate.split(' '); if (a.length > 1) return plain; t.rotateSelf(num(a[0])); }
    if (cs.scale !== 'none') { const s = cs.scale.split(' ').map(Number); t.scaleSelf(s[0], s[1] ?? s[0]); }
    if (cs.transform !== 'none') t.multiplySelf(new DOMMatrix(cs.transform));
    m = t.multiply(m);
  }
  // offsetWidth is rounded: get the exact size back from the measured bounds
  const [A, B, C, D] = [m.a, m.b, m.c, m.d].map(Math.abs), det = A * D - B * C;
  if (Math.abs(det) > .3 * (A * D + B * C)) { const ex = (D * r.width - C * r.height) / det, ey = (A * r.height - B * r.width) / det; if (Math.abs(ex - w) < 1 && Math.abs(ey - h) < 1) { w = ex; h = ey; } }
  const ew = Math.abs(m.a) * w + Math.abs(m.c) * h, eh = Math.abs(m.b) * w + Math.abs(m.d) * h;
  const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
  if (Math.abs(ew - r.width) > 2 || Math.abs(eh - r.height) > 2) return { ...plain, k: r.width / w }; // css zoom, 3d
  return { w, h, k: 1, map: ([x, y]) => [cx + m.a * (x - w / 2) + m.c * (y - h / 2), cy + m.b * (x - w / 2) + m.d * (y - h / 2)] };
}

const watched = new WeakSet();
/** What the note points at, in viewport coordinates. null when there is nothing to point at. */
function readTarget(n) {
  const { target, shape, radius, thumb } = n.o;
  if (typeof target === 'function') {
    const r = ask(target);
    if (!r) return null;
    if (r.points) return { points: r.points, w: 0, h: 0 };
    const w = r.width ?? r.right - r.left, h = r.height ?? r.bottom - r.top;
    if (!(w > 0 && h > 0)) return null;
    return { w, h, radii: shapeRadii(shape || r.shape, radius ?? r.radius, w, h), map: p => [r.left + p[0], r.top + p[1]] };
  }
  const el = n.target = n.target?.isConnected && typeof target !== 'string' ? n.target : find(target);
  if (!el?.isConnected) return null;
  if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
    // fading in with the Web Animations API sends no event
    for (const a of document.getAnimations?.() || []) if (a.effect?.target?.contains?.(el) && !watched.has(a) && a.effect.getComputedTiming().endTime < Infinity) { watched.add(a); a.finished.then(wakeLazily, () => {}); }
    return null;
  }
  let { w, h, k, map } = elementBox(el);
  if (!(w > 0 && h > 0)) return null;
  const cs = getComputedStyle(el);
  if (thumb && el.type === 'range') {
    const lo = +el.min || 0, hi = el.max === '' ? 100 : +el.max, f = hi > lo ? (el.value - lo) / (hi - lo) : 0, box = map;
    const x = (w - thumb) * (cs.direction === 'rtl' ? 1 - f : f), y = (h - thumb) / 2;
    return { el, w: thumb, h: thumb, radii: shapeRadii(shape || 'circle', radius, thumb, thumb), map: p => box([p[0] + x, p[1] + y]) };
  }
  const round = shape || /^(circle|ellipse)$/.test(el.tagName) && 'circle';
  return { el, w, h, map, radii: round || radius != null ? shapeRadii(round, radius, w, h) : cornerRadii(cs, w / k, h / k).map(r => [r[0] * k, r[1] * k]) };
}

/** Container coordinates -> viewport, measured with three probes, so every transform is included. */
function readMatrix(n) {
  const [o, x, y] = n.probes.map(p => p.getBoundingClientRect());
  const a = (x.left - o.left) / 100, b = (x.top - o.top) / 100, c = (y.left - o.left) / 100, d = (y.top - o.top) / 100, det = a * d - b * c;
  return {
    a, b, c, d, e: o.left, f: o.top, scale: Math.sqrt(Math.abs(det)),
    to: ([px, py]) => { const x = px - o.left, y = py - o.top; return [(d * x - c * y) / det, (a * y - b * x) / det]; },
    from: ([x, y]) => [a * x + c * y + o.left, b * x + d * y + o.top],
  };
}

const painted = cs => cs.backgroundImage !== 'none' || !/^(transparent|rgba\(.*, 0\))$/.test(cs.backgroundColor) || cs.boxShadow !== 'none' || num(cs.borderTopWidth) || num(cs.borderLeftWidth) || num(cs.borderBottomWidth);
/** Rects that count as content: text lines, controls, pictures. A plain wrapper is not in the way, its text is. */
function pieces(root, { auto, skip, limit = 6000, targets = [] }) {
  const out = [];
  let seen = 0;
  const add = (r, el, clip, text = false) => {
    const x0 = Math.max(r.left, clip[0]), y0 = Math.max(r.top, clip[1]), x1 = Math.min(r.right, clip[2]), y1 = Math.min(r.bottom, clip[3]);
    if (x1 - x0 > 1 && y1 - y0 > 1) out.push({ el, text, r: [x0, y0, x1, y1] });
  };
  // outer: what cuts off absolutely positioned descendants, which ignore an unpositioned scroller
  const walk = (el, clip, outer) => {
    if (seen++ > limit) { out.cut = true; return; }
    if (el === skip || el.hasAttribute(OWN) || /^(script|style|template|noscript|br|option)$/i.test(el.tagName)) return;
    if (auto && el.getAttribute('aria-hidden') === 'true') return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || auto && (cs.visibility === 'hidden' || cs.opacity === '0' || /fixed|sticky/.test(cs.position) && el !== root && !targets.some(t => el.contains(t)))) return;
    if (cs.position === 'absolute') clip = outer;
    const holds = skip && el.contains(skip), r = el.getBoundingClientRect();
    if (auto && r.width <= 2 && r.height <= 2 && cs.overflow !== 'visible') return; // text only for screen readers
    const media = /^(img|svg|canvas|video|picture|iframe|object)$/i.test(el.tagName);
    if (!holds && (el.matches(CONTROL) || media)) {
      // of a slider only the track is visible, not the tall invisible box around it
      if (el.type === 'range' && r.width > r.height) { const y = (r.top + r.bottom) / 2, k = Math.min(6, r.height / 2); add({ left: r.left, right: r.right, top: y - k, bottom: y + k }, el, clip); }
      else if (!auto || !media || r.width * r.height < auto) add(r, el, clip);
      return;
    }
    if (!holds && cs.display !== 'inline' && painted(cs)) {
      if (!auto) return add(r, el, clip);
      if (el !== root && r.width > 40 && r.height > 24) { add(r, el, clip); const p = out[out.length - 1]; if (p?.el === el) p.area = true; }
    }
    // overflow of the body belongs to the viewport and cuts off nothing here
    if (cs.overflowX !== 'visible' && cs.display !== 'inline' && !isRoot(el)) clip = [Math.max(clip[0], r.left), Math.max(clip[1], r.top), Math.min(clip[2], r.right), Math.min(clip[3], r.bottom)];
    if (cs.position !== 'static' || cs.transform !== 'none') outer = clip;
    for (const c of (el.shadowRoot || el).childNodes) {
      if (c.nodeType === 1) walk(c, clip, outer);
      else if (c.nodeType === 3 && c.data.trim()) { const g = document.createRange(); g.selectNodeContents(c); for (const q of g.getClientRects()) add(q, el, clip, true); }
    }
  };
  walk(root, [-1e6, -1e6, 1e6, 1e6], [-1e6, -1e6, 1e6, 1e6]);
  return out;
}

let structure = 1; // goes up when the page content may have changed
const avoidCache = new WeakMap();
function avoidRects(n) {
  const out = [];
  n.avoidEls = [];
  for (const item of [n.o.avoid ?? []].flat()) {
    if (typeof item === 'function') { for (const r of [ask(item) ?? []].flat()) out.push([r.left, r.top, r.right ?? r.left + r.width, r.bottom ?? r.top + r.height]); continue; }
    for (const el of typeof item === 'string' ? document.querySelectorAll(item) : item?.nodeType ? [item] : item ?? []) {
      if (n.target && n.target.contains(el)) continue;
      n.avoidEls.push(el);
      out.push(...solid(el, n.target && el.contains(n.target) ? n.target : null));
    }
  }
  return out;
}
/** What an element covers, remembered relative to its corner, so a moving element costs one read. */
function solid(el, skip) {
  if (skip) return pieces(el, { skip }).map(p => p.r);
  const r = el.getBoundingClientRect(), c = avoidCache.get(el);
  if (c && c.v === structure && Math.abs(c.w - r.width) < .5 && Math.abs(c.h - r.height) < .5) return c.list.map(q => [q[0] + r.left, q[1] + r.top, q[2] + r.left, q[3] + r.top]);
  const list = pieces(el, {}).map(p => p.r);
  avoidCache.set(el, { v: structure, w: r.width, h: r.height, list: list.map(q => [q[0] - r.left, q[1] - r.top, q[2] - r.left, q[3] - r.top]) });
  return list;
}

const floats = { v: 0, list: [] };
/** Fixed and sticky things of the page (header, chat button) lie over the note, so it has to stay clear of them. */
function floating(n, fresh) {
  if (n.pinned) return [];
  if (floats.v !== structure || fresh) {
    floats.v = structure; floats.list = [];
    const w = document.createTreeWalker(document.body, 1, e => {
      if (e.hasAttribute(OWN) || e.namespaceURI === SVG) return 2;
      const cs = getComputedStyle(e);
      if (cs.display === 'none') return 2;
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return 3;
      if (cs.visibility !== 'hidden' && cs.opacity !== '0') floats.list.push(e);
      return 2;
    });
    w.nextNode();
  }
  return floats.list.filter(e => e.isConnected && !e.contains(n.container) && !(n.target && e.contains(n.target))).flatMap(e => solid(e));
}

let autoCache = new WeakMap(), signature = '';
/** Text and controls of the container that nobody listed in avoid. Kept in container coordinates. */
function autoShapes(n, m) {
  let c = autoCache.get(n.scope);
  if (!c || c.v !== structure || c.pinned !== n.pinned) {
    const found = readAuto(n);
    n.cut = found.cut;
    const list = found.map(p => ({ el: p.el, text: p.text, area: p.area, s: rectIn(m, ...p.r) }));
    signature += list.map(p => flat([p.s.x0, p.s.y0, p.s.x1, p.s.y1])).join();
    autoCache.set(n.scope, c = { v: structure, pinned: n.pinned, list });
  }
  return c.list;
}
function readAuto(n) {
  const [w, h] = viewport(), r = isRoot(n.scope) ? { width: w, height: h } : n.scope.getBoundingClientRect();
  return pieces(n.scope, { auto: Math.max(1, r.width * r.height * .3), targets: notes.filter(o => o.scope === n.scope && o.target).map(o => o.target) });
}
/** Things the target lies on or in cannot be avoided: a card around it, the canvas behind it. */
const inTheWay = (v, el, thumb) => {
  const cx = (v.x0 + v.x1) / 2, cy = (v.y0 + v.y1) / 2;
  return ({ el: e, text, r }) => e?.type === 'range' ? thumb || e !== el : !(el && e && (el.contains(e) || !text && e.contains(el))) && !(cx > r[0] && cx < r[2] && cy > r[1] && cy < r[3]);
};
const rectIn = (m, x0, y0, x1, y1) => convex([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(m.to));

/** Limits in viewport coordinates. hard: always; view: what is visible right now. */
function readBounds(n, t) {
  const [vw, vh] = viewport(), root = document.scrollingElement || document.documentElement;
  if (n.chainOf !== structure) {
    n.chainOf = structure; n.fixed = !!n.pinned; n.clips = [];
    for (let e = n.container; e && !isRoot(e); e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.position === 'fixed') n.fixed = true;
      if (e !== n.container && cs.overflowX !== 'visible') n.clips.push([e, /auto|scroll/.test(cs.overflowX + cs.overflowY)]);
    }
  }
  let hard = [-scrollX, -scrollY, Math.max(vw, root.scrollWidth) - scrollX, Math.max(vh, root.scrollHeight) - scrollY], view = [0, 0, vw, vh];
  if (n.fixed) hard = [...view];
  if (n.pinned) return { hard, turned: null, whole: true, seen: 1, view };
  const cut = (b, r) => [Math.max(b[0], r.left), Math.max(b[1], r.top), Math.min(b[2], r.right), Math.min(b[3], r.bottom)];
  let turned = null;
  if (!isRoot(n.container)) {
    const r = n.container.getBoundingClientRect(), b = elementBox(n.container), p = b.map([0, 0]), q = b.map([b.w, 0]);
    if (Math.abs(p[1] - q[1]) > 1) turned = [[0, 0], [b.w, 0], [b.w, b.h], [0, b.h]].map(b.map); else hard = cut(hard, r);
    if (getComputedStyle(n.container).overflowX !== 'visible' && /auto|scroll/.test(getComputedStyle(n.container).overflowY)) { view = cut(view, r); hard = [r.left - n.container.scrollLeft, r.top - n.container.scrollTop, r.left - n.container.scrollLeft + n.container.scrollWidth, r.top - n.container.scrollTop + n.container.scrollHeight]; }
  }
  for (const [e, scrolls] of n.clips) { const r = e.getBoundingClientRect(); view = cut(view, r); if (!scrolls) hard = cut(hard, r); }
  const seen = Math.max(0, Math.min(t.x1, view[2]) - Math.max(t.x0, view[0])) * Math.max(0, Math.min(t.y1, view[3]) - Math.max(t.y0, view[1])) / ((t.x1 - t.x0) * (t.y1 - t.y0) || 1);
  if (t.x1 > view[0] && t.x0 < view[2]) { hard[0] = Math.max(hard[0], view[0]); hard[2] = Math.min(hard[2], view[2]); }
  const whole = t.y0 >= view[1] - 1 && t.y1 <= view[3] + 1;
  return { hard, turned, whole, seen, view: [hard[0], Math.max(hard[1], view[1]), hard[2], Math.min(hard[3], view[3])] };
}
const planesOf = s => s.edges.map(([x, y, ux, uy]) => [-uy, ux, x * uy - y * ux]);

/* ---------- label sizes ---------- */

let fonts = 1, pen;
/** Ink size of a line at font size 1, from the canvas, so no layout is needed. */
function ink(text, family) {
  pen ||= document.createElement('canvas').getContext('2d');
  pen.font = `400 100px ${family}`;
  const m = pen.measureText(text);
  return { text, left: m.actualBoundingBoxLeft / 100, w: Math.max(.05, (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100), top: m.actualBoundingBoxAscent / 100, bottom: m.actualBoundingBoxDescent / 100 };
}
/** Splits words into n lines with the shortest possible longest line. */
function wrap(words, n, width) {
  const memo = new Map();
  const go = (i, k) => {
    if (k === 1) return [width(words.slice(i).join(' ')), [words.slice(i).join(' ')]];
    const key = i * 9 + k;
    if (memo.has(key)) return memo.get(key);
    let best = null;
    for (let j = i + 1; j <= words.length - k + 1; j++) { const a = words.slice(i, j).join(' '), r = go(j, k - 1), w = Math.max(width(a), r[0]); if (!best || w < best[0]) best = [w, [a, ...r[1]]]; }
    memo.set(key, best);
    return best;
  };
  return go(0, n)[1];
}
function makeLabels(n, vw) {
  const family = getComputedStyle(n.el).fontFamily, size = n.o.size || Math.max(28, Math.min(36, 26 + vw * .005));
  const key = [n.o.text, family, size, fonts, n.o.stroke, n.tilt].join('|');
  if (n.labelKey === key) return n.labels;
  n.labelKey = key;
  const given = String(n.o.text).split('\n').map(s => s.trim()).filter(Boolean), words = given.join(' ').split(/\s+/), sets = [];
  if (given.length > 1) sets.push(given);
  else for (let k = 1; k <= Math.min(4, words.length); k++) sets.push(wrap(words, k, t => ink(t, family).w));
  const inks = sets.map(s => s.map((t, i) => ({ ...ink(t, family), y: i }))), widest = l => Math.max(...l.map(x => x.w));
  const list = [], smallest = Math.min(size, 17);
  inks.forEach((lines, i) => {
    if (i < inks.length - 1 && widest(lines) > 13) return; // nobody writes a note as one endless line
    for (const [k, c] of [[1, 0], [.88, .35], [.77, .7], [.67, 1.05]]) {
      const fs = size * k;
      // a long line tilts less, so that its end does not climb away
      if (fs >= smallest || k === 1) list.push(label(fs, lines, n.tilt * Math.min(1, 5 / widest(lines)), n.o.stroke || Math.max(2.2, fs * .1), c + i * 1.3));
    }
  });
  return n.labels = list.sort((a, b) => a.cost - b.cost);
}

/* ---------- one pass: read everything, then compute, then write ---------- */

const flat = b => b.map(v => v.toFixed(1)).join();
function read(n) {
  // the page rendered itself anew: move into the new container
  if (!n.el.isConnected || !n.container.isConnected) { const e = find(typeof n.o.target === 'function' ? n.o.container || '.hero' : n.o.target); if (e?.isConnected) n.setup(); }
  const t = readTarget(n);
  if (!n.el.isConnected || !t) return n.now = { why: 'target-missing' };
  const m = readMatrix(n);
  if (!(m.scale > .01)) return n.now = { why: 'container-hidden' };
  const view = t.points ? convex(t.points) : outline(t.w, t.h, t.radii, t.map);
  const b = readBounds(n, view);
  const target = t.points ? polygonOutline(t.points.map(m.to)) : outline(t.w, t.h, t.radii, p => m.to(t.map(p)));
  const planes = r => [...(r[2] > r[0] && r[3] > r[1] ? planesOf(rectIn(m, ...r)) : [[0, 0, -1]]), ...(b.turned ? planesOf(convex(b.turned.map(m.to))) : [])];
  const free = inTheWay(view, t.el, n.o.thumb), local = inTheWay(target, t.el, n.o.thumb);
  const avoid = avoidRects(n).filter(r => free({ r })).map(r => rectIn(m, ...r)), over = floating(n).filter(r => free({ r })).map(r => rectIn(m, ...r));
  const auto = [], areas = [];
  if (n.o.autoAvoid !== false) for (const o of autoShapes(n, m)) {
    if (o.area) { if (t.el?.contains(o.el)) continue; const holds = o.el.contains(t.el || null) || distance(o.s, (target.x0 + target.x1) / 2, (target.y0 + target.y1) / 2) < 0; areas.push({ ...o.s, holds }); }
    else if (local({ el: o.el, text: o.text, r: [o.s.x0, o.s.y0, o.s.x1, o.s.y1] })) auto.push(o.s);
  }
  // clipped by a scroller between target and container: nothing to point at right now
  let clipped = false;
  if (t.el) for (let e = t.el.parentElement; e && e !== n.container && !isRoot(e); e = e.parentElement) {
    if (e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1 || getComputedStyle(e).overflowX === 'visible') continue;
    const r = e.getBoundingClientRect();
    if (view.x1 < r.left + 4 || view.x0 > r.right - 4 || view.y1 < r.top + 4 || view.y0 > r.bottom - 4) clipped = true;
  }
  if (clipped) return n.now = { why: 'target-clipped' };
  const [vw] = viewport();
  n.now = {
    m, target, seen: b.seen, whole: b.whole, hard: planes(b.hard), view: planes(b.view), obstacles: [...avoid, ...auto], over, areas, labels: makeLabels(n, vw),
    move: flat([target.x0, target.y0, target.x1, target.y1, target.pts[0][0], target.pts[0][1]]),
    room: [b.hard, b.view].map(r => flat(r.map((v, i) => v - (i % 2 ? m.f : m.e)))).join('/'),
    above: over.map(o => flat([o.x0, o.y0, o.x1, o.y1])).join('/'),
    blocked: avoid.map(o => flat([o.x0, o.y0, o.x1, o.y1])).join('/'),
  };
}

function place(n, now, calm, before) {
  const s = n.now;
  if (s.why) return settle(n, null, s.why);
  const key = [s.move, calm ? s.room + s.above : '', s.blocked, notes.map(o => o === n || !o.wanted || !o.now?.move ? '' : o.now.move).join('/'), structure, n.labelKey, before, calm, n.fresh].join('§');
  if (key === n.key) return false;
  const changed = n.move !== s.move;
  n.key = key; n.move = s.move;
  const others = [];
  // shapes of a note in another container go through viewport coordinates
  const bring = (o, shape) => o.container === n.container && o.pinned === n.pinned ? shape : convex(shape.pts.map(p => s.m.to(o.now.m.from(p))));
  for (const o of notes) if (o !== n && o.wanted && o.now && !o.now.why) {
    const c = bring(o, o.now.target);
    if (distance(s.target, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2) > 0) others.push(c);
  }
  for (const o of notes) {
    if (o === n) break;
    if (!o.geo || !o.wanted || !o.now?.m) continue;
    const mine = others.length;
    others.push(o.geo.shape);
    if (o.geo.curve) { const c = [...o.geo.curve]; for (let i = 0; i < c.length - 1; i += 2) { const q = c.slice(i, i + 3); others.push(rectShape(Math.min(...q.map(p => p[0])) - 2, Math.min(...q.map(p => p[1])) - 2, Math.max(...q.map(p => p[0])) + 2, Math.max(...q.map(p => p[1])) + 2)); } for (const b of o.geo.barbs) others.push(rectShape(b[0] - 2, b[1] - 2, b[0] + 2, b[1] + 2)); }
    for (let i = mine; i < others.length; i++) others[i] = bring(o, others[i]);
  }
  const P = { target: s.target, labels: s.labels, obstacles: [...s.obstacles, ...(calm && s.seen > 0 ? s.over : []), ...others], areas: s.areas, sides: sideCosts(n.o.side), gap: n.o.gap ?? 8, lean: n.lean, bow: n.bow, skew: n.skew, head: n.spread, lines: n.lines, flip: n.flip, wide: PENS[n.pen].wide, more: PENS[n.pen].more, big: HEADS[n.tip] * (n.pen === 'brush' && n.tip === 'open' ? 1.15 : 1), bounds: calm && s.whole ? s.view : s.hard };
  let g = null;
  if (n.recipe && !(n.fresh && calm)) g = again(P, n.recipe);
  if (g && calm && (!g.curve || g.line !== n.lines[0])) g = null; // a label without arrow or a simpler line is only a stopgap: look for something better
  if (!g) {
    if (n.recipe === null && changed && now < n.retry) { clearTimeout(n.later); n.later = setTimeout(() => calls.wake(0), n.retry - now); n.key = ''; return settle(n, null, 'no-space'); }
    if (s.whole || s.seen > 0) g = solve({ ...P, bounds: s.view });
    if (!g?.curve && !s.whole) { const h = solve({ ...P, bounds: s.hard }); if (h && (!g || h.curve)) g = h; }
    if (calm) n.fresh = false;
    // when it is crowded, try less and less often while things move
    n.wait = g?.curve ? QUIET : Math.min(2000, (n.wait || QUIET) * 2);
    n.retry = now + n.wait;
  }
  return settle(n, g, g ? g.curve ? null : 'no-space-for-arrow' : 'no-space');
}

const set = (el, k, v) => { if (el.getAttribute(k) !== v) el.setAttribute(k, v); };
/** Keeps the result for the writing phase. */
function settle(n, g, why) {
  const jump = n.geo && g && JSON.stringify(n.recipe) !== JSON.stringify(g.recipe), was = n.write;
  if (g || why === 'no-space') n.recipe = g ? g.recipe : null;
  n.geo = g; n.why = why;
  if (!g) { n.key = why === 'no-space' ? n.key : ''; n.write = { off: true }; return !was?.off; }
  n.write = { g, jump: jump || was && !was.done && was.jump };
  return true;
}

function write(n) {
  const w = n.write;
  if (!w || w.done) return;
  w.done = true;
  if (w.off) { n.svg.style.visibility = 'hidden'; n.status = 'hidden'; return; }
  const { g } = w, L = g.label, lines = L.lines, body = [g.recipe.s, L.fs, lines.length, n.labelKey].join('|');
  n.svg.style.transform = `translate(${g.x.toFixed(2)}px,${g.y.toFixed(2)}px)`;
  if (n.body !== body) {
    n.body = body;
    n.text.replaceChildren(...lines.map(l => {
      const t = document.createElementNS(SVG, 'tspan'), side = g.recipe.s;
      // lines stay flush with the side the arrow starts from
      const x = side === 'l' ? -L.hw : side === 'r' ? L.hw - l.w * L.fs : -l.w * L.fs / 2;
      t.setAttribute('x', (x + l.left * L.fs).toFixed(2));
      t.setAttribute('y', (-L.hh + (lines[0].top + l.y) * L.fs).toFixed(2));
      t.style.unicodeBidi = 'plaintext';
      t.textContent = l.text;
      return t;
    }));
    n.text.style.fontSize = L.fs + 'px';
    n.text.setAttribute('transform', `rotate(${(L.tilt * 180 / Math.PI).toFixed(3)})`);
    n.svg.style.strokeWidth = L.stroke;
  }
  const d = draw(g, n.seed, { pen: n.pen, tip: n.tip, flip: n.flip });
  set(n.shaft, 'd', d ? d.shaft : ''); set(n.head, 'd', d ? d.head : '');
  paint(n, 'ink', n.shaft, d?.ink); paint(n, 'cap', n.head, d?.cap);
  if (n.mask) set(n.mask.firstChild.firstChild, 'd', d ? d.shaft : '');
  n.status = d ? 'arrow' : 'label';
  n.at = [g.x, g.y];
  if (!n.wanted) return;
  if (n.drawn) { n.svg.style.visibility = ''; if (w.jump && !still()) n.svg.animate({ opacity: [0, 1] }, 180); }
}
/** Paints ink over a centre line. The centre line stays in the page, unpainted, for measuring. */
function paint(n, name, line, ink) {
  line.style.stroke = ink ? 'none' : 'inherit';
  if (!ink) { n[name]?.remove(); n[name] = null; return; }
  if (!n[name]) { n[name] = document.createElementNS(SVG, 'path'); n[name].setAttribute('data-ink', name); n[name].style.cssText = INK; n.svg.append(n[name]); }
  set(n[name], 'd', ink.d);
  n[name].style.fill = ink.fill ? 'currentColor' : 'none';
  n[name].style.stroke = ink.w ? 'currentColor' : 'none'; n[name].style.strokeWidth = ink.w;
}
const INK = 'stroke-linecap:round;stroke-linejoin:round;transform:none;transition:none;opacity:1;filter:none';
let masks = 0;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Draws the note the first time its target is on screen. */
function reveal(n) {
  if (n.drawn || !n.wanted || !n.geo || !(n.now.seen > .15)) return;
  n.drawn = true;
  n.svg.style.visibility = '';
  if (still() || n.o.animate === false) return;
  const t0 = n.o.delay ?? 250, o = { fill: 'backwards', easing: 'ease-out' };
  const line = [{ strokeDasharray: '0 2', opacity: 0 }, { strokeDasharray: '.01 2', opacity: 1, offset: .01 }, { strokeDasharray: '1.01 2', opacity: 1 }];
  let shaft = n.shaft;
  // a line with loops is longer: draw it at about the same speed of the hand
  const ms = n.geo.curve ? Math.max(520, Math.min(1100, n.shaft.getTotalLength() * 3.4)) : 520;
  if (n.ink) {
    // ink that is not one plain stroke is uncovered along the centre line
    const m = document.createElementNS(SVG, 'defs'), id = `hand-arrow-${++masks}`;
    m.innerHTML = `<mask id="${id}" maskUnits="userSpaceOnUse" x="-3000" y="-3000" width="6000" height="6000"><path pathLength="1" d="${n.shaft.getAttribute('d')}" style="fill:none;stroke:#fff;stroke-width:${n.geo.label.stroke * 2.4 + 5};stroke-linecap:round;stroke-linejoin:round"/></mask>`;
    n.svg.append(m); n.mask = m; n.ink.style.mask = `url(#${id})`; shaft = m.firstChild.firstChild;
  }
  n.anims = [
    n.text.animate({ opacity: [0, 1] }, { ...o, delay: t0, duration: 260 }),
    shaft.animate(line, { ...o, delay: t0 + 180, duration: ms }),
    n.cap ? n.cap.animate({ opacity: [0, 1] }, { ...o, delay: t0 + 160 + ms, duration: 140 }) : n.head.animate(line, { ...o, delay: t0 + 160 + ms, duration: 240 }),
  ];
  if (n.mask) n.anims[1].finished.catch(() => {}).then(() => { n.mask.remove(); n.mask = null; if (n.ink) n.ink.style.mask = ''; });
}

/* ---------- when to work: asleep unless something moved ---------- */

let until = 0, disturbed = -1e4, dirty = false, collected = -1e4, pause = 150, lastSignature = '', lazy = 0, asleep = true, waiting = [];
const channel = typeof document === 'undefined' || typeof MessageChannel === 'undefined' ? null /* on a server an open channel would keep the process alive */ : new MessageChannel();
// A frame asked for after this one is painted runs behind the page's own animation callbacks, so
// a target that moves in a canvas is read after it moved. When the page is too busy for that
// message to arrive in time, the frame asked for right away does the work.
let early = 0, late = 0;
const go = () => { cancelAnimationFrame(early); cancelAnimationFrame(late); early = late = 0; tick(); };
if (channel) channel.port1.onmessage = () => { if (early && !late) late = requestAnimationFrame(go); };
const next = () => { if (early) return; early = requestAnimationFrame(() => { if (!late) go(); }); channel?.port2.postMessage(0); };

const calls = { wake(ms = QUIET + 20) { until = Math.max(until, performance.now() + ms); asleep = false; next(); } };
const wakeLazily = () => { dirty = true; if (asleep) lazy ||= setTimeout(() => { lazy = 0; calls.wake(0); }, Math.max(100, collected + pause - performance.now())); };


const polls = n => n.wanted && (typeof n.o.target === 'function' || n.o.thumb || [n.o.avoid].flat().some(a => typeof a === 'function'));
const pollKey = n => JSON.stringify([n.o.target, ...[n.o.avoid].flat()].map(f => { if (typeof f !== 'function') return n.o.thumb && n.target?.value; return [ask(f) ?? []].flat().map(r => [r.left, r.top, r.right, r.bottom, r.width, r.height, r.points, r.shape, r.radius]); }));

function tick() {
  const t = performance.now(), live = notes.filter(n => n.wanted && n.ready);
  if (!live.length) { asleep = true; return done(); }
  let work = !asleep;
  for (const n of live) if (polls(n)) { const k = pollKey(n); if (k !== n.pollKey) { n.pollKey = k; work = true; until = Math.max(until, t + QUIET + 20); asleep = false; } }
  if (!work) return next();
  const last = t >= until, calm = t - disturbed >= QUIET;
  // a page that changes all the time without moving any content is looked at less and less often
  const look = dirty && t - collected >= pause;
  if (look) { dirty = false; collected = t; structure++; signature = ''; }
  for (const n of live) read(n);
  if (look) { pause = signature === lastSignature ? Math.min(2000, pause * 2) : 150; lastSignature = signature; }
  let changed = false, before = '';
  for (const n of live) { if (place(n, t, calm, before)) changed = true; before += n.geo ? n.geo.x.toFixed(1) + n.geo.y.toFixed(1) + JSON.stringify(n.recipe) : '-'; }
  for (const n of live) { write(n); reveal(n); }
  if (changed) until = Math.max(until, t + 60);
  for (const n of live) if (calm && !dirty) n.placed = t;
  if (!last || changed) return next();
  asleep = true;
  if (dirty) wakeLazily();
  for (const n of live) fence(n);
  done();
  if (live.some(polls)) next();
}
const idle = () => asleep && !lazy && !early || asleep && !lazy && notes.some(polls);
function done() { const w = waiting; waiting = []; for (const f of w) f(); }

const quit = f => { f.io.disconnect(); for (const s of f.strips || []) s.disconnect(); };
/** Wakes us when an element moves on screen for any reason: a frame of the size of the element is watched. */
function fence(n) {
  const els = [n.target, ...(n.avoidEls || []), ...floats.list].filter(e => e?.isConnected).slice(0, 30);
  n.fences ||= new Map();
  for (const [e, f] of n.fences) if (!els.includes(e)) { quit(f); n.fences.delete(e); }
  const d = document.documentElement, W = d.clientWidth, H = d.clientHeight;
  for (const e of els) {
    const r = e.getBoundingClientRect(), at = flat([r.left, r.top, r.width, r.height, W, H]);
    if (n.fences.get(e)?.at === at) continue;
    if (n.fences.has(e)) quit(n.fences.get(e));
    const f = { at };
    const arm = (threshold, again) => {
      let first = true;
      const cb = ([x]) => {
        if (first) { first = false; if (again && Math.abs(x.intersectionRatio - threshold) > .001) { f.io.disconnect(); arm(x.intersectionRatio || 1e-6, false); } return; }
        n.fences.delete(e); quit(f); calls.wake();
      };
      const o = { rootMargin: [r.top, W - r.right, H - r.bottom, r.left].map(v => -Math.floor(v) + 'px').join(' '), threshold };
      try { f.io = new IntersectionObserver(cb, { ...o, root: document }); } catch { f.io = new IntersectionObserver(cb, o); }
      f.io.observe(e);
    };
    arm(1, true);
    // shrinking stays inside the frame: watch thin strips at the left and right edge as well
    if (e === n.target && r.width > 12 && r.left >= 0 && r.right <= W) {
      const strips = [[r.left, r.left + 2], [r.right - 2, r.right]].map(([a, b]) => {
        let on = null;
        const cb = ([x]) => { if (on === null) on = x.isIntersecting; else if (on !== x.isIntersecting) calls.wake(); }, o = { rootMargin: `0px ${-Math.floor(W - b)}px 0px ${-Math.floor(a)}px` };
        let io; try { io = new IntersectionObserver(cb, { ...o, root: document }); } catch { io = new IntersectionObserver(cb, o); }
        io.observe(e); return io;
      });
      f.strips = strips;
    }
    n.fences.set(e, f);
  }
}

let started = false, lastWidth = 0, sizes;
function start() {
  if (started) return;
  started = true;
  lastWidth = innerWidth;
  const disturb = () => { disturbed = performance.now(); calls.wake(); };
  addEventListener('scroll', e => {
    // content of an inner scroller moves against the container
    if (e.target !== document && notes.some(n => !e.target.contains?.(n.scope))) { dirty = true; pause = 150; }
    disturb();
  }, { capture: true, passive: true });
  addEventListener('resize', () => { if (innerWidth !== lastWidth) { lastWidth = innerWidth; for (const n of notes) n.fresh = true; } dirty = true; pause = 150; disturb(); });
  for (const e of ['transitionend', 'animationend', 'input', 'change', 'toggle', 'load']) addEventListener(e, wakeLazily, { capture: true, passive: true });
  for (const e of ['transitionrun', 'animationstart']) addEventListener(e, () => calls.wake(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => calls.wake());
  const measureAgain = () => { fonts++; pen = null; dirty = true; for (const n of notes) n.fresh = true; calls.wake(); };
  /** The canvas may know a new font later than the page. When the drawn text is not as wide as planned, measure again, a few times at most. */
  const wrong = n => { const L = n.wanted && n.geo?.label; return L && [...n.text.children].some((e, i) => L.lines[i] && Math.abs(e.getComputedTextLength() / L.fs / L.lines[i].w - 1) > .1); };
  let proof;
  const prove = left => { clearTimeout(proof); if (left) proof = setTimeout(() => { if (notes.some(wrong)) measureAgain(); prove(left - 1); }, 300); };
  calls.newFont = () => { measureAgain(); prove(4); };
  document.fonts?.addEventListener?.('loadingdone', calls.newFont);
  sizes = new ResizeObserver(list => {
    for (const { target: e, contentRect: r } of list) for (const n of notes) if (n.container === e && Math.abs((n.width ?? r.width) - r.width) > .5) n.fresh = true;
    for (const { target: e, contentRect: r } of list) for (const n of notes) if (n.container === e) n.width = r.width;
    dirty = true; pause = 150; calls.wake();
  });
  const mine = x => (x.nodeType === 1 ? x : x.parentElement)?.closest?.(`[${OWN}]`);
  new MutationObserver(list => {
    for (const r of list) if (!mine(r.target) && !(r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(x => x.nodeType === 1 && x.hasAttribute(OWN)))) { if (r.type === 'childList') pause = 150; return wakeLazily(); }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true });
}

/* ---------- API ---------- */

/** Keeps the known names. A typo gets a clear message and the plain look, not a broken note. */
function pick(option, given, known, plain) {
  const good = given.filter(v => known.includes(v));
  if (good.length < given.length) console.warn(`hand-arrows: ${option} "${given.filter(v => !known.includes(v)).join('", "')}" is unknown. Use one of: ${known.join(', ')}`);
  return good.length ? good : [plain];
}

/**
 * Puts a hand-drawn note with an arrow next to a target and keeps it right.
 * @param {import('./index.d.ts').Options} options
 * @returns {import('./index.d.ts').Note}
 */
export function annotate(options) {
  if (first) return first.annotate(options); // the module is loaded twice: one engine does all the work
  const el = document.createElement('div'), n = { o: { ...options }, el, wanted: true, fresh: true, status: 'waiting', recipe: undefined, retry: 0 };
  el.setAttribute(OWN, ''); el.setAttribute('aria-hidden', 'true');
  const probe = (x, y) => `<i style="all:unset;position:absolute;left:${x}px;top:${y}px;width:0;height:0"></i>`;
  el.innerHTML = probe(0, 0) + probe(100, 0) + probe(0, 100) + `<svg width="1" height="1" style="all:unset;position:absolute;left:0;top:0;width:1px;height:1px;overflow:visible;pointer-events:none;visibility:hidden;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round"><text style="fill:currentColor;stroke:none;white-space:pre;text-anchor:start;text-rendering:geometricPrecision;font:inherit;letter-spacing:0;transform-origin:0 0;transition:none;opacity:1;filter:none"></text><path pathLength="1" style="fill:none;stroke:inherit;stroke-width:inherit;stroke-linecap:inherit;stroke-linejoin:inherit;transform:none;transition:none;opacity:1;filter:none"/><path pathLength="1" style="fill:none;stroke:inherit;stroke-width:inherit;stroke-linecap:inherit;stroke-linejoin:inherit;transform:none;transition:none;opacity:1;filter:none"/></svg>`;
  n.probes = [...el.querySelectorAll('i')]; n.svg = el.querySelector('svg'); n.text = el.querySelector('text'); [n.shaft, n.head] = el.querySelectorAll('path');
  const setup = () => {
    const o = n.o;
    n.target = typeof o.target === 'function' ? null : find(o.target);
    const old = [n.container, n.target];
    let box = find(o.container), pin = null;
    if (!box && n.target) {
      // a dialog lies above everything, so the note must be inside it. Something fixed gets a fixed note.
      for (let e = n.target; e && !isRoot(e) && !box && !pin; e = e.parentElement) {
        if (e !== n.target && e.matches('.hero,dialog,[popover]')) box = e;
        else if (getComputedStyle(e).position === 'fixed') pin = e;
        else if (e !== n.target) { const cs = getComputedStyle(e); if (cs.position !== 'static' && /auto|scroll/.test(cs.overflowY) && e.clientHeight > 160) box = e; }
      }
    }
    box ||= n.target ? document.body : document.querySelector('.hero') || document.body;
    n.pinned = pin; n.scope = pin && pin !== n.target ? pin : box;
    n.container = box;
    for (const e of old) if (e && e !== box && e !== n.target && !notes.some(x => x !== n && (x.container === e || x.target === e))) sizes.unobserve(e);
    n.seed = o.seed ?? hash(String(o.text));
    const rnd = random(n.seed);
    n.tilt = (o.tilt ?? -(3 + rnd() * 2)) * Math.PI / 180; n.lean = (2 + rnd() * 3) * Math.PI / 180;
    n.bow = .85 + rnd() * .35; n.skew = .92 + rnd() * .16; n.spread = (28 + rnd() * 6) * Math.PI / 180; n.flip = (rnd() < .5 ? -1 : 1) * (.82 + rnd() * .38);
    n.lines = pick('line', [o.line ?? 'arc'].flat(), Object.keys(LINES), 'arc'); if (!n.lines.includes('arc')) n.lines.push('arc');
    [n.pen] = pick('pen', [o.pen ?? 'pen'], Object.keys(PENS), 'pen'); [n.tip] = pick('head', [o.head ?? 'open'], Object.keys(HEADS), 'open');
    el.style.cssText = `all:initial;direction:ltr;position:${pin ? 'fixed' : 'absolute'};left:0;top:0;width:0;height:0;pointer-events:none;user-select:none;-webkit-user-select:none;z-index:${o.zIndex ?? (pin && +getComputedStyle(pin).zIndex + 1 || 5)};color:${o.color || 'inherit'};font:400 32px/1 ${o.font || FONT};transition:opacity .25s;opacity:${n.wanted ? 1 : 0};visibility:${n.wanted ? 'visible' : 'hidden'}`;
    if (el.parentElement !== box) box.append(el);
    n.fresh = true; n.key = ''; n.labelKey = ''; n.chainOf = 0;
    sizes.observe(box); if (n.target) sizes.observe(n.target);
  };
  start();
  n.setup = setup;
  setup();
  notes.push(n);
  let gone = false;
  // the size of the text is only known with its font; do not wait forever for it
  const family = o => o.font || FONT;
  if (!n.o.font) bringFont();
  const font = Promise.resolve(document.fonts?.load(`400 32px ${family(n.o)}`, String(n.o.text))).catch(() => {});
  font.then(() => { if (n.ready && !gone) calls.newFont(); }); // later than the wait below. Safari sends no loadingdone for it
  Promise.race([font, new Promise(r => setTimeout(r, 1200))]).then(() => { if (!gone) { n.ready = true; calls.wake(0); } });
  let timer = 0;
  return n.api = {
    el,
    update(more) { if (gone) return; if (more) { Object.assign(n.o, more); setup(); } dirty = true; n.key = ''; n.fresh = true; calls.wake(); },
    hide() { if (gone || !n.wanted) return; n.wanted = false; el.style.opacity = 0; clearTimeout(timer); timer = setTimeout(() => { el.style.visibility = 'hidden'; }, 260); for (const f of n.fences?.values() || []) quit(f); n.fences = null; calls.wake(0); },
    show() { if (gone || n.wanted) return; clearTimeout(timer); n.wanted = true; el.style.visibility = 'visible'; el.style.opacity = 1; n.key = ''; if (n.write) n.write.done = false; dirty = true; calls.wake(); },
    destroy() { if (gone) return; gone = true; clearTimeout(timer); clearTimeout(n.later); el.remove(); notes.splice(notes.indexOf(n), 1); for (const f of n.fences?.values() || []) quit(f); for (const e of [n.container, n.target]) if (e && !notes.some(x => x.container === e || x.target === e)) sizes.unobserve(e); calls.wake(0); },
    inspect: () => inspect(n.api)[0],
  };
}

/** Measured facts about every note (or one), from what is really drawn. */
export function inspect(note) {
  if (first) return first.inspect(note);
  return notes.filter(n => !note || n.api === note).map(n => inspectNote(n, { readTarget, readMatrix, readBounds, avoidRects, floating, readAuto, inTheWay, notes }));
}
/** {ok, violations, warnings, notes}. ok is false when anything drawn is wrong. */
export const check = note => findViolations(inspect(note));
/** Resolves when all notes are placed and drawn. */
export async function settled() {
  if (first) return first.settled();
  await new Promise(r => setTimeout(r, 0));
  // with a target that never stops moving there is no rest: placed and drawn is enough
  const from = performance.now(), ready = () => notes.every(n => n.ready) && (idle() || performance.now() - from > 600 && notes.every(n => !n.wanted || n.placed > from));
  for (let i = 0; i < 100 && !ready(); i++) await Promise.race([new Promise(r => waiting.push(r)), new Promise(r => setTimeout(r, 100))]);
  await Promise.all(notes.flatMap(n => n.anims || []).map(a => a.finished.catch(() => {})));
}
if (!first) Object.assign(page, { annotate, inspect, check, settled });
