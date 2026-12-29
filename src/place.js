// Pure geometry: no DOM. Finds where the note goes and how the arrow runs.
// Units are CSS px in the container's own coordinate system, y points down.
//
// Every candidate is built backwards from the target: point on the outline -> tip a fixed gap
// outside it -> last direction along the normal -> even bend -> start -> label. So tip distance,
// entry angle, calm curve and start gap are right by construction, and the search only
// has to reject collisions and pick the nicest candidate.

import { LINES, inked, through, trace } from './lines.js';

const { cos, sin, hypot, max, min, abs, PI, ceil, sqrt } = Math;
const RAD = PI / 180;

/** mulberry32: small seeded random numbers, so the same note is always drawn the same. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };

const box = pts => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = min(x0, p[0]); y0 = min(y0, p[1]); x1 = max(x1, p[0]); y1 = max(y1, p[1]); }
  return { x0, y0, x1, y1 };
};
const boxDist = (b, x, y) => hypot(max(b.x0 - x, 0, x - b.x1), max(b.y0 - y, 0, y - b.y1));
const boxGap = (a, b) => max(a.x0 - b.x1, b.x0 - a.x1, a.y0 - b.y1, b.y0 - a.y1);

/** Convex shape from points in any winding. */
export function convex(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) pts = [...pts].reverse();
  const edges = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], l = hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-6) edges.push([a[0], a[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, l]);
  }
  return { pts, edges, ...box(pts) };
}
export const rectShape = (x0, y0, x1, y1) => convex([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** Signed distance from a point to a convex shape, negative inside. */
export function distance(s, x, y) {
  let inside = -Infinity, d2 = Infinity;
  for (const [ax, ay, ux, uy, l] of s.edges) {
    const px = x - ax, py = y - ay, out = px * uy - py * ux;
    if (out > inside) inside = out;
    const t = max(0, min(l, px * ux + py * uy)), dx = px - ux * t, dy = py - uy * t, d = dx * dx + dy * dy;
    if (d < d2) d2 = d;
  }
  return inside <= 0 ? inside : sqrt(d2);
}
/** Gap between two convex shapes (separating axis). Never larger than the true distance. */
export function gapBetween(a, b) {
  let g = boxGap(a, b);
  for (const [s, o] of [[a, b], [b, a]]) for (const [ax, ay, ux, uy] of s.edges) {
    let m = Infinity;
    for (const p of o.pts) m = min(m, (p[0] - ax) * uy - (p[1] - ay) * ux);
    if (m > g) g = m;
  }
  return g;
}

/**
 * Outline of a box with rounded corners, mapped by `map`, with the points an arrow may aim at.
 * radii: [tl, tr, br, bl], each [rx, ry].
 */
export function outline(w, h, radii, map = p => p) {
  const pts = [], aims = [];
  const o = map([0, 0]), ex = map([1, 0]), ey = map([0, 1]);
  const ax = [ex[0] - o[0], ex[1] - o[1]], ay = [ey[0] - o[0], ey[1] - o[1]], flip = ax[0] * ay[1] - ax[1] * ay[0] < 0 ? -1 : 1;
  const aim = (id, x, y, tx, ty, cost) => {
    const t = [tx * ax[0] + ty * ay[0], tx * ax[1] + ty * ay[1]], l = hypot(...t) * flip;
    const p = map([x, y]);
    aims.push({ id, x: p[0], y: p[1], nx: t[1] / l, ny: -t[0] / l, cost });
  };
  // corner boxes; the direction runs clockwise from the start angle
  const C = [[0, 0, PI], [w, 0, -PI / 2], [w, h, 0], [0, h, PI / 2]];
  for (let i = 0; i < 4; i++) {
    const [cx, cy, a0] = C[i], [rx, ry] = radii[i], next = radii[(i + 1) % 4];
    const mx = cx + (cx ? -rx : rx), my = cy + (cy ? -ry : ry);
    const share = max(0, 1 - 2 * rx / w) + max(0, 1 - 2 * ry / h);
    const r = min(rx, ry), n = r < .5 ? 0 : min(40, ceil(sqrt(max(rx, ry)) * 1.8));
    if (!n) pts.push(map([cx, cy]));
    else for (let k = 0; k <= n; k++) { const a = a0 + k / n * PI / 2; pts.push(map([mx + rx * cos(a), my + ry * sin(a)])); }
    if (r >= 9) for (const deg of r > 36 ? [15, 30, 45, 60, 75] : r > 18 ? [22.5, 45, 67.5] : [45]) {
      const a = a0 + deg * RAD, tx = -rx * sin(a), ty = ry * cos(a), l = hypot(tx, ty);
      aim(`c${i}:${deg}`, mx + rx * cos(a), my + ry * sin(a), tx / l, ty / l, .55 * sin(2 * deg * RAD) * min(1, share));
    }
    // straight side after this corner: top, right, bottom, left
    const flat = i % 2 === 0, len = max(0, flat ? w - rx - next[0] : h - ry - next[1]);
    const ux = [1, 0, -1, 0][i], uy = [0, 1, 0, -1][i], from = [[rx, 0], [w, ry], [w - rx, h], [0, h - ry]][i];
    for (const f of len > 160 ? [.5, .4, .6, .3, .7, .2, .8, .1, .9] : len > 40 ? [.5, .34, .66, .18, .82] : len > 16 ? [.5, .25, .75] : [.5])
      aim(`s${i}:${f}`, from[0] + ux * len * f, from[1] + uy * len * f, ux, uy, abs(f - .5) * 1.5 * min(1, len / 120));
  }
  return { ...convex(pts), aims };
}
/** Outline from any convex polygon, for example a rack drawn in perspective. */
export function polygonOutline(points) {
  const s = convex(points), aims = [];
  s.edges.forEach(([x, y, ux, uy, l], i) => {
    if (l > 6) for (const f of l > 40 ? [.5, .3, .7, .15, .85] : [.5]) aims.push({ id: `p${i}:${f}`, x: x + ux * l * f, y: y + uy * l * f, nx: uy, ny: -ux, cost: abs(f - .5) * 1.5 * min(1, l / 120) });
  });
  return { ...s, aims };
}

/**
 * One label size to try. lines: [{text, w, top, bottom, y}], ink sizes and baselines relative to the font size.
 * Returns half size, corners and the points around its edge where a shaft may start.
 */
export function label(fs, lines, tilt, stroke, cost) {
  const last = lines[lines.length - 1];
  const w = max(...lines.map(l => l.w)) * fs, h = (last.y + last.bottom - lines[0].y + lines[0].top) * fs;
  const c = cos(tilt), s = sin(tilt), hw = w / 2, hh = h / 2, gap = max(5, fs * .2) + stroke / 2;
  const turn = (x, y) => [x * c - y * s, x * s + y * c], starts = [];
  const start = (id, x, y, nx, ny, cost) => { const p = turn(x + nx * gap, y + ny * gap), n = turn(nx, ny); starts.push({ id, x: p[0], y: p[1], nx: n[0], ny: n[1], cost }); };
  start('l', -hw, 0, -1, 0, 0); start('r', hw, 0, 1, 0, 0);
  for (const f of [0, -.55, .55, -.8, .8]) {
    start('b' + f, f * last.w * fs / 2, hh, 0, 1, .1 + abs(f) * .25);
    start('t' + f, f * lines[0].w * fs / 2, -hh, 0, -1, .1 + abs(f) * .25);
  }
  // short words get shorter arrows
  const probe = [], nx = max(2, ceil(w / 18)), ny = max(2, ceil(h / 14));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) probe.push(turn(-hw + w * i / nx, -hh + h * j / ny));
  return { probe, fs, lines, tilt, stroke, cost, gap, pull: min(1.05, max(.74, .5 + w / fs * .14)), w, h, hw, hh, c, s, starts, corners: [turn(-hw, -hh), turn(hw, -hh), turn(hw, hh), turn(-hw, hh)] };
}

const LENGTHS = [2.7, 2.2, 1.8, 3.3, 1.5, 3.8, 4.8, 6], BENDS = [27, 19, 36, 12, 43];
/** Sides in the order the caller likes them -> cost per side. */
export function sideCosts(side) {
  const all = ['top', 'right', 'bottom', 'left'], list = [side ?? 'auto'].flat().filter(s => all.includes(s));
  return Object.fromEntries(all.map(s => [s, !list.length ? { top: 0, right: 0, left: .1, bottom: .15 }[s] : list.includes(s) ? list.indexOf(s) * .5 : 1 + list.length * .2]));
}

/** Inside all half planes [nx, ny, c] by at least m? */
const within = (planes, x, y, m) => { for (const p of planes) if (p[0] * x + p[1] * y + p[2] < m) return false; return true; };

/**
 * Builds one candidate and tests it. Returns the finished geometry or null.
 * P: {target, obstacles, bounds, sides, gap, lean, labels, line, flip, wide, more}; slack loosens the margins for a note that is already there.
 */
function build(P, L, s, a, sign, bend, len, limit, slack, line = 'arc') {
  const { target } = P, style = LINES[line], lean = sign * P.lean, b = sign * bend * P.bow * style.bow * RAD, gap = P.gap + L.stroke / 2;
  const tx = a.x + a.nx * gap, ty = a.y + a.ny * gap;
  // last direction: against the normal, leaning a few degrees like a real hand
  const dx = -a.nx * cos(lean) + a.ny * sin(lean), dy = -a.nx * sin(lean) - a.ny * cos(lean);
  const vx = dx * cos(b) - dy * sin(b), vy = dx * sin(b) + dy * cos(b);
  const ox = vx * cos(b) - vy * sin(b), oy = vx * sin(b) + vy * cos(b); // first direction
  const leave = ox * s.nx + oy * s.ny;
  if (leave < .42) return null;
  const sx = tx - vx * len, sy = ty - vy * len, cx = sx - s.x, cy = sy - s.y;
  // taste
  const wx = max(target.x0 - cx, cx - target.x1, 0), wy = max(target.y0 - cy, cy - target.y1, 0), sum = wx + wy || 1;
  let cost = L.cost + a.cost + s.cost + (1 - leave) * .3 + ((bend - 27) / 20) ** 2 * .4 + (1 - ((cx - a.x) * a.nx + (cy - a.y) * a.ny) / (hypot(cx - a.x, cy - a.y) || 1)) * .45
    + abs(Math.log(len / (2.7 * style.long * L.pull * L.fs))) * .9
    + (wx * P.sides[cx < target.x0 ? 'left' : 'right'] + wy * P.sides[cy < target.y0 ? 'top' : 'bottom']) / sum
    + ((vx * dy - vy * dx > 0) === (vx > 0) ? 0 : .12); // a bow that hangs down looks tired
  if (cost >= limit) return null;
  // label
  const m = 7 - slack;
  if (P.grid?.hits(cx, cy, L)) return null;
  for (const q of L.corners) if (!within(P.bounds, cx + q[0], cy + q[1], m)) return null;
  // start at the edge nearest to the target, not at the far one
  const lx = tx - cx, ly = ty - cy, near = hypot(max(abs(lx * L.c + ly * L.s) - L.hw, 0), max(abs(ly * L.c - lx * L.s) - L.hh, 0));
  if (len > near * 1.3 + L.gap) return null;
  const pts = L.corners.map(q => [cx + q[0], cy + q[1]]), bb = box(pts);
  let shape = null;
  const clear = (o, need) => boxGap(bb, o) >= need || gapBetween(shape ||= convex(pts), o) >= need;
  if (!clear(target, 11 - slack)) return null;
  for (const o of P.obstacles) {
    if (!clear(o, m)) return null;
    const room = boxGap(bb, o);
    if (room < 24) cost += (24 - max(m, room)) * .025;
  }
  // a note inside a neighbouring card, or across the border of its own, seems to belong to something else
  for (const o of P.areas) {
    const room = o.holds ? min(bb.x0 - o.x0, o.x1 - bb.x1, bb.y0 - o.y0, o.y1 - bb.y1) : boxGap(bb, o);
    if (room < 4) cost += o.holds ? .9 : 1.2; else if (room < 24) cost += (24 - room) * .02; // and it needs air to its edge
  }
  if (cost >= limit) return null;
  // shaft: both arms about equally long, so the bend is even
  const arm = len / (2 * cos(b)) * P.skew, qx = tx - dx * arm, qy = ty - dy * arm, n = max(8, ceil(len / 7)), r = L.stroke / 2 * (P.wide ?? 1) + (P.more ?? 0) + 1.2;
  const curve = [], reach = 5 + r - slack;
  let air = 99;
  const free = (x, y) => {
    if (P.grid?.at(x, y)) return false;
    if (!within(P.bounds, x, y, 3 + r - slack)) return false;
    for (const o of P.obstacles) {
      if (boxDist(o, x, y) > 14 + r) continue;
      const d = distance(o, x, y);
      if (d < reach) return false;
      if (d < air) air = d;
    }
    return true;
  };
  const own = (x, y) => { x -= cx; y -= cy; return hypot(max(abs(x * L.c + y * L.s) - L.hw, 0), max(abs(y * L.c - x * L.s) - L.hh, 0)); };
  const hl = min(max(8, L.fs * .54) * (P.big ?? 1), len * .36), barbs = [];
  for (const k of [-1, 1]) {
    const e = k * P.head, x = tx - hl * (dx * cos(e) - dy * sin(e)), y = ty - hl * (dx * sin(e) + dy * cos(e));
    if (!free(x, y) || own(x, y) < 4 + r || distance(target, x, y) < gap - .01) return null;
    barbs.push([x, y]);
  }
  // sideways room a wider pen needs beyond what gap and start already include
  const extra = r - 1.2 - L.stroke / 2;
  if (line === 'arc') for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, x = u * u * sx + 2 * u * t * qx + t * t * tx, y = u * u * sy + 2 * u * t * qy + t * t * ty;
    if (!free(x, y) || own(x, y) < L.gap - .01 || i < n && boxDist(target, x, y) < gap && distance(target, x, y) < gap - .01) return null;
    curve.push([x, y]);
  } else {
    // the end of every line runs along the plain bend: most candidates in a crowded place fail right here
    for (const t of [1, .92, .86]) { const u = 1 - t; if (!free(u * u * sx + 2 * u * t * qx + t * t * tx, u * u * sy + 2 * u * t * qy + t * t * ty)) return null; }
    if (!free(sx, sy) || P.left && P.left.n-- <= 0) return null;
    const pts = trace(line, [sx, sy], [qx, qy], [tx, ty], L.fs, P.flip, 5);
    if (!pts) return null;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i], home = hypot(x - sx, y - sy) < L.fs * .4, near = hypot(x - tx, y - ty) < hl;
      // away from its two ends a loop or wave keeps more distance from label and target than a plain line must
      if (!free(x, y) || own(x, y) < (home ? L.gap - .01 : L.gap + extra + 1.5) || i < pts.length - 1 && distance(target, x, y) < (near ? gap - .01 : gap + extra + 2)) return null;
      // and it must not run through its own head
      if (!near && min(hypot(x - barbs[0][0], y - barbs[0][1]), hypot(x - barbs[1][0], y - barbs[1][1])) < 4 + r) return null;
      curve.push([x, y]);
    }
  }
  cost += max(0, 14 + r - air) * .02;
  if (cost >= limit) return null;
  return { cost, x: cx, y: cy, label: L, shape: shape || convex(pts), S: [sx, sy], Q: [qx, qy], T: [tx, ty], line, curve, barbs, recipe: { line, fs: L.fs, n: L.lines.length, s: s.id, a: a.id, sign, bend, len: len / L.fs } };
}

/** The same arrangement for a target that moved or changed size, or null if it no longer fits. */
export function again(P, r) {
  const L = P.labels.find(l => l.fs === r.fs && l.lines.length === r.n);
  if (!L) return null;
  if (r.p) return alone(P, L, r.p, 2);
  const s = L.starts.find(s => s.id === r.s), a = P.target.aims.find(a => a.id === r.a);
  return a ? build(P, L, s, a, r.sign, r.bend, r.len * L.fs, Infinity, 2, r.line) : null;
}

function alone(P, L, [side, f], slack) {
  const t = P.target, bb = box(L.corners), g = 13;
  const x = side === 'left' ? t.x0 - g - bb.x1 : side === 'right' ? t.x1 + g - bb.x0 : t.x0 + (t.x1 - t.x0) * f;
  const y = side === 'top' ? t.y0 - g - bb.y1 : side === 'bottom' ? t.y1 + g - bb.y0 : t.y0 + (t.y1 - t.y0) * f;
  const pts = L.corners.map(q => [q[0] + x, q[1] + y]), shape = convex(pts);
  if (!pts.every(p => within(P.bounds, p[0], p[1], 7 - slack)) || P.obstacles.some(o => gapBetween(shape, o) < 7 - slack) || gapBetween(shape, t) < 10 - slack) return null;
  return { cost: L.cost + P.sides[side] + abs(f - .5), x, y, label: L, shape, curve: null, recipe: { fs: L.fs, n: L.lines.length, p: [side, f] } };
}

/**
 * Coarse map of the obstacles for quick rejections. A cell counts as taken when its centre lies in an
 * obstacle. A point in such a cell is at most 4.3 px away from it, closer than any margin allows.
 */
function raster(obstacles, t, reach) {
  if (obstacles.length < 4) return null;
  const S = 6, x0 = t.x0 - reach, y0 = t.y0 - reach, W = ceil((t.x1 - t.x0 + 2 * reach) / S), H = ceil((t.y1 - t.y0 + 2 * reach) / S);
  if (W * H > 1e6) return null;
  const map = new Uint8Array(W * H);
  for (const o of obstacles) {
    const straight = o.pts.length === 4 && abs((o.x1 - o.x0) * (o.y1 - o.y0) - abs((o.pts[1][0] - o.pts[0][0]) * (o.pts[3][1] - o.pts[0][1]) - (o.pts[1][1] - o.pts[0][1]) * (o.pts[3][0] - o.pts[0][0]))) < .5;
    for (let j = max(0, ceil((o.y0 - y0) / S - .5)); j < H && y0 + (j + .5) * S <= o.y1; j++) for (let i = max(0, ceil((o.x0 - x0) / S - .5)); i < W && x0 + (i + .5) * S <= o.x1; i++)
      if (straight || distance(o, x0 + (i + .5) * S, y0 + (j + .5) * S) <= 0) map[j * W + i] = 1;
  }
  const at = (x, y) => { const i = Math.floor((x - x0) / S), j = Math.floor((y - y0) / S); return i >= 0 && j >= 0 && i < W && j < H && map[j * W + i] === 1; };
  return { at, hits(cx, cy, L) { for (const p of L.probe) if (at(cx + p[0], cy + p[1])) return true; return false; } };
}

/**
 * Best placement: with arrow, else label only (curve null), else null. P.lines: wanted line styles, best first.
 * A plain arc that fits is better than a curl that does not, so 'arc' always comes last.
 */
export function solve(P) {
  let best = null;
  const lines = [...(P.lines || [])], plain = lines.indexOf('arc');
  if (plain >= 0) lines.length = plain;
  const reach = max(...P.labels.map(l => l.w + l.h)) + 6.5 * max(1, ...lines.map(l => LINES[l].long)) * P.labels[0].fs + 40;
  P = { ...P, obstacles: P.obstacles.filter(o => boxGap(o, P.target) < reach) };
  P.grid = raster(P.obstacles, P.target, reach);
  // points on the outline that no arrow can reach
  const tipGap = P.gap + P.labels[P.labels.length - 1].stroke / 2, aims = P.target.aims.filter(a => { const x = a.x + a.nx * tipGap, y = a.y + a.ny * tipGap; return within(P.bounds, x, y, 4) && !P.grid?.at(x, y) && !P.grid?.at(x + a.nx * 8, y + a.ny * 8); });
  const scan = (lengths, bends, line = 'arc') => {
    const { long, least } = LINES[line];
    for (const L of P.labels) {
      if (best && best.cost <= L.cost) continue;
      for (const len of lengths) for (const bend of bends) for (const a of aims) for (const s of L.starts) for (const sign of [1, -1]) {
        const c = build(P, L, s, a, sign, bend, max(1.35, least, len * long * L.pull) * L.fs, best ? best.cost : Infinity, 0, line);
        if (c) best = c;
      }
    }
  };
  // a fixed number of tries, not a time limit: the same page always gets the same arrow
  for (const line of lines) { P.left = { n: 6000 }; scan([2.7, 2.2, 1.8, 3.3, 3.8, 4.6], [27, 19, 36, 12], line); if (best) return best; }
  P.left = null;
  scan(LENGTHS, BENDS);
  if (!best && !P.quick) scan([1.35, 1.7, 2.1, 2.7, 3.4, 4.3], [8, 15, 23, 31, 47]);
  if (!best) for (const L of P.labels) for (const side of ['top', 'right', 'bottom', 'left']) for (const f of [.5, .25, .75, 0, 1]) {
    const c = alone(P, L, [side, f], 0);
    if (c && (!best || c.cost < best.cost)) best = c;
  }
  return best;
}

/**
 * Path data relative to the label centre. shaft and head are the exact centre lines (what the self-check
 * measures); ink and cap are what is painted instead of them when the pen or head is not a plain line.
 */
export function draw(g, seed, { pen = 'pen', tip: kind = 'open', flip = 1 } = {}) {
  if (!g.curve) return null;
  const rnd = random(seed), { S, Q, T } = g, len = hypot(T[0] - S[0], T[1] - S[1]), amp = min(1.2, len * .012), p1 = rnd() * 6.28;
  const D = [T[0] - Q[0], T[1] - Q[1]], dl = hypot(...D), dir = [D[0] / dl, D[1] / dl], pts = [];
  if (g.line === 'arc') {
    const N = 24;
    for (let i = 0; i <= N; i++) {
      const t = i / N, u = 1 - t;
      const tx = u * (Q[0] - S[0]) + t * (T[0] - Q[0]), ty = u * (Q[1] - S[1]) + t * (T[1] - Q[1]), l = hypot(tx, ty) || 1;
      // the wobble fades out at both ends, so start, tip and end direction stay exact
      const o = amp * sin(PI * t) ** 2 * sin(t * 2.6 + p1);
      pts.push([u * u * S[0] + 2 * u * t * Q[0] + t * t * T[0] - ty / l * o - g.x, u * u * S[1] + 2 * u * t * Q[1] + t * t * T[1] + tx / l * o - g.y]);
    }
  } else for (const p of trace(g.line, S, Q, T, g.label.fs, flip, 3.2)) pts.push([p[0] - g.x, p[1] - g.y, p[2]]);
  const barbs = g.barbs.map(p => [p[0] - g.x, p[1] - g.y]), [a, b] = barbs, t = [T[0] - g.x, T[1] - g.y], f = v => +v.toFixed(2);
  // both barbs bow by the same small amount
  const bow = (p, k) => { const dx = t[0] - p[0], dy = t[1] - p[1]; return `${f((p[0] + t[0]) / 2 + k * dy * .07)} ${f((p[1] + t[1]) / 2 - k * dx * .07)}`; };
  return {
    shaft: through(pts, dir), head: `M${f(a[0])} ${f(a[1])}Q${bow(a, 1)} ${f(t[0])} ${f(t[1])}Q${bow(b, -1)} ${f(b[0])} ${f(b[1])}`,
    ...inked(pts, dir, barbs, g.label.stroke, pen, kind, rnd),
  };
}
