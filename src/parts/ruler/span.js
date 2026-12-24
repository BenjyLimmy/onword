// A stretch of a ruler, with its words.
import { clamp, Node, part, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { BAND_PX, inkColour, LANE_PX, WORDS_STYLE } from './measures.js';

/**
 * Words that name the length of a span: `words` is
 * given that length at every moment, so that it counts.
 */
export function countingWords(node, words) {
  if (typeof words !== 'function') return words;
  const ruler = node.along;
  const { from, to } = ruler.now;
  const { tracks } = node;
  const fine = to - from < 10 ? 10 : 1;
  const tell = (length) => String(words(Math.round(Math.max(0, length) * fine) / fine));
  const placesOf = (name) => node.tracks[name].values().filter(Number.isFinite);
  const live = () => tell(tracks.to.at(clock.t) - tracks.from.at(clock.t));
  // the room it takes, whatever it says now
  live.longest = tell(Math.max(to, ...placesOf('to')) - Math.min(...placesOf('from'), to));
  return live;
}

export const span = part('span', {
  args: ['from', 'to', 'text'],
  main: 'text',
  holds: 'put it on the line: ruler.put(part, 3)',
  ownLabel: true,
  enter: 'draw',
  enters: 0.6,
  sizes: false,
  hidden: ['label'],
  props: { from: ['number', 0], to: ['number', 0], text: 'text' },
  rect(_pen, s, up) {
    const { lane, w, shift } = up.row(this);
    const a = up.x(Math.max(s.from, up.from));
    const b = Math.max(a, up.x(Math.min(s.to, up.to)));
    const middle = clamp(
      (a + b) / 2 + shift,
      Math.min(w / 2, up.w / 2),
      Math.max(up.w - w / 2, up.w / 2),
    );
    const x = Math.min(a, middle - w / 2);
    const y = up.below
      ? up.y + up.foot + 14 + lane * LANE_PX
      : up.y - BAND_PX - lane * LANE_PX - 60;
    this.geometry = {
      a: a - x,
      b: b - x,
      middle: middle - x,
      band: up.below ? 0 : 60,
      words: up.below ? BAND_PX + 32 : 26,
    };
    return { x, y, w: Math.max(b - x, middle + w / 2 - x), h: 60 + BAND_PX };
  },
  draw(pen, s, up) {
    const { a, b, middle, band, words } = this.geometry;
    const wide = (b - a) * smooth(s.enter);
    const hue = s.hue ? s.hue : 'faint';
    const fill = Array.isArray(hue) ? (s.tone.fill ?? 'faint') : hue;
    if (wide > 0) pen.rect(a + 2, band, Math.max(1, wide - 4), BAND_PX, { fill, radius: 0 });
    const counts = typeof this.tracks.text.target(s.t) === 'function';
    pen.group({ alpha: clamp(s.enter * 2 - 1) * up.calm }, () =>
      pen.text(s.text, middle, words, {
        ...WORDS_STYLE,
        align: 'center',
        fill: inkColour(s),
        halo: 'ground',
        ...(counts && { digits: 'even' }),
      }),
    );
  },
  get: {
    text() {
      const words = this.tracks.text.target();
      return String(words?.longest ?? words ?? '');
    },
  },
  verbs: {
    to(words, ...more) {
      return Node.prototype.to.call(this, countingWords(this, words), ...more);
    },
  },
  reads() {
    return this.text.split(/\s+/).length;
  },
});
