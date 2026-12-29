// Takes the pictures of the README with the real library, each one on paper and on a blackboard.
// node docs/pictures.mjs [hero|clip|before-after|lines|failures|og] ... Needs Playwright and ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE, chromium } from '../test/lib.mjs';

const out = name => fileURLToPath(new URL('assets/' + name, import.meta.url));
const temp = mkdtempSync(join(tmpdir(), 'hand-arrows-')), browser = await chromium.launch();
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

const line = 'stroke="#1a1f3d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
const face = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" ${line}><path d="M-11-3v5M11-3v5M-6 9q6 6 12 0"/></g>`;
const toys = {
  duck: `<path d="M28 64q-8 40 38 40 42 0 42-34-14 10-28 2 8-14 4-28A26 26 0 1 0 40 58Z" fill="#ffd23f" ${line}/><path d="M34 40 14 46q8 12 24 6Z" fill="#ff8a3c" ${line}/><path d="M54 78q18 12 32 0" fill="none" ${line}/><circle cx="54" cy="36" r="4.5" fill="#1a1f3d"/>`,
  mug: `<g fill="none" ${line} style="stroke:var(--text)"><path d="M42 28q-6-8 0-15M62 28q-6-8 0-15"/><path d="M86 52h8a15 15 0 0 1 0 30h-9"/></g><path d="M20 40h66v44a20 20 0 0 1-20 20H40a20 20 0 0 1-20-20Z" fill="#ff8f8a" ${line}/>${face(53, 70)}`,
  cactus: `<path d="M36 82V68H28a12 12 0 0 1-12-12V44h12v10h10V36a22 22 0 0 1 44 0v26h10V48h12v14a14 14 0 0 1-14 14H82v6Z" fill="#6fd08c" ${line}/><path d="M32 82h56l-7 28H39Z" fill="#ff8a3c" ${line}/><circle cx="60" cy="13" r="8" fill="#ff8fc0" ${line}/>${face(60, 48, .95)}`,
  egg: `<path d="M58 14c20-6 28 12 40 20s10 26 2 34-2 28-20 34-26-8-40-6-28-10-26-28 0-18 6-30 18-18 38-24Z" fill="#fff" ${line}/><circle cx="58" cy="60" r="25" fill="#ffc42e" ${line}/>${face(58, 58, .85)}`,
};
const toy = (name, x, y, size) => `<svg class="toy" id="${name}" viewBox="0 0 120 120" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px">${toys[name]}</svg>`;

const CSS = `
@font-face { font-family: Fredoka; src: url(site/fredoka.woff2); font-weight: 300 700 }
:root { --paper: #fff; --grid: #dfe8f8; --text: #1a1f3d; --soft: #555c80; --ink: #2337c6; --edge: #cfd9ee }
@media (prefers-color-scheme: dark) { :root { --paper: #17352c; --grid: #1f4338; --text: #f2f7f0; --soft: #b4c9bd; --ink: #fff; --edge: #2c5044 } }
* { box-sizing: border-box; margin: 0 }
html, body { background: none }
body { color: var(--text); font: 17px/1.35 Fredoka }
main { position: relative; width: 840px; overflow: hidden; border: 1.5px solid var(--edge); border-radius: 22px;
  background: linear-gradient(var(--grid) 1px, transparent 1px) 0 -1px/100% 24px, linear-gradient(90deg, var(--grid) 1px, transparent 1px) -1px 0/24px 100%, var(--paper) }
.toy { position: absolute; overflow: visible }`;

/** Runs in the page before everything else: all its clocks go slower, so that every frame of the clip can be a sharp screenshot. */
function slowDown(times) {
  const now = performance.now.bind(performance), frame = requestAnimationFrame.bind(window), later = setTimeout.bind(window), animate = Element.prototype.animate;
  performance.now = () => now() / times;
  window.requestAnimationFrame = f => frame(t => f(t / times));
  window.setTimeout = (f, ms = 0, ...rest) => later(f, ms * times, ...rest);
  Element.prototype.animate = function (...args) { const a = animate.apply(this, args); a.playbackRate = 1 / times; return a; };
}

/** A sheet of paper with this content. */
async function sheet(theme, html, options = {}) {
  const page = await (await browser.newContext({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: 'reduce', ...options })).newPage();
  if (options.slow) await page.addInitScript(slowDown, options.slow);
  await page.goto(BASE + 'test/blank.html');
  await page.setContent(`<!doctype html><base href="${BASE}"><style>${CSS}</style><main>${html}</main>`);
  await page.evaluate(() => document.fonts.load('600 20px Fredoka'));
  return page;
}
const annotate = (page, notes) => page.evaluate(async ([src, list]) => {
  const { annotate, check, settled } = await import(src), main = document.querySelector('main');
  for (const o of list) annotate({ container: main, color: getComputedStyle(document.documentElement).getPropertyValue('--ink'), ...o });
  await settled();
  const { ok, violations, warnings } = check();
  if (!ok || warnings.length) throw Error('A note in a picture is not right: ' + JSON.stringify([...violations, ...warnings]));
}, [BASE + 'src/index.js', notes]);
async function save(page, name) {
  const png = join(temp, name + '.png');
  await page.locator('main').screenshot({ path: png, omitBackground: true });
  ffmpeg('-i', png, '-c:v', 'libwebp', '-lossless', '1', '-compression_level', '6', '-pix_fmt', 'bgra', out(name + '.webp'));
}

const pictures = {
  async hero(theme) {
    const page = await sheet(theme, `<style>main{height:344px}h1{position:absolute;left:0;right:0;top:42px;text-align:center;font-size:104px;line-height:1;font-weight:600;letter-spacing:-.01em}</style>
      <h1>hand-arrows</h1>${toy('duck', 40, 206, 104)}${toy('cactus', 324, 200, 108)}${toy('mug', 594, 206, 100)}`);
    await annotate(page, [
      { target: '#duck', text: 'quack', line: 'heart', side: 'right', avoid: '.toy' },
      { target: '#cactus', text: 'ouch!', line: 'curls', side: 'right', avoid: '.toy' },
      { target: '#mug', text: 'hot!', line: 'swing', side: 'right', avoid: '.toy' },
    ]);
    await save(page, `hero-${theme}`);
  },
  async lines(theme) {
    const rows = [
      ['Line', ['arc', 'swing', 'wave', 'curl', 'curls', 'heart', 'zigzag'].map(line => ({ line, text: line }))],
      ['Pen', [['brush', 'curl'], ['sketch', 'swing'], ['dashed', 'arc'], ['dotted', 'curl']].map(([pen, line]) => ({ pen, line, text: pen }))],
      ['Head', ['open', 'solid', 'hatched'].map(head => ({ head, text: head }))],
    ], looks = rows.flatMap(r => r[1]); let i = 0;
    const page = await sheet(theme, `<style>main{padding:14px 12px 14px 28px}section{display:grid;grid-template-columns:52px repeat(4,1fr)}h2{grid-row:span 2;padding-top:44px;font-size:21px;line-height:34px;font-weight:600}.cell{position:relative;height:118px}.dot{position:absolute;right:10px;top:44px;width:34px;height:34px;border-radius:50%;background:#ffd23f;border:3px solid #1a1f3d}</style>
      ${rows.map(([name, list]) => `<section><h2>${name}</h2>${list.map(() => `<div class="cell" id="c${i++}"><i class="dot"></i></div>`).join('')}</section>`).join('')}`);
    await annotate(page, looks.map((o, i) => ({ target: `#c${i} .dot`, container: `#c${i}`, side: 'left', size: 24, ...o })));
    await save(page, `lines-${theme}`);
  },
  async 'before-after'(theme) {
    const shots = [];
    for (const label of [null, 'Start your first coffee box']) for (const file of ['without', 'with']) {
      const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, reducedMotion: 'reduce' })).newPage();
      await page.goto(`${BASE}examples/before-after/${file}.html`);
      if (label) await page.evaluate(t => { document.querySelector('#start').textContent = t; }, label);
      await page.waitForTimeout(700); await page.evaluate(() => globalThis.__handArrows?.settled());
      shots.push((await page.screenshot({ clip: { x: 0, y: 322, width: 390, height: 256 } })).toString('base64'));
    }
    const shot = i => `<img src="data:image/png;base64,${shots[i]}">`;
    const page = await sheet(theme, `<style>main{display:grid;grid-template-columns:1fr 1fr;gap:0 24px;padding:24px 28px 28px}h2{font-size:23px;font-weight:600}p{grid-column:1/-1;margin:4px 0 10px;color:var(--soft)}img{display:block;width:100%;border-radius:14px}</style>
      <h2>Placed by an agent</h2><h2>Placed by hand-arrows</h2><p>As the agents delivered it</p>${shot(0)}${shot(1)}<p style="margin-top:18px">After a longer text on the button</p>${shot(2)}${shot(3)}`);
    await page.waitForTimeout(200);
    await save(page, `before-after-${theme}`);
  },
  async failures(theme) {
    const page = await (await browser.newContext({ viewport: { width: 1130, height: 1300 }, deviceScaleFactor: 1.5, colorScheme: theme, reducedMotion: 'reduce' })).newPage();
    await page.goto(BASE + 'examples/failures.html'); await page.waitForFunction(() => /check: ok/.test(document.title));
    await page.addStyleTag({ content: 'body{background:none!important}main{background:var(--paper);border:1.5px solid var(--edge);border-radius:28px}' });
    await save(page, `failures-${theme}`);
  },
  async clip(theme) {
    const fps = 16, seconds = 8, page = await sheet(theme, `<style>main{height:320px}h2{position:absolute;left:0;right:0;top:134px;text-align:center;font-size:38px;line-height:1.3;font-weight:600}#duck{left:0!important;top:0!important}#hand{position:absolute;left:0;top:0;width:26px}</style>
      <h2>Notes keep off the text</h2>${toy('duck', 0, 0, 92)}
      <svg id="hand" viewBox="0 0 24 24"><path d="M5 2v17l5-4 3 7 3-1.500-3-6.500h6Z" fill="#fff" stroke="#1a1f3d" stroke-width="1.600" stroke-linejoin="round"/></svg>`, { slow: 6, reducedMotion: 'no-preference', deviceScaleFactor: 1.5 });
    await page.evaluate(async src => {
      const { annotate } = await import(src), duck = document.querySelector('#duck'), hand = document.querySelector('#hand');
      // second, x, y of the duck. It rests where two stops are the same
      const stops = [[0, 60, 24], [1.6, 60, 24], [2.7, 640, 28], [3.4, 640, 28], [4.5, 600, 206], [5.1, 600, 206], [6.3, 130, 206], [6.9, 130, 206], [7.7, 60, 24], [9, 60, 24]];
      const place = t => {
        const i = Math.max(1, stops.findIndex(s => s[0] > t)), [t0, x0, y0] = stops[i - 1], [t1, x1, y1] = stops[i], f = Math.min(1, (t - t0) / (t1 - t0)), e = f * f * (3 - 2 * f), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e;
        duck.style.transform = `translate(${x}px,${y}px)`; hand.style.transform = `translate(${x + 56}px,${y + 60}px)`;
      };
      place(0); annotate({ target: duck, container: document.querySelector('main'), text: 'drag me!', line: 'curl', delay: 0, color: getComputedStyle(document.documentElement).getPropertyValue('--ink') });
      await new Promise(r => setTimeout(r, 60));
      const from = performance.now(); globalThis.second = () => (performance.now() - from) / 1000;
      const go = () => { place(Math.min(8.9, second())); requestAnimationFrame(go); }; go();
    }, BASE + 'src/index.js');
    const dir = join(temp, 'clip-' + theme), main = page.locator('main'), list = []; mkdirSync(dir);
    for (let i = 0, last = 0; last < seconds; i++) {
      await page.waitForFunction(t => second() >= t, i / fps);
      const at = await page.evaluate(() => second()); await main.screenshot({ path: `${dir}/${i}.png`, omitBackground: true });
      if (i) list.push(`duration ${(at - last).toFixed(3)}`);
      list.push(`file ${i}.png`); last = at;
    }
    writeFileSync(`${dir}/list.txt`, list.join('\n') + '\nduration 0.05\n');
    ffmpeg('-f', 'concat', '-i', `${dir}/list.txt`, '-fps_mode', 'vfr', '-c:v', 'libwebp_anim', '-lossless', '1', '-compression_level', '6', '-pix_fmt', 'bgra', '-loop', '0', out(`clip-${theme}.webp`));
  },
};

const wanted = process.argv.slice(2), jobs = Object.entries(pictures).flatMap(([name, take]) => ['light', 'dark'].map(theme => [name, theme, take]));
// the picture for links to the website, straight from the page
jobs.push(['og', 'light', async () => {
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })).newPage(); await page.goto(BASE + 'site/');
  await page.evaluate(() => { document.querySelector('header').style.display = 'none'; }); await page.waitForTimeout(700); await page.evaluate(() => __handArrows.settled());
  await page.screenshot({ path: fileURLToPath(new URL('../site/og.png', import.meta.url)) });
}]);
mkdirSync(out(''), { recursive: true });
try { await Promise.all(jobs.filter(([name]) => !wanted.length || wanted.includes(name)).map(async ([name, theme, take]) => { await take(theme); console.log(name, theme); })); }
finally { await browser.close(); rmSync(temp, { recursive: true }); }
