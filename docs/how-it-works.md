# How it works

Most attempts pick a place for the text and then bend an arrow towards the target. This library goes the other way.

1. It starts at a point on the outline of the target and puts the tip 8 px in front of it.
2. From there it builds the arrow backwards, close to the right angle of that outline. The note goes where the arrow comes out.
3. It throws away every place that collides with text, controls, other notes or the edge, and takes the nicest of the rest.

Distance and direction of the tip are right by construction. Nothing has to be repaired afterwards.

Loops, waves and hearts are bent into the first three quarters of the arrow. Every point of them is tested against the page. The last quarter stays calm, so the head sits straight.

## When space gets tight

The note becomes smaller, then wraps, then takes a simpler line, then loses its arrow, then hides. It does not cover text or controls.

## When the page changes

The library measures again when something could have moved: a resize, a changed element, a font, an animation, a scroll. A moving target is followed frame by frame. While the page is still, nothing runs.

## Limits

- Large pictures, canvas content and text in a CSS marquee are not recognised as content. List them in `avoid`.
- A target in 3D perspective needs a function that returns its corner points.
- On a very crowded page the first placement can take a few tenths of a second.

## How it is tested

The tests judge every arrow with separate code that shares nothing with the library. The last full run used Chromium, 500 random layouts and 50 random pages. Each page was also resized, and its targets were moved.

| | Random layouts | Random pages |
|---|---|---|
| Notes judged | 500 | 327 |
| Broken | 0 | 0 |
| Hidden or without an arrow, no space | 11 | 9 |

In the layouts, the tips ended 6.9 to 8.5 px from their targets. Every push runs a smaller set in Chromium, Firefox and WebKit.
