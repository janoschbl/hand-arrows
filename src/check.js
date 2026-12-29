// Says in numbers whether a drawn note is right. Reads the finished drawing, not the plan.
import { convex, distance, gapBetween, outline } from './place.js';

const { hypot, abs, min, max, atan2, PI } = Math;
const deg = r => r * 180 / PI, r1 = v => Math.round(v * 10) / 10;
const box = s => ({ left: r1(s.x0), top: r1(s.y0), right: r1(s.x1), bottom: r1(s.y1) });
const name = e => e?.nodeType ? e.tagName.toLowerCase() + (e.id ? '#' + e.id : typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).join('.') : '') : 'function';

/** Nearest point on the outline of a convex shape. */
function nearest(s, x, y) {
  let best = [Infinity];
  for (const [ax, ay, ux, uy, l] of s.edges) {
    const t = max(0, min(l, (x - ax) * ux + (y - ay) * uy)), px = ax + ux * t, py = ay + uy * t, d = hypot(x - px, y - py);
    if (d < best[0]) best = [d, px, py];
  }
  return best;
}

export function inspectNote(n, page) {
  const { readTarget, readMatrix, readBounds, avoidRects, floating, readAuto, inTheWay, notes } = page;
  const out = { text: String(n.o.text), target: typeof n.o.target === 'string' ? n.o.target : name(n.target), status: n.wanted ? n.status : 'off', reason: n.wanted ? n.why || undefined : 'hide()' };
  const t = n.el.isConnected ? readTarget(n) : null;
  if (!t || !n.wanted || n.status === 'hidden' || n.status === 'waiting') return out;
  const m = readMatrix(n), target = t.points ? convex(t.points) : outline(t.w, t.h, t.radii, t.map), k = m.scale;
  const move = new DOMMatrix(getComputedStyle(n.svg).transform), at = (x, y) => m.from([x + move.e, y + move.f]);
  const L = n.geo.label, shape = convex(L.corners.map(c => at(...c))), b = readBounds(n, target);
  const stroke = parseFloat(getComputedStyle(n.shaft).strokeWidth) || 0;
  const found = readAuto(n);
  if (found.cut) out.incomplete = true;
  const free = inTheWay(target, t.el, n.o.thumb), things = [
    ...avoidRects(n).filter(r => free({ r })).map(r => ['avoid', r]),
    ...(b.whole ? floating(n, true).filter(r => free({ r })).map(r => ['fixed or sticky element', r]) : []),
    ...(n.o.autoAvoid === false ? [] : found.filter(p => !p.area && free(p)).map(p => [name(p.el), p.r])),
  ].map(([what, r]) => ({ what, s: convex([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]) }));
  Object.assign(out, { side: null, fontSize: r1(L.fs * k), lines: L.lines.length, label: box(shape), targetBox: box(target), targetInView: b.whole });
  const cx = (shape.x0 + shape.x1) / 2, cy = (shape.y0 + shape.y1) / 2, wx = max(target.x0 - cx, cx - target.x1), wy = max(target.y0 - cy, cy - target.y1);
  out.side = wx > wy ? cx < target.x0 ? 'left' : 'right' : cy < target.y0 ? 'top' : 'bottom';
  // the drawn text must be as wide as the text we planned with
  const drawn = [...n.text.children].map(s => s.getComputedTextLength() / L.fs), plan = L.lines.map(l => l.w);
  out.textWidthError = r1(max(...drawn.map((w, i) => abs(w - plan[i]) / max(1, plan[i]))) * 100);

  // and it must stand where it was planned
  let shift = 0;
  for (const s of n.text.children) { let x0 = Infinity, x1 = -Infinity; for (let i = 0; i < s.getNumberOfChars(); i++) { const e = s.getExtentOfChar(i); x0 = min(x0, e.x); x1 = max(x1, e.x + e.width); } shift = max(shift, -L.hw - x0, x1 - L.hw); }
  out.textShift = r1(shift / L.fs);
  // is something painted over it? Ask the browser what is on top at three points of the text
  const probe = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [a, v] of Object.entries({ x: -L.hw, y: -L.hh, width: 2 * L.hw, height: 2 * L.hh, transform: n.text.getAttribute('transform') })) probe.setAttribute(a, v);
  probe.style.cssText = 'fill:none;stroke:none;pointer-events:all;visibility:visible';
  n.svg.append(probe);
  for (const f of [-.6, 0, .6]) {
    const [x, y] = at(f * L.hw * L.c, f * L.hw * L.s), e = x > 0 && y > 0 && x < innerWidth && y < innerHeight ? n.el.getRootNode().elementFromPoint(x, y) : null;
    if (e && !n.el.contains(e) && !e.contains(n.el)) out.coveredBy = name(e);
  }
  probe.remove();

  const points = [], ink = [];
  if (n.status === 'arrow') {
    const len = n.shaft.getTotalLength(), N = max(24, Math.ceil(len / 3)), pt = l => { const p = n.shaft.getPointAtLength(l); return at(p.x, p.y); };
    for (let i = 0; i <= N; i++) points.push(pt(len * i / N));
    const tip = points[N], back = pt(len - .5), [d, nx, ny] = nearest(target, ...tip);
    const inside = distance(target, ...tip) < 0, dir = [tip[0] - back[0], tip[1] - back[1]], normal = [nx - tip[0], ny - tip[1]];
    const turn = (a, c) => { const x = a[0] * c[1] - a[1] * c[0], y = a[0] * c[0] + a[1] * c[1]; return deg(atan2(x, y)); };
    let total = 0, sharp = 0, sum = 0;
    for (let i = 2; i <= N; i++) {
      const a = turn([points[i - 1][0] - points[i - 2][0], points[i - 1][1] - points[i - 2][1]], [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]]);
      total += a; sum += abs(a); sharp = max(sharp, abs(a));
    }
    // whatever the line does on its way, the part that carries the head has to be calm
    let calm = 0;
    for (let i = N, l = 0; i > 2 && l < L.fs * k * .5; i--) { calm += turn([points[i - 1][0] - points[i - 2][0], points[i - 1][1] - points[i - 2][1]], [points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]]); l += hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); }
    out.line = n.geo.line; out.wantedLine = n.lines[0]; out.endBend = r1(abs(calm));
    // a brush or a second pass is wider than the centre line
    for (const p of [n.ink, n.cap]) if (p) {
      const l = p.getTotalLength(), M = Math.ceil(l / 4), w = getComputedStyle(p).stroke === 'none' ? 0 : parseFloat(getComputedStyle(p).strokeWidth) / 2;
      for (let i = 0; i <= M; i++) { const q = p.getPointAtLength(l * i / M); ink.push([...at(q.x, q.y), w]); }
    }
    const hp = n.head, hl = hp.getTotalLength(), ends = [0, hl].map(l => { const p = hp.getPointAtLength(l); return at(p.x, p.y); });
    const arms = ends.map(e => hypot(e[0] - tip[0], e[1] - tip[1])), spread = ends.map(e => turn([-dir[0], -dir[1]], [e[0] - tip[0], e[1] - tip[1]]));
    points.push(...ends);
    Object.assign(out, {
      tip: tip.map(r1), tipDistance: r1((inside ? -d : d) / k - stroke / 2), entryAngle: r1(abs(turn(dir, normal))),
      shaftLength: r1(len), bend: r1(abs(total)), wobble: r1(sum - abs(total)), sharpest: r1(sharp),
      startGap: r1(distance(shape, ...points[0]) / k - stroke / 2),
      ownLabelGap: r1(min(min(...points.map(p => distance(shape, ...p))) / k - stroke / 2, ...ink.map(p => distance(shape, p[0], p[1]) / k - p[2]))),
      headError: r1(max(abs(arms[0] - arms[1]) / k, abs(spread[0] + spread[1]))),
      shaftToTarget: r1(min(min(...points.slice(0, N).map(p => distance(target, ...p))) / k - stroke / 2, ...ink.map(p => distance(target, p[0], p[1]) / k - p[2]))),
    });
  }
  out.labelToTarget = r1(gapBetween(shape, target) / k);
  // the nearest foreign thing for label and shaft
  const others = notes.filter(o => o !== n && o.wanted && o.now?.m).flatMap(o => {
    const M = readMatrix(o), list = [];
    if (o.geo && o.drawn) list.push({ what: 'note: ' + o.o.text, s: convex(o.geo.shape.pts.map(M.from)) });
    const u = readTarget(o), s = u && (u.points ? convex(u.points) : outline(u.w, u.h, u.radii, u.map));
    if (s && distance(target, (s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2) > 0) list.push({ what: 'target of: ' + o.o.text, s });
    return list;
  });
  let label = [99, null], shaft = [99, null];
  for (const { what, s } of [...things, ...others]) {
    const a = gapBetween(shape, s) / k;
    if (a < label[0]) label = [a, what];
    for (const p of points) { const d = distance(s, ...p) / k - stroke / 2; if (d < shaft[0]) shaft = [d, what]; }
    for (const p of ink) { const d = distance(s, p[0], p[1]) / k - p[2]; if (d < shaft[0]) shaft = [d, what]; }
  }
  out.labelClearance = r1(label[0]); out.labelNearest = label[1];
  if (points.length) { out.shaftClearance = r1(shaft[0]); out.shaftNearest = shaft[1]; }
  const all = [...shape.pts, ...points, ...ink], room = r => r1(min(...all.map(p => min(p[0] - r[0], p[1] - r[1], r[2] - p[0], r[3] - p[1]))));
  out.containerMargin = room(b.hard);
  if (b.whole) out.viewportMargin = room(b.view);
  if (b.turned) { const c = convex(b.turned); out.containerMargin = min(out.containerMargin, r1(-max(...all.map(p => distance(c, p[0], p[1]))))); }
  out.wantedGap = n.o.gap ?? 8;
  return out;
}

/** Limits. Every rule is about what a person would see as wrong. */
export function findViolations(list) {
  const violations = [], warnings = [];
  list.forEach((n, index) => {
    const say = (to, rule, value, limit, detail) => to.push({ note: index, text: n.text, rule, value, limit, ...(detail ? { detail } : {}) });
    if (n.status === 'off' || n.status === 'waiting') return;
    if (n.status === 'hidden') return say(warnings, 'not-shown', n.reason);
    if (n.incomplete) say(warnings, 'page-too-large', 6000, undefined, 'more elements than are looked at: list the important ones in avoid, or use a smaller container');
    if (n.coveredBy) say(violations, 'covered', n.coveredBy, undefined, 'something is painted over the note');
    if (n.textShift > .35) say(violations, 'label-moved', n.textShift, .35, 'the text is not where it was planned, em off');
    if (n.status === 'label') say(warnings, 'no-arrow', n.reason);
    if (n.textWidthError > 12) say(violations, 'label-size', n.textWidthError, 12, 'the drawn text is not as wide as measured, % off');
    if (n.labelClearance < 1) say(violations, 'label-overlap', n.labelClearance, 1, n.labelNearest);
    if (n.labelToTarget < 4) say(violations, 'label-on-target', n.labelToTarget, 4);
    if (n.containerMargin < 0) say(violations, 'outside-container', n.containerMargin, 0);
    if (n.viewportMargin < 0) say(violations, 'outside-viewport', n.viewportMargin, 0);
    if (n.status !== 'arrow') return;
    if (abs(n.tipDistance - n.wantedGap) > 1.5) say(violations, 'tip-distance', n.tipDistance, n.wantedGap);
    if (n.entryAngle > 12) say(violations, 'entry-angle', n.entryAngle, 12);
    if (n.shaftToTarget < n.wantedGap - 1.5) say(violations, 'shaft-on-target', n.shaftToTarget, n.wantedGap);
    if (n.shaftClearance < 1) say(violations, 'shaft-overlap', n.shaftClearance, 1, n.shaftNearest);
    if (n.ownLabelGap < 2.5) say(violations, 'own-label-crossed', n.ownLabelGap, 2.5);
    if (n.startGap > 16) say(violations, 'start-gap', n.startGap, 16);
    if (n.line === 'arc') { if (n.bend > 115 || n.sharpest > 25 || n.wobble > 25) say(violations, 'curve', n.bend, 115, 'loop, kink or S-bend'); }
    else {
      const loops = { curl: 1, curls: 2 }[n.line] || 0;
      if (n.endBend > 45) say(violations, 'curve', n.endBend, 45, 'the last piece before the head is not calm');
      if (n.line !== 'heart' && n.line !== 'zigzag' && abs(n.bend - loops * 360) > 115) say(violations, 'curve', n.bend, loops * 360 + 115, `a ${n.line} has ${loops} full turns`);
    }
    if (n.line !== n.wantedLine) say(warnings, 'simpler-line', n.line, undefined, `no space for ${n.wantedLine}`);
    if (n.headError > 3) say(violations, 'head', n.headError, 3, 'the two strokes of the head are not symmetric');
  });
  return { ok: !violations.length, violations, warnings, notes: list };
}
