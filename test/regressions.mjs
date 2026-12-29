// The five reported failures at many widths. node test/regressions.mjs [shots-dir]
import { chromium, BASE } from './lib.mjs';
import { mkdirSync } from 'node:fs';
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const b = await chromium.launch(), jobs = [];
for (let n = 1; n <= 5; n++) for (const s of [[320, 568], [360, 740], [390, 844], [430, 932], [600, 900], [768, 1024], [1024, 700], [1366, 700], [1440, 900], [1896, 933], [2560, 1300]]) jobs.push([n, s]);
let bad = 0, arrows = 0, total = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (jobs.length) {
    const [n, [width, height]] = jobs.shift(), c = await b.newContext({ viewport: { width, height }, isMobile: width < 700, reducedMotion: 'reduce' }), p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(`${BASE}test/regressions.html?n=${n}`);
    const r = await p.evaluate(async () => { const m = await import('../src/index.js'); await m.settled(); return m.check(); });
    total++; if (r.notes[0].status === 'arrow') arrows++;
    if (!r.ok || errors.length || r.notes[0].status !== 'arrow') { bad++; console.log(n, width, r.notes[0].status, r.notes[0].reason || '', JSON.stringify(r.violations), errors.join()); }
    if (dir) await p.screenshot({ path: `${dir}/r${n}-${width}.png` });
    await c.close();
  }
}));
await b.close();
console.log(`${total} cases, ${arrows} with arrow, ${bad} not right`);
process.exit(bad ? 1 : 0);
