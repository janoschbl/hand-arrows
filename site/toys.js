import { annotate } from './lib/index.js';
import { $, ink } from './shared.js';
import { pageToy } from './toy.js';

/* The notes may be anywhere on the page. The sheet has the size of the page and cuts off what sticks out, for example a hidden note after the phone was turned. */
const paper = document.createElement('div');
paper.className = 'toy-notes'; document.body.append(paper);

/* Every toy has a note. In the margins only some show it from the start, the others speak up when somebody grabs them. */
function place(name, box, spot, talks, options) {
  let note = null, plain = false;
  const { b, near } = pageToy(name, box, spot, {
    width: options.text.length * 10.5,
    held: () => say(true),
    placed: (shown, moved, page) => say(shown && (moved || talks(page))),
    // the library waits longer and longer after every failed try, but here it was only told to fail
    opened: () => { const n = globalThis.__handArrows.notes.find(n => n.api === note); if (n) n.retry = n.wait = 0; },
    // a wish that cannot come true is tried again and again, which takes long between a lot of text
    tight: yes => { if (yes !== plain) { plain = yes; note?.update({ line: plain ? 'arc' : options.line }); } },
    at: () => { const s = note?.el.querySelector('svg').style; return s && s.visibility !== 'hidden' && s.transform.match(/-?[\d.]+(?=px)/g)?.map(Number); },
  });
  // near names what is around the toy, which is a lot less to measure than everything
  const say = want => { if (!want) { note?.destroy(); note = null; } else if (note) note.show(); else note = annotate({ target: b, container: paper, autoAvoid: false, avoid: near, color: ink, ...options, ...(plain && { line: 'arc' }) }); };
}

/* hero: [x, y] of the middle, as fractions of the free box, for three, two and one toy per row */
const hero = $('#toys');
hero.setAttribute('role', 'group'); hero.setAttribute('aria-label', 'Toys to drag around');
const heroToy = (name, spots, options) => place(name, hero, ({ W, part }) => {
  const at = spots[W >= 960 ? 0 : W >= 620 ? 1 : 2];
  if (!at) return null;
  const size = Math.max(70, Math.min(112, W * .08)), r = hero.getBoundingClientRect(), wide = Math.min(1360, W - 40);
  return { x: (W - wide) / 2 + at[0] * (wide - size), y: r.top + scrollY + at[1] * (r.height - size), size };
}, () => true, options);
heroToy('duck', [[.08, .1], [.04, .06], [.04, .08]], { text: 'drag me!', line: 'curls', side: ['right', 'top'], delay: 700 });
heroToy('mug', [[.42, .4], [.96, .2], [.96, .36]], { text: 'made with love', line: ['heart', 'curl'], side: ['right', 'left', 'bottom'], delay: 1100 });
heroToy('egg', [[.9, .04], [.98, .62]], { text: 'a bit runny', line: 'wave', side: ['left', 'bottom'], delay: 1900 });
heroToy('cookie', [[.01, .8], [.04, .5], [.02, .66]], { text: 'who bit me?', line: 'swing', pen: 'sketch', side: ['right', 'top'], delay: 1700 });
heroToy('cactus', [[.31, 1], [.1, .98], [.94, .97]], { text: 'free hugs', line: 'zigzag', side: ['right', 'top', 'left'], delay: 1500 });
heroToy('shroom', [[.72, .86], [.8, 1]], { text: 'not for pizza', line: 'curl', pen: 'dashed', side: ['right', 'left', 'top'], delay: 2100 });

/* left and right of the sections. Without a margin some of them move into the gap below their section. */
const more = document.createElement('div');
more.className = 'more-toys'; more.setAttribute('role', 'group'); more.setAttribute('aria-label', 'More toys to drag around');
document.body.append(more);
const margin = W => (W - Math.min(1180, W - 40)) / 2;
/** at: section, side -1 or 1, height in the section, 0 to 1 from the content to the window edge. gap: x in the gap below, for narrow windows. */
const sideToy = (name, [sel, side, down, out], gap, from, options) => place(name, more, ({ W, free, part }) => {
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
}, ({ W }) => margin(W) >= from, options);
sideToy('cloud', ['#lines', -1, .02, .7], null, 230, { text: 'light arrows today', line: 'swing', side: ['bottom', 'right', 'top'] });
sideToy('pencil', ['#lines', 1, .3, .3], .92, 120, { text: 'my work', line: 'curl', pen: 'sketch', side: ['top', 'bottom', 'right'] });
sideToy('snail', ['#lines', -1, .78, .25], null, 230, { text: 'almost there', line: 'wave', pen: 'dashed', side: ['bottom', 'left', 'top'] });
sideToy('sock', ['#why', 1, .1, .8], null, 1e4, { text: 'seen my twin?', line: 'curls', side: ['bottom', 'left', 'top'] });
sideToy('ghost', ['#why', -1, .5, .5], .06, 120, { text: 'boo', line: 'curl', pen: 'dotted', side: ['bottom', 'top', 'right'] });
sideToy('star', ['#why', 1, .95, .3], null, 1e4, { text: 'make a wish', line: 'arc', pen: 'brush', side: ['top', 'left', 'right'] });
sideToy('plane', ['#agents', -1, .2, .4], null, 230, { text: 'wheee', line: 'curls', pen: 'dashed', side: ['bottom', 'top', 'right'] });
sideToy('pear', ['#agents', 1, .85, .5], .9, 120, { text: 'hi there', line: 'swing', side: ['bottom', 'top', 'left'] });
