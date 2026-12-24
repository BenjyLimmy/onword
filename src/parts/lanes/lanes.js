// The part lanes: several things over one and the same time.

import { part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { bar } from './bar.js';
import { kidAt, makeLane, widestHead, widthOf } from './lane.js';
import { drawTime, FOOT_PX } from './time-line.js';

const ROW_GAP_PX = 16;
/** Between the heads of the rows and their bars. */

export const lanes = part('lanes', {
  doc: `lanes([['web', [0, 10, 'runs', { as: 'running' }], [10, 20, 'waits']], [box('logs'), [4, 30, 'runs']]], { to: 60, unit: 's' }): what several things do over one time, a row for each: its name or a part, then its bars [from, to, 'word', { as, ends, ahead }].
now: 0 (or a value) gives it a present: one line through all rows, the bars grow up to it, .to(12) moves it. Without it they are whole.
ends: 'exit 0' is the word when the bar is over, ends: ['exit 1', 'failed'] also colours its last moment. ahead: true shows its whole length, pale, as soon as it begins: a wait that is known. A word without room in its bar stays away.
.set({ to: 300 }) zooms; .bar('web', 20, 30, 'runs', { as }) adds one; .at('web') is a row (.out(), .mark(), focus), .at('web').at(2) or .at('runs') a bar, .at('web').put(box('new')) gives it another thing.`,
  example: `const course = lanes([['init', [0, 14, 'runs', { as: 'good', ends: 'exit 0' }]], ['web', [14, 32, 'runs', { as: 'good', ends: ['exit 1', 'bad'] }], [32, 52, '20 s', { as: 'wanted', ahead: true }], [52, 90, 'runs', { as: 'good' }]]], { to: 40, unit: 's', now: 0 });
show(course);
say\`First \${() => course.to(14)}the init container does its work and ends.\`;
say\`Then web \${() => course.to(32)}runs, and fails.\`;
say\`It waits \${() => course.set({ to: 90 })}for \${() => course.to(52)}twenty seconds, \${() => course.to(80)}and runs again.\`;`,
  colours: { good: 'green', bad: 'red', wanted: 'yellow' },
  args: ['rows'],
  main: 'now',
  props: { from: ['number', 0], to: ['number', 10], now: 'count', unit: ['fixed', ''] },
  make({ rows, from = 0, to = 10 }) {
    if (!Array.isArray(rows) || !rows.length || !rows.every(Array.isArray)) {
      problem(
        `lanes() got ${quote(rows)}`,
        "give a list of rows: lanes([['web', [0, 10, 'runs']], ['logs', [4, 30, 'runs']]], { to: 60 })",
      );
      rows = [['?']];
    }
    if (typeof from === 'number' && typeof to === 'number' && !(to > from))
      problem(
        `lanes from ${quote(from)} to ${quote(to)}`,
        'give two numbers, the smaller one first',
      );
    this.setKids(rows.map(makeLane));
  },
  size(_pen, s) {
    const rows = s.kids.reduce((sum, kid) => sum + kid.h + ROW_GAP_PX, 0);
    return { w: widthOf(s.size), h: rows + FOOT_PX };
  },
  arrange(_pen, s) {
    let end = 0;
    return s.kids.map((kid) => {
      const y = end;
      end += kid.h + ROW_GAP_PX;
      return { x: 0, y, w: s.w };
    });
  },
  draw(pen, s) {
    drawTime(pen, s, widestHead(this, pen));
  },
  reads() {
    return 2;
  },
  find(key) {
    return kidAt(this.kids, key);
  },
  keys() {
    return this.kids.map((k) => k.text);
  },
  options: { bar: ['as', 'ends', 'ahead', 'state'] },
  verbs: {
    bar(row, from, to, text, options = {}) {
      return this.at(row).kid(bar(from, to, text, options));
    },
  },
});
