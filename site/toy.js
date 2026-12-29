const line = 'stroke="#1a1f3d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
const face = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" ${line}><path d="M-11-3v5M11-3v5M-6 9q6 6 12 0"/></g>`;
const star = 'd="M60 21 73.5 45.4 101 51 82 71.5 85.5 99.5 60 87.5 34.5 99.5 38 71.5 19 51 46.5 45.4Z" stroke-linejoin="round"';
export const TOYS = {
  duck: ['Rubber duck', `<path d="M28 64q-8 40 38 40 42 0 42-34-14 10-28 2 8-14 4-28A26 26 0 1 0 40 58Z" fill="#ffd23f" ${line}/><path d="M34 40 14 46q8 12 24 6Z" fill="#ff8a3c" ${line}/><path d="M54 78q18 12 32 0" fill="none" ${line}/><circle cx="54" cy="36" r="4.5" fill="#1a1f3d"/>`],
  mug: ['Mug', `<g fill="none" ${line} style="stroke:var(--text)"><path d="M42 28q-6-8 0-15M62 28q-6-8 0-15"/><path d="M86 52h8a15 15 0 0 1 0 30h-9"/></g><path d="M20 40h66v44a20 20 0 0 1-20 20H40a20 20 0 0 1-20-20Z" fill="#ff8f8a" ${line}/>${face(53, 70)}`],
  cactus: ['Cactus', `<path d="M36 82V68H28a12 12 0 0 1-12-12V44h12v10h10V36a22 22 0 0 1 44 0v26h10V48h12v14a14 14 0 0 1-14 14H82v6Z" fill="#6fd08c" ${line}/><path d="M32 82h56l-7 28H39Z" fill="#ff8a3c" ${line}/><circle cx="60" cy="13" r="8" fill="#ff8fc0" ${line}/>${face(60, 48, .95)}`],
  cookie: ['Cookie', `<path d="M60 12a48 48 0 1 0 48 48q-12 2-15-9-13 1-14-12-14-4-19-27Z" fill="#e9b273" ${line}/><g fill="#7a4a2b"><circle cx="38" cy="38" r="6"/><circle cx="82" cy="80" r="6"/><circle cx="32" cy="82" r="5"/><circle cx="62" cy="32" r="4"/></g>${face(56, 64)}`],
  shroom: ['Mushroom', `<path d="M40 62h40l4 32a14 14 0 0 1-14 14H50a14 14 0 0 1-14-14Z" fill="#fff3df" ${line}/><path d="M10 62a50 48 0 0 1 100 0q0 8-10 8H20q-10 0-10-8Z" fill="#e8483f" ${line}/><g fill="#fff"><circle cx="38" cy="42" r="8"/><circle cx="66" cy="30" r="7"/><circle cx="88" cy="50" r="8"/></g>${face(60, 86, .85)}`],
  egg: ['Fried egg', `<path d="M58 14c20-6 28 12 40 20s10 26 2 34-2 28-20 34-26-8-40-6-28-10-26-28 0-18 6-30 18-18 38-24Z" fill="#fff" ${line}/><circle cx="58" cy="60" r="25" fill="#ffc42e" ${line}/>${face(58, 58, .85)}`],
  pencil: ['Pencil', `<g transform="rotate(28 60 60)"><path d="M43 26V16a9 9 0 0 1 9-9h16a9 9 0 0 1 9 9v10Z" fill="#ff8fc0" ${line}/><path d="M43 36h34v46H43Z" fill="#ffd23f" ${line}/><path d="M43 26h34v10H43Z" fill="#c3cfea" ${line}/><path d="M43 82h34l-17 31Z" fill="#ffe6c4" ${line}/><path d="M55 104h10l-5 9Z" fill="#1a1f3d" ${line}/>${face(60, 56, .9)}</g>`],
  star: ['Star', `<path ${star} fill="#1a1f3d" stroke="#1a1f3d" stroke-width="21"/><path ${star} fill="#ffc42e" stroke="#ffc42e" stroke-width="11"/>${face(60, 62)}`],
  sock: ['Sock', `<path d="M40 24h36v36l24 13a17 17 0 0 1-8 33H64a24 24 0 0 1-24-24Z" fill="#7fb0ff" ${line}/><path d="M86 65.5 100 73a17 17 0 0 1-8 33h-8q-8-20 2-40.5Z" fill="#fff" ${line}/><path d="M35 10h46v17H35Z" fill="#fff" ${line}/><path d="M41 74q12 2 16 13t-4 16" fill="none" ${line}/>${face(59, 46, .9)}`],
  plane: ['Paper plane', `<path d="M50 72 46 104 66 84Z" fill="#a9c2f5" ${line}/><path d="M8 54 112 14 84 98 50 72Z" fill="#fff" ${line}/><path d="M112 14 50 72" fill="none" ${line}/><g transform="rotate(-14 84 64)">${face(85, 63, .66)}</g>`],
  snail: ['Snail', `<path d="M88 50 82 30M102 48l5-19" fill="none" ${line} style="stroke:var(--text)"/><path d="M8 104q14-4 20-16h52V60a14.5 14.5 0 0 1 29 0v26q0 18-18 18Z" fill="#ffd9a0" ${line}/><circle cx="46" cy="60" r="33" fill="#b79cf0" ${line}/><path d="M46 61q0-8 8-7 10 2 8 13-3 12-17 11-17-2-16-19 2-15 17-17" fill="none" ${line}/><g fill="#1a1f3d"><circle cx="82" cy="28" r="5"/><circle cx="107" cy="27" r="5"/></g>${face(95, 66, .65)}`],
  cloud: ['Cloud', `<path d="M32 90a23 23 0 0 1-3-45.5 29 29 0 0 1 55-7A26.5 26.5 0 0 1 88 90Z" fill="#dbe9ff" ${line}/><path d="M40 101l-3 8M60 101l-3 8M80 101l-3 8" fill="none" ${line} style="stroke:var(--ink)"/>${face(59, 64)}`],
  ghost: ['Ghost', `<path d="M24 106V54a36 38 0 0 1 72 0v52l-12-10-12 10-12-10-12 10-12-10Z" fill="#fff" ${line}/><g fill="#ffb3cf"><circle cx="37" cy="63" r="5"/><circle cx="83" cy="63" r="5"/></g><path d="M49 48v6M71 48v6" fill="none" ${line}/><ellipse cx="60" cy="69" rx="6" ry="8" fill="#1a1f3d"/>`],
  pear: ['Pear', `<path d="M60 24c14 0 18 12 20 24 4 14 19 21 19 38 0 18-17 24-39 24s-39-6-39-24c0-17 15-24 19-38 2-12 6-24 20-24Z" fill="#b9df5c" ${line}/><path d="M61 25q-1-10 4-17" fill="none" ${line} style="stroke:var(--text)"/><path d="M66 18q10-16 28-8-9 16-28 8Z" fill="#4fb86c" ${line}/>${face(60, 76)}`],
};

function draw(name, box) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'toy'; b.setAttribute('aria-label', `${TOYS[name][0]}. Drag it, or move it with the arrow keys.`);
  b.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">${TOYS[name][1]}</svg>`; box.append(b);
  return b;
}
const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** A thing that can be dragged with the pointer or moved with the arrow keys. Positions are fractions of the free space. */
export function toy(name, box, x, y, size) {
  const b = draw(name, box), at = { x, y };
  const room = () => [box.clientWidth - b.offsetWidth, box.clientHeight - b.offsetHeight], clamp = v => Math.max(0, Math.min(1, v));
  const put = () => { b.style.width = `clamp(70px, ${size}vw, ${size * 13}px)`; const [w, h] = room(); b.style.transform = `translate(${(at.x * w).toFixed(1)}px, ${(at.y * h).toFixed(1)}px)`; };
  let from = null;
  b.addEventListener('pointerdown', e => { from = { px: e.clientX, py: e.clientY, ...at }; b.setPointerCapture(e.pointerId); b.classList.add('held'); });
  b.addEventListener('pointermove', e => { if (!from) return; const [w, h] = room(); at.x = clamp(from.x + (e.clientX - from.px) / w); at.y = clamp(from.y + (e.clientY - from.py) / h); put(); });
  for (const k of ['pointerup', 'pointercancel']) b.addEventListener(k, () => { from = null; b.classList.remove('held'); });
  b.addEventListener('keydown', e => { const d = KEYS[e.key]; if (!d) return; e.preventDefault(); at.x = clamp(at.x + d[0] * .03); at.y = clamp(at.y + d[1] * .05); put(); });
  b.style.left = b.style.top = 0; put(); new ResizeObserver(put).observe(box);
  return b;
}

/* ---------- toys that may go anywhere on the page ---------- */

const EDGE = 90, STEP = 26; // px at the window edge where the page scrolls along, and one square of the paper per key press
const all = [], limit = (v, max) => Math.max(0, Math.min(max, v));
const size = () => [document.documentElement.clientWidth, document.body.offsetHeight];
const scroll = y => scrollBy({ top: y, behavior: 'instant' });
/** Header, sections and footer with their place on the page. */
const parts = () => [...document.querySelectorAll('body > header, main > section, body > footer')].map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top + scrollY, height: r.height }; });

/**
 * Where text, controls, pictures and cards are: [left, top, right, bottom, element, is it a card] in page coordinates.
 * Toys do not start on top of them, and the notes of the toys keep clear of the ones nearby.
 */
function content() {
  const out = [], add = (r, el, card = false) => { if (r.width > 1 && r.height > 1) out.push([r.left, r.top + scrollY, r.right, r.bottom + scrollY, el, card]); };
  const walk = (el, block) => {
    if (el.matches('.toy, [data-hand-arrow], script')) return;
    const cs = getComputedStyle(el), solid = el.matches('button, input, svg, img');
    if (cs.display === 'none') return;
    if (solid || cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.borderTopWidth !== '0px') add(el.getBoundingClientRect(), block || el, !solid);
    if (solid) return;
    for (const c of el.childNodes) {
      if (c.nodeType === 1) walk(c, block);
      else if (c.nodeType === 3 && c.data.trim()) { block ||= el; const g = document.createRange(); g.selectNodeContents(c); for (const r of g.getClientRects()) add(r, block); }
    }
  };
  for (const p of parts()) walk(p.el, null);
  return out;
}

let queued = 0, C = [];
const REACH = 380; // px around a toy in which its note may lie
const arrange = () => {
  queued = 0; C = content();
  const [W, H] = size(), P = parts();
  const free = (x, y, s, air = 14) => x >= 0 && y >= 0 && x + s <= W && y + s <= H && !C.some(r => x < r[2] + air && x + s > r[0] - air && y < r[3] + air && y + s > r[1] - air);
  for (const t of all) t.arrange({ W, H, free, parts: P, part: sel => P.find(p => p.el.matches(sel)) });
  for (const t of all) t.look();
};
/** While a toy moves, all notes outside the window rest, so that the library has less to measure. Afterwards they come back. */
const resting = new Set();
const rest = held => {
  for (const n of globalThis.__handArrows.notes) {
    if (!n.target || !n.wanted && !resting.has(n)) continue;
    const r = held && n.target !== held && n.target.getBoundingClientRect(), far = r && (r.bottom < -200 || r.top > innerHeight + 200);
    if (far && n.wanted) { resting.add(n); n.api.hide(); } else if (!far && resting.delete(n)) n.api.show();
  }
};
/**
 * The library cannot keep a note clear of the thing its target lies on. But a toy may lie on a word or a button, so
 * what sticks out left and right of the toy is named separately.
 */
function rests([x0, y0, x1, y1]) {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, out = [];
  for (const r of C) if (!r[5] && cx > r[0] && cx < r[2] && cy > r[1] && cy < r[3]) {
    if (x0 - r[0] > 4) out.push([r[0], r[1], x0, r[3]]);
    if (r[2] - x1 > 4) out.push([x1, r[1], r[2], r[3]]);
  }
  return out;
}
/**
 * How many of 72 places around a toy could take a note of this width. The library looks for the best place very
 * thoroughly, and longest where there is none, so it is only asked when a rough look finds some.
 */
function room([x0, y0, x1, y1], w, others) {
  const [W, H] = size(), whole = y0 >= scrollY && y1 <= scrollY + innerHeight, top = whole ? scrollY : 0, end = whole ? scrollY + innerHeight : H, near = [];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = (x1 - x0) / 2, h = 34;
  for (const r of [...C, ...others]) if (r[0] < x1 + REACH && r[2] > x0 - REACH && r[1] < y1 + REACH && r[3] > y0 - REACH && !(cx > r[0] && cx < r[2] && cy > r[1] && cy < r[3])) near.push(r);
  near.push(...rests([x0, y0, x1, y1]));
  const open = (a, b, c, d) => a > 8 && c < W - 8 && b > top + 8 && d < end - 8 && !near.some(r => a < r[2] && c > r[0] && b < r[3] && d > r[1]);
  let n = 0;
  for (let k = 0; k < 24; k++) {
    const dx = Math.cos(k * Math.PI / 12), dy = Math.sin(k * Math.PI / 12), way = [];
    for (let d = half + 16; d < half + 100; d += 14) way.push(open(cx + dx * d - 10, cy + dy * d - 10, cx + dx * d + 10, cy + dy * d + 10));
    for (const [far, steps] of [[44, 3], [66, 4], [90, 6]]) {
      if (way.slice(0, steps).includes(false)) break;
      const lx = cx + dx * (half + far) + dx * w / 2, ly = cy + dy * (half + far) + dy * h / 2;
      if (open(lx - w / 2 - 8, ly - h / 2 - 8, lx + w / 2 + 8, ly + h / 2 + 8)) n++;
    }
  }
  return n;
}
/**
 * Moves an element. On the move this goes through an animation: a changed style attribute would make the library
 * read every section of the page again, many times per second. At rest it is a normal style.
 */
const moves = new WeakMap();
function shift(el, x, y, quick, size) {
  const transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`, a = moves.get(el), look = { transform, ...size }, frames = [look, look];
  if (!quick) { Object.assign(el.style, look); a?.cancel(); moves.delete(el); }
  else if (a) a.effect.setKeyframes(frames);
  else { const n = el.animate(frames, { duration: 1, fill: 'both' }); n.pause(); moves.set(el, n); }
}
/** Four invisible planks around a toy. With them on its avoid list the library knows at once that there is no place, and other arrows still see the toy. */
const wall = () => hidden('div', '<i></i><i></i><i></i><i></i>');
/** Something only the library sees. */
function hidden(tag, html = '') {
  const layer = document.querySelector('.walls') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'walls' }));
  const el = document.createElement(tag); el.innerHTML = html; layer.append(el);
  return el;
}
const soon = () => { queued ||= requestAnimationFrame(arrange); };

/**
 * A toy that can be put down anywhere between header and footer.
 * spot({W, H, free, part}) gives its start as {x, y, size} in page coordinates, or null when there is no room for it.
 * Once moved it stays with the section it was put on.
 * hooks: held() on every grab, placed(shown, moved, page) after every layout.
 * width: about how wide the note is. at(): where the note is right now, [x, y] on the page. opened(): there is room for it again.
 * tight(yes): the toy lies in a narrow place, a plain line is the better wish there.
 * The returned near is a living list of everything around the toy that its note must not cover.
 */
export function pageToy(name, box, spot, hooks = {}) {
  const b = draw(name, box), near = [];
  const covers = [];
  let planks = null, shut = false, slow = 0, jumps = 0, seen = 0, was = null, drawn = [0, 0], x = 0, y = 0, s = 90, home = null, grab = null, loop = 0, last = 0;
  b.classList.add('loose');
  const put = () => {
    const [W, H] = size(), o = b.offsetParent.getBoundingClientRect();
    x = limit(x, W - s); y = limit(y, H - s);
    shift(b, x - o.left - scrollX, y - o.top - scrollY, grab?.on && !slow);
  };
  const look = () => {
    const hit = r => r[0] < x + s + REACH && r[2] > x - REACH && r[1] < y + s + REACH && r[3] > y - REACH;
    const found = new Set(C.filter(hit).map(r => r[4]));
    for (const t of all) if (t !== me && t.shown() && hit(t.rect())) found.add(t.b);
    // on the move a note needs plenty of room, at rest a little is enough
    const moving = !!grab?.on && !slow, n = room(me.rect(), hooks.width || 100, all.filter(t => t !== me && t.shown()).map(t => t.rect()));
    // and when it jumps from place to place it stays away for a moment
    const at = moving && hooks.at?.(), now = performance.now(), before = shut;
    jumps = Math.max(0, jumps - (now - seen) / 350); seen = now;
    if (!moving) { jumps = 0; was = null; } else if (at && !shut) { const off = [at[0] - drawn[0], at[1] - drawn[1]]; if (was && Math.hypot(off[0] - was[0], off[1] - was[1]) > 6) jumps++; was = off; }
    drawn = [x, y];
    shut = jumps > (shut ? .8 : 2) || n < (moving ? shut ? 26 : 18 : home ? 10 : 4);
    hooks.tight?.(!moving && !!home && n < 26);
    if (shut) was = null; else if (before) hooks.opened?.();
    if (planks && !moving) planks.toggleAttribute('data-shut', shut); // wakes the library
    if (shut) { found.add(planks ||= wall()); if (planks.offsetWidth !== s + 60) planks.style.width = planks.style.height = s + 60 + 'px'; shift(planks, x - 30, y - 30, moving); }
    rests(me.rect()).forEach((r, i) => {
      found.add(covers[i] ||= hidden('b'));
      shift(covers[i], r[0], r[1], moving, { width: r[2] - r[0] + 'px', height: r[3] - r[1] + 'px' });
    });
    near.splice(0, near.length, ...found);
  };
  let pause = 0;
  const moved = () => { clearTimeout(pause); pause = setTimeout(() => { slow = 1; put(); look(); }, 140); look(); };
  /** Remembers the place relative to the section under the toy, or to the end of the section above a gap. */
  const settle = () => {
    const P = parts(), cy = y + s / 2, p = P.findLast(p => p.top <= cy) || P[0], f = (cy - p.top) / p.height;
    home = { el: p.el, x: x / (size()[0] - s || 1), f: Math.min(1, f), below: Math.max(0, cy - p.top - p.height) };
  };
  const follow = () => { x = grab.x + scrollX - grab.dx; y = grab.y + scrollY - grab.dy; slow = 0; put(); moved(); rest(b); };
  const speed = () => { const k = grab.y < EDGE ? grab.y - EDGE : Math.max(0, grab.y - innerHeight + EDGE); return Math.max(-1, Math.min(1, k / EDGE)) * 1300; };
  const roll = t => {
    loop = 0;
    if (!grab?.on || !speed()) return;
    const before = scrollY; scroll(speed() * Math.min(32, t - last) / 1000); last = t; follow();
    if (scrollY !== before || t - grab.t < 100) loop = requestAnimationFrame(roll);
  };
  const scrolled = () => { if (grab?.on && !loop) follow(); };
  b.addEventListener('pointerdown', e => {
    if (e.button || grab) return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX + scrollX - x, dy: e.clientY + scrollY - y, sx: e.clientX, sy: e.clientY };
    b.setPointerCapture(e.pointerId); b.classList.add('held'); addEventListener('scroll', scrolled, { passive: true }); hooks.held?.();
  });
  b.addEventListener('pointermove', e => {
    if (e.pointerId !== grab?.id) return;
    grab.x = e.clientX; grab.y = e.clientY;
    if (!grab.on && Math.hypot(grab.x - grab.sx, grab.y - grab.sy) < 4) return;
    grab.on = true; follow();
    if (!loop && speed()) { last = grab.t = performance.now(); loop = requestAnimationFrame(roll); }
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, e => {
    if (e.pointerId !== grab?.id) return;
    if (grab.on) settle();
    clearTimeout(pause); grab = null; slow = 0; put(); b.classList.remove('held'); rest(); removeEventListener('scroll', scrolled); soon();
  });
  b.addEventListener('keydown', e => {
    const d = KEYS[e.key];
    if (!d || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault(); hooks.held?.();
    const k = e.shiftKey ? STEP * 4 : STEP; x += d[0] * k; y += d[1] * k; put(); look(); settle();
    const top = y - scrollY, over = top < EDGE ? top - EDGE : Math.max(0, top + s + EDGE - innerHeight);
    if (over) scroll(over);
  });
  const me = {
    b, look, y: () => y, rect: () => [x, y, x + s, y + s], shown: () => b.style.visibility !== 'hidden',
    arrange(page) {
      if (grab) return;
      const at = spot(page);
      if (at) s = at.size;
      if (home) { const p = page.parts.find(p => p.el === home.el); if (p) { x = home.x * (page.W - s); y = p.top + home.f * p.height + home.below - s / 2; } }
      else if (at) { x = at.x; y = at.y; }
      const shown = !!(at || home);
      b.style.width = s + 'px'; b.style.visibility = shown ? '' : 'hidden'; put();
      hooks.placed?.(shown, !!home, page);
    },
  };
  all.push(me);
  if (all.length === 1) {
    const o = new ResizeObserver(soon); o.observe(document.body); for (const p of parts()) o.observe(p.el);
    // new elements in a section, for example code that is written again
    const own = n => n.nodeType === 1 && n.matches('.toy, [data-hand-arrow], [data-hand-arrow] *');
    new MutationObserver(list => { if (list.some(m => !own(m.target) && ![...m.addedNodes, ...m.removedNodes].every(own))) soon(); }).observe(document.querySelector('main'), { childList: true, subtree: true });
  }
  soon();
  return { b, near };
}
