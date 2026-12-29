<div align="center">

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.webp">
  <img src="docs/assets/hero-light.webp" alt="hand-arrows. Below the name a duck, a cactus and a mug, each with a handwritten note and an arrow that points at it" width="840">
</picture>
</p>

**Hand-drawn notes with arrows that hit their target, on every screen.**

[Website](https://janoschbl.github.io/hand-arrows/) · [Get started](#get-started) · [Lines and pens](#lines-and-pens) · [Skill for agents](skills/hand-arrows/SKILL.md)

</div>

You name the target. The library measures the page, finds a free spot for the note and draws the arrow. When something moves, it does that again.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/clip-dark.webp">
  <img src="docs/assets/clip-light.webp" alt="A rubber duck is dragged around a heading. Its note follows and moves to a free spot when the old one gets too tight" width="840">
</picture>
</p>

## Why

AI agents place arrows blind. They write `left: 62%` and an SVG path, and the arrow fits on their own screenshot. Then one word changes, and it points at nothing.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/before-after-dark.webp">
  <img src="docs/assets/before-after-light.webp" alt="Two phone pages. After a longer button text, the arrow of the agent runs through the button and its note leaves the screen. The note of hand-arrows moved below the button" width="840">
</picture>
</p>

Two agents got the same task, one of them with this library and its skill. Then I changed the button text in the open pages. It is one run, not a study. You can open [both pages](examples/before-after) and see [five more arrows that went wrong](examples/README.md).

## Get started

```sh
npm i github:janoschbl/hand-arrows
```

```html
<button id="start">Start</button>
<hand-arrow for="#start" text="click here!" line="curl"></hand-arrow>

<script type="module">import 'hand-arrows/element';</script>
```

Without a bundler, use this script instead:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/janoschbl/hand-arrows@v0.1.0/src/element.js"></script>
```

It works in plain HTML, [React, Next.js, Vue, Svelte and Astro](skills/hand-arrows/references/frameworks.md), and has no dependencies. Minified and gzipped it is about 23 KB, plus 20 KB for the handwriting.

### With a coding agent

Give your agent the skill too. Without it, many agents go back to guessing. Paste this:

```text
Add a hand-drawn note with an arrow to this page. Use https://github.com/janoschbl/hand-arrows
and read its skill first: skills/hand-arrows/SKILL.md
```

Or install the skill for good:

```sh
npx skills add janoschbl/hand-arrows
```

### From JavaScript

```js
import { annotate } from 'hand-arrows';

const slider = document.querySelector('#cups');
// points at the knob, which is 24 px wide
const note = annotate({ target: slider, thumb: 24, text: 'drag me!' });
slider.addEventListener('input', () => note.hide(), { once: true });
```

The target can also be a function that returns a place, for things in a canvas.

## Lines and pens

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lines-dark.webp">
  <img src="docs/assets/lines-light.webp" alt="All seven lines, the pens brush, sketch, dashed and dotted, and the three heads" width="840">
</picture>
</p>

| Option | Values | Good to know |
|---|---|---|
| `line` | `arc` `swing` `wave` `curl` `curls` `heart` `zigzag` | default `arc`. With several, the first that fits is drawn |
| `pen` | `pen` `brush` `sketch` `dashed` `dotted` | default `pen` |
| `head` | `open` `solid` `hatched` | default `open` |
| `side` | `top` `right` `bottom` `left` | a wish, not a promise |
| `color` | any CSS colour | default: the colour of the text |
| `avoid` | a selector | pictures and other things that must stay visible |
| `container` | a selector | the note stays inside this element |

All other options are described in [`index.d.ts`](src/index.d.ts).

## Check it

This opens your page at eight screen sizes and measures every arrow. An agent can read the result, and so can your CI.

```sh
npm i -D playwright && npx playwright install chromium
npx hand-arrows check http://localhost:3000 --strict
```

```text
390x844  ok  1 note
  "click here!" top of #start, curl, tip 8 px away
...
1440x900  ok  1 note
  "click here!" top of #start, curl, tip 8 px away
```

The exit code is 1 when an arrow misses, crosses something, or a note is covered, cut off or hidden.

## Limits

- Text, buttons and inputs stay free by themselves. Large pictures and canvas content are not seen, so list them in `avoid`.
- When space gets tight, the note gets smaller, takes a simpler line, loses its arrow and finally hides. Give it some room, on phones too.
- Notes are decoration and hidden from screen readers. Do not put anything in them that is missing elsewhere.

How it finds the spot is explained in [how it works](docs/how-it-works.md). To change the library, start with [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE). The fonts are under the [SIL Open Font License](THIRD-PARTY-NOTICES.md).
