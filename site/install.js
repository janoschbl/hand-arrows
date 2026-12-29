import { draw } from './lib/place.js';
import { $ } from './shared.js';
import { LOGOS } from './logos.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* copy buttons */
const said = $('.said'), buddy = $('.buddy'), timers = new Map();
const show = (b, on) => { clearTimeout(timers.get(b)); b.classList.toggle('copied', on); if (on) timers.set(b, setTimeout(show, 1900, b, false)); };
async function copy(b) {
  let ok = true;
  try { await navigator.clipboard.writeText(b.dataset.copy); } catch { ok = false; }
  said.textContent = ''; said.classList.toggle('shown', !ok);
  requestAnimationFrame(() => { said.textContent = ok ? 'Copied' : b.dataset.copy; });
  if (!ok) { over = false; toggle(false); return; } // the text to copy by hand needs the room
  for (const o of document.querySelectorAll('[data-copy]')) show(o, o === b);
  if (!calm.matches) buddy.animate([{ transform: 'none' }, { transform: 'scale(1.08, .86)', offset: .18 }, { transform: 'translateY(-16px) rotate(-7deg)', offset: .5 }, { transform: 'scale(1.07, .9)', offset: .82 }, { transform: 'none' }], { duration: 480, easing: 'ease-in-out' });
}
for (const b of document.querySelectorAll('[data-copy]')) b.addEventListener('click', () => copy(b));

/* The agents that come out from behind the button. annotate() draws a note and leaves it alone, but these move on
   every frame, so the places are found here and only the drawing of the arrows comes from the library. The shadow
   root keeps the moving parts away from the observers of the library, so no note measures the page again. */
const button = $('#prompt'), fan = document.createElement('span'), { hypot, cos, sin, max, min, PI } = Math;
fan.className = 'fan'; fan.setAttribute('aria-hidden', 'true');
fan.attachShadow({ mode: 'open' }).innerHTML = `<svg width="1" height="1" style="display:block;overflow:visible" fill="none" stroke-linecap="round" stroke-linejoin="round">${Object.entries(LOGOS).map(([name, d]) =>
  `<g style="display:none"><path stroke="var(--ink)"/><path stroke="var(--ink)"/><g><circle r="22" fill="#fff" stroke="#1a1f3d" stroke-width="3"/><path transform="translate(-12.5 -12.5) scale(1.042)" fill="${name === 'claude' ? '#d97757' : '#1a1f3d'}" fill-rule="evenodd" d="${d}"/></g></g>`).join('')}</svg>`;
$('.cta').prepend(fan);
const agents = [...fan.shadowRoot.querySelectorAll('svg > g')].map((el, i) => ({ el, i, lines: [...el.children].slice(0, 2), badge: el.children[2], p: 0, v: 0, a: 0, wait: 0 }));

/** Free places for the badges on a line around the button, evenly spread, in px from its corner. None: no agents. */
function places() {
  const b = button.getBoundingClientRect(), r = b.height / 2, w = b.width, gap = button.matches(':focus-visible') ? 12 : 7, box = e => e.getBoundingClientRect(), words = e => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()]; };
  const firm = [...words($('h1')), ...words($('.lead')), box($('.cmd')), box(buddy), box($('#bull'))];
  // the box around a curl is mostly empty, so an arrow counts as a row of points
  const dots = e => { const m = e.getScreenCTM(), l = e.getAttribute('d') ? e.getTotalLength() : 0; return l && m ? Array.from({ length: 24 }, (_, i) => { const q = e.getPointAtLength(l * i / 23).matrixTransform(m); return { left: q.x, right: q.x, top: q.y, bottom: q.y }; }) : []; };
  const soft = [...document.querySelectorAll('.toy, [data-hand-arrow] text')].map(box).concat([...document.querySelectorAll('[data-hand-arrow] path')].flatMap(dots));
  const wide = document.documentElement.clientWidth;
  for (const [R, far, things] of [[22, 32, [...firm, ...soft]], [22, 24, [...firm, ...soft]], [19, 20, [...firm, ...soft]], [19, 20, firm], [15, 18, firm]]) {
    const D = R + far + 8, free = [], turn = PI / Math.ceil(PI * (r + D) / 6);
    const test = (x, y, nx, ny) => {
      const cx = x + nx * D, cy = y + ny * D, X = cx + b.left, Y = cy + b.top, m = R + 6;
      if (X < m || X > wide - m) return;
      if (things.some(q => hypot(X - max(q.left, min(q.right, X)), Y - max(q.top, min(q.bottom, Y))) < m)) return;
      free.push({ R, gap, x, y, nx, ny, cx, cy });
    };
    for (let x = w - r; x > r; x -= 6) test(x, 2 * r, 0, 1);
    for (let a = 0; a <= PI; a += turn) test(r - r * sin(a), r + r * cos(a), -sin(a), cos(a));
    for (let x = r; x < w - r; x += 6) test(x, 0, 0, -1);
    if (free.length < 5) continue;
    // the widest spacing at which five of them still fit
    for (let room = 200; room > 2 * R + 6; room -= 3) {
      const list = [];
      for (const q of free) if (list.every(o => hypot(q.cx - o.cx, q.cy - o.cy) >= room)) list.push(q);
      if (list.length >= 5) return list;
    }
  }
}

let open = false, frame = 0, last = 0, since = 0, spots = null;
function step(now) {
  const dt = min(.034, max(.001, (now - last) / 1000)), still = calm.matches, t = (now - since) / 1000; last = now;
  // the floating fades out when somebody stays for long, so a focused button does not keep the page busy
  const float = still ? 0 : max(0, min(1, (12 - t) / 2)), k = open ? 330 : 420, c = open ? 21 : 36, to = open ? 1 : 0;
  let busy = open && float > 0;
  for (const g of agents) {
    if (still) { g.p = 1; g.v = 0; g.a += Math.sign(to - g.a) * min(Math.abs(to - g.a), dt * 7); busy ||= g.a !== to; }
    else {
      g.a = 1; g.wait -= dt;
      if (g.wait <= 0) for (let s = 0; s < 6; s++) { g.v += (k * (to - g.p) - c * g.v) * dt / 6; g.p += g.v * dt / 6; }
      if (!open && g.p < 0) g.p = g.v = 0;
      if (Math.abs(to - g.p) > .002 || Math.abs(g.v) > .02) busy = true;
    }
    paint(g, t, float);
  }
  frame = busy ? requestAnimationFrame(step) : 0;
  if (!busy && !open) spots = null;
}
const n = v => v.toFixed(1);
function paint(g, t, float) {
  const s = spots[g.i], { R } = s, p = g.p, grown = max(0, min(1.12, .35 + p * .65)), hide = p <= .01 || g.a <= .01;
  g.el.style.display = hide ? 'none' : ''; if (hide) return;
  // starts inside the button, just deep enough to be hidden
  const deep = R + 3, x0 = s.x - s.nx * deep, y0 = s.y - s.ny * deep, drift = float * p * 3;
  const x = x0 + (s.cx - x0) * p + cos(t * 1.7 + g.i * 2) * drift * .7, y = y0 + (s.cy - y0) * p + sin(t * 2.3 + g.i * 1.7) * drift;
  g.el.style.opacity = g.a;
  g.badge.setAttribute('transform', `translate(${n(x)} ${n(y)}) scale(${(grown * R / 22).toFixed(3)}) rotate(${n((1 - p) * (g.i % 2 ? 40 : -40) + sin(t * 1.9 + g.i) * drift)})`);
  // the arrow is drawn again from where the badge is now to the edge of the button, so it grows and shrinks with it
  const T = [s.x + s.nx * s.gap, s.y + s.ny * s.gap], dx = T[0] - x, dy = T[1] - y, l = hypot(dx, dy) || 1, from = R * grown + 6, len = l - from, seen = len > 7 && dx * s.nx + dy * s.ny < 0;
  for (const q of g.lines) q.style.display = seen ? '' : 'none';
  if (!seen) return;
  const S = [x + dx / l * from, y + dy / l * from], side = g.i % 2 ? 1 : -1, bow = len * .24 * side, Q = [(S[0] + T[0]) / 2 - dy / l * bow, (S[1] + T[1]) / 2 + dx / l * bow];
  const ex = T[0] - Q[0], ey = T[1] - Q[1], e = hypot(ex, ey), h = min(10, len * .42), barb = a => [T[0] - (ex * cos(a) - ey * sin(a)) / e * h, T[1] - (ex * sin(a) + ey * cos(a)) / e * h];
  const d = draw({ curve: true, x: 0, y: 0, S, Q, T, line: 'arc', barbs: [barb(.56), barb(-.56)], label: { fs: 20, stroke: 2.8 } }, g.i + 7);
  g.lines[0].setAttribute('d', d.shaft); g.lines[1].setAttribute('d', d.head);
  for (const q of g.lines) q.setAttribute('stroke-width', R < 20 ? 2.4 : 2.8);
}
function toggle(on) {
  if (on === open) return;
  if (on && !(spots ??= places())) return;
  open = on; last = performance.now(); if (on) since = last;
  agents.forEach(g => { g.wait = (on ? g.i : 4 - g.i) * (on ? .035 : .018); });
  frame ||= requestAnimationFrame(step);
}

let over = false, tapped = 0;
const settle = () => toggle(over || !!tapped || button.matches(':focus-visible'));
button.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { over = true; settle(); } });
button.addEventListener('pointerleave', () => { over = false; settle(); });
for (const e of ['focus', 'blur']) button.addEventListener(e, settle);
button.addEventListener('click', e => {
  if (e.pointerType === 'touch') { clearTimeout(tapped); tapped = setTimeout(() => { tapped = 0; settle(); }, 1900); settle(); }
  if (open && !calm.matches) agents.forEach(g => { g.v += 3.5; });
});
addEventListener('resize', () => { if (spots) spots = places() ?? spots; });
