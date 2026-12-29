import { annotate } from './lib/index.js';
import { $, ink } from './shared.js';
import { pageToy } from './toy.js';

/* The notes may be anywhere on the page. The sheet has the size of the page and cuts off what sticks out, for example a hidden note after the phone was turned. */
const paper = document.createElement('div');
paper.className = 'toy-notes'; document.body.append(paper);

const ALWAYS = ['duck', 'mug', 'cactus'];
/* Every toy has a note, but only a few show it all the time. The others speak up while they are hovered, focused or dragged. */
function place(name, box, spot, options) {
  const always = ALWAYS.includes(name);
  let note = null, plain = false, here = false, there = false, bye = 0;
  const { b, near } = pageToy(name, box, spot, {
    width: options.text.length * 10.5,
    held: () => { clearTimeout(bye); here = there = true; say(true); },
    placed: shown => { there = shown; say(shown && (always || here)); },
    // the library waits longer and longer after every failed try, but here it was only told to fail
    opened: () => { const n = globalThis.__handArrows.notes.find(n => n.api === note); if (n) n.retry = n.wait = 0; },
    // a wish that cannot come true is tried again and again, which takes long between a lot of text
    tight: yes => { if (yes !== plain) { plain = yes; note?.update({ line: plain ? 'arc' : options.line }); } },
    at: () => { const s = note?.el.querySelector('svg').style; return s && s.visibility !== 'hidden' && s.transform.match(/-?[\d.]+(?=px)/g)?.map(Number); },
  });
  const come = () => { clearTimeout(bye); if (!here) { here = true; if (there) say(true); } };
  const go = (wait, touch) => { clearTimeout(bye); bye = setTimeout(() => { if (b.classList.contains('held') || !touch && b.matches(':hover, :focus-visible')) return; here = false; if (!always) say(false); }, wait); };
  b.addEventListener('pointerenter', come); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) come(); });
  // a finger cannot hover, so its note stays a little longer. Phones keep :hover after a tap, so it says nothing there
  const left = e => e.pointerType === 'mouse' ? go(250) : go(2000, true);
  b.addEventListener('pointerleave', left); b.addEventListener('blur', () => go(0));
  b.addEventListener('lostpointercapture', left);
  // near names what is around the toy, which is a lot less to measure than everything
  const say = want => { if (!want) { const old = note; note = null; if (old) { old.hide(); setTimeout(() => old.destroy(), 300); } } else if (note) note.show(); else note = annotate({ target: b, container: paper, autoAvoid: false, avoid: near, color: ink, ...options, ...(!always && { delay: 0 }), ...(plain && { line: 'arc' }) }); };
}

/*
 * hero. On wide windows the toys lie around the headline and the buttons: [x, y, next to]. x runs from -1 to 1, from edge to edge,
 * y is px from the middle of the thing they are next to, and they keep off it. On narrow ones they lie below, as [x, y] in fractions
 * of the free box, for two and one toy per row.
 */
const hero = $('#toys');
hero.setAttribute('role', 'group'); hero.setAttribute('aria-label', 'Toys to drag around');
const heroToy = (name, spots, options) => place(name, hero, ({ W, part }) => {
  const at = spots[W >= 960 ? 0 : W >= 620 ? 1 : 2];
  if (!at) return null;
  const size = Math.max(70, Math.min(112, W * .08)), r = hero.getBoundingClientRect();
  if (W < 960) return { x: 20 + at[0] * (W - 40 - size), y: r.top + scrollY + at[1] * (r.height - size), size };
  const n = $('.hero ' + at[2]).getBoundingClientRect(), half = Math.min(W / 2, 1185), side = Math.sign(at[0]);
  // the headline is as wide as the column, its words are not
  const words = document.createRange(); words.selectNodeContents($('.hero ' + at[2]));
  const wide = Math.max(...[...words.getClientRects()].map(q => Math.abs((side < 0 ? q.left : q.right) - W / 2)));
  const beside = Math.abs(at[1]) < (n.height + size) / 2 + 30 ? wide + size / 2 + 28 : 0;
  const off = Math.min(Math.max(Math.abs(at[0]) * half, beside), W / 2 - size / 2 - 12);
  return { x: W / 2 + side * off - size / 2, y: n.top + scrollY + n.height / 2 + at[1] - size / 2, size };
}, options);
heroToy('duck', [[-.864, -101, '.cta'], [.04, .06], [.04, .08]], { text: 'drag me!', line: 'curls', side: ['right', 'top'], delay: 700 });
heroToy('mug', [[.55, 6, '.cta'], [.96, .2], [.96, .36]], { text: 'made with love', line: ['heart', 'curl'], side: ['right', 'left', 'bottom'], delay: 1100 });
heroToy('egg', [[.831, -17, 'h1'], [.98, .62]], { text: 'a bit runny', line: 'wave', side: ['left', 'bottom'] });
heroToy('cookie', [[.236, 227, '.cta'], [.04, .5], [.02, .66]], { text: 'who bit me?', line: 'swing', pen: 'sketch', side: ['right', 'top'] });
heroToy('cactus', [[-.415, 206, '.cta'], [.1, .98], [.94, .97]], { text: 'free hugs', line: 'zigzag', side: ['right', 'top', 'left'], delay: 1500 });
heroToy('shroom', [[-.645, -77, 'h1'], [.8, 1]], { text: 'not for pizza', line: 'curl', pen: 'dashed', side: ['right', 'left', 'top'] });

/* left and right of the sections. Without a margin some of them move into the gap below their section. */
const more = document.createElement('div');
more.className = 'more-toys'; more.setAttribute('role', 'group'); more.setAttribute('aria-label', 'More toys to drag around');
document.body.append(more);
const margin = W => (W - Math.min(1180, W - 40)) / 2;
/** at: section, side -1 or 1, height in the section, 0 to 1 from the content to the window edge. gap: x in the gap below, for narrow windows. */
const sideToy = (name, [sel, side, down, out], gap, options) => place(name, more, ({ W, free, part }) => {
  const p = part(sel), m = margin(W);
  if (!p) return null;
  const s = Math.min(96, m - 34);
  if (s >= 62) {
    const room = Math.min(m, 400) - s - 34, dx = 17 + out * room, x = side < 0 ? m - dx - s : W - m + dx, y = p.top + down * p.height - s / 2;
    for (let k = 0; k <= 240; k += 20) for (const d of k ? [k, -k] : [0]) if (free(x, y + d, s)) return { x, y: y + d, size: s };
    return null;
  }
  if (gap == null) return null;
  const end = p.top + p.height, next = (p.el.nextElementSibling || document.querySelector('body > footer')).getBoundingClientRect().top + scrollY;
  const small = Math.min(W < 620 ? 58 : 68, next - end - 32), x = 24 + gap * (W - 48 - small), y = (end + next - small) / 2;
  return small >= 48 && free(x, y, small) ? { x, y, size: small } : null;
}, options);
sideToy('cloud', ['#lines', -1, .02, .7], null, { text: 'light arrows today', line: 'swing', side: ['bottom', 'right', 'top'] });
sideToy('pencil', ['#lines', 1, .3, .3], .92, { text: 'my work', line: 'curl', pen: 'sketch', side: ['top', 'bottom', 'right'] });
sideToy('snail', ['#lines', -1, .78, .25], null, { text: 'zoom!', line: 'wave', pen: 'dashed', side: ['bottom', 'left', 'top'] });
sideToy('sock', ['#why', 1, .1, .8], null, { text: 'seen my twin?', line: 'curls', side: ['bottom', 'left', 'top'] });
sideToy('ghost', ['#why', -1, .5, .5], .06, { text: 'boo', line: 'curl', pen: 'dotted', side: ['bottom', 'top', 'right'] });
sideToy('star', ['#why', 1, .95, .3], null, { text: 'make a wish', line: 'arc', pen: 'brush', side: ['top', 'left', 'right'] });
sideToy('plane', ['#agents', -1, .2, .4], null, { text: 'wheee', line: 'curls', pen: 'dashed', side: ['bottom', 'top', 'right'] });
sideToy('pear', ['#agents', 1, .85, .5], .9, { text: 'hi!', line: 'swing', side: ['bottom', 'top', 'left'] });
