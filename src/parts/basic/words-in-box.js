// The part for a line of a box, or for some of its words.

import { part, rig } from '../../part/index.js';
import { rewording } from '../shared/rewording.js';
import { clearBeside } from '../shared/rings.js';
import { arrivedText } from '../shared/text-stretch.js';
import { boxLayout } from './box-face.js';

/** The name, the second line or the icon of a box, or some of its words, as a piece that can be marked, held to and linked. */
export const boxWords = part('words in a box', {
  args: ['words', 'line'],
  main: 'words',
  ownLabel: true,
  sizes: false,
  enters: 0,
  pointsOnly: `it is a place to point at: .mark(), focus(), a link, a brace; a word gets its colour from the film: film(title, { colours: { good: ['green', 'Running'] } }, ...)`,
  props: { words: ['fixed', ''], line: ['fixed', 'label'] },
  rect(pen, s, up) {
    const layout = boxLayout(this.box, pen, up);
    const { icon, iconPx } = layout;
    if (s.line === 'icon')
      return { x: icon.x - iconPx / 2, y: icon.y - iconPx / 2, w: iconPx, h: iconPx };
    const { style, isLeft, x, y } = layout[s.line];
    const text = String(arrivedText(up[s.line]) ?? '');
    const whole = pen.blockSize(text, style);
    const from = isLeft ? x : x - whole.w / 2;
    const start = s.words ? text.indexOf(s.words) : -1;
    const isOneLine = !text.includes('\n') && whole.h < style.size * 1.9;
    if (start < 0 || !isOneLine) return { x: from, y, w: whole.w, h: whole.h };
    const [left, right] = clearBeside(text, s.words, style.size);
    const least = Math.min(left, right); // more room on the side where nothing stands
    return {
      x: from + pen.measure(text.slice(0, start), style) - (left - least),
      y,
      w: pen.measure(s.words, style) + left + right - 2 * least,
      h: whole.h,
    };
  },
  letters(pen, s, up) {
    const { style, isLeft } = boxLayout(this.box, pen, up)[s.line];
    const text = String(arrivedText(up[s.line]) ?? '');
    if (!style || text.includes('\n')) return null;
    const words = s.words || text;
    const [left, right] = s.words ? clearBeside(text, words, style.size) : [0, 0];
    const x = left - Math.min(left, right) + pen.measure(words, style) / 2;
    return {
      text: words,
      style,
      fill: s.line === 'sub' ? up.tone.second : up.tone.text,
      x,
      isLeft,
    };
  },
  verbs: rewording,
  options: { to: ['d'] },
  get: {
    /** The ring round it lies close to its letters, whose block has air above them: between it and the word or the icon beside it in the middle. */
    ring() {
      const line = this.tracks.line.first;
      const layout = boxLayout(this.box, rig.film.pen(), this.box.read());
      const { style, isLeft, x } = layout[line];
      if (!style) return [9, 9];
      const text = String(this.box.now[line] ?? '');
      const words = this.tracks.words.first;
      const isNextToIcon = isLeft && text.indexOf(words) < 1;
      const toIcon = isNextToIcon ? (x - layout.icon.x - layout.iconPx / 2) / 2 : Infinity;
      return [
        Math.min(toIcon, ...clearBeside(text, words, style.size)),
        -0.075 * style.size,
        0.125 * style.size,
      ];
    },
    /** The ring has the colour of the words, which is seen on that face. */
    ground() {
      const { tone, ghost, off } = this.box.read();
      return ghost > 0.5 || off > 0.5 ? 'ink' : tone.text;
    },
    text() {
      return this.tracks.words.first;
    },
    title() {
      const { words, line } = this.tracks;
      return `"${words.first || line.first}" in ${this.box?.title ?? 'a box'}`;
    },
  },
});
