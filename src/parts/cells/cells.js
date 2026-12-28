// The part `cells`: many equal things that count as one.

import { isLive, isOptions, Node, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { followMembers } from '../shared/order.js';
import { ordered } from '../shared/ordered-verbs.js';
import { ARRIVAL_DELAY, spreadArrivals } from './arrivals.js';
import { blockOf, columnsOf } from './block.js';
import { drawBound, setBound } from './bounds.js';
import { BARE_BELOW_PX, cell } from './cell.js';
import { evenOut } from './even-out.js';
import { fillWith } from './fill-with.js';
import { areGroups, drawGroups, layoutOf, partAfter } from './groups.js';
import { edgeOf, NAMED_PX } from './size.js';
import { spotsOf } from './spots.js';

/**
 * Fewer cells than fit at this size fill the frame with
 * room to spare; more of them share out what there is.
 */
const LEAST_CELL_PX = 22;

export const cells = part('cells', {
  doc: `cells(n, { columns, icon, label, as }): n equal things (servers, requests, bytes) that count as one. { rows: 4 } in place of columns: counted down the columns, so that they fill from the left end; { count: 'workers' }: how many they are stands beside them.
.fill(k, { as, order: 'scatter', except: 47 }) fills the first k, one after the other while the words are said; k may be a value(): as it goes, places fill and empty again, but what was filled in another colour before keeps it until its turn comes, so .fill(30, { as: 'yours' }).fill(k, { as: 'rent' }) shows one amount in two parts. .empty() leaves empty places. .as() colours all of them, .at(7).as() one.
.at(7) or .at([2, 5]) from 2 to 5: .as() .fill() .empty() .out() .mark(). .to(5): there are five now; a crowd gathers round those that were there, as fast as a number() counts that is told the same. .keep([2, 5]): only these stay, and close up in the middle. .most(4, { as }): a wall after place 4, no more may be filled; .least(3, { as }): a line under the first three, so many must stay filled; .most(5) moves it, .most(null) takes it away. .part(12): the first 12 go apart from the others, each group with its number; { wall: true }: a wall comes between; .part(null): together again. .reset(): as at first.
Always square; cells that are seen together are equally large, and shrink and grow together. size: 's'|'m'|'l'|'xl' asks for one; check says when there is no room for it, and what takes it.`,
  example: `const page = cells(100, { columns: 10, label: 'one page, a hundred servers' });
show(page);
say\`Ninety-nine \${() => page.fill(100, { as: 'quick', order: 'scatter', except: 47 })}answers come back, one by one.\`;
say\`One of them \${() => page.at(47).as('slow').mark()}is late, and the page waits for it.\`;
say\`Load it again: \${() => page.reset()}everything starts over.\`;`,
  colours: { quick: 'blue', slow: 'red' },
  args: ['n'],
  ring: [4, 4],
  named: NAMED_PX,
  hidden: ['mostAt', 'mostOn', 'leastAt', 'leastOn', 'parted', 'apart', 'wall'],
  atStart: ['icon'],
  props: {
    n: ['fixed', 1],
    columns: 'fixed',
    rows: 'fixed',
    count: 'fixed',
    parted: 'fixed',
    apart: ['amount', 0],
    wall: ['amount', 0],
    icon: 'icon',
    size: ['fixed', 'auto'],
    mostAt: ['number', 0],
    mostOn: ['amount', 0],
    leastAt: ['number', 0],
    leastOn: ['amount', 0],
  },
  options: {
    fill: ['as', 'order', 'except'],
    empty: ['order'],
    most: ['as'],
    least: ['as'],
    part: ['wall'],
  },
  make() {
    this.setKids(Array.from({ length: this.now.n }, () => cell({ icon: this.now.icon })));
  },
  size(_pen, s) {
    const groups = areGroups(this, s) ? layoutOf(this, s, s.kids.length) : null;
    const columns = groups?.room ?? columnsOf(s);
    const rows = groups?.high ?? Math.ceil(Math.max(1, s.kids.length) / columns);
    const one = NAMED_PX[s.size] ?? edgeOf(this);
    const least = Math.min(LEAST_CELL_PX, one);
    return {
      w: columns * one,
      h: rows * one,
      min: [columns * least, rows * least],
      max: [columns * one, rows * one],
      ratio: columns / rows,
    };
  },
  arrange(_pen, s) {
    const { one, left, top } = blockOf(this, s, s.kids);
    const spots = spotsOf(this, s);
    return s.kids.map(({ node }) => {
      const [x, y] = spots.get(node);
      return { x: left + x * one, y: top + y * one, w: one, h: one };
    });
  },
  draw(pen, s) {
    drawBound(pen, this, s, 'most');
    drawBound(pen, this, s, 'least');
    if (areGroups(this, s)) drawGroups(pen, this, s, blockOf(this, s, s.kids));
  },
  /**
   * What there is of it now: its label comes along when some
   * of them leave, and is out of the way when new ones come.
   */
  body(_pen, s) {
    const { first, keys } = this.members;
    const hasGrown = keys.findLast((key) => key.t <= s.t)?.to.length > first.length;
    const lasts = hasGrown ? ARRIVAL_DELAY + 0.15 : undefined;
    return ['left', 'top', 'filled', 'high'].map((name) =>
      followMembers(this, s.t, (kids, since) => blockOf(this, s, kids, since)[name], lasts),
    );
  },
  find(key) {
    if (!Array.isArray(key)) return this.kids[key - 1];
    const [a, b] = key;
    return a >= 1 && a <= b && b <= this.kids.length ? this.kids.slice(a - 1, b) : null;
  },
  keys() {
    return this.kids.map((_, i) => i + 1);
  },
  settle(film, setClock) {
    const all = film.nodes.filter((node) => node.def === cells.def && node.homes.length);
    // those of one named size are equal too
    for (const size of new Set(all.map((node) => node.now.size))) {
      const alike = all.filter((node) => node.now.size === size);
      evenOut(film, setClock, alike);
    }
    // on a card or alone: one of them for the whole film,
    // as another look would seem to be another thing
    for (const node of all) node.bare = node.pieces.some((kid) => isEverSmallIn(node, kid));
  },
  verbs: {
    /** A colour for the whole is one for each of them, also where one had its own. */
    set(props) {
      if ('as' in props) for (const kid of this.kids) if (kid.now.as) kid.as(null);
      return Node.prototype.set.call(this, props);
    },
    keep: ordered.keep,
    /**
     * No more than n of its places may be filled: a wall stands
     * after them. Another number moves it, null takes it away.
     */
    most(n, options) {
      return setBound(this, 'most', n, options);
    },
    /** So many places must stay filled: a line lies under them. */
    least(n, options) {
      return setBound(this, 'least', n, options);
    },
    /** The first n go apart from the others, and a wall comes between; null brings all together. */
    part(n, options) {
      return partAfter(this, n, options);
    },
    fill(count = this.kids.length, { as, order, except = [] } = {}) {
      if (count?.isValue || isLive(count)) {
        return fillWith(this, count.isValue ? () => count.now : count, as);
      }
      if (typeof count !== 'number') {
        problem(
          `${this.title}.fill(${quote(count)}) needs a number`,
          `fill(${this.kids.length}, { as: 'a colour of the film' })`,
        );
        return this;
      }
      const left = new Set([except].flat().map((i) => this.at(i)));
      const filled = this.kids.slice(0, count).filter((kid) => !left.has(kid));
      if (as === undefined && filled.length && filled.every((kid) => kid.now.on === 1)) {
        problem(
          `${this.title}.fill(${count}) changes nothing: these places are full already`,
          `empty them before it is shown: ${this.def.name}(${this.kids.length}).empty(), or give a colour: fill(${count}, { as })`,
        );
      }
      return this.wave(filled, (kid) => kid.fill({ as }), { order });
    },
    empty(options = {}) {
      if (!isOptions(options)) {
        problem(
          `${this.title}.empty(${quote(options)}): it empties all of them`,
          `some of them: .at([1, ${this.kids.length}]).empty()`,
        );
        return this;
      }
      const { order } = options;
      return this.wave(this.kids, (kid) => kid.empty(), { order });
    },
    /** There are n of them from now on: the last ones come or go. */
    to(n) {
      if (!(n >= 0)) {
        problem(`${this.title}.to(${quote(n)}) needs a number`, 'write how many there are now');
        return this;
      }
      const few = this.kids;
      const more = Array.from({ length: Math.max(0, n - few.length) }, () => {
        const kid = cell({ icon: this.now.icon });
        kid.maker = this;
        return kid;
      });
      this.setKids([...few.slice(0, n), ...more]);
      if (more.length) spreadArrivals(this, more, few);
      return this;
    },
  },
});

/** Whether a cell is ever so small in there that an icon has no room for a card round it. */
const isEverSmallIn = (node, kid) =>
  kid.homes.some(
    (home) =>
      home.parent === node &&
      home.slot.keys.some(({ to }) => 0.834 * Math.min(to[2], to[3]) < BARE_BELOW_PX),
  );
