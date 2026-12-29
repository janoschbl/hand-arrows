export type Side = 'top' | 'right' | 'bottom' | 'left' | 'auto';
/** How the shaft runs: one calm bow, one S, several bumps, one loop, two loops, a loop shaped like a heart, back and forth. */
export type Line = 'arc' | 'swing' | 'wave' | 'curl' | 'curls' | 'heart' | 'zigzag';
/** What it is drawn with: a plain line, a brush that swells, two loose passes, dashes, dots. */
export type Pen = 'pen' | 'brush' | 'sketch' | 'dashed' | 'dotted';
/** The tip: two strokes, a filled triangle, a shaded triangle. */
export type Head = 'open' | 'solid' | 'hatched';
export type Shape = 'rect' | 'circle' | 'pill';
/** Viewport coordinates, like getBoundingClientRect(). */
export interface RectLike { left: number; top: number; right?: number; bottom?: number; width?: number; height?: number; shape?: Shape; radius?: number }
/** A convex polygon in viewport coordinates, for things drawn in perspective. */
export interface PolygonLike { points: [number, number][] }
export type Target = Element | string | (() => RectLike | PolygonLike | null | undefined);
export type Avoid = Element | string | Iterable<Element> | (() => RectLike | RectLike[] | null | undefined);

export interface Options {
  /** What the arrow points at. A function is asked every frame, null hides the note. */
  target: Target;
  /** A line break in the text is kept, otherwise the note wraps on its own. */
  text: string;
  /** Preferred side of the target for the note. Only a wish. Default 'auto'. */
  side?: Side | Side[];
  /**
   * Default 'arc'. Only a wish: a line that does not fit is replaced by a simpler one and check() warns 'simpler-line'.
   * A list is tried in order. 'heart' needs a mostly horizontal arrow, so give the note room on the left or right.
   */
  line?: Line | Line[];
  /** Default 'pen'. */
  pen?: Pen;
  /** Default 'open'. */
  head?: Head;
  /** Things that neither note nor arrow may cover, in addition to the text and controls found automatically. */
  avoid?: Avoid | Avoid[];
  /** Positioned parent. Default: closest .hero, dialog, popover or positioned scroller of the target, else body. */
  container?: Element | string;
  /** Default: read from border-radius. */
  shape?: Shape;
  /** Corner radius in px for function targets with shape 'rect'. */
  radius?: number;
  /** Diameter of the knob in px. Only for input type=range: the arrow then points at the knob. */
  thumb?: number;
  /** Default: inherited text colour. */
  color?: string;
  /** Largest font size in px. Default 28 to 36, by viewport width. */
  size?: number;
  /** Line width in px. Default: a tenth of the font size. */
  stroke?: number;
  /** Free space between tip and target in px. Default 8. */
  gap?: number;
  /** Tilt of the text in degrees. Default: -3 to -5, from the seed. */
  tilt?: number;
  /** Same seed, same drawing. Default: from the text. */
  seed?: number;
  /** false: no drawing animation. Reduced motion is respected anyway. */
  animate?: boolean;
  /** Milliseconds before the drawing starts. Default 250. */
  delay?: number;
  /** font-family. Default: Gochi Hand, which is loaded by itself. Handwriting from the page works too, it is measured. */
  font?: string;
  /** Default 5. */
  zIndex?: number;
  /** false: do not keep clear of text and controls of the container that are not listed in avoid. Default true. */
  autoAvoid?: boolean;
}
export interface Note {
  el: HTMLElement;
  hide(): void;
  show(): void;
  /** Measure again now. With an argument also changes options, e.g. update({text: 'new'}). */
  update(options?: Partial<Options>): void;
  destroy(): void;
  inspect(): Report;
}
export interface Report {
  text: string; target: string;
  status: 'arrow' | 'label' | 'hidden' | 'off' | 'waiting';
  reason?: 'no-space' | 'no-space-for-arrow' | 'target-missing' | 'target-clipped' | 'container-hidden' | 'hide()';
  side?: Side; fontSize?: number; lines?: number;
  /** the line that is drawn and the one that was asked for */
  line?: Line; wantedLine?: Line;
  /** px between the visible tip and the outline of the target, minus wantedGap = 0 is perfect */
  tipDistance?: number; wantedGap?: number;
  /** degrees between the end of the curve and the normal of the outline */
  entryAngle?: number;
  startGap?: number; ownLabelGap?: number; shaftToTarget?: number; labelToTarget?: number;
  labelClearance?: number; shaftClearance?: number; labelNearest?: string | null; shaftNearest?: string | null;
  viewportMargin?: number; containerMargin?: number;
  /** what is painted over the note, if anything */
  coveredBy?: string;
  bend?: number; wobble?: number; sharpest?: number; endBend?: number; headError?: number; shaftLength?: number;
  [more: string]: unknown;
}
export interface Violation { note: number; text: string; rule: string; value?: number | string; limit?: number; detail?: string }
export interface Result { ok: boolean; violations: Violation[]; warnings: Violation[]; notes: Report[] }

export function annotate(options: Options): Note;
/** Measured facts per note. */
export function inspect(note?: Note): Report[];
/** ok is false when anything drawn is wrong. warnings: a note that is hidden or has no arrow. */
export function check(note?: Note): Result;
/** Resolves when every note is placed and its drawing animation is over. */
export function settled(): Promise<void>;
