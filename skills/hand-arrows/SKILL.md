---
name: hand-arrows
description: Put a hand-drawn note with an arrow ("click here!", "drag me") next to something on a web page so that the arrow really points at it on every screen size. Use whenever a task asks for a handwritten hint, scribbled arrow, doodle, curly or heart arrow, callout or annotation that points at a button, slider, image, chart or canvas object, or when an existing arrow points at nothing, covers text or breaks on phones. Works in plain HTML, React, Vue, Svelte, Astro and Next.js.
---

# hand-arrows

You cannot see where an arrow lands while you write CSS. So do not decide it. You name the target and the look. The library measures the page in the browser, finds a free spot, draws the arrow, and repeats that when the layout changes.

**The one rule: never write a coordinate for a note or an arrow.** No `top`, `left`, `rotate`, `translate`, SVG path, arrow character or arrow image. If the result is in the wrong place, change the target, `side`, `avoid` or the space in the layout.

## Workflow

1. **Install.** `npm i github:janoschbl/hand-arrows`. Without a bundler, import the CDN file shown below, or `./node_modules/hand-arrows/src/element.js`. The page must come from a server, module scripts do not run from `file://`. The font comes along, there is no CSS to add.
2. **Make room.** Leave empty space on one side of the target, on phones too. This is layout work and it is yours: the library finds space, it does not create it. For a short note:

   | Line | Beside the target | Above or below it |
   |---|---|---|
   | `arc`, `swing` | 210 px wide | 110 px high |
   | `wave`, `curl`, `zigzag` | 250 px wide | 150 px high |
   | `curls`, `heart` | 300 px wide | 180 px high, `heart` goes to the side |
3. **Write the note.** One element per note, see the next section.
4. **Check it.** Run the command under [Finish gate](#finish-gate). Exit code 0 is the only proof that it works.
5. **Look at it.** Open the phone and the desktop screenshot. The check knows geometry. It does not know whether the note is worth having.

## Write the note

Every framework and plain HTML, with the element:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/janoschbl/hand-arrows@v0.1.0/src/element.js"></script>
<!-- with a bundler: import 'hand-arrows/element' once in client code -->

<button id="start">Start</button>
<hand-arrow for="#start" text="click here!" line="curl" side="right top"></hand-arrow>
```

From JavaScript, for targets that move or that are not elements:

```js
import { annotate } from 'hand-arrows';

const note = annotate({ target: '#start', text: 'click here!', line: 'curl', side: ['right', 'top'] });
note.hide();     // the visitor did what the note asks for
note.destroy();  // the component goes away
```

| The arrow should point at | Write |
|---|---|
| an element | `for="#start"`, in JavaScript `target: '#start'` or the element itself |
| the knob of `<input type="range">` | `for="#cores" thumb="24"`, the diameter of the knob in px. The note follows the knob |
| something drawn in a canvas or WebGL scene | `target: () => ({ left, top, width, height, shape: 'circle' })`, viewport px like `getBoundingClientRect()`, `null` hides the note |
| a tilted surface | `target: () => ({ points: [[x, y], …] })`, a convex polygon |
| one part of a picture | an empty, absolutely positioned element over that part, then `target` that element |

The place of `<hand-arrow>` in the markup does not matter when it has `for`. To hide and show it, set the attribute or property `hidden`. A note draws itself when its target is first scrolled into view. Several notes keep clear of each other. All attributes are listed at the top of the frameworks page. Setup for React, Vue, Svelte, Astro and Next.js: [references/frameworks.md](references/frameworks.md).

## Choose the look

| `line` | Shape | Good for |
|---|---|---|
| `arc` (default) | one calm bow | nearly everything, tight spaces |
| `swing` | one S | friendly, still quiet |
| `wave` | two or three bumps | playful, wandering |
| `curl` | one loop | the classic "look at this" |
| `curls` | two loops | very playful, needs about twice the length of an arc |
| `heart` | a loop shaped like a heart | thanks, love, favourites. Needs space to the left or right of the target |
| `zigzag` | back and forth | energy, "psst", warnings with a wink |

`pen`: `pen` (default), `brush` (swells like ink), `sketch` (drawn twice), `dashed`, `dotted`. `head`: `open` (default), `solid`, `hatched`.

- Pick one `line`, one `pen` and one `head` for the whole page. The variety comes from the seed, every note is drawn a little differently.
- `line="heart curl"` tries the heart, then the curl. An arc is always the last choice, so a note never fails because its line is too fancy.
- Colour: leave it out and the note inherits the text colour. Set `color` only for one accent the page already has.
- Leave `size`, `stroke`, `gap`, `tilt`, `seed` and `delay` alone unless the user asks. The defaults were tuned together.

## Say something worth an arrow

- One note in view at a time, two at most. When three arrows are on screen together, none of them points at anything.
- Two to four words, in the language of the page, the way a person would scribble them: "try this", "drag me!", "that one is free". Not "Click here to get started with our platform".
- Say what the button does not say. A note "Start" next to a button "Start" is noise.
- The note is decoration: it is hidden from screen readers and may hide when there is no space. Never put a price, a condition or an instruction in it that appears nowhere else.
- Hide it once it has done its job: `slider.addEventListener('input', () => { arrow.hidden = true; }, { once: true })`, or `note.hide()` for a note from `annotate()`.

## Write this

| Write | Not |
|---|---|
| `<hand-arrow for="#start" text="try it" />` | a `<div>` with `position: absolute` and an inline SVG arrow |
| `side="right top"` | `left: calc(50% + 140px)` |
| free space in the layout: `margin-bottom: 96px` | moving `note.el`, or `transform` on it |
| one note that works on all sizes | one arrow for desktop, another for phones, or `display: none` below 768 px |
| `avoid: '.hero-image'` for pictures and canvas things that must stay visible | hoping it does not cover them |
| `text="…"` | text between the tags in server-rendered pages, it flashes before the script runs |
| `note.destroy()` in the cleanup of a component | leaving notes behind after navigation |
| the target that is really meant, `#cores` with `thumb` | the wrapper around it |

Text, buttons and inputs near the target are avoided automatically. Large pictures, canvas content and text that moves by CSS animation are not seen: list them in `avoid`.

## Finish gate

The page has to run on a local server. The command opens it at eight sizes from 320 to 2560 px and measures every arrow.

```sh
npm i -D playwright && npx playwright install chromium   # skip this if the project has Playwright
npx hand-arrows check http://localhost:3000 --strict --shots shots
```

It scrolls to every note, prints where it ended up and how close the next thing is, and saves the whole page as a picture. Done means exit code 0 with `--strict`, and you looked at `shots/390x844.png` and `shots/1440x900.png`. A note that is squeezed in passes the check, but it does not look good: below about 12 px to the next thing, add space. If the note only appears after a click, add `--do "document.querySelector('#open').click()"`.

In an existing Playwright test:

```js
await page.evaluate(() => __handArrows.settled());
expect(await page.evaluate(() => __handArrows.check())).toMatchObject({ ok: true, warnings: [] });
```

Without Playwright, run `await __handArrows.settled(); __handArrows.check()` in the console of any browser you control, once at 390 px and once at 1440 px width. If you cannot run a browser at all, say that the arrows are unchecked.

When it reports something, fix the cause:

| Report | Cause | Fix |
|---|---|---|
| `not-shown` `no-space` | nothing free around the target | add space in the layout, shorten the text |
| `not-shown` `target-missing` | wrong selector, or the target is not rendered yet or invisible | fix the selector. A target that appears later is found by itself |
| `no-arrow` | room for the text, not for an arrow | about 40 px more space on that side |
| a note is on another side than you asked for | `side` is a wish, that side had less space | more space there, or accept it |
| a note leaves the content column | the whole page is its container | set `container` to the column, it needs `position: relative` |
| `simpler-line` | a `curls` or `heart` did not fit | more space, or ask for `curl` or `arc` |
| `outside-container`, `outside-viewport` | the container is too small or cuts things off | set `container` to a larger positioned parent |
| `covered` | something has a higher `z-index` | raise `zIndex`, or list that thing in `avoid` |
| `label-size`, `label-moved` | page styles change the note, or the font failed to load | check the network tab for `hand.woff2` |
| `no-notes` | the script did not run | look in the browser console |

Do not silence a report by hiding the note at that size, by setting `autoAvoid: false`, or by dropping `--strict`. If a size really has no room, tell the user and let them decide.

All options with their defaults are in `node_modules/hand-arrows/src/index.d.ts`. For the attributes of the element see [references/frameworks.md](references/frameworks.md).
