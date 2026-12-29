import { annotate } from './lib/index.js';
import { $, ink } from './shared.js';
import { TOYS } from './toy.js';

/* a check and a cross. data-ok on the parent says which one is seen */
export const badge = '<svg class="badge" viewBox="0 0 40 40" aria-hidden="true" stroke="#1a1f3d" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="17"/><path class="yes" fill="none" d="M12 21l6 6 11-13"/><path class="no" fill="none" d="M14 14l12 12M26 14L14 26"/></svg>';
for (const c of document.querySelectorAll('.why figcaption')) c.insertAdjacentHTML('afterbegin', badge);
for (const s of document.querySelectorAll('.scene')) s.insertAdjacentHTML('beforeend', `<svg class="mug" viewBox="0 0 120 120" aria-hidden="true">${TOYS.mug[1]}</svg>`);

/* before and after: the left arrow was measured once, for the word "Start", and never again */
const blind = $('#blind'), sees = $('#sees'), field = $('#label'), said = $('#blind + figcaption');
let tip = 0;
const right = () => $('button', blind).getBoundingClientRect().right - blind.getBoundingClientRect().left;
const show = () => {
  for (const s of [blind, sees]) $('button', s).textContent = field.value || ' ';
  $('.type span').textContent = field.value;
  const gap = tip - right(), ok = gap > 0 && gap < 16;
  said.dataset.ok = ok; $('span', said).textContent = ok ? 'Fits, for now' : gap > 0 ? 'Points at nothing' : 'Covers the button';
};
{
  const a = blind.getBoundingClientRect(), b = $('button', blind).getBoundingClientRect(), x = tip = right() + 7, y = b.top - a.top + b.height / 2;
  blind.insertAdjacentHTML('beforeend', `<svg class="drawn" width="1" height="1" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M${x + 76} ${y + 34}C${x + 72} ${y + 8} ${x + 38} ${y - 6} ${x} ${y}"/><path d="M${x + 14} ${y - 11}L${x} ${y}L${x + 15} ${y + 9}"/><text x="${x + 34}" y="${y + 68}" transform="rotate(-4 ${x + 34} ${y + 68})" fill="currentColor" stroke="none" font-family="Hand" font-size="31">try it!</text></svg>`);
}
annotate({ target: $('button', sees), text: 'try it!', line: ['curl', 'swing'], container: sees, side: ['right', 'bottom'], color: ink, avoid: $('.mug', sees) });
show();
let touched = false;
for (const e of ['focus', 'input']) field.addEventListener(e, () => { touched = true; if (e === 'input') show(); });
// types a longer label by itself the first time the section is seen
const seen = new IntersectionObserver(async ([x]) => {
  if (!x.isIntersecting) return;
  seen.disconnect();
  const more = ' your first box';
  if (touched) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { field.value += more; return show(); }
  await new Promise(r => setTimeout(r, 1800));
  for (const c of more) { if (touched) return; field.value += c; show(); await new Promise(r => setTimeout(r, 90)); }
}, { threshold: .6 });
seen.observe(sees);
annotate({ target: $('.type i'), text: 'type here', line: 'arc', container: $('.why'), side: ['right', 'top'], color: ink, avoid: 'figure' });
