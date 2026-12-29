// Shared by the tests: Playwright, and a second opinion on every arrow.
// The oracle must not import anything from the library.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';
// npm i playwright, or point NODE_PATH at a folder that has it
export const { chromium, firefox, webkit } = createRequire(import.meta.url)('playwright');
export const BASE = process.env.BASE || await serve();

/**
 * Runs in the page. Takes the truth the test knows (not what the library thinks):
 * target: {cx, cy, w, h, r, angle} in viewport px, blocks: [[x0,y0,x1,y1]].
 * line: the line style that was asked for; the drawn one may be a plain arc instead.
 * Reads the SVG through getScreenCTM and the ink of the text through its own canvas.
 */
export function oracle({ target: t, blocks, view, el: index = 0, gap = 8, line = 'arc' }) {
  const el = document.querySelectorAll('[data-hand-arrow]')[index], svg = el.querySelector('svg'), [shaft, head] = svg.querySelectorAll('path'), inkPaths = [...svg.querySelectorAll('path[data-ink]')], text = svg.querySelector('text'), bad = [];
  const shown = getComputedStyle(svg).visibility === 'visible' && getComputedStyle(el).visibility === 'visible' && +getComputedStyle(svg).opacity > .9;
  if (!shown) return { state: 'hidden', bad };
  const at = (node, x, y) => { const m = node.getScreenCTM(); return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; };
  // exact signed distance to a rotated rounded rect
  const a = -(t.angle || 0), sdf = ([x, y]) => {
    x -= t.cx; y -= t.cy;
    const u = Math.abs(x * Math.cos(a) - y * Math.sin(a)) - t.w / 2 + t.r, v = Math.abs(x * Math.sin(a) + y * Math.cos(a)) - t.h / 2 + t.r;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - t.r;
  };
  const grad = p => { const e = .01, x = sdf([p[0] + e, p[1]]) - sdf([p[0] - e, p[1]]), y = sdf([p[0], p[1] + e]) - sdf([p[0], p[1] - e]), l = Math.hypot(x, y); return [x / l, y / l]; };
  const inRect = ([x, y], b, m) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m;
  const say = (rule, v) => bad.push(`${rule} ${typeof v === 'number' ? v.toFixed(2) : v}`);
  // text: ink per line as points on a fine grid
  const pen = document.createElement('canvas').getContext('2d'), fs = parseFloat(getComputedStyle(text).fontSize), inks = [];
  pen.font = `400 400px ${getComputedStyle(text).fontFamily}`; // large, because small canvas text is rounded to whole pixels
  const z = fs / 400;
  for (const s of text.children) {
    const m = pen.measureText(s.textContent), x = +s.getAttribute('x'), y = +s.getAttribute('y');
    inks.push([x - m.actualBoundingBoxLeft * z, y - m.actualBoundingBoxAscent * z, x + m.actualBoundingBoxRight * z, y + m.actualBoundingBoxDescent * z]);
    const real = s.getComputedTextLength(); if (Math.abs(real - m.width * z) > 1 + real * .015) say('text-width', real - m.width * z);
  }
  const grid = [];
  for (const [x0, y0, x1, y1] of inks) { const nx = Math.ceil((x1 - x0) / 4), ny = Math.ceil((y1 - y0) / 4); for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) grid.push(at(text, x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny)); }
  if (!grid.length) say('empty-label', 0);
  if (grid.some(p => sdf(p) < 3)) say('label-on-target', Math.min(...grid.map(sdf)));
  if (grid.some(p => !inRect(p, view, .5))) say('label-outside', 1);
  blocks.forEach((b, i) => { if (grid.some(p => inRect(p, b, .5))) say('label-on-block', i); });
  const out = { bad, fs, lines: inks.length };
  if (!shaft.getAttribute('d')) return { ...out, state: 'label' };
  const sw = parseFloat(getComputedStyle(shaft).strokeWidth), len = shaft.getTotalLength(), pts = [], n = Math.ceil(len / 2);
  for (let i = 0; i <= n; i++) { const p = shaft.getPointAtLength(len * i / n); pts.push(at(shaft, p.x, p.y)); }
  const tip = pts[n], b4 = shaft.getPointAtLength(len - .5), back = at(shaft, b4.x, b4.y), g = grad(tip), dir = [tip[0] - back[0], tip[1] - back[1]], dl = Math.hypot(...dir);
  const tipGap = sdf(tip) - sw / 2, angle = Math.acos(Math.max(-1, Math.min(1, -(dir[0] * g[0] + dir[1] * g[1]) / dl))) * 180 / Math.PI;
  if (Math.abs(tipGap - gap) > 1) say('tip-gap', tipGap);
  if (angle > 10) say('entry-angle', angle);
  // everything that is painted, with half its line width
  const paint = [];
  for (const p of inkPaths) { const l = p.getTotalLength(), m = Math.ceil(l / 2.5), cs = getComputedStyle(p), w = cs.stroke === 'none' ? 0 : parseFloat(cs.strokeWidth) / 2; if (!(l > 0)) say('empty-ink', p.dataset.ink); for (let i = 0; i <= m; i++) { const q = p.getPointAtLength(l * i / m); paint.push([...at(p, q.x, q.y), w]); } }
  // painted ink must follow the centre line, or the measurements below mean nothing
  if (paint.length) {
    const wide = Math.max(...paint.map(p => Math.min(...pts.map(q => Math.hypot(p[0] - q[0], p[1] - q[1])))));
    if (wide > sw * 1.2 + fs * .75) say('ink-off-line', wide);
    if (Math.min(...paint.map(p => sdf(p) - p[2])) < gap - 1.6) say('ink-on-target', Math.min(...paint.map(p => sdf(p) - p[2])));
    if (paint.some(p => !inRect(p, view, -p[2]))) say('ink-outside', 1);
    blocks.forEach((b, i) => { if (paint.some(p => inRect(p, b, p[2]))) say('ink-on-block', i); });
  }
  const hl = head.getTotalLength(), hp = []; for (let i = 0; i <= 12; i++) { const p = head.getPointAtLength(hl * i / 12); hp.push(at(head, p.x, p.y)); }
  if (Math.hypot(hp[6][0] - tip[0], hp[6][1] - tip[1]) > 1) say('head-off-tip', 1);
  const arm = [hp[0], hp[12]].map(p => { const x = p[0] - tip[0], y = p[1] - tip[1]; return [Math.hypot(x, y), Math.acos(-(x * dir[0] + y * dir[1]) / dl / Math.hypot(x, y)) * 180 / Math.PI]; });
  if (Math.abs(arm[0][0] - arm[1][0]) > .6 || Math.abs(arm[0][1] - arm[1][1]) > 3) say('head-lopsided', Math.abs(arm[0][1] - arm[1][1]));
  if (arm[0][0] > len * .5) say('head-too-big', arm[0][0] / len);
  const all = [...pts, ...hp];
  if (all.some(p => sdf(p) - sw / 2 < gap - 1)) say('shaft-on-target', Math.min(...all.map(sdf)) - sw / 2);
  if (all.some(p => !inRect(p, view, -sw / 2))) say('shaft-outside', 1);
  blocks.forEach((b, i) => { if (all.some(p => inRect(p, b, sw / 2))) say('shaft-on-block', i); });
  // own label: distance of every shaft point to the ink boxes, in label coordinates
  const inv = text.getScreenCTM().inverse(), own = p => { const x = inv.a * p[0] + inv.c * p[1] + inv.e, y = inv.b * p[0] + inv.d * p[1] + inv.f; return Math.min(...inks.map(k => Math.hypot(Math.max(k[0] - x, 0, x - k[2]), Math.max(k[1] - y, 0, y - k[3])))); };
  const ownMin = Math.min(Math.min(...all.map(own)) - sw / 2, ...paint.map(p => own(p) - p[2])), start = own(pts[0]) - sw / 2;
  if (ownMin < 2.5) say('own-label', ownMin);
  if (start > 14) say('start-gap', start);
  // the start must lie on the side that faces the target
  const nearInk = Math.min(...grid.map(p => Math.hypot(p[0] - tip[0], p[1] - tip[1]))), reach = Math.hypot(pts[0][0] - tip[0], pts[0][1] - tip[1]);
  if (reach > nearInk * 1.35 + 8) say('start-far-side', reach / nearInk);
  let turn = 0, abs = 0, max = 0;
  for (let i = 4; i <= n; i += 2) { const u = [pts[i - 2][0] - pts[i - 4][0], pts[i - 2][1] - pts[i - 4][1]], v = [pts[i][0] - pts[i - 2][0], pts[i][1] - pts[i - 2][1]], d = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI; turn += d; abs += Math.abs(d); max = Math.max(max, Math.abs(d)); }
  // which line is this? judged by its shape only: full turns, sharp corners, changes of direction
  // points are 4 px apart, so a wave or loop next to small text turns more from point to point
  const m = shaft.getScreenCTM(), bend = 55 * Math.max(1, 26 / (fs * Math.hypot(m.a, m.b))), T = Math.abs(turn), undone = abs - T, near = (v, d) => Math.abs(T - v) < d;
  const looks = T < 115 && max <= 25 && undone <= 25 ? 'arc' : T < 115 && abs < 520 && max > bend ? 'zigzag' : T < 115 && max <= bend ? abs < 360 ? 'swing wave zigzag' : 'wave' : near(360, 115) && undone < 60 && max <= bend ? 'curl' : near(720, 115) && undone < 60 && max <= bend * 1.5 ? 'curls' : undone > 180 ? 'heart' : 'unknown';
  if (looks !== 'arc' && !looks.split(' ').includes(line)) say('shape-is', `${looks} not ${line} (turn ${T.toFixed()} total ${abs.toFixed()} max ${max.toFixed()})`);
  // the head sits on a calm end
  let end = 0; for (let i = n, l = 0; i > 4 && l < fs * .5; i -= 2, l += 4) { const u = [pts[i - 2][0] - pts[i - 4][0], pts[i - 2][1] - pts[i - 4][1]], v = [pts[i][0] - pts[i - 2][0], pts[i][1] - pts[i - 2][1]]; end += Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI; }
  if (Math.abs(end) > 50) say('restless-end', Math.abs(end));
  return { ...out, looks, state: 'arrow', tipGap, angle, start, ownMin, len, turn: Math.abs(turn), ratio: len / fs };
}
