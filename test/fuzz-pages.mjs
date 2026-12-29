// Random real pages: flowing text, buttons, several notes, nothing listed in avoid. Every page is then
// resized and its target pushed around, and judged again. node test/fuzz-pages.mjs [count=150] [seed=1] [--shots dir]
import * as lib from './lib.mjs';
import { mkdirSync } from 'node:fs';
const [count = 150, seed0 = 1] = process.argv.slice(2).filter(a => /^\d+$/.test(a)).map(Number), si = process.argv.indexOf('--shots'), shots = si < 0 ? null : process.argv[si + 1];
if (shots) mkdirSync(shots, { recursive: true });
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const WORDS = 'Dein Kaffee läuft in sechzig Sekunden und du kannst sofort umrühren ohne Löffel mit vollem Genuss auf alles was du backst'.split(' ');

function page(seed) {
  const R = rng(seed * 104729), pick = l => l[Math.floor(R() * l.length)], int = (a, b) => Math.floor(a + (b - a + 1) * R()), words = n => Array.from({ length: n }, () => pick(WORDS)).join(' '), gap = () => `margin:${int(8, 90)}px 0`;
  const parts = [], notes = int(1, 3), W = int(0, 1) ? int(320, 480) : int(600, 2560);
  for (let i = 0; i < int(2, 5); i++) parts.push(pick([`<h1 style="font-size:${int(28, 80)}px;line-height:1.05;${gap()}">${words(int(2, 6))}</h1>`, `<p style="max-width:${int(200, 700)}px;${gap()}">${words(int(8, 40))}</p>`, `<ul style="${gap()}"><li>${words(4)}</li><li>${words(3)}</li></ul>`]));
  for (let i = 0; i < notes; i++) parts.splice(int(0, parts.length), 0, `<div style="${gap()}"><button class="t" style="width:${int(90, 240)}px;height:${int(36, 84)}px;border:0;border-radius:${pick([0, 8, 16, 99])}px">Los</button>${R() < .4 ? ' <button style="height:40px">Mehr</button>' : ''}</div>`);
  // sometimes the target is a link in the middle of a paragraph
  if (R() < .35) parts.splice(int(0, parts.length), 0, `<p style="max-width:${int(200, 700)}px;${gap()}">${words(int(0, 9))} <a class="t" href="#x">${words(int(1, 5))}</a> ${words(int(0, 9))}</p>`);
  const targets = parts.join('').split('class="t"').length - 1;
  return { W, H: int(560, 1300), W2: Math.max(320, Math.round(W * (.5 + R()))), html: `<main style="position:relative;overflow:hidden;padding:${int(12, 60)}px;min-height:100vh;text-align:${pick(['left', 'center'])}">${parts.join('')}</main>`, notes: Array.from({ length: targets }, () => ({ text: pick(['klick hier!', 'neu', 'der hier ist noch frei', 'probier es einfach mal aus']), side: pick(['auto', 'right', 'left', 'top']) })), push: int(-30, 60) };
}
/** Truth for the oracle: every visible line of text and every button, collected without the library. */
function truth(i) {
  const rectOf = r => [r.left, r.top, r.right, r.bottom], blocks = [], ts = [...document.querySelectorAll('.t')], t = ts[i];
  const w = document.createTreeWalker(document.querySelector('main'), 4); while (w.nextNode()) { const n = w.currentNode; if (!n.data.trim() || n.parentElement.closest('[data-hand-arrow],button') || t.contains(n)) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) blocks.push(rectOf(r)); }
  for (const e of document.querySelectorAll('button')) if (e !== t) blocks.push(rectOf(e.getBoundingClientRect()));
  const rs = [...t.getClientRects()].sort((a, b) => b.width * b.height - a.width * a.height), r = rs[0], main = document.querySelector('main').getBoundingClientRect();
  return { target: { cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.width, h: r.height, r: Math.min(parseFloat(getComputedStyle(t).borderTopLeftRadius), r.height / 2, r.width / 2) }, blocks, view: [0, main.top, innerWidth, main.bottom], el: i };
}
const b = await lib.chromium.launch(), seeds = Array.from({ length: count }, (_, i) => seed0 + i), stats = { arrow: 0, label: 0, hidden: 0 }, broken = [], without = []; let judged = 0;
await Promise.all(Array.from({ length: Math.min(6, count) }, async () => {
  const ctx = await b.newContext({ reducedMotion: 'reduce' }), p = await ctx.newPage(); p.on('pageerror', e => broken.push('pageerror ' + e.message)); await p.goto(lib.BASE + 'test/blank.html'); await p.addStyleTag({ content: 'body{overflow:auto;font:17px/1.5 sans-serif}' });
  while (seeds.length) {
    const seed = seeds.shift(), c = { ...page(seed), seed };
    try {
      await p.setViewportSize({ width: c.W, height: c.H });
      await p.evaluate(async c => { for (const n of [...(window.list || [])]) n.destroy(); scrollTo(0, 0); location.hash = ''; document.body.innerHTML = c.html; const m = await import('../src/index.js'); window.list = c.notes.map((n, i) => m.annotate({ ...n, target: document.querySelectorAll('.t')[i], container: 'main', line: ['arc', 'swing', 'wave', 'curl', 'curls', 'heart', 'zigzag'][(c.seed + i) % 7], pen: ['pen', 'brush', 'sketch', 'dotted'][(c.seed >> 1) % 4] })); await m.settled(); }, c);
      const quiet = () => p.evaluate(async () => { await new Promise(r => setTimeout(r, 260)); await __handArrows.settled(); });
      const look = async step => {
        for (let i = 0; i < c.notes.length; i++) {
          // a note is drawn when its target is first seen
          await p.evaluate(i => document.querySelectorAll('.t')[i].scrollIntoView({ block: 'center' }), i); await quiet();
          const o = await p.evaluate(lib.oracle, { ...await p.evaluate(truth, i), line: ['arc', 'swing', 'wave', 'curl', 'curls', 'heart', 'zigzag'][(seed + i) % 7] }); judged++; stats[o.state]++; if (o.state !== 'arrow') without.push(`${seed}/${step}`);
          if (o.bad.length) { broken.push(`${seed} ${step} note ${i} ${c.W}->${c.W2}x${c.H}: ${o.bad.join(', ')}`); if (shots) await p.screenshot({ path: `${shots}/${seed}-${step}.png`, fullPage: true }); }
        }
        const k = await p.evaluate(() => __handArrows.check().violations.map(v => `${v.note} ${v.rule} ${v.value} ${v.detail || ''}`)); if (k.length) broken.push(`${seed} ${step} check(): ${k}`);
        if (shots && count <= 40) await p.screenshot({ path: `${shots}/${seed}-${step}.png`, fullPage: true });
      };
      await look('start');
      await p.setViewportSize({ width: c.W2, height: c.H }); await quiet(); await look('resized');
      await p.evaluate(d => { document.querySelector('.t').parentElement.style.paddingLeft = Math.max(0, d) + 'px'; document.querySelector('main').firstElementChild.style.marginTop = Math.abs(d) + 'px'; }, c.push); await quiet(); await look('pushed');
    } catch (e) { broken.push(`${seed} crashed: ${e.message.split('\n')[0]}`); }
  }
  await ctx.close();
}));
await b.close();
console.log(JSON.stringify({ pages: count, from: seed0, judged, ...stats, broken: broken.length })); for (const x of broken.slice(0, 12)) console.log('  ' + x); if (without.length) console.log('  no arrow: ' + [...new Set(without)].slice(0, 30));
process.exit(broken.length ? 1 : 0);
