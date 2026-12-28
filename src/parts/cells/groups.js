// Cells that part into two groups, with how many each is at its left side: how wide all that is, in cells.

import { clamp, LAST, mix, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { columnsFor } from './size.js';

/** Between two groups, where a wall has its place. */
const GAP = 1.3;
/** Between a number and its cells. */
const ASIDE = 0.45;
/** Letters of the number, as a share of the height of all rows, and of the word under it, as a share of the number. */
const NUMBER = { share: 0.44, least: 0.9, most: 2.2, word: 0.44 };
const STYLE = { weight: 800 };
const WORD_STYLE = { weight: 700 };
/** A wall goes so far over its cells at both ends. */
const WALL = { over: 0.35, width: 0.16 };

/** For so many cells: how many columns, and the column and row of the n-th, from 0. */
const lieOf = ({ rows, columns }, count) => {
  const wide = rows ? Math.ceil(count / rows) : (columns ?? columnsFor(Math.max(1, count)));
  const high = rows ?? Math.ceil(Math.max(1, count) / wide);
  return {
    wide: Math.max(1, wide),
    high,
    spot: (n) => (rows ? [Math.floor(n / rows), n % rows] : [n % wide, Math.floor(n / wide)]),
  };
};

const letters = (high) => clamp(high * NUMBER.share, NUMBER.least, NUMBER.most);

/** How wide the number of a group is with its word and the room behind it. */
function besideOf(pen, { count }, n, high) {
  if (count === undefined) return 0;
  const size = letters(high);
  const wide = (text, style, by) => (pen.measure(text, { ...style, size: 100 }) / 100) * by;
  return (
    Math.max(wide(String(n), STYLE, size), wide(String(count), WORD_STYLE, size * NUMBER.word)) +
    ASIDE
  );
}

/** The groups when it parts after `parted`, or all as one: [{ from, count, x, beside, lie }], from their left end, and how wide they are together. */
function groupsOf(pen, s, count, parted) {
  const whole = lieOf(s, count);
  // each group is as high as all were, so that nobody has to change its row
  const share = (n) => (s.rows ? s : { columns: Math.max(1, Math.ceil(n / whole.high)) });
  const parts = parted ? [parted, count - parted] : [count];
  let [x, from] = [0, 0];
  const groups = parts.map((n, i) => {
    const lie = parted ? lieOf(share(n), n) : whole;
    const beside = besideOf(pen, s, n, whole.high);
    if (i) x += GAP;
    const group = { from, count: n, x: x + beside, beside, lie };
    x += beside + lie.wide;
    from += n;
    return group;
  });
  return { groups, wide: x, high: whole.high };
}

/** Whether these are laid out in groups: they are counted down the columns, say how many they are, or part at some time. */
export const areGroups = ({ tracks }, { rows, count }) =>
  rows !== undefined || count !== undefined || tracks.parted.values().some((n) => n > 0);

/** Everything that is ever there has its room from the start, so that a cell keeps its size and nothing beside it makes way. */
export function layoutOf(node, s, count) {
  const pen = rig.film.pen();
  const ever = node.tracks.parted.values().filter((n) => n > 0 && n < count);
  const parted = s.parted > 0 && s.parted < count ? s.parted : 0;
  const now = groupsOf(pen, s, count, parted);
  const wide = Math.max(now.wide, ...[0, ...ever].map((n) => groupsOf(pen, s, count, n).wide));
  return { ...now, room: wide, left: (wide - now.wide) / 2 };
}

/** The number of each group at its left, and the wall. */
export function drawGroups(pen, node, s, { one, left, top }) {
  const count = s.kids.length;
  const shows = (parted, alpha) => {
    if (!(alpha > 0) || s.count === undefined) return;
    const { groups, left: aside } = layoutOf(node, { ...s, parted }, count);
    for (const group of groups) {
      const size = letters(group.lie.high) * one;
      const x = left + (aside + group.x - ASIDE) * one;
      const y = top + (group.lie.high * one) / 2;
      const word = size * NUMBER.word;
      const look = { align: 'right', alpha };
      pen.text(String(group.count), x, y - word * 0.55, { ...STYLE, ...look, size });
      pen.text(String(s.count), x, y + size * 0.55, { ...WORD_STYLE, ...look, size: word });
    }
  };
  const had = node.partedLast ?? 0;
  shows(0, clamp(1 - 3 * s.apart));
  shows(had, clamp(3 * s.apart - 2));
  if (!(s.wall > 0) || !had) return;
  const { groups, left: aside, high } = layoutOf(node, { ...s, parted: had }, count);
  const x = left + (aside + groups[0].x + groups[0].lie.wide + GAP / 2) * one;
  const [from, to] = [top - WALL.over * one, top + (high + WALL.over) * one];
  const width = clamp(one * WALL.width, 8, 16);
  pen.line(x, from, x, mix(from, to, s.wall), { stroke: 'ink', width, cap: 'flat' });
}

/** The first n go apart from the others, a wall comes between; null brings all together. */
export function partAfter(cells, n, { wall } = {}) {
  const { tracks, kids, title } = cells;
  const had = tracks.parted.target() ?? null;
  if (n === null) {
    if (had === null) return cells;
    cells.change('wall', 0, { d: LAST.state });
    cells.change('apart', 0, { d: LAST.move });
    cells.change('parted', null);
    return cells;
  }
  if (!(Number.isInteger(n) && n >= 1 && n < kids.length)) {
    problem(
      `${title}.part(${quote(n)}): it has ${kids.length}, and both groups need some`,
      `give how many go apart: .part(${Math.max(1, Math.floor(kids.length / 4))}); .part(null) brings them together`,
    );
    return cells;
  }
  if (tracks.mostOn.target() || tracks.leastOn.target()) {
    problem(
      `${title}.part(${n}) while it has a bound, which goes round all of its places`,
      'take that away first: .most(null), .least(null)',
    );
    return cells;
  }
  cells.partedLast = n;
  if (had !== n) {
    cells.change('parted', n);
    cells.change('apart', 1, { d: LAST.move });
  }
  // the wall comes when they are apart
  if (wall !== undefined) {
    const { film } = rig;
    const key = tracks.apart.keys.at(-1);
    const t = Math.max(film?.t ?? 0, key ? key.t + key.d : 0);
    const { wall: up } = tracks;
    if (Number(!!wall) !== up.target()) cells.change('wall', wall ? 1 : 0, { t, d: LAST.state });
  }
  return cells;
}
