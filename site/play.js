import { annotate } from './lib/index.js';
import { HEADS, LINES, PENS, inked, through, trace } from './lib/lines.js';
import { $, ink } from './shared.js';
import { toy } from './toy.js';

/* playground: the little pictures come from the same code that draws the arrows */
const look = { line: 'curl', pen: 'pen', head: 'open' };
function picture(key, value) {
  const o = { line: key === 'line' ? value : 'arc', pen: key === 'pen' ? value : 'pen', head: key === 'head' ? value : 'open' };
  const S = [2, 27], Q = [27, 7], T = [56, 13], fs = 15, w = 2.4, d = Math.hypot(T[0] - Q[0], T[1] - Q[1]), dir = [(T[0] - Q[0]) / d, (T[1] - Q[1]) / d], hl = key === 'head' ? 15 : 8;
  const pts = trace(o.line, S, Q, T, fs, 1, 2) || Array.from({ length: 13 }, (_, i) => { const t = i / 12, u = 1 - t; return [u * u * S[0] + 2 * u * t * Q[0] + t * t * T[0], u * u * S[1] + 2 * u * t * Q[1] + t * t * T[1]]; });
  const barbs = [-1, 1].map(k => { const a = k * .52; return [T[0] - hl * (dir[0] * Math.cos(a) - dir[1] * Math.sin(a)), T[1] - hl * (dir[0] * Math.sin(a) + dir[1] * Math.cos(a))]; });
  const more = inked(pts, dir, barbs, w, o.pen, o.head, () => .4), path = (p, d) => `<path d="${p ? p.d : d}" fill="${p?.fill ? 'currentColor' : 'none'}" stroke="${p && !p.w ? 'none' : 'currentColor'}" stroke-width="${p?.w || w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 58 30" aria-hidden="true">${path(more?.ink, through(pts, dir))}${path(more?.cap, `M${barbs[0]}L${T}L${barbs[1]}`)}</svg>`;
}
const stage = $('#stage'), egg = toy('egg', stage, .96, .62, 9.5);
const note = annotate({ target: egg, text: 'look at this', container: stage, side: ['left', 'top'], ...look, color: ink, size: 34 });

/* the code next to it. All attributes are always there, so nothing jumps and every pick has a line to mark */
const file = $('#file'), code = $('code', file);
const rows = () => ['<script type="module"', '  src="https://cdn.jsdelivr.net/gh/janoschbl/hand-arrows@v0.1.0/src/element.js"></script>', '', '<hand-arrow', '  for="#egg"', '  text="look at this"', ...Object.entries(look).map(([k, v]) => `  ${k}="${v}"`), '></hand-arrow>'];
const colour = s => s.replace(/("[^"]*")|([\w-]+)(?==)|(<\/?|>)|([\w-]+)/g, (m, value, name, sign) => `<span class="${value ? 'value' : name ? 'name' : sign ? 'sign' : 'tag'}">${m.replace('<', '&lt;').replace(/[^/]+\/(?=\w)/g, '<span class="seg">$&</span><wbr>')}</span>`);
code.innerHTML = rows().map(r => { const [, name] = r.match(/^  ([\w-]+)=/) || []; return `<span class="row">${name && name !== 'src' ? `  <span class="attr" data-name="${name}">${colour(r.trim())}</span>` : colour(r).replace('//', '//<wbr>').replace(/^  .*?<\/span>=/, '<span class="seg">$&</span>') || '<br>'}</span>`; }).join('');
const attr = name => $(`[data-name=${name}]`, code);
const hint = (name, text, side, delay) => annotate({ target: attr(name), text, side, container: file, color: ink, size: 26, delay });
hint('for', 'who it points at', ['right', 'top'], 300);
const tip = hint('line', 'try heart', ['right', 'bottom'], 1500), words = hint('text', 'what it says', 'right', 900);
new ResizeObserver(() => file.clientWidth < 450 ? words.hide() : words.show()).observe(file); // two are enough when it is narrow

function pick(key, value) {
  if (look[key] === value) return;
  look[key] = value; note.update(look);
  const a = attr(key); $('.value', a).textContent = `"${value}"`;
  for (const x of code.querySelectorAll('.new')) x.classList.remove('new');
  void a.offsetWidth; a.classList.add('new'); // starts the marker again
  if (key === 'line') tip.update({ text: value === 'heart' ? 'aww' : 'try heart' });
}
for (const [key, all] of Object.entries({ line: LINES, pen: PENS, head: HEADS })) for (const value of Object.keys(all)) {
  const b = document.createElement('button'); b.type = 'button'; b.innerHTML = picture(key, value) + value; b.setAttribute('aria-pressed', look[key] === value);
  b.addEventListener('click', () => { for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b); pick(key, value); });
  $(`[data-key=${key}]`).append(b);
}

const copy = $('#copy'), said = $('span', copy);
let timer;
copy.addEventListener('click', async () => {
  let ok = true;
  try { await navigator.clipboard.writeText(rows().join('\n') + '\n'); } catch { ok = false; getSelection().selectAllChildren(code); }
  said.textContent = ok ? 'Copied' : 'Selected'; copy.classList.toggle('done', ok);
  clearTimeout(timer); timer = setTimeout(() => { said.textContent = 'Copy'; copy.classList.remove('done'); }, 1600);
});
