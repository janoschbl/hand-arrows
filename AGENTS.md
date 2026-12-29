# hand-arrows

Places hand-drawn notes with arrows by measuring the page. Plain ES modules, no build, no dependencies.

To **use** the library in a page, read [skills/hand-arrows/SKILL.md](skills/hand-arrows/SKILL.md). This file is about changing it.

## Where things are

| Path | Contents |
|---|---|
| `src/place.js` | finds the place. Pure geometry, no DOM |
| `src/lines.js` | the shapes (`trace`) and the pens (`inked`) |
| `src/index.js` | reads the page, decides when to work, writes the SVG |
| `src/check.js` | measures the finished drawing, not the plan |
| `src/element.js` | `<hand-arrow>`, a thin layer over `annotate()` |
| `bin/` | the command `hand-arrows check` |
| `skills/hand-arrows/` | the skill for coding agents, with the setup for each framework |
| `test/lib.mjs` | the oracle, a second opinion on every arrow |
| `docs/pictures.mjs` | takes the pictures in `docs/assets/`. Never edit those by hand |
| `examples/` | pages to look at while you work, see [examples/README.md](examples/README.md) |
| `site/` | the website. `site/lib` is a link to `src/` |

Read [docs/how-it-works.md](docs/how-it-works.md) before you change the placement.

## Rules

- Candidates are built backwards from the target, so tip distance and entry angle are right by construction. Never repair them afterwards.
- A line may do what it wants in the first three quarters. The last quarter follows the plain bend.
- `index.js` reads everything first and writes afterwards. Nothing runs while the page is still.
- The oracle must not import anything from `src/`.
- What is tested for collisions must be what is drawn. A new line goes through `trace`, a new pen declares its width in `PENS`.
- The same page and seed always give the same drawing. Limit work by a number of tries, not by time.
- Change a limit in `check.js` only when a person would judge the picture differently. When `check()` and the oracle disagree, one of them has a bug.
- A new option needs `index.d.ts`, `element.js`, the README or the skill, and a test.
- No em dashes in texts, sentence case in headings.

## Add a line

1. Add it to `LINES` in `src/lines.js` with its length and least length, and draw it in `trace`.
2. Teach the oracle its shape (`looks` in `test/lib.mjs`) and `check.js` its number of full turns.
3. Run `node test/fuzz.mjs 300 1 --line <name>` and look at `examples/styles.html`, with `?side=left`, `right`, `top` and `bottom`.
4. Add it to the types, the skill and the README. The website picks it up by itself.

## Commands

```sh
npm install && npx playwright install chromium
npm run dev                              # http://localhost:4400/site/ and /examples/
npm test                                 # everything, a few minutes
node test/fuzz.mjs 1 1234 --shots out    # one random layout again, with a picture
node test/behaviour.mjs "slider"         # one behaviour
node docs/pictures.mjs                   # all pictures, needs ffmpeg. One: node docs/pictures.mjs hero
```

A change to placement needs at least 500 random layouts without a broken one.

## Release

1. Set the version in `package.json` and in the CDN links (`rg 'hand-arrows@v'`).
2. Tag the commit with `v` and the version. The CDN serves that tag and keeps it for good, so never move a tag.
