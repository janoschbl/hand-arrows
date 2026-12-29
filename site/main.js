import { annotate } from './lib/index.js';
import { $, ink } from './shared.js';
import './toys.js';
import './install.js';
import './play.js';
import './why.js';
import './agents.js';

annotate({ target: '#bull', shape: 'circle', text: 'right here!', line: 'curl', side: ['top', 'right'], container: $('.hero'), color: ink });

/* theme */
$('.theme').addEventListener('click', () => {
  const root = document.documentElement, dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark'; try { localStorage.theme = root.dataset.theme; } catch {}
});
