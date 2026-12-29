import { annotate } from './lib/index.js';
import { $ } from './shared.js';
import { TOYS } from './toy.js';
import { badge } from './why.js';

/* copy the command */
const run = $('.run'), ran = $('.ran');
let quiet = 0;
run.addEventListener('click', async () => {
  const text = $('code', run).textContent;
  try { await navigator.clipboard.writeText(text); ran.textContent = 'Copied'; } catch { getSelection().selectAllChildren($('code', run)); ran.textContent = 'Press Ctrl+C to copy'; }
  clearTimeout(quiet); quiet = setTimeout(() => { ran.textContent = ''; }, 3000);
});

/* the same small page on a laptop and on a phone */
const story = $('.story'), laptop = $('.laptop'), phone = $('.phone'), wide = $('.verdict.wide'), small = $('.verdict.small');
const page = `<div class="screen"><svg class="mug" viewBox="0 0 120 120">${TOYS.mug[1]}</svg><div><b>Mug</b><span class="price">$12</span><span class="buy">Buy</span></div></div>
<svg class="mood" viewBox="0 0 44 34" fill="none" stroke="#1a1f3d" stroke-width="4" stroke-linecap="round"><path d="M12 9v5M32 9v5"/><path class="glad" d="M14 22q8 8 16 0"/><path class="sad" d="M14 27q8-8 16 0"/></svg>`;
for (const d of [laptop, phone]) d.innerHTML = page;
for (const v of [wide, small]) v.innerHTML = badge + '<span></span>';
// the wrong one on purpose: fixed numbers that nobody looked at on a phone. The library would not draw this
$('.screen', phone).insertAdjacentHTML('beforeend', '<svg class="guess" width="1" height="1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M112 134C140 142 138 178 98 181"/><path d="M110 171L98 181L111 189"/><text x="24" y="150" transform="rotate(-4 24 150)" fill="currentColor" stroke="none" font-family="Hand" font-size="26">get one!</text></svg>');
const note = (device, side) => annotate({ target: $('.buy', device), text: 'get one!', line: 'arc', size: 26, side, container: $('.screen', device), color: '#2337c6' });
note(laptop, ['right', 'bottom']);
const fixed = note(phone, ['bottom', 'right']);
fixed.hide();

const STEPS = {
  1: [[null, 'The agent looked here'], [null, 'but not here']],
  2: [[true, 'Fine on the laptop'], [false, 'On phones the arrow covers the price']],
  3: [[true, 'Fine on the laptop'], [true, 'Fine on phones']],
};
const go = step => {
  story.dataset.step = step;
  for (const b of story.querySelectorAll('.steps button')) if (+b.value === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
  [[wide, laptop], [small, phone]].forEach(([v, d], i) => {
    const [ok, text] = STEPS[step][i];
    for (const e of [v, d]) if (ok === null) delete e.dataset.ok; else e.dataset.ok = ok;
    $('span', v).textContent = text;
  });
  if (step === 3) fixed.show(); else fixed.hide();
};

let touched = false;
$('.steps').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  touched = true;
  for (const v of [wide, small]) v.setAttribute('aria-live', 'polite');
  go(+b.value);
});
// plays once when it is seen. Without motion it waits at the step that says the most
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
go(still ? 2 : 1);
if (!still) {
  const seen = new IntersectionObserver(async ([x]) => {
    if (!x.isIntersecting) return;
    seen.disconnect();
    for (const [step, ms] of [[2, 2400], [3, 3600]]) { await new Promise(r => setTimeout(r, ms)); if (touched) return; go(step); }
  }, { threshold: .7 });
  seen.observe(phone);
}
