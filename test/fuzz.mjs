// Random layouts in a real browser, judged by lib.mjs (which shares no code with the library).
// node test/fuzz.mjs [count=600] [seed=1] [--browser firefox|webkit] [--shots dir] [--line curl]
// Repeat one case: node test/fuzz.mjs 1 <seed>
import * as lib from './lib.mjs';
import { mkdirSync } from 'node:fs';
const [count = 600, seed0 = 1] = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number);
const arg = k => { const i = process.argv.indexOf('--' + k); return i < 0 ? null : process.argv[i + 1]; }, shots = arg('shots');
if (shots) mkdirSync(shots, { recursive: true });
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TEXTS = ['neu', 'da!', 'klick hier!', 'zieh mich!', 'klick mich!', 'der hier ist noch frei', 'probier es einfach mal aus', 'in 60 Sekunden läuft dein eigener Kaffee', 'Überraschung: ßäöü & <b>', 'das hier ist eine ziemlich lange Notiz, die auf dem Handy nie in eine Zeile passt', 'Donaudampfschifffahrtsgesellschaft'];

const only = arg('line');
/** Line, pen and head come from their own random numbers, so the layouts of old seeds stay the same. */
function look(seed) {
  const R = rng(seed * 6151 + 7), pick = l => l[Math.floor(R() * l.length)];
  return { line: only || pick(['arc', 'arc', 'swing', 'wave', 'curl', 'curls', 'heart', 'zigzag']), pen: pick(['pen', 'pen', 'brush', 'sketch', 'dashed', 'dotted']), head: pick(['open', 'open', 'solid', 'hatched']) };
}
/** Everything about one case follows from its seed. */
function layout(seed) {
  const R = rng(seed * 7919), pick = l => l[Math.floor(R() * l.length)], between = (a, b) => a + (b - a) * R();
  const W = Math.round(R() < .4 ? between(320, 480) : R() < .5 ? between(480, 1200) : between(1200, 2560)), H = Math.round(W < 500 ? between(560, 930) : between(500, 1400));
  const shape = pick(['rect', 'rounded', 'pill', 'circle', 'tiny', 'huge', 'uneven']);
  let w = between(30, Math.min(360, W * .8)), h = between(20, 130), r = 0;
  if (shape === 'circle') { w = h = between(16, Math.min(480, W * .8, H * .8)); r = w / 2; }
  if (shape === 'tiny') { w = between(4, 16); h = between(4, 16); }
  if (shape === 'huge') { w = between(W * .5, W); h = between(H * .3, H * .8); r = between(0, 40); }
  if (shape === 'rounded' || shape === 'uneven') r = between(2, Math.min(w, h) / 2);
  if (shape === 'pill') r = Math.min(w, h) / 2;
  const angle = R() < .15 ? between(-.6, .6) : 0, pw = Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle)), ph = Math.abs(w * Math.sin(angle)) + Math.abs(h * Math.cos(angle));
  const cx = between(pw / 2, Math.max(pw / 2, W - pw / 2)), cy = between(ph / 2, Math.max(ph / 2, H - ph / 2)), blocks = [];
  const n = pick([0, 0, 1, 2, 3, 5, 8, 14]);
  for (let i = 0; i < n * 4 && blocks.length < n; i++) {
    const near = R() < .6, bw = between(20, Math.min(420, W * .7)), bh = between(14, 120), x = near ? cx + between(-1, 1) * (pw / 2 + 200) - bw / 2 : between(0, W - bw), y = near ? cy + between(-1, 1) * (ph / 2 + 150) - bh / 2 : between(0, H - bh);
    if (x < cx + pw / 2 + 2 && x + bw > cx - pw / 2 - 2 && y < cy + ph / 2 + 2 && y + bh > cy - ph / 2 - 2) continue;
    blocks.push([x, y, x + bw, y + bh]);
  }
  return { seed, W, H, shape, w, h, r, angle, cx, cy, blocks, text: pick(TEXTS), side: pick(['auto', 'top', 'right', 'bottom', 'left', ['right', 'top']]), fn: R() < .2 && !angle, scale: R() < .12 ? between(.6, 1.4) : 1, named: R() < .5, ...look(seed) };
}

/** Builds the page for one case, inside the browser. */
async function run(c) {
  const { annotate, settled, check } = await import('../src/index.js');
  document.body.innerHTML = '';
  const px = v => v + 'px', stage = document.createElement('div');
  // a scaled ancestor: lay out in its coordinates so that the picture stays the same
  const k = c.scale;
  stage.style.cssText = `position:absolute;left:0;top:0;width:${c.W / k}px;height:${c.H / k}px;transform-origin:0 0;${k !== 1 ? `transform:scale(${k})` : ''};overflow:hidden`;
  const add = (x, y, w, h, css) => { const e = document.createElement('div'); e.style.cssText = `position:absolute;left:${px(x / k)};top:${px(y / k)};width:${px(w / k)};height:${px(h / k)};${css}`; stage.append(e); return e; };
  const blocks = c.blocks.map((b, i) => { const e = add(b[0], b[1], b[2] - b[0], b[3] - b[1], 'background:#35506a'); if (!c.named) e.setAttribute('role', 'button'); e.className = 'block'; return e; });
  const t = add(c.cx - c.w / 2, c.cy - c.h / 2, c.w, c.h, `background:#fff;border-radius:${c.shape === 'circle' ? '50%' : px(c.r / k)};${c.angle ? `transform:rotate(${c.angle}rad)` : ''}`);
  document.body.append(stage);
  const target = c.fn ? () => ({ left: c.cx - c.w / 2, top: c.cy - c.h / 2, width: c.w, height: c.h, shape: c.shape === 'circle' ? 'circle' : 'rect', radius: c.r }) : t;
  const t0 = performance.now(), note = annotate({ target, text: c.text, side: c.side, line: c.line, pen: c.pen, head: c.head, container: stage, avoid: c.named ? blocks : undefined });
  await settled();
  const mine = check(note);
  return { rules: mine.violations.map(v => v.rule), reason: mine.notes[0].reason, ms: performance.now() - t0, d: note.el.innerHTML };
}

const name = arg('browser') || 'chromium', b = await lib[name].launch(), seeds = Array.from({ length: count }, (_, i) => seed0 + i);
const stats = { arrow: 0, label: 0, hidden: 0 }, broken = [], disagree = [], unstable = [], styled = {}, slow = [], tip = [], angle = [], ratio = [], hiddenEasy = [], without = [];
await Promise.all(Array.from({ length: Math.min(6, count) }, async () => {
  const ctx = await b.newContext({ reducedMotion: 'reduce' }), p = await ctx.newPage();
  p.on('pageerror', e => broken.push('pageerror ' + e.message));
  await p.goto(lib.BASE + 'test/blank.html');
  while (seeds.length) {
    const c = layout(seeds.shift());
    await p.setViewportSize({ width: c.W, height: c.H });
    try {
      const a = await p.evaluate(run, c);
      const o = await p.evaluate(lib.oracle, { target: c, blocks: c.blocks, view: [0, 0, c.W, c.H], gap: 8 * c.scale, line: c.line });
      stats[o.state]++; slow.push(a.ms);
      if (o.state === 'arrow') { const s = styled[c.line] ||= { asked: 0, drawn: 0 }; s.asked++; if (o.looks.split(' ').includes(c.line)) s.drawn++; }
      if (o.bad.length) broken.push(`${c.seed} ${c.shape} ${c.W}x${c.H} scale ${c.scale.toFixed(2)} ${c.line}/${c.pen}/${c.head} "${c.text}": ${o.bad.join(', ')}`);
      if (!!a.rules.length !== !!o.bad.length) disagree.push(`${c.seed} check(): ${a.rules} / oracle: ${o.bad}`);
      if (o.state === 'arrow') { tip.push(o.tipGap / c.scale); angle.push(o.angle); ratio.push(o.ratio); }
      else if (!c.blocks.length && c.shape !== 'huge') hiddenEasy.push(`${c.seed} ${o.state} ${c.W}x${c.H} ${c.shape} ${c.w | 0}x${c.h | 0} "${c.text}"`);
      if (o.state !== 'arrow') without.push(c.seed);
      if (c.seed % 10 === 0) { const again = await p.evaluate(run, c); if (again.d !== a.d) unstable.push(c.seed); }
      if (shots && (count <= 60 || o.bad.length || o.state !== 'arrow')) await p.screenshot({ path: `${shots}/${c.seed}.png` });
    } catch (e) { broken.push(`${c.seed} crashed: ${e.message.split('\n')[0]}`); }
  }
  await ctx.close();
}));
await b.close();
const q = (l, f) => { l.sort((x, y) => x - y); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * f))].toFixed(2) : '-'; };
console.log(JSON.stringify({ browser: name, cases: count, from: seed0, ...stats, broken: broken.length, checkDisagrees: disagree.length, unstable: unstable.length, tipGap: [q(tip, 0), q(tip, .5), q(tip, 1)], entryAngle: [q(angle, .5), q(angle, .99), q(angle, 1)], lengthInEm: [q(ratio, 0), q(ratio, .5), q(ratio, 1)], noArrowWithoutObstacles: hiddenEasy.length, ms: [q(slow, .5), q(slow, .99), q(slow, 1)], styled: Object.fromEntries(Object.entries(styled).map(([k, s]) => [k, `${s.drawn}/${s.asked}`])) }));
for (const l of [broken, disagree, hiddenEasy]) for (const x of l.slice(0, 12)) console.log('  ' + x);
if (without.length) console.log('  no arrow: ' + without.sort((x, y) => x - y));
if (unstable.length) console.log('  unstable: ' + unstable.slice(0, 20));
process.exit(broken.length || unstable.length ? 1 : 0);
