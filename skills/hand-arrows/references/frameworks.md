# Framework setup

`hand-arrows/element` defines `<hand-arrow>`. Import it once, in code that runs in the browser. Importing it on a server does nothing and does no harm.

Attributes are the options of `annotate()` in kebab-case: `for`, `text`, `side`, `line`, `pen`, `head`, `avoid`, `container`, `shape`, `radius`, `thumb`, `color`, `size`, `stroke`, `gap`, `tilt`, `seed`, `delay`, `font`, `z-index`. Switches: `hidden`, `no-animation`, `no-auto-avoid`. `for` takes a selector or a bare id. Without `for`, the note points at the element before it.

## React 19

```jsx
import 'hand-arrows/element';

export function Hero() {
  const [tried, setTried] = useState(false);
  return (
    <>
      <button id="start" onClick={() => setTried(true)}>Start</button>
      <hand-arrow for="#start" text="click here!" line="curl" hidden={tried} />
    </>
  );
}
```

TypeScript does not know the element yet. Add this once, for example in `hand-arrow.d.ts`:

```ts
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'hand-arrow': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & { for?: string; text?: string; [option: string]: unknown };
    }
  }
}
```

React 18 writes `hidden={false}` as the attribute `hidden="false"`, which hides the note. Render it conditionally there: `{!tried && <hand-arrow … />}`.

For a ref, or a target in a canvas, use `annotate` in an effect and clean up:

```jsx
useEffect(() => {
  const note = annotate({ target: ref.current, text: 'drag me!', line: 'swing' });
  return () => note.destroy();
}, []);
```

## Next.js

Put the import in a file with `'use client'`. The element itself may be used in server components.

```jsx
// app/hand-arrows.jsx
'use client';
import 'hand-arrows/element';
export default function HandArrows() { return null; }
```

Render `<HandArrows />` once in `app/layout.jsx`.

## Vue 3

```js
// vite.config.js
vue({ template: { compilerOptions: { isCustomElement: tag => tag === 'hand-arrow' } } })
```

```vue
<script setup>
import 'hand-arrows/element';
</script>

<template>
  <button id="start">Start</button>
  <hand-arrow for="#start" text="click here!" line="curl" />
</template>
```

## Svelte

```svelte
<script>
  import 'hand-arrows/element';
</script>

<button id="start">Start</button>
<hand-arrow for="#start" text="click here!" line="curl"></hand-arrow>
```

## Astro

```astro
<button id="start">Start</button>
<hand-arrow for="#start" text="click here!" line="curl"></hand-arrow>
<script>import 'hand-arrows/element';</script>
```

## Plain HTML, no build

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/janoschbl/hand-arrows@v0.1.0/src/element.js"></script>
```

Or copy the folder `src/` next to the page and import `./hand-arrows/element.js`.

## Bundlers

The font is loaded with `new URL('./fonts/hand.woff2', import.meta.url)`, which Vite, webpack 5, Rollup and Parcel understand. If your bundler leaves the font behind, declare it yourself under the name `Hand` and the library uses that one:

```css
@font-face { font-family: Hand; src: url(/fonts/hand.woff2); font-display: block }
```

The file is `node_modules/hand-arrows/src/fonts/hand.woff2`. Any other handwriting works with the option `font`. It is measured, so placement stays exact.
