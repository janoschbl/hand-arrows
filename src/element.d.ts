import type { Note, Target } from './index.js';
/** `<hand-arrow for="#start" line="curl">click here!</hand-arrow>`. Attributes are the options of annotate() in kebab-case. */
export class HandArrow extends HTMLElement {
  /** The note behind the element, null while it is not in the page. */
  readonly note: Note | null;
  /** For targets that no selector can name. Wins over the attribute `for`. */
  target: Target | undefined;
}
declare global { interface HTMLElementTagNameMap { 'hand-arrow': HandArrow } }
