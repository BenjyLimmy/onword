// The part for some words of a text.

import { part } from '../../part/index.js';
import { rewording } from '../shared/rewording.js';
import { clearBeside } from '../shared/rings.js';
import { widthNow } from '../shared/steady-width.js';
import { arrivedText } from '../shared/text-stretch.js';
import { LEADING, lineStyle, placedRows } from './text-lines.js';

/** Some words of a text, as a piece that can be ringed, held to and linked. */
export const textWords = part('words in a text', {
  args: ['words'],
  main: 'words',
  ownLabel: true,
  sizes: false,
  enters: 0,
  pointsOnly: `it is a place to point at: .mark(), focus(), a link, a brace; a word gets its colour from the film: film(title, { colours: { good: ['green', 'Running'] } }, ...)`,
  props: { words: ['fixed', ''] },
  rect(pen, s, up) {
    const src = String(arrivedText(up.text) ?? '');
    const style = lineStyle(up);
    const start = Math.max(0, src.indexOf(s.words));
    const rows = placedRows(pen, up, src);
    const row = rows.findLast((r) => r.from <= start) ?? rows[0];
    const steady = up.align === 'left' || rows.length > 1 ? undefined : widthNow(this.box);
    const rowX = steady === undefined ? row.x : (up.w - steady) / 2;
    const [left, right] = clearBeside(src, s.words, up.px);
    const least = Math.min(left, right);
    const end = Math.min(row.to, start + s.words.length);
    const h = up.px * LEADING;
    return {
      x: rowX + pen.measure(src.slice(row.from, start), style) - (left - least),
      y: row.y - h / 2,
      w: pen.measure(src.slice(start, end), style) + left + right - 2 * least,
      h,
    };
  },
  letters(pen, s, up) {
    const src = String(arrivedText(up.text) ?? '');
    const [left, right] = clearBeside(src, s.words, up.px);
    const style = { size: up.px, weight: 600 };
    return {
      text: s.words,
      style,
      fill: up.ink,
      x: left - Math.min(left, right) + pen.measure(s.words, style) / 2,
    };
  },
  verbs: rewording,
  options: { to: ['d'] },
  get: {
    ring() {
      const { px, text } = this.box.read();
      const beside = clearBeside(String(arrivedText(text) ?? ''), this.tracks.words.first, px);
      return [Math.min(...beside), 0.025 * px];
    },
    text() {
      return this.tracks.words.first;
    },
    title() {
      return `"${this.tracks.words.first}" in ${this.box?.title ?? 'a text'}`;
    },
  },
});
