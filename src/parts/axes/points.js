// The part `points`: measured pairs, each as a small disc.
import { clamp, LAST, part } from '../../part/index.js';
import { ownerOf } from '../shared/plot.js';
import { drawnShare, WORD_STYLE } from '../shared/strokes.js';
import { flatPoints } from './arguments.js';
import { HOLD_AT_PLACE, plotRect, windowNow } from './piece.js';

/**
 * The points of [x, y, share, x, y, share, ...]; a
 * point that goes keeps its place and has the share 0.
 */
const listed = (data) =>
  Array.from({ length: data.length / 3 }, (_, i) => ({
    x: data[3 * i],
    y: data[3 * i + 1],
    share: data[3 * i + 2],
  }));

/**
 * A list as long as the other one: the points it does
 * not have are there, unseen, where the other has them.
 */
const padded = (data, other) => [
  ...data,
  ...other.slice(data.length).map((v, i) => (i % 3 === 2 ? 0 : v)),
];

function radiusFor(count) {
  if (count > 200) return 5;
  return count > 60 ? 7 : 9;
}

export const points = part('points', {
  holds: HOLD_AT_PLACE,
  args: ['data'],
  main: 'data',
  layer: 5,
  sizes: false,
  ownLabel: true,
  enters: 0.8,
  leaves: LAST.state,
  enter: 'draw',
  props: { data: 'numbers' },
  rect: plotRect,
  placeNow() {
    const all = listed(this.read().data);
    let x = 0;
    let y = 0;
    for (const point of all) {
      x += point.x / all.length;
      y += point.y / all.length;
    }
    return [x, y];
  },
  body() {
    const up = windowNow(this);
    const there = listed(this.read().data).filter((point) => point.share);
    if (!there.length) return [0, 0, 0, 0];
    const xs = there.map((point) => clamp(up.toX(point.x), up.x0, up.x1) - up.x0);
    const ys = there.map((point) => clamp(up.toY(point.y), up.y1, up.y0) - up.y1);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return [x - 9, y - 9, Math.max(...xs) - x + 18, Math.max(...ys) - y + 18];
  },
  draw(pen, s, up) {
    const all = listed(s.data);
    const [share, alpha] = drawnShare(this, s);
    const radius = radiusFor(all.length);
    pen.group({ alpha }, () => {
      all.forEach((point, i) => {
        const size = point.share * clamp((share * (all.length + 6)) / 6 - i / 6);
        if (size <= 0) return;
        const x = up.toX(point.x) - up.x0;
        const y = up.toY(point.y) - up.y1;
        pen.circle(x, y, radius * size, { fill: s.tone.line });
      });
    });
    if (!s.label) return;
    const [x, y, w] = this.def.body.call(this);
    const look = { ...WORD_STYLE, align: 'center', halo: 'ground', fill: s.ink };
    pen.text(s.label, x + w / 2, Math.max(24, y - 26), look);
  },
  find(i) {
    if (!this.now.data[3 * i - 1]) return null;
    const x = () => this.read().data[3 * i - 3];
    const y = () => this.read().data[3 * i - 2];
    return ownerOf(this).at(x, y, this, i);
  },
  keys() {
    return Array.from({ length: this.now.data.length / 3 }, (_, i) => i + 1);
  },
  verbs: {
    /** The first stay the first and slide; the others come or go where they are. */
    to(data, options) {
      const next = flatPoints(data);
      if (!next) return this;
      const old = this.now.data;
      if (next.length > old.length) {
        const track = this.tracks.data;
        if (track.keys.length) {
          track.keys.at(-1).to = padded(old, next);
        } else {
          track.first = padded(old, next);
        }
      }
      return this.goThere({ data: padded(next, old) }, options);
    },
  },
});
