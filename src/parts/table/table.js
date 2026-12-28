// The part table: rows of words under headers.

import { part } from '../../part/index.js';
import { fromWords } from '../list/item.js';
import { list } from '../list/list.js';
import { ADD_OPTIONS, compare, inOrder } from '../shared/order.js';
import { ordered } from '../shared/ordered-verbs.js';
import { roundThing } from '../shared/rings.js';
import { columnAt, measureColumns, noColumn } from './columns.js';
import { drawTable, followTable } from './drawing.js';
import { DEPTH_PX, heightOfHead, rowHeight, rowsHeight } from './heights.js';
import { headerRow, isGap, isSame, toRows } from './rows.js';

export const table = part('table', {
  doc: `table([headers], [[row], ...], { label, as }): rows of words and numbers; '...' as a row stands for rows left out. '\\n' in a word begins a second line in its cell.
.at(4) a row, .at('city') a column, .at([4, 'city']) or .at('ivy') a word: each takes .as() .mark() .to(), and link, focus.
.push([row], { as }) .insert(i, [row], { as }) .pop() .shift() .swap(i, j). .keep([2, 4]): only these rows stay. .walk(1, 9, (n) => ...): the mark goes from row to row until the next cue.
.to([[row], ...]) and .sort('name'): rows are known by their first word and glide to their new place.
.copy('name', 'row', { label, as }): a list of 'ivy → 4', not shown yet; when it is shown the words come out of the table.`,
  example: `const users = table(['row', 'name', 'city'], [[1, 'mia', 'Oslo'], [2, 'cho', 'Lima'], [3, 'ivy', 'Cairo']], { label: 'users' });
show(users);
say\`To find Ivy it reads \${() => users.walk(1, 3)}every row, one after the other.\`;
say\`This one \${() => users.at(3).as('wanted')}is hers.\`;
const index = users.copy('name', 'row', { label: 'index' });
say\`So keep \${() => show(row(index, users))}a copy of every name with its row number, and \${() => index.sort()}sort it by name.\`;
say\`Hal signs up: \${() => users.push([4, 'hal', 'Accra'])}one more row, \${() => index.insert(2, 'hal → 4')}and one more line in the copy.\`;`,
  colours: { wanted: ['yellow', 'ivy'] },
  args: ['headers', 'rows'],
  framed: true,
  look: 'rimmed',
  sizes: false,
  sizesWhy: 'its words have one size, and it takes the room they need; leave size out',
  options: ADD_OPTIONS,
  objects: { copy: Infinity }, // the options of a list, which asks for them itself
  inner: ['setKids'],
  get: {
    ring() {
      return roundThing(this);
    },
  },
  make({ headers = [], rows = [] }) {
    this.headers = headers.map(String);
    this.setKids([headerRow(this), ...rows.flatMap((x) => toRows(this, x))]);
  },
  size(pen, s) {
    const { w } = measureColumns(this, pen);
    return { w, h: rowsHeight(s.kids.map((k) => k.node)) + DEPTH_PX };
  },
  arrange(_pen, s) {
    const t = s.t || 0;
    const since = this.members.keys.findLast((k) => k.t <= t + 1e-6)?.t ?? -Infinity;
    const rows = s.kids.map((k) => k.node);
    let end = heightOfHead(this, s.h, rows, since);
    return rows.map((row) => {
      const y = end;
      const h = rowHeight(row);
      end += h;
      return { x: row.tracks.aside.target(t) * 48, y, w: s.w, h };
    });
  },
  live(_pen, s) {
    followTable(this, s);
  },
  body: (_pen, s) => [0, s.over, s.w, s.high],
  draw: drawTable,
  reads() {
    return Math.min(10, this.kids.length + this.headers.length);
  },
  wrap(x) {
    return toRows(this, x);
  },
  same: [
    (r, v) => (isGap(v) ? r.gap : !r.gap && r.kids.every((w, c) => w.text === String(v[c]))),
    (r, v) => !isGap(v) && !r.gap && r.kids[0]?.text === String(v[0]),
  ],
  becomes(r, v) {
    if (r.gap || isGap(v)) return;
    r.kids.forEach((w, c) => {
      if (w.text !== String(v[c])) w.to(v[c]);
    });
  },
  key: (r) => r.kids[0]?.tracks.text.target(),
  find(key, column) {
    if (Array.isArray(key)) [key, column] = key;
    if (column === undefined) return findOne(this, key);
    const rows = inOrder(this);
    const hasWord = (r) => r.kids.some((w) => isSame(w.text, key));
    const r = typeof key === 'number' ? rows[key - 1] : rows.find(hasWord);
    return r?.kids[columnAt(this, column)];
  },
  keys() {
    return [...this.headers, ...inOrder(this).flatMap((r) => r.kids.map((w) => w.text))];
  },
  verbs: {
    ...ordered,
    /** By one column, numbers by size; or by(a, b) on its values. */
    sort(column = 1, by) {
      const c = columnAt(this, column);
      if (!this.headers[c]) {
        noColumn(this, column);
        return this;
      }
      const value = (r) => r.kids[c]?.tracks.text.target();
      const order = by ?? compare;
      const rows = inOrder(this);
      rows.sort((a, b) => (a.gap || b.gap ? 0 : order(value(a), value(b))));
      return this.setKids([headerOf(this), ...rows]);
    },
    copy(...names) {
      const { join, ...options } = typeof names.at(-1) === 'object' ? names.pop() : {};
      const columns = (names.length ? names : this.headers).map((name) => columnAt(this, name));
      const wrong = columns.findIndex((c) => !this.headers[c]);
      if (wrong >= 0) {
        noColumn(this, names[wrong]);
        return list([], options);
      }
      const rows = inOrder(this).filter((r) => !r.gap);
      const wordsOf = (r) => columns.map((c) => r.kids[c]);
      return list(
        rows.map((r) => fromWords(wordsOf(r), join)),
        options,
      );
    },
  },
});

const headerOf = (table) => table.kids.find((r) => r.head);

/** A row by its number, the words of a column by its header, the rows left out by '...', or the first word that says this. */
function findOne(table, key) {
  const rows = inOrder(table);
  if (typeof key === 'number') return rows[key - 1];
  const c = columnAt(table, key);
  if (c >= 0) return [headerOf(table), ...rows.filter((r) => !r.gap)].map((r) => r.kids[c]);
  if (key === '...') return rows.find((r) => r.gap);
  return rows.flatMap((r) => r.kids).find((w) => isSame(w.text, key));
}
