// The two bounds of cells: a wall after the last place that
// may be filled, a line under those that must stay filled.
import { clamp, LAST, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { blockOf } from './block.js';

/** Sets, moves or takes away one of the two, 'most' or 'least'. */
export function setBound(cells, name, n, { as } = {}) {
  if (n === null) {
    cells.change(`${name}On`, 0, { d: LAST.state });
    return cells;
  }
  if (cells.now.rows !== undefined || cells.tracks.parted.target()) {
    problem(
      `${cells.title}.${name}(${quote(n)}): a bound goes along rows, and these stand in columns or in two groups`,
      'give columns in place of rows; or a wall between two groups: .part(4, { wall: true })',
    );
    return cells;
  }
  if (!(n >= 1 && n <= cells.kids.length && Number.isInteger(n))) {
    problem(
      `${cells.title}.${name}(${quote(n)}): there is no place ${quote(n)}, it has ${cells.kids.length}`,
      'give the number of a place, or make more places: cells(6).empty().fill(3) has three that are empty',
    );
    return cells;
  }
  if (as !== undefined) {
    cells.boundHues ??= {};
    cells.boundHues[name] = rig.film ? rig.film.hue(as) : as;
  }
  cells.change(`${name}At`, n, cells.tracks[`${name}On`].target() ? {} : { d: 0 });
  cells.change(`${name}On`, 1, { d: LAST.state });
  return cells;
}

/** Between the cells of one row the two look different: one stands, the other lies. */
function pathInRow(name, { one, left, top }, n, out) {
  const x = left + n * one;
  if (name === 'most') {
    return [
      [x, top],
      [x, top + one],
    ];
  }
  const y = top + one + out;
  const inset = one * 0.08;
  return [
    [left + inset, y],
    [x - inset, y],
  ];
}

/** In several rows both go round the end of the last one. */
function pathInRows({ columns, one, left, top, wide }, n) {
  const row = Math.floor((n - 1e-6) / columns);
  const end = left + (n - row * columns) * one;
  const y = top + (row + 1) * one;
  const right = left + wide;
  const path = [
    [end, y],
    [left, y],
  ];
  if (end >= right - 1) return path;
  path.unshift([end, y - one]);
  if (row) path.unshift([right, y - one]);
  return path;
}

export function drawBound(pen, cells, s, name) {
  const share = s[`${name}On`];
  if (share <= 0.004) return;
  const n = s[`${name}At`];
  const block = blockOf(cells, s, s.kids);
  const width = clamp(block.one * 0.11, 5, 12);
  const isOneRow = Math.ceil(s.kids.length / block.columns) < 2;
  const path = isOneRow ? pathInRow(name, block, n, width / 2 + 2) : pathInRows(block, n);
  const hue = cells.boundHues?.[name];
  pen.poly(path, { stroke: hue ? `${hue}.line` : 'ink', width, upTo: share });
}
