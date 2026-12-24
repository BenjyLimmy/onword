// The part `shapes`: a board with figures drawn to one scale, in units. They are cut,
// opened, laid together, moved, turned and copied; their sides have names and carry words.

import { clamp, mix, part, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { place } from '../shared/place.js';
import { region } from './kinds.js';
import { layersThroughFilm, layerVerbs } from './layers.js';
import { makingVerbs } from './making-verbs.js';
import { scaleFor, scaleVerbs } from './scale.js';
import { COMMON_OPTIONS, LINE_OPTIONS, WORDS_OPTIONS } from './shape-verbs.js';

/**
 * What comes in at the moment the picture starts to
 * make room waits until most of the room is there.
 */
function delayEntries(board, centre) {
  const atPlaces = [...board.ever].flatMap((node) => (node.geometry ? [] : [...node.ever]));
  for (const node of [...board.ever, ...atPlaces]) {
    if (node.atOnce) continue;
    for (const key of node.seen.keys) {
      if (!key.to || !key.d || Math.abs(key.t - centre.t) >= 0.05) continue;
      key.t += 0.8 * centre.d;
      key.d = Math.min(key.d, 0.6);
    }
  }
}

function waitForRoom(board, pen) {
  for (const home of board.homes) {
    const [, , w, h] = home.slot.keys.length ? home.slot.target(Infinity) : [];
    if (!w) continue;
    for (const centre of scaleFor(board, w, h, pen).centres.slice(1)) delayEntries(board, centre);
  }
}

/** The middle of the picture at t, in px from the middle of the units. */
function centreAt(centres, t) {
  let [x, y] = centres[0]?.c ?? [0, 0];
  for (const centre of centres.slice(1)) {
    if (centre.t > t) break;
    const p = smooth(clamp((t - centre.t) / centre.d));
    x = mix(x, centre.c[0], p);
    y = mix(y, centre.c[1], p);
  }
  return [x, y];
}

const shapesOn = (board) => board.kids.filter((kid) => kid.geometry);

export const shapes = part('shapes', {
  doc: `shapes(): figures in one scale, sizes and places in units, y upwards; the picture finds the scale and the middle by itself.
.circle(r) .square(a) .rect(w, h) .polygon([[0, 0], [4, 0], [0, 3]]) .segment([0, 0], [1, 0]) .sector(r, 0, 90) .tiles([1, 2, 3]) (columns of unit squares) .write('= pi *', [x, y]); options { at: [x, y] the middle, corner: [x, y] lower left, as, label, state: 'ghost', fill: 0 to 1 }. Shown with show(g, c) or add(c).
Every shape: .move(dx, dy) .moveTo(x, y) .turn(90, { round: c }) .copy(3, { turn: 90, round: c }), or { at, by, corner, as, w, h, label }: it comes out of the first one, and a label goes to the first copy; .fill() .clear() .minus(other) .and(other) (new shapes: add them), .label('r^2') in the middle, .label('left', 'r', { as }) at a side, which takes the colour; .at('left') is that side. Sides: top bottom left right 'top left', of a polygon 1, 2, 3 in the order of its points.
What is larger lies under what is smaller; of two equal ones the one that came or moved last lies on top; words lie over all of them. g.at(x, y).put(part) stands any other part there. rect.cut(4, { down }) gives the parts, .to(w, h). circle: .cut(8), later .cut(16) thinner; .open('top') lays that half of the rim flat, .open() both; .lay() pushes the halves into each other; .fold() makes it round again; .take(a, b): what lies on it sinks into its slices; .slices is how many are seen; its sides are also 'rim' and 'radius'.`,
  example: `const g = shapes(), c = g.circle(1, { as: 'area' }), sq = g.square(1, { corner: [0, 0], as: 'radius', label: 'r^2' });
show(g, c);
say\`A circle \${() => c.label('radius', 'r', { as: 'radius' })}with its radius, \${() => add(sq)}and a square on it.\`;
say\`Put it aside, \${() => { sq.move(1.8, -0.5); c.cut(8); }}and cut the circle into slices.\`;
say\`Open it, \${() => c.lay()}and push the halves into each other.\`;
say\`Cut thinner, \${() => c.cut(32)}and it is nearly a rectangle.\`;`,
  colours: { area: 'yellow', radius: 'red' },
  /** The verbs `minus` and `and` of a shape make one of these. */
  region,
  wordsLast: true,
  sizes: false,
  sizesWhy: 'it takes the room that is there; the sizes of its shapes are in units',
  args: (options) => options ?? {},
  props: {},
  options: {
    circle: COMMON_OPTIONS,
    square: COMMON_OPTIONS,
    rect: COMMON_OPTIONS,
    polygon: COMMON_OPTIONS,
    segment: LINE_OPTIONS,
    sector: COMMON_OPTIONS,
    tiles: COMMON_OPTIONS,
    write: [...WORDS_OPTIONS, 'size'],
  },
  settle(film) {
    for (const node of film.nodes) {
      if (node.def !== shapes.def || !node.homes.length) continue;
      waitForRoom(node, film.pen());
      node.drawOrder = null;
    }
  },
  size(pen) {
    const { w, h } = scaleFor(this, 1728, 888, pen);
    return { w, h, min: [w * 0.42, h * 0.42], max: [w, h], ratio: w / h };
  },
  arrange: () => [],
  /** The way from units to px at this frame, and which shape lies over which. */
  live(pen, s) {
    const { U: unit, centres } = scaleFor(this, s.w, s.h, pen);
    const [middleX, middleY] = centreAt(centres, s.t);
    s.X = (x) => s.w / 2 + x * unit - middleX;
    s.Y = (y) => s.h / 2 - y * unit - middleY;
    s.unit = unit;
    s.at = (x, y) => [s.X(x), s.Y(y)];
    if (clock.t !== Infinity)
      this.ever = layersThroughFilm(this).findLast((layer) => layer.t <= clock.t).all;
  },
  /**
   * g.at(2) is the second shape, g.at('area') the one with this
   * name or these words, g.at(0, -1) a place for any other part.
   */
  find(key, y) {
    if (Number.isFinite(key) && Number.isFinite(y)) {
      const isThere = ({ def, tracks }) =>
        def === place.def && tracks.x.target() === key && tracks.y.target() === y;
      const had = this.kids.find(isThere);
      if (had) return had;
      const node = place(key, y);
      node.maker = this;
      this.setKids([...this.kids, node]);
      return node;
    }
    if (typeof key === 'number') return shapesOn(this)[key - 1];
    return shapesOn(this).find(
      (shape) =>
        shape.tracks.name.target() === key || shape.kids.some((words) => words.text === key),
    );
  },
  keys() {
    return shapesOn(this).map((shape, i) => shape.tracks.name.target() ?? i + 1);
  },
  verbs: {
    ...makingVerbs,
    ...layerVerbs,
    ...scaleVerbs,
  },
});
