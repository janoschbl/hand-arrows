// The shapes a shaft can have, and the pens that ink it. Pure geometry, no DOM.
//
// place.js finds a calm quadratic bend from the label to the target. A line style bends that same
// curve further: it adds a wave, a loop or a heart in the first three quarters and leaves the
// last quarter alone, so tip, entry angle and head stay exactly as they were calculated.

const { cos, sin, hypot, max, min, abs, PI, ceil, floor } = Math;

/**
 * long: how much longer than a plain arrow. least: shortest useful length in em. bow: how much of the usual bend.
 * wide: how far the style can swing out, in em (only used to search far enough).
 */
export const LINES = {
  arc: { long: 1, least: 0, bow: 1 },
  swing: { long: 1.15, least: 1.7, bow: .55 },
  wave: { long: 1.6, least: 2.9, bow: .6 },
  curl: { long: 1.5, least: 2.4, bow: 1 },
  curls: { long: 1.95, least: 3.7, bow: .9 },
  heart: { long: 1.8, least: 3.3, bow: .8 },
  zigzag: { long: 1.35, least: 2.4, bow: .75 },
};
/** wide: widest ink compared with the line width. more: extra px to one side. */
export const PENS = {
  pen: { wide: 1, more: 0 },
  brush: { wide: 1.9, more: 0 },
  sketch: { wide: 1, more: 1.6 },
  dashed: { wide: 1, more: 0 },
  dotted: { wide: 1.25, more: 0 },
};
/** How much larger than the open head: an area looks smaller than two lines of the same length. */
export const HEADS = { open: 1, solid: 1.2, hatched: 1.5 };

const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
const bezier = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
// one stroke through the lower point of the heart, x along the shaft, y up, height about 1.1
const HEART = [
  [[-.95, 0], [-.55, 0], [-.3, -.2], [0, 0]],
  [[0, 0], [.27, .2], [.64, .46], [.64, .8]],
  [[.64, .8], [.64, 1.02], [.48, 1.14], [.32, 1.14]],
  [[.32, 1.14], [.15, 1.14], [.03, 1.02], [0, .82]],
  [[0, .82], [-.03, 1.02], [-.15, 1.14], [-.32, 1.14]],
  [[-.32, 1.14], [-.48, 1.14], [-.64, 1.02], [-.64, .8]],
  [[-.64, .8], [-.64, .46], [-.27, .2], [0, 0]],
  [[0, 0], [.3, -.2], [.55, 0], [.95, 0]],
];

/**
 * Points along the shaft, [x, y] or [x, y, 1] at a sharp corner, or null when the style does not
 * suit this place. S, Q, T: the quadratic from start to tip. fs: font size.
 * flip: from the seed, sign for the direction and .8 to 1.2 for the size, so that two notes never have the same loop.
 */
export function trace(line, S, Q, T, fs, flip = 1, step = 5) {
  const len = hypot(T[0] - S[0], T[1] - S[1]), out = [], vary = abs(flip);
  const turn = (Q[0] - S[0]) * (T[1] - Q[1]) - (Q[1] - S[1]) * (T[0] - Q[0]) < 0 ? -1 : 1; // the way the arrow bends
  /** Point u of the way along the bend, moved `off` px towards the inside of the bend. */
  const at = (u, off = 0) => {
    const v = 1 - u, tx = v * (Q[0] - S[0]) + u * (T[0] - Q[0]), ty = v * (Q[1] - S[1]) + u * (T[1] - Q[1]), l = hypot(tx, ty) || 1;
    return [v * v * S[0] + 2 * u * v * Q[0] + u * u * T[0] - ty / l * off * turn, v * v * S[1] + 2 * u * v * Q[1] + u * u * T[1] + tx / l * off * turn, tx / l, ty / l];
  };
  // keeps points about `step` px apart, so tight loops get as many as they need and straight parts few
  const put = (p, always) => {
    const q = out[out.length - 1];
    if (always || !q || hypot(p[0] - q[0], p[1] - q[1]) >= step) out.push(always === 2 ? [p[0], p[1], 1] : [p[0], p[1]]);
  };
  /** The last point has to be the tip itself, without a crumb just before it. */
  const end = () => {
    const q = out[out.length - 1];
    if (out.length > 2 && !q[2] && hypot(T[0] - q[0], T[1] - q[1]) < step * .6) out.pop();
    out.push([T[0], T[1]]);
    return out;
  };

  if (line === 'swing' || line === 'wave') {
    const wave = line === 'wave', to = wave ? .8 : .92, n = wave ? len > fs * 5.2 ? 3 : 2 : 1, A = min(fs * (wave ? .32 : .4), len * (wave ? .078 : .13)), N = 40 * n + 20;
    for (let i = 0; i <= N; i++) {
      const u = i / N, k = min(1, u / to), a = 2 * PI * n * k;
      // starts and ends without a corner; the bumps of a wave lean back a little, like handwriting
      const env = wave ? smooth(k / .16) * smooth((1 - k) / .3) : sin(PI * k) ** .5 * smooth((1 - k) / .35);
      put(at(u - (wave ? env * A / len * .18 * sin(2 * a) : 0), env * A * sin(a) * flip), i === 0);
    }
    return end();
  }

  if (line === 'curl' || line === 'curls') {
    const loops = line === 'curl' ? [[.43 + (vary - 1) * .25, .17]] : [[.27, .12], [.56, .1]];
    const r = loops.map(l => min(fs * (line === 'curl' ? .7 : l === loops[0] ? .6 : .48) * vary, len * l[1])), half = line === 'curl' ? .2 : .135, N = step > 4 ? 90 : 200;
    for (let i = 0; i <= N; i++) {
      const u = i / N; let p = at(u), a = 0, R = 0;
      loops.forEach(([mid], j) => { if (u > mid - half && u < mid + half) { a = 2 * PI * smooth((u - mid + half) / (2 * half)); R = r[j]; } });
      if (R) { const b = at(u, R * (1 - cos(a))); p = [b[0] + p[2] * R * sin(a), b[1] + p[3] * R * sin(a)]; }
      put(p, i === 0);
    }
    return end();
  }

  if (line === 'heart') {
    const h = min(fs * 1.15 * vary, len * .27), mid = .44, m = at(mid);
    if (abs(m[3]) > .82) return null; // a heart lying on its side is no heart
    const up = (m[2] * turn > 0 ? -1 : 1), side = .95 * h / len;
    for (let i = 0, N = ceil(len / 3); i <= N; i++) { const u = i / N * (mid - side); put(at(u), i === 0); }
    HEART.forEach((c, k) => {
      for (let i = 1, n = step > 4 ? 7 : 14; i <= n; i++) {
        const t = i / n, x = bezier(c[0][0], c[1][0], c[2][0], c[3][0], t), y = bezier(c[0][1], c[1][1], c[2][1], c[3][1], t);
        put(at(mid + x * h / len, y * h * up), k === 3 && i === n ? 2 : 0);
      }
    });
    for (let i = 1, N = ceil(len / 3); i <= N; i++) put(at(mid + side + i / N * (1 - mid - side)));
    return end();
  }

  if (line === 'zigzag') {
    // back and forth twice; the last corner lies on the line the tip ends on
    const A = min(fs * .6, len * .18), dx = T[0] - Q[0], dy = T[1] - Q[1], l = hypot(dx, dy) || 1, far = len * .52;
    const a = at(.27, -A * .85), b = at(.4, A), c = [T[0] - dx / l * far, T[1] - dy / l * far], d = at(.5, A * .5);
    const corners = hypot(c[0] - d[0], c[1] - d[1]) < A * .5 ? null : [S, a, b, c, T];
    if (!corners) return null;
    for (let k = 0; k < 4; k++) {
      const p = corners[k], q = corners[k + 1], L = hypot(q[0] - p[0], q[1] - p[1]) || 1, bow = k === 3 ? 0 : L * .035 * (k % 2 ? -flip : flip), n = max(3, ceil(L / step));
      if (!k) out.push([p[0], p[1]]);
      for (let i = 1; i <= n; i++) { const t = i / n, o = bow * 4 * t * (1 - t); out.push([p[0] + (q[0] - p[0]) * t - (q[1] - p[1]) / L * o, p[1] + (q[1] - p[1]) * t + (q[0] - p[0]) / L * o, ...(i === n && k < 3 ? [1] : [])]); }
    }
    return out;
  }
  return null;
}

/* ---------- ink ---------- */

const f = v => +v.toFixed(2);
/** Smooth path through points; [x, y, 1] keeps its corner. last: exact direction at the end. */
export function through(pts, last, close = false) {
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const b = pts[i], c = pts[i + 1], a = b[2] || !i ? b : pts[i - 1], e = c[2] || i === n - 1 ? c : pts[i + 2], L = hypot(c[0] - b[0], c[1] - b[1]) / 3;
    const end = i === n - 1 && last ? [last[0] * L, last[1] * L] : [(e[0] - b[0]) / 6, (e[1] - b[1]) / 6];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - end[0])} ${f(c[1] - end[1])} ${f(c[0])} ${f(c[1])}`;
  }
  return close ? d + 'Z' : d;
}

/** Distance along the points, and a function that reads the point at a distance. */
function ruler(pts) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = s[s.length - 1];
  let j = 1;
  return { s, total, at(l) { if (l < s[j - 1]) j = 1; while (j < s.length - 1 && s[j] < l) j++; const t = (l - s[j - 1]) / (s[j] - s[j - 1] || 1), a = pts[j - 1], b = pts[j]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } };
}

/** Outline of a stroke whose width changes along the way. Corners split it into overlapping pieces. */
function ribbon(pts, width) {
  const { s, total } = ruler(pts), runs = [];
  let from = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i][2] || i === pts.length - 1) { runs.push([from, i]); from = i; }
  return runs.map(([a, b]) => {
    const left = [], right = [];
    for (let i = a; i <= b; i++) {
      const p = pts[max(a, i - 1)], q = pts[min(b, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], l = hypot(dx, dy) || 1, w = width(s[i] / total, s[i]) / 2;
      left.push([pts[i][0] - dy / l * w, pts[i][1] + dx / l * w]); right.unshift([pts[i][0] + dy / l * w, pts[i][1] - dx / l * w]);
    }
    const r0 = f(width(s[a] / total, s[a]) / 2), r1 = f(width(s[b] / total, s[b]) / 2), R = through(right).slice(1), k = R.indexOf('C');
    return `${through(left)}A${r1} ${r1} 0 0 0 ${R.slice(0, k)}${R.slice(k)}A${r0} ${r0} 0 0 0 ${f(left[0][0])} ${f(left[0][1])}Z`;
  }).join('');
}

/**
 * What is painted when pen and head are more than a plain line.
 * pts: shaft, the last one is the tip. dir: direction at the tip. barbs: the two ends of the head. w: line width.
 * Returns {ink, cap}, each {d, fill} (fill: paint the area, otherwise a stroke of width `w`), or null for the plain look.
 */
export function inked(pts, dir, barbs, w, pen, head, rnd) {
  const T = pts[pts.length - 1], hl = hypot(barbs[0][0] - T[0], barbs[0][1] - T[1]), R = ruler(pts), [a, b] = barbs;
  const back = k => [T[0] - dir[0] * k, T[1] - dir[1] * k];
  const bow = (p, k) => { const dx = T[0] - p[0], dy = T[1] - p[1]; return [(p[0] + T[0]) / 2 + k * dy * .07, (p[1] + T[1]) / 2 - k * dx * .07]; };
  let ink = null, cap = null;

  if (head === 'solid') {
    const q = back(hl * .62);
    cap = { d: `M${f(a[0])} ${f(a[1])}Q${bow(a, 1).map(f).join(' ')} ${f(T[0])} ${f(T[1])}Q${bow(b, -1).map(f).join(' ')} ${f(b[0])} ${f(b[1])}Q${f(q[0])} ${f(q[1])} ${f(a[0])} ${f(a[1])}Z`, fill: true, w };
  } else if (head === 'hatched') {
    const q = back(hl * .7), mix = (p, o, t) => [p[0] + (o[0] - p[0]) * t, p[1] + (o[1] - p[1]) * t];
    let d = `M${f(a[0])} ${f(a[1])}Q${bow(a, 1).map(f).join(' ')} ${f(T[0])} ${f(T[1])}Q${bow(b, -1).map(f).join(' ')} ${f(b[0])} ${f(b[1])}Q${f(q[0])} ${f(q[1])} ${f(a[0])} ${f(a[1])}Z`;
    // pencil strokes from one side to the other, a little uneven
    for (const t of hl > 26 ? [.18, .38, .58, .76] : [.24, .55]) { const p = mix(a, T, t + rnd() * .05), o = mix(b, T, min(.9, t + .17 + rnd() * .05)); d += `M${f(p[0])} ${f(p[1])}L${f(o[0])} ${f(o[1])}`; }
    cap = { d, fill: false, w: w * .62 };
  } else if (pen === 'brush') {
    const leaf = p => { const m = bow(p, p === a ? 1 : -1), list = []; for (let i = 0; i <= 8; i++) { const t = i / 8, u = 1 - t; list.push([u * u * T[0] + 2 * u * t * m[0] + t * t * p[0], u * u * T[1] + 2 * u * t * m[1] + t * t * p[1]]); } return ribbon(list, t => w * (1 + .75 * sin(PI * min(1, t * 1.2)) - .5 * t * t)); };
    cap = { d: leaf(a) + leaf(b), fill: true, w: 0 };
  } else if (pen === 'sketch') {
    // the second pass of the hand misses the first one by a hair
    const o = () => (rnd() - .5) * 2.4, e = [a, b].map(p => { const m = bow(p, p === a ? 1 : -1); return [[p[0] + o(), p[1] + o()], [m[0] + o(), m[1] + o()]]; });
    cap = { d: `M${f(a[0])} ${f(a[1])}Q${bow(a, 1).map(f).join(' ')} ${f(T[0])} ${f(T[1])}Q${bow(b, -1).map(f).join(' ')} ${f(b[0])} ${f(b[1])}M${e[0][0].map(f).join(' ')}Q${e[0][1].map(f).join(' ')} ${f(T[0])} ${f(T[1])}Q${e[1][1].map(f).join(' ')} ${e[1][0].map(f).join(' ')}`, fill: false, w: w * .72 };
  }

  // a hatched head is open in the middle, so the shaft ends at its back
  const stop = R.total - (head === 'hatched' ? hl * .74 : 0);
  const cut = () => { if (stop === R.total) return pts; const list = pts.filter((p, i) => R.s[i] < stop - 1); return [...list, R.at(stop)]; };
  if (pen === 'brush') {
    const p1 = rnd() * 6.28;
    ink = { d: ribbon(cut(), (t, s) => w * (1 + .82 * sin(PI * min(1, .08 + t * .92) ** 1.35) - .58 * (1 - smooth(t / .22)) + .05 * sin(s * .11 + p1) * smooth((1 - t) / .2))), fill: true, w: 0 };
  } else if (pen === 'sketch') {
    const p1 = rnd() * 6.28, list = cut(), shift = list.map((p, i) => {
      const q = list[max(0, i - 1)], r = list[min(list.length - 1, i + 1)], dx = r[0] - q[0], dy = r[1] - q[1], l = hypot(dx, dy) || 1, t = R.s[min(i, R.s.length - 1)] / R.total;
      const o = 1.6 * sin(t * 7 + p1) * smooth((1 - t) / .25);
      return [p[0] - dy / l * o, p[1] + dx / l * o, p[2]];
    });
    ink = { d: through(list, stop === R.total ? dir : null) + through(shift), fill: false, w: w * .72 };
  } else if (pen === 'dotted') {
    // whole dots only, evenly spread, and none under the head
    const from = 0, to = min(stop, R.total - w * 1.9), n = max(2, floor((to - from) / (w * 2.35)));
    let d = '';
    for (let i = 0; i <= n; i++) { const p = R.at(from + (to - from) * i / n); d += `M${f(p[0])} ${f(p[1])}h.01`; }
    ink = { d, fill: false, w: w * 1.25 };
  } else if (pen === 'dashed') {
    // the last dash runs into the head
    const on = w * 3, off = w * 2.6, n = max(1, floor((stop + off) / (on + off))), k = stop / (n * on + (n - 1) * off);
    let d = '';
    for (let i = 0; i < n; i++) {
      const a0 = i * (on + off) * k, b0 = i === n - 1 ? stop : a0 + on * k, list = [R.at(a0)];
      R.s.forEach((s, j) => { if (s > a0 + .5 && s < b0 - .5) list.push(pts[j]); });
      list.push(R.at(b0));
      d += through(list, i === n - 1 && stop === R.total ? dir : null);
    }
    ink = { d, fill: false, w };
  } else if (head === 'hatched') ink = { d: through(cut()), fill: false, w };
  return ink || cap ? { ink, cap } : null;
}
