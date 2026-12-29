#!/usr/bin/env node
// Opens a page at several screen sizes and prints what is wrong with its notes.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';

const HELP = `hand-arrows check <url> [options]

  --sizes 390x844,1440x900   screen sizes, default: eight from 320 to 2560 px wide
  --shots <dir>              save a screenshot of the whole page per size
  --wait <ms>                wait before looking, default 300
  --do "<js>"                run this in the page first, for example to open a dialog
  --strict                   warnings (hidden note, no arrow, simpler line) fail too
  --json                     print all measured numbers

Exit code: 0 fine, 1 something is wrong, 2 could not run. Needs Playwright: npm i -D playwright`;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, has = k => args.includes('--' + k);
if (args[0] === 'check') args.shift();
const url = args.find((a, i) => !a.startsWith('-') && !/^--(sizes|shots|wait|do)$/.test(args[i - 1] || ''));
if (!url || has('help')) { (url || has('help') ? console.log : console.error)(HELP); process.exit(has('help') ? 0 : 2); }

let chromium;
for (const from of [process.cwd() + '/', import.meta.url]) try { ({ chromium } = createRequire(from)('playwright')); break; } catch {}
if (!chromium) { console.error('Playwright not found. Run: npm i -D playwright && npx playwright install chromium'); process.exit(2); }

const sizes = opt('sizes', '320x640,360x740,390x844,768x1024,1366x700,1440x900,1896x933,2560x1300').split(',').map(s => s.split('x').map(Number)), shots = opt('shots');
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch().catch(e => { console.error(e.message); process.exit(2); });
const results = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (sizes.length) {
    const [width, height] = sizes.shift(), phone = width < 700;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
    const p = await context.newPage(), size = `${width}x${height}`;
    try {
      await p.goto(url, { waitUntil: 'load', timeout: 20000 });
      if (opt('do')) await p.evaluate(opt('do'));
      await p.waitForTimeout(+opt('wait', 300));
      await p.waitForFunction(() => globalThis.__handArrows?.settled, null, { timeout: 5000 }).catch(() => {});
      const r = await p.evaluate(async () => {
        const h = globalThis.__handArrows; if (!h?.notes.length) return null;
        await h.settled();
        // like a visitor: bring every target on screen, that is where its note is placed for good and drawn
        const seen = { violations: [], warnings: [], notes: [] }, from = [scrollX, scrollY];
        for (const [i, n] of h.notes.entries()) {
          const at = scrollY; (n.target || n.container).scrollIntoView({ block: 'center', behavior: 'instant' });
          if (Math.abs(scrollY - at) > 1) await new Promise(r => setTimeout(r, 260));
          await h.settled();
          const c = h.check(n.api);
          for (const k of ['violations', 'warnings']) seen[k].push(...c[k].map(v => ({ ...v, note: i })));
          seen.notes.push(c.notes[0]);
        }
        scrollTo({ left: from[0], top: from[1], behavior: 'instant' });
        await new Promise(r => setTimeout(r, 260)); await h.settled();
        return { ok: !seen.violations.length, ...seen };
      });
      if (shots) await p.screenshot({ path: `${shots}/${size}.png`, fullPage: true });
      results.push({ size, width, ...(r || { ok: false, violations: [{ rule: 'no-notes', text: 'there is no note on this page' }], warnings: [], notes: [] }) });
    } catch (e) { results.push({ size, width, ok: false, violations: [{ rule: 'page-error', text: e.message.split('\n')[0] }], warnings: [], notes: [] }); }
    await context.close();
  }
}));
await browser.close();
results.sort((a, b) => a.width - b.width);
if (has('json')) console.log(JSON.stringify(results, null, 1));
else for (const r of results) {
  console.log(`${r.size}  ${!r.ok ? r.violations.length + ' violations' : has('strict') && r.warnings.length ? 'not ok, warnings count with --strict' : 'ok'}  ${r.notes.length} note${r.notes.length === 1 ? '' : 's'}`);
  for (const n of r.notes) if (n.status === 'arrow') console.log(`  "${n.text}" ${n.side} of ${n.target}, ${n.line}, tip ${n.tipDistance} px away${n.labelNearest && Math.min(n.labelClearance, n.shaftClearance) < 40 ? `, ${Math.min(n.labelClearance, n.shaftClearance)} px to ${n.labelClearance <= n.shaftClearance ? n.labelNearest : n.shaftNearest}` : ''}`);
  for (const [kind, list] of [['violation', r.violations], ['warning', r.warnings]]) for (const v of list) console.log(`  ${kind} ${v.rule} "${v.text}"${v.value !== undefined ? ` is ${v.value}` : ''}${v.limit !== undefined ? `, limit ${v.limit}` : ''}${v.detail ? ` (${v.detail})` : ''}`);
}
process.exit(results.some(r => !r.ok || has('strict') && r.warnings.length) ? 1 : 0);
