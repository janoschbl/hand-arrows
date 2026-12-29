# Examples

Start the server in the main folder and open a page. It needs no install.

```sh
node test/serve.mjs
```

| Page | Shows |
|---|---|
| [styles.html](http://localhost:4400/examples/styles.html) | every line with every pen and head. Add `?side=top`, `?seed=3` or `?text=hello` |
| [targets.html](http://localhost:4400/examples/targets.html) | difficult targets: a slider knob, a canvas, a tilted surface, no space at all |
| [failures.html](http://localhost:4400/examples/failures.html) | the five arrows below |
| [before-after/without.html](http://localhost:4400/examples/before-after/without.html) | a page by an agent without the library |
| [before-after/with.html](http://localhost:4400/examples/before-after/with.html) | the same task with the library and its skill |

## Five arrows that went wrong

Coding agents placed these in real projects. The content is new, the geometry of the red arrows is the original one.

<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../docs/assets/failures-dark.webp">
  <img src="../docs/assets/failures-light.webp" alt="Five arrows placed by an agent, next to the same five placed by hand-arrows" width="840">
</picture>
</p>
