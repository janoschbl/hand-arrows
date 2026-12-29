// Movement, scrolling, resizing, transforms, idle cost, animation, clean-up. Each case has its own page and they run in parallel.
// node test/behaviour.mjs [name] [--browser firefox|webkit]
import * as lib from './lib.mjs';
const i = process.argv.indexOf('--browser'), engine = i < 0 ? 'chromium' : process.argv[i + 1], only = process.argv.slice(2).find((a, k, l) => !a.startsWith('--') && l[k - 1] !== '--browser');
const b = await lib[engine].launch();
const near = (a, b, d) => Math.abs(a - b) <= d;
const PAGE = `<div class="hero" style="position:relative;min-height:100vh"><h1 style="padding:40px;margin:0">Dein Kaffee</h1><button id="t" style="position:absolute;left:300px;top:300px;width:160px;height:60px;border:0;border-radius:12px">Start</button></div>`;
/** Judges the note on screen with the oracle, from the live rect of the target. */
/** Resolves after all animation frame callbacks of the next frame, before the next one: what a person sees. Later, a running animation has already moved on. */
const AFTER = () => { window.afterFrame = () => new Promise(r => requestAnimationFrame(() => { const o = new ResizeObserver(() => { o.disconnect(); r(); }); o.observe(document.documentElement); })); };
const judge = (p, sel = '#t', gap = 8, el = 0) => p.evaluate(async ([src, sel, gap, el]) => {
  await afterFrame();
  const r = document.querySelector(sel).getBoundingClientRect(), cs = getComputedStyle(document.querySelector(sel));
  return eval('(' + src + ')')({ target: { cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.width, h: r.height, r: Math.min(parseFloat(cs.borderTopLeftRadius) * (cs.borderTopLeftRadius.includes('%') ? r.width / 100 : 1), r.width / 2, r.height / 2) }, blocks: [], view: [-1e5, -1e5, 1e5, 1e5], gap, el });
}, [lib.oracle.toString(), sel, gap, el]);
const make = (p, o = {}) => p.evaluate(async o => { const m = await import('../src/index.js'); window.note = m.annotate({ target: '#t', text: 'klick hier!', ...o }); await m.settled(); }, o);
const settle = p => p.evaluate(async () => { await new Promise(r => setTimeout(r, 150)); await __handArrows.settled(); });
const svg = '[data-hand-arrow] svg';

const cases = {
  async 'every line follows a moving target'(p) {
    const r = await p.evaluate(async src => {
      const m = await import('../src/index.js'), oracle = eval('(' + src + ')'), t = document.querySelector('#t'), out = {};
      for (const line of ['swing', 'wave', 'curl', 'curls', 'heart', 'zigzag']) {
        const n = m.annotate({ target: t, text: 'look here', line, pen: 'brush', side: 'right' }); await m.settled();
        let bad = 0, other = 0;
        for (let i = 0; i < 60; i++) {
          t.style.left = 400 + Math.sin(i / 20) * 80 + 'px'; t.style.top = 300 + Math.cos(i / 17) * 50 + 'px';
          await afterFrame();
          const r = t.getBoundingClientRect(), o = oracle({ target: { cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.width, h: r.height, r: 12 }, blocks: [], view: [0, 0, innerWidth, innerHeight], line });
          if (i > 8 && (o.bad.length || o.state !== 'arrow')) bad++; if (i > 8 && !o.looks?.split(' ').includes(line)) other++;
        }
        n.destroy(); out[line] = [bad, other];
      }
      return out;
    }, lib.oracle.toString());
    if (Object.values(r).flat().some(Boolean)) throw Error(JSON.stringify(r)); return 'ok, 6 lines, 51 frames each';
  },
  async 'a line that finds no space costs little'(p) {
    const ms = await p.evaluate(async () => {
      document.querySelector('.hero').innerHTML = '<button id="t" style="position:absolute;left:560px;top:330px;width:120px;height:50px">x</button>' + Array.from({ length: 240 }, (_, i) => { const x = i % 16 * 80, y = (i / 16 | 0) * 50; return Math.abs(x - 600) < 130 && Math.abs(y - 350) < 75 ? '' : `<button style="position:absolute;left:${x}px;top:${y}px;width:60px;height:34px">b</button>`; }).join('');
      const long = []; new PerformanceObserver(l => long.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ entryTypes: ['longtask'] });
      const m = await import('../src/index.js'); m.annotate({ target: '#t', text: 'das hier ist kostenlos', line: ['heart', 'curls'] }); await m.settled(); await new Promise(r => setTimeout(r, 100)); return long;
    });
    if (Math.max(0, ...ms) > (process.env.CI ? 1500 : 450)) throw Error(ms.join()); return `longest tasks ${ms} ms`;
  },
  async 'follows a target that moves every frame'(p) {
    await make(p);
    const bad = await p.evaluate(async src => {
      const oracle = eval('(' + src + ')'), t = document.querySelector('#t'), out = []; let jumps = 0, last = null;
      for (let i = 0; i < 150; i++) {
        t.style.left = 400 + Math.sin(i / 20) * 80 + 'px'; t.style.top = 300 + Math.cos(i / 17) * 50 + 'px';
        await afterFrame();
        const r = t.getBoundingClientRect(), o = oracle({ target: { cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, w: r.width, h: r.height, r: 12 }, blocks: [], view: [0, 0, innerWidth, innerHeight] });
        if (i > 10 && (o.bad.length || o.state !== 'arrow')) out.push(i + ' ' + o.state + ' ' + o.bad);
        const now = document.querySelector('[data-hand-arrow] path').getAttribute('d'); if (last && now !== last) jumps++; last = now;
      }
      return { out: out.slice(0, 5), n: out.length, jumps };
    }, lib.oracle.toString());
    // the style change above wakes the library lazily, so the start may lag; after that it must be exact
    if (bad.n > 0) throw Error(JSON.stringify(bad));
    return `140 frames checked, shape redrawn ${bad.jumps} times`;
  },
  async 'follows a CSS animation'(p) {
    await p.addStyleTag({ content: '@keyframes f{to{transform:translate(140px,60px)}}#t{animation:f 1.2s ease-in-out infinite alternate}' });
    await p.evaluate(async () => { const m = await import('../src/index.js'); window.note = m.annotate({ target: '#t', text: 'klick hier!' }); });
    await p.waitForTimeout(500);
    let worst = 0; for (let k = 0; k < 30; k++) { const o = await p.evaluate(async src => { await afterFrame(); const q = document.querySelector('#t').getBoundingClientRect(); return eval('(' + src + ')')({ target: { cx: q.left + 80, cy: q.top + 30, w: 160, h: 60, r: 12 }, blocks: [], view: [0, 0, innerWidth, innerHeight] }); }, lib.oracle.toString()); if (o.bad.some(x => !/^(tip-gap|shaft-on)/.test(x))) throw Error(o.bad.join()); worst = Math.max(worst, Math.abs(o.tipGap - 8)); }
    if (worst > (process.env.CI ? 7 : 3)) throw Error('tip off by ' + worst); return `largest tip error ${worst.toFixed(2)} px`;
  },
  async 'function target in a page animation loop'(p) {
    await p.emulateMedia({ reducedMotion: 'no-preference' }); // the fade must not start again on every frame
    const r = await p.evaluate(async src => {
      const m = await import('../src/index.js'), oracle = eval('(' + src + ')'); let at = { left: 300, top: 300, width: 90, height: 90, shape: 'circle' }, i = 0, live = true;
      (function f() { at = { ...at, left: 400 + Math.sin(++i / 15) * 100, top: 300 + Math.cos(i / 11) * 60 }; if (live) requestAnimationFrame(f); })();
      m.annotate({ target: () => at, text: 'hier!' });
      await new Promise(r => setTimeout(r, 1500)); let worst = 0, bad = [], fading = 0;
      for (let k = 0; k < 100; k++) { await afterFrame(); const o = oracle({ target: { cx: at.left + 45, cy: at.top + 45, w: 90, h: 90, r: 45 }, blocks: [], view: [0, 0, innerWidth, innerHeight] }); if (o.state !== 'arrow') { fading++; continue; } worst = Math.max(worst, Math.abs(o.tipGap - 8)); if (o.bad.length) bad.push(o.bad.join()); }
      live = false; return { worst, bad, fading };
    }, lib.oracle.toString());
    if (r.bad.length || r.fading > 30) throw Error(JSON.stringify(r)); return `100 frames (${r.fading} in a fade after a change of place), largest tip error ${r.worst.toFixed(2)} px, frames off: ${r.bad.length}`;
  },
  async 'silent layout shift'(p) { // no resize, no scroll, no event: an image above the target appears
    await p.evaluate(() => { document.querySelector('.hero').innerHTML = '<div id="up" style="height:200px"></div><button id="t" style="margin-left:300px;width:160px;height:60px;border:0;border-radius:12px">Start</button>'; });
    await make(p); await p.evaluate(() => { document.styleSheets[0].insertRule('#up{height:330px!important}'); });
    await p.waitForTimeout(400); const o = await judge(p); if (o.bad.length || o.state !== 'arrow') throw Error(o.state + o.bad); return 'ok';
  },
  async 'scrolling the page costs no redraw'(p) {
    await p.evaluate(() => { document.body.style.overflow = 'auto'; document.querySelector('.hero').style.height = '3000px'; document.querySelector('#t').style.top = '600px'; });
    await make(p);
    const r = await p.evaluate(async () => { let n = 0; const mo = new MutationObserver(l => n += l.length); mo.observe(document.querySelector('[data-hand-arrow]'), { subtree: true, attributes: true, childList: true }); for (let y = 0; y < 300; y += 10) { scrollTo(0, y); await new Promise(requestAnimationFrame); } mo.disconnect(); return n; });
    await settle(p); const o = await judge(p); if (o.bad.length || o.state !== 'arrow') throw Error(o.state + o.bad); if (r > 6) throw Error(r + ' writes while scrolling'); return `${r} writes in 30 scroll steps`;
  },
  async 'target below the fold'(p) {
    await p.evaluate(() => { document.body.style.overflow = 'auto'; document.querySelector('.hero').style.height = '3000px'; document.querySelector('#t').style.top = '1800px'; });
    await make(p); await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(600); await settle(p);
    const r = await p.evaluate(() => __handArrows.check()); if (!r.ok || r.notes[0].status !== 'arrow' || !(r.notes[0].viewportMargin >= 0)) throw Error(JSON.stringify(r)); return 'ok';
  },
  async 'scroller between target and container'(p) {
    await p.evaluate(() => { document.querySelector('.hero').innerHTML = '<div id="s" style="position:absolute;left:200px;top:150px;width:300px;height:300px;overflow:auto;background:#234"><div style="height:1200px;position:relative"><button id="t" style="position:absolute;top:100px;left:60px;width:120px;height:50px;border:0;border-radius:9px">a</button></div></div>'; });
    await make(p, { side: 'right', container: '.hero' }); let o = await judge(p, '#t'); if (o.bad.length || o.state !== 'arrow') throw Error('before ' + o.state + o.bad);
    await p.evaluate(() => { s.scrollTop = 60; }); await p.waitForTimeout(300); o = await judge(p); if (o.bad.length || o.state !== 'arrow') throw Error('after ' + o.state + o.bad);
    await p.evaluate(() => { s.scrollTop = 600; }); await p.waitForTimeout(300); o = await judge(p); if (o.state !== 'hidden') throw Error('still shown for a target scrolled away');
    await p.evaluate(() => { s.scrollTop = 0; }); await p.waitForTimeout(500); o = await judge(p); if (o.bad.length || o.state !== 'arrow') throw Error('back ' + o.state + o.bad); return 'ok';
  },
  async 'scaled and rotated ancestors'(p) {
    const out = [];
    for (const t of ['scale(.6)', 'scale(1.5)', 'rotate(8deg)', 'translate(40px,20px) rotate(-14deg) scale(1.2)', 'scaleX(-1)']) {
      await p.evaluate(async t => { window.note?.destroy(); document.querySelector('.hero').style.transform = t; }, t);
      await make(p); const r = await p.evaluate(() => __handArrows.check()); if (!r.ok || r.notes[0].status !== 'arrow') throw Error(t + JSON.stringify(r)); out.push(r.notes[0].tipDistance);
    }
    return 'tip distances ' + out.join(' ');
  },
  async 'ancestor transform animates'(p) {
    await make(p); await p.evaluate(() => { const h = document.querySelector('.hero'); h.style.transition = 'transform .5s'; h.style.transform = 'translate(60px,30px) scale(.8)'; });
    await p.waitForTimeout(250); const o = await judge(p, '#t', 8 * .85); if (o.bad.filter(x => !/tip-gap|shaft-on/.test(x)).length) throw Error(o.bad.join()); await p.waitForTimeout(600); await settle(p);
    const r = await p.evaluate(() => __handArrows.check()); if (!r.ok) throw Error(JSON.stringify(r.violations)); return 'ok';
  },
  async 'resize from desktop to phone and back'(p) {
    const seen = [];
    for (const w of [1280, 900, 600, 390, 320, 700, 1280]) {
      await p.evaluate(() => { t.style.cssText = 'position:absolute;left:50%;top:50%;width:160px;height:60px;margin:-30px 0 0 -80px;border:0;border-radius:12px'; });
      if (!seen.length) await make(p); await p.setViewportSize({ width: w, height: 720 }); await settle(p); await p.waitForTimeout(350); await settle(p);
      const r = await p.evaluate(() => __handArrows.check()), o = await judge(p); if (!r.ok || o.bad.length || o.state !== 'arrow') throw Error(w + JSON.stringify(r.violations) + o.bad + o.state); seen.push(await p.locator(svg).innerHTML());
    }
    if (seen[0] !== seen.at(-1)) throw Error('same size, other arrow'); return 'same width gives the same arrow again';
  },
  async 'sleeps when nothing changes'(p) {
    await make(p); await p.waitForTimeout(600);
    const r = await p.evaluate(async () => {
      let raf = 0, rect = 0, writes = 0; const R = requestAnimationFrame, G = Element.prototype.getBoundingClientRect;
      window.requestAnimationFrame = f => (raf++, R(f)); Element.prototype.getBoundingClientRect = function () { rect++; return G.call(this); };
      const mo = new MutationObserver(l => writes += l.length); mo.observe(document, { subtree: true, attributes: true, childList: true }); await new Promise(r => setTimeout(r, 1000)); return { raf, rect, writes };
    });
    if (r.raf || r.rect || r.writes) throw Error(JSON.stringify(r)); return 'in 1 s: 0 frames, 0 layout reads, 0 writes';
  },
  async 'polling a still function target is cheap'(p) {
    const r = await p.evaluate(async () => {
      const m = await import('../src/index.js'); const at = { left: 300, top: 300, width: 90, height: 60 }; let calls = 0; m.annotate({ target: () => (calls++, at), text: 'hier!' }); await m.settled(); await new Promise(r => setTimeout(r, 500));
      let rect = 0; const G = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { rect++; return G.call(this); }; calls = 0; await new Promise(r => setTimeout(r, 1000)); return { calls, rect };
    });
    if (r.rect || r.calls > 260) throw Error(JSON.stringify(r)); return `in 1 s: ${r.calls} calls of the function, 0 layout reads`;
  },
  async 'an avoided element moves onto the note'(p) {
    await p.evaluate(() => { const d = document.createElement('div'); d.id = 'x'; d.style.cssText = 'position:absolute;left:20px;top:500px;width:200px;height:120px;background:#456'; document.querySelector('.hero').append(d); });
    await make(p, { avoid: '#x', side: 'right' }); const l = await p.evaluate(() => note.inspect().label);
    await p.evaluate(l => { x.style.left = l.left + 'px'; x.style.top = l.top + 'px'; }, l); await p.waitForTimeout(400); await settle(p);
    const r = await p.evaluate(() => __handArrows.check()), k = r.notes[0].label; if (!r.ok || r.notes[0].status !== 'arrow' || near(k.left, l.left, 1) && near(k.top, l.top, 1)) throw Error(JSON.stringify(r)); return 'ok';
  },
  async 'draws itself once, hide and show do not repeat it'(p) {
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    const r = await p.evaluate(async () => { const m = await import('../src/index.js'); let n = 0; const A = Element.prototype.animate; Element.prototype.animate = function (...a) { n++; return A.apply(this, a); }; const e = m.annotate({ target: '#t', text: 'klick hier!' }); await m.settled(); const first = n; e.hide(); await new Promise(r => setTimeout(r, 400)); const off = getComputedStyle(e.el).visibility; e.show(); await new Promise(r => setTimeout(r, 400)); t.style.left = '340px'; await new Promise(r => setTimeout(r, 400)); return { first, n, off, on: getComputedStyle(e.el.querySelector('svg')).visibility }; });
    if (r.first !== 3 || r.n !== 3 || r.off !== 'hidden' || r.on !== 'visible') throw Error(JSON.stringify(r)); return 'ok';
  },
  async 'reduced motion shows it finished'(p) { const r = await p.evaluate(async () => { const m = await import('../src/index.js'); m.annotate({ target: '#t', text: 'klick hier!' }); await m.settled(); return document.getAnimations().length; }); if (r) throw Error('animations: ' + r); const o = await judge(p); if (o.state !== 'arrow') throw Error(o.state); return 'ok'; },
  async 'late font'(p) {
    await p.route('**/hand.woff2*', async r => { await new Promise(s => setTimeout(s, 2000)); await r.continue(); }); await p.goto(lib.BASE + 'test/blank.html?' + Math.random()); await p.evaluate(h => { document.body.innerHTML = h; }, PAGE);
    await p.evaluate(async () => { const m = await import('../src/index.js'); m.annotate({ target: '#t', text: 'klick hier!' }); }); await p.waitForTimeout(3200); await settle(p);
    const r = await p.evaluate(() => ({ c: __handArrows.check(), f: document.fonts.check('32px Hand') })); if (!r.c.ok || !r.f || r.c.notes[0].status !== 'arrow' || r.c.notes[0].textWidthError > 3) throw Error(JSON.stringify(r.c.violations) + r.f + JSON.stringify(r.c.notes[0])); return 'ok';
  },
  async 'late font that the canvas learns even later'(p) {
    await p.route('**/hand.woff2*', async r => { await new Promise(s => setTimeout(s, 1500)); await r.continue(); }); await p.goto(lib.BASE + 'test/blank.html?' + Math.random()); await p.evaluate(h => { document.body.innerHTML = h; }, PAGE);
    const at = await p.evaluate(async () => {
      const M = CanvasRenderingContext2D.prototype.measureText; let stale = true;
      CanvasRenderingContext2D.prototype.measureText = function (t) { const m = M.call(this, t); return stale ? { actualBoundingBoxLeft: 0, actualBoundingBoxRight: 1.4 * m.width, actualBoundingBoxAscent: m.actualBoundingBoxAscent, actualBoundingBoxDescent: m.actualBoundingBoxDescent } : m; };
      const m = await import('../src/index.js'); m.annotate({ target: '#t', text: 'klick hier!' });
      await document.fonts.load('32px Hand'); await new Promise(r => setTimeout(r, 100)); stale = false; await new Promise(r => setTimeout(r, 1700)); return __handArrows.check().notes[0].textWidthError;
    });
    if (at > 3) throw Error('text width off by ' + at + ' %'); await good(p); return 'ok';
  },
  async 'selector target that appears later and is replaced'(p) {
    await p.evaluate(() => t.remove()); await make(p); let s = await p.evaluate(() => note.inspect().status); if (s !== 'hidden') throw Error(s);
    const put = left => p.evaluate(left => { document.querySelector('#t')?.remove(); const e = document.createElement('button'); e.id = 't'; e.style.cssText = `position:absolute;left:${left}px;top:300px;width:120px;height:50px;border:0;border-radius:12px`; document.querySelector('.hero').append(e); }, left);
    for (const x of [300, 600]) { await put(x); await p.waitForTimeout(500); await settle(p); const o = await judge(p); if (o.state !== 'arrow' || o.bad.length) throw Error(x + o.state + o.bad); } return 'ok';
  },
  async 'no scrollbar, no tab stop, hidden from readers'(p) {
    await p.evaluate(() => { document.body.style.overflow = 'visible'; document.querySelector('.hero').style.minHeight = '420px'; t.style.left = (innerWidth - 170) + 'px'; }); const a = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]); await make(p);
    const r = await p.evaluate(() => ({ s: [document.documentElement.scrollWidth, document.documentElement.scrollHeight], h: note.el.getAttribute('aria-hidden'), e: getComputedStyle(note.el).pointerEvents, hit: !!document.elementFromPoint(...(l => [(l.left + l.right) / 2, (l.top + l.bottom) / 2])(note.inspect().label))?.closest('[data-hand-arrow]') })); if (r.s + '' !== a + '' || r.h !== 'true' || r.e !== 'none' || r.hit) throw Error(JSON.stringify([a, r])); return 'ok';
  },
  async 'survives hostile page styles'(p) {
    await p.addStyleTag({ content: '.hero>*{position:relative;padding:20px;margin:9px;display:block;width:100%}svg{width:100%;height:auto;display:block;max-width:100%}path{fill:red;stroke:blue;stroke-width:9}text{font-size:80px}body{letter-spacing:.3em;text-transform:uppercase;line-height:3}i{display:block;padding:9px}*{transition:all .2s}' }); await make(p); await p.waitForTimeout(500); await settle(p);
    const o = await judge(p); if (o.bad.length || o.state !== 'arrow') throw Error(o.state + o.bad); return 'ok';
  },
  async 'many notes stay clear of each other'(p) {
    await p.evaluate(async () => { document.querySelector('.hero').innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<button id="b${i}" style="position:absolute;left:${200 + i % 3 * 260}px;top:${160 + (i / 3 | 0) * 220}px;width:110px;height:50px">x</button>`).join(''); const m = await import('../src/index.js'); for (let i = 0; i < 6; i++) m.annotate({ target: '#b' + i, text: ['klick hier!', 'zieh mich!', 'neu', 'der ist noch frei', 'hier lang', 'oder das'][i] }); await m.settled(); });
    const r = await p.evaluate(() => __handArrows.check()); if (!r.ok || r.notes.some(n => n.status !== 'arrow')) throw Error(JSON.stringify([r.violations, r.warnings])); return 'ok';
  },
  async 'destroy leaves nothing behind'(p) { await make(p); const r = await p.evaluate(async () => { note.destroy(); note.update(); note.show(); await new Promise(r => setTimeout(r, 400)); return document.querySelectorAll('[data-hand-arrow]').length + __handArrows.notes.length; }); if (r) throw Error(r); return 'ok'; },
  async 'check() and the oracle notice every kind of damage'(p) {
    await make(p, { avoid: 'h1' }); const kinds = {
      'tip moved': "s.style.transform += ' translate(6px,3px)'", 'label moved onto target': "const r=note.inspect();s.style.transform += ` translate(${r.targetBox.left-r.label.left}px,${r.targetBox.top-r.label.top}px)`", 'mirrored shaft': "const e=s.querySelector('path');e.setAttribute('d',e.getAttribute('d').replace(/-?[\\d.]+/g,v=>-v))",
      'lopsided head': "const e=s.querySelectorAll('path')[1];e.setAttribute('d',e.getAttribute('d').replace(/^M(-?[\\d.]+)/,(m,v)=>'M'+(+v+7)))", 'straight through the label': "const e=s.querySelector('path'),l=e.getTotalLength(),q=e.getPointAtLength(l);e.setAttribute('d',`M0 0L${q.x} ${q.y}`)", 'wrong entry angle': "const e=s.querySelector('path'),q=e.getPointAtLength(e.getTotalLength()),a=e.getPointAtLength(0);e.setAttribute('d',`M${a.x} ${a.y}Q${q.x+40} ${q.y+30} ${q.x} ${q.y}`)",
    }, missed = [];
    for (const [k, js] of Object.entries(kinds)) {
      const r = await p.evaluate(js => { const s = document.querySelector('[data-hand-arrow] svg'), keep = [s.style.transform, s.innerHTML]; const n = __handArrows.notes[0]; eval(js); const c = note.inspect(); const bad = __handArrows.check().violations.map(v => v.rule); return { bad, keep: [s.style.transform, [...s.querySelectorAll('path')].map(e => e.getAttribute('d'))], keep0: keep }; }, js);
      const o = await judge(p); if (!r.bad.length) missed.push('check: ' + k); if (!o.bad.length) missed.push('oracle: ' + k);
      await p.evaluate(async ([t, h]) => { const s = document.querySelector('[data-hand-arrow] svg'), d = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); d.innerHTML = h; s.style.transform = t; s.querySelectorAll('path').forEach((e, i) => e.setAttribute('d', d.querySelectorAll('path')[i].getAttribute('d'))); }, r.keep0);
    }
    const o = await judge(p); if (o.bad.length) throw Error('not restored ' + o.bad); if (missed.length) throw Error(missed.join(', ')); return Object.keys(kinds).length + ' kinds of damage, all noticed by both';
  },
};
const good = async (p, note = 0) => { await settle(p); const r = await p.evaluate(async () => { await afterFrame(); return __handArrows.check(); }); if (!r.ok || r.notes[note].status !== 'arrow') throw Error(JSON.stringify([r.violations, r.warnings, r.notes[note]])); return r.notes[note]; };
const body = (p, html) => p.evaluate(h => { document.body.innerHTML = h; }, html);
const hit = (p, sel) => p.evaluate(sel => { const a = note.inspect().label, out = []; for (const e of document.querySelectorAll(sel)) { const g = document.createRange(); g.selectNodeContents(e); for (let r of g.getClientRects()) if (r = { ...r.toJSON() }, e.parentElement.id === 's' && (r.bottom = Math.min(r.bottom, 480), r.top = Math.max(r.top, 60)), r.top < r.bottom && r.left < a.right - 2 && r.right > a.left + 2 && r.top < a.bottom - 2 && r.bottom > a.top + 2) out.push(e.textContent.slice(0, 20)); } return out; }, sel);
Object.assign(cases, {
  async 'right-to-left page'(p) { await p.evaluate(() => { document.documentElement.dir = 'rtl'; }); for (const text of ['klick hier!', '\u05DC\u05D7\u05E5 \u05DB\u05D0\u05DF!', 'eine lange Notiz, die umbrechen muss und soll']) { await make(p, { text }); await good(p); const o = await judge(p); if (o.bad.length) throw Error(o.bad); await p.evaluate(() => note.destroy()); } return 'ok'; },
  async 'text in a scroller beside the target'(p) {
    await body(p, `<div id="s" style="position:absolute;left:60px;top:60px;width:420px;height:420px;overflow:auto">${'<p style="margin:0 0 70px">Ein Absatz mit etwas Text darin, der weiterläuft und umbricht</p>'.repeat(12)}</div><button id="t" style="position:absolute;left:560px;top:240px;width:140px;height:56px">Los</button>`);
    await make(p, { side: 'left' }); for (const y of [90, 35, 140, 400]) { await p.evaluate(y => { s.scrollTop = y; }, y); await p.waitForTimeout(700); await settle(p); const r = await p.evaluate(() => __handArrows.check()), h = await hit(p, 'p'); if (!r.ok || h.length || r.notes[0].status !== 'arrow') throw Error(y + JSON.stringify([r.violations, h, r.notes[0].status])); } return 'ok';
  },
  async 'app shell with an inner scroller'(p) {
    for (const pos of ['static', 'relative']) { await body(p, `<main id="s" style="position:${pos};overflow:auto;height:700px"><p>Text oben</p><div style="height:250px"></div><button id="t" style="margin-left:80px;width:140px;height:56px">Los</button><div style="height:1500px"></div></main>`); await make(p); for (const y of [100, 200, 30]) { await p.evaluate(y => { s.scrollTop = y; }, y); await p.waitForTimeout(600); await good(p); } await p.evaluate(() => note.destroy()); } return 'ok';
  },
  async 'dialog, fixed overlay, popover'(p) {
    const inner = '<p style="margin:0 0 60px">Willst du das wirklich machen?</p><button id="t" style="width:120px;height:44px">Ja</button><p style="margin-top:70px">Kleingedrucktes darunter</p>', base = '<h1>Seite dahinter mit Text</h1>' + '<p>noch mehr Text auf der Seite dahinter</p>'.repeat(12);
    await body(p, base + `<dialog id="d" style="width:560px;height:360px">${inner}</dialog>`); await p.evaluate(() => d.showModal()); await make(p); await good(p); await p.evaluate(() => { d.close(); }); await p.waitForTimeout(400); if (await p.evaluate(() => note.inspect().status) !== 'hidden') throw Error('visible in a closed dialog'); await p.evaluate(() => { d.showModal(); }); await p.waitForTimeout(500); await good(p); await p.evaluate(() => note.destroy());
    for (const z of [1000, 4]) { await body(p, base + `<div style="position:fixed;inset:0;z-index:${z};background:#000c"><div style="position:absolute;left:200px;top:120px;width:600px;height:400px;background:#234;padding:30px">${inner}</div></div>`); await make(p); await good(p); if ((await hit(p, 'div p')).length) throw Error('on the text of the overlay'); await p.evaluate(() => note.destroy()); }
    await body(p, base + `<div popover id="d" style="width:560px;height:360px">${inner}</div>`); await p.evaluate(() => d.showPopover()); await make(p); await good(p); return 'ok';
  },
  async 'sticky and fixed headers'(p) {
    for (const pos of ['sticky', 'fixed']) { await body(p, `<header id="h" style="position:${pos};top:0;left:0;right:0;height:70px;background:#456;z-index:50">Kopf</header><div class="hero" style="position:relative;height:2000px"><button id="t" style="position:absolute;left:300px;top:230px;width:140px;height:56px">Los</button></div>`); await p.evaluate(() => { document.body.style.overflow = 'visible'; }); await make(p, { side: 'top' }); await p.evaluate(() => scrollTo(0, 150)); await p.waitForTimeout(700); const n = await good(p); if (n.label.top < 70) throw Error('under the header ' + n.label.top); await p.evaluate(() => { note.destroy(); scrollTo(0, 0); }); } return 'ok';
  },
  async 'very large page'(p) { await body(p, '<span></span>'.repeat(3000) + '<p id="a">Text darüber, eine ganze Zeile lang und noch etwas mehr</p><button id="t" style="width:140px;height:56px">Los</button><p id="b">Text darunter, eine ganze Zeile lang</p>'); await make(p); await good(p); const h = await hit(p, 'p'); if (h.length) throw Error(h.join()); return 'ok'; },
  async 'avoid function with a list'(p) { await p.evaluate(async () => { window.at = { left: 20, top: 600, right: 80, bottom: 640 }; const m = await import('../src/index.js'); window.note = m.annotate({ target: '#t', text: 'klick hier!', avoid: () => [at] }); await m.settled(); at = { ...note.inspect().label }; }); await p.waitForTimeout(500); await good(p); return 'ok'; },
  async 'crowded page stays responsive'(p) {
    await body(p, `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px;font-size:15px">${Array.from({ length: 240 }, (_, i) => i === 100 ? '<button id="t">Los</button>' : '<span>kurzer Text</span>').join('')}</div>`);
    const r = await p.evaluate(async () => { const long = []; new PerformanceObserver(l => long.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); const m = await import('../src/index.js'); m.annotate({ target: '#t', text: 'das hier ist kostenlos und du brauchst keine Karte' }); await m.settled(); const start = long.splice(0); let f = 0; const t0 = performance.now(); while (performance.now() - t0 < 2000) { t.style.transform = `translateX(${Math.sin(performance.now() / 300) * 20}px)`; f++; await new Promise(requestAnimationFrame); } return { start, moving: long, f }; });
    const slow = process.env.CI ? 5 : 1; if (Math.max(0, ...r.start) > 200 * slow || Math.max(0, ...r.moving) > 120 * slow || r.f < 60 / slow) throw Error(JSON.stringify(r)); return JSON.stringify(r);
  },
  async 'page renders itself again'(p) { const view = `<div class="hero" style="position:relative;height:600px"><button id="t" style="position:absolute;left:300px;top:200px;width:140px;height:56px">Los</button></div>`; await body(p, `<div id="app">${view}</div>`); await make(p); for (let i = 0; i < 2; i++) { await p.evaluate(v => { app.innerHTML = v; }, view); await p.waitForTimeout(500); await good(p); } return 'ok'; },
  async 'target function that throws'(p) { await p.evaluate(async () => { const m = await import('../src/index.js'); let bad = false; window.x = 300; window.note = m.annotate({ target: () => { if (bad) throw Error('x'); return { left: x, top: 300, width: 100, height: 50 }; }, text: 'hier!' }); await m.settled(); bad = true; await new Promise(r => setTimeout(r, 100)); bad = false; x = 500; }); await p.waitForTimeout(600); const n = await good(p); if (n.targetBox.left !== 500) throw Error(JSON.stringify(n)); return 'ok'; },
  async 'an unrelated animation costs little'(p) {
    await body(p, '<i id="i">x</i>' + '<p>Text</p>'.repeat(900) + PAGE); await make(p); await p.waitForTimeout(500);
    const r = await p.evaluate(async () => { let n = 0; const G = Element.prototype.getBoundingClientRect; const id = setInterval(() => { i.style.opacity = Math.random(); }, 16); await new Promise(r => setTimeout(r, 3000)); Element.prototype.getBoundingClientRect = function () { n++; return G.call(this); }; await new Promise(r => setTimeout(r, 2000)); clearInterval(id); return n; }); if (r > 4000) throw Error(r + ' layout reads in 2 s'); return r / 2 + ' layout reads per second with 900 elements';
  },
  async 'target fades in without events'(p) { await p.evaluate(() => { t.animate({ opacity: [0, 1] }, { duration: 400, delay: 600, fill: 'backwards' }); }); await make(p); await p.waitForTimeout(1500); await good(p); return 'ok'; },
  async 'hidden notes give their place back'(p) { const at = await p.evaluate(async () => { const m = await import('../src/index.js'); const a = m.annotate({ target: '#t', text: 'klick hier!', side: 'right' }), b = window.note = m.annotate({ target: '#t', text: 'klick hier!', side: 'right' }); await m.settled(); const alone = a.inspect().label, l0 = b.inspect().label; a.hide(); b.update(); await m.settled(); return [alone, l0, b.inspect().label]; }); if (Math.abs(at[0].left - at[2].left) > 1 || Math.abs(at[0].left - at[1].left) < 1 && Math.abs(at[0].top - at[1].top) < 1) throw Error(JSON.stringify(at)); return 'ok'; },
  async 'notes in different containers'(p) { await body(p, '<div class="hero" style="position:relative;height:300px"><button id="t" style="position:absolute;left:300px;top:200px;width:120px;height:50px">1</button></div><button id="u" style="position:absolute;left:440px;top:330px;width:120px;height:50px">2</button>'); await p.evaluate(async () => { const m = await import('../src/index.js'); window.note = m.annotate({ target: '#t', text: 'zuerst!', side: 'right' }); m.annotate({ target: '#u', text: 'danach!', side: 'top' }); await m.settled(); }); await good(p); await good(p, 1); return 'ok'; },
  async 'target of another note moves onto a note'(p) { await p.evaluate(async () => { const m = await import('../src/index.js'); window.note = m.annotate({ target: '#t', text: 'klick hier!', side: 'right' }); window.at = { left: 40, top: 560, width: 60, height: 40 }; m.annotate({ target: () => at, text: 'und da' }); await m.settled(); const l = note.inspect().label; at = { left: l.left + 20, top: l.top, width: 60, height: 40 }; }); await p.waitForTimeout(700); await good(p); return 'ok'; },
  async 'text moved by an attribute, slider moved by code'(p) {
    await p.evaluate(() => { document.querySelector('.hero').insertAdjacentHTML('beforeend', '<p id="x" style="position:absolute;left:20px;top:600px;margin:0">wandernder Text</p><input id="r" type="range" value="10" style="position:absolute;left:100px;top:480px;width:500px">'); }); await make(p, { side: 'right' }); await p.evaluate(() => { const l = note.inspect().label; document.styleSheets[0].insertRule(`.hero[data-open] #x{left:${l.left}px!important;top:${l.top}px!important}`); document.querySelector('.hero').dataset.open = ''; }); await p.waitForTimeout(700); await good(p);
    await p.evaluate(async () => { note.destroy(); const m = await import('../src/index.js'); window.note = m.annotate({ target: '#r', thumb: 16, text: 'zieh!' }); await m.settled(); r.value = 80; }); await p.waitForTimeout(500); const n = await good(p), want = 100 + 484 * .8; if (Math.abs(n.targetBox.left - want) > 3) throw Error(n.targetBox.left + ' instead of ' + want); return 'ok';
  },
  async 'target shrinks without events'(p) { await make(p, { side: 'right' }); await p.evaluate(() => { t.animate({ scale: [1, .6] }, { duration: 300, fill: 'forwards' }); }); await p.waitForTimeout(900); const n = await good(p); if (Math.abs(n.targetBox.right - n.targetBox.left - 96) > 1.5) throw Error(JSON.stringify(n.targetBox)); return 'ok'; },
  async 'fixed target while scrolling'(p) { await body(p, '<div style="height:4000px"></div><button id="t" style="position:fixed;right:40px;bottom:40px;width:60px;height:60px;border-radius:50%;border:0">?</button>'); await p.evaluate(() => { document.body.style.overflow = 'visible'; }); await make(p, { text: 'Fragen?' }); let worst = 0; for (let i = 0; i < 20; i++) { const g = await p.evaluate(async y => { scrollTo(0, y); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const e = document.querySelector('[data-hand-arrow] path'), q = e.getPointAtLength(e.getTotalLength()), m = e.getScreenCTM(), b = t.getBoundingClientRect(); return Math.hypot(m.a * q.x + m.e - b.left - 30, m.d * q.y + m.f - b.top - 30) - 30; }, i * 25); worst = Math.max(worst, Math.abs(g - 9.6)); } await good(p); if (worst > 1.5) throw Error('off by ' + worst); return 'largest tip error ' + worst.toFixed(2); },
  async 'settled() with a target that never rests'(p) { const ms = await p.evaluate(async () => { const m = await import('../src/index.js'); let now = 0; (function f(t) { now = t; requestAnimationFrame(f); })(0); m.annotate({ target: () => ({ left: 400 + 60 * Math.sin(now / 300), top: 300, width: 80, height: 50 }), text: 'hier!' }); const t0 = performance.now(); await m.settled(); return performance.now() - t0; }); if (ms > 2500) throw Error(ms + ' ms'); await good(p); return Math.round(ms) + ' ms'; },
  async 'module loaded twice'(p) { const n = await p.evaluate(async () => { const a = await import('../src/index.js'), b = await import('../src/index.js?again'); a.annotate({ target: '#t', text: 'klick hier!' }); window.note = b.annotate({ target: '#t', text: 'zieh mich!' }); await b.settled(); return b.inspect().length; }); if (n !== 2) throw Error(n); await good(p); return 'ok'; },
  async 'note stays out of neighbouring cards'(p) { await body(p, `<div style="position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:120px 40px">${[1, 2, 3].map(i => `<div class="card" style="border:1px solid #567;border-radius:12px;padding:20px;height:330px"><h3>ES${i}</h3><p>4 Kerne, 8 GB</p><button ${i === 2 ? 'id="t"' : ''} style="margin-top:110px;width:140px;height:48px">Bestellen</button></div>`).join('')}</div>`); await make(p, { text: 'der hier!' }); const n = await good(p), c = await p.evaluate(() => [...document.querySelectorAll('.card')].map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; })); if ([c[0], c[2]].some(r => n.label.left < r[1] && n.label.right > r[0] && n.label.top < r[3] && n.label.bottom > r[2])) throw Error(JSON.stringify([n.label, c])); return 'ok'; },
});
const list = Object.entries(cases).filter(([k]) => !only || k.includes(only)); let failed = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (list.length) {
    const [name, f] = list.shift(), c = await b.newContext({ viewport: { width: 1000, height: 700 }, reducedMotion: 'reduce' }), p = await c.newPage(), errors = []; await p.addInitScript(AFTER); p.on('pageerror', e => errors.push(e.message));
    try { await p.goto(lib.BASE + 'test/blank.html'); await p.evaluate(h => { document.body.innerHTML = h; }, PAGE); const r = await f(p); if (errors.length) throw Error(errors.join()); console.log(`ok    ${name}: ${r}`); } catch (e) { failed++; console.log(`FAIL  ${name}: ${e.message.slice(0, 900)}`); }
    await c.close();
  }
}));
await b.close(); console.log(failed ? failed + ' failed' : 'all passed'); process.exit(failed ? 1 : 0);
