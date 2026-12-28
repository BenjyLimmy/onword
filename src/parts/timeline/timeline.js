// The part timeline: rows on one axis, crossed by a line at one moment, and what came of each row at its end.

import { lastOptions, part, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { placeOf } from '../ruler/places.js';
import { findIn } from './find.js';
import { planOf, SCREEN } from './plan.js';
import { begin, timelineVerbs } from './timeline-verbs.js';

const AXIS = ['from', 'to', 'unit', 'ticks', 'now'];

export const timeline = part('timeline', {
  doc: `timeline({ eggs: [0, 8, 'boil'], late: { line: 6 } }, { from, to, unit, ticks, now }): rows on one axis, and a line that crosses them at one moment. The whole picture. from: '19:00' is a time of day; ticks: [0, 40] or { 14: '14 days' } or false.
A row: [2, 6, 'words', { as, ahead, pieces }], a list of such bars, ['copy', 'delete'] for steps of equal width, or { bars, name: 'two\\nlines', now, end }. ahead: true shows a bar pale before its time, pieces: 8 cuts it; one that goes on after the axis fades there. brace: [0, 3, 'lent for 3 min'] stands over a stretch of the row, signs: [0, 1, 2] under its bars, each when its moment has come. end: { lost: ['one tray', 'gone'] } stands behind the row with its title over it; '' is an empty place.
A line: { line: 6, name, as, state: 'no', rows: ['eggs'] }. again: true (or a word): what is under way there is lost, turns red and begins again, and what follows is later. over: true: the row ends there. until: [9, '3 min']: what is done by then loses nothing.
{ words: 'Which one?' }: at the foot.
.to({ ... }) is a patch of the last scene: what is new comes, null goes. With now: 0 the time runs: .to({ now: 6 }) for all rows, { eggs: { now: 8 } } for one; new lines and ends of the patch come when it is there. .jump({ ... }): the first scene again with this patch; { from: 'here' }: the last one; .reset().
.at('eggs'), .at(['eggs', 2]), .at(['eggs', 'late']) for mark, zoom and focus, which leaves the other rows pale.`,
  example: `const kitchen = timeline({
  roast: [0, 60, { ahead: true }],
  buns: [0, 60, { pieces: 6 }],
}, { to: 80, unit: 'min', ticks: [0, 30, 60], now: 0 });
show(kitchen);
say\`A roast needs an hour, and a tray of buns ten minutes.\`;
say\`At minute \${() => kitchen.to({ now: 45, cut: { line: 45, name: 'no power', state: 'no' } })}forty-five the power fails.\`;
say\`What is \${() => kitchen.to({ cut: { again: 'again' } })}in the oven is spoilt, \${() => kitchen.to({ now: 80 })}and begins again.\`;
say\`The roast \${() => kitchen.to({ roast: { end: { lost: ['45 min', 'gone'] } } })}lost all its time,\`;
say\`and the buns \${() => kitchen.to({ buns: { end: { lost: '5 min' } } })}one tray.\`;`,
  colours: { gone: 'red' },
  args: (things, ...rest) => ({ things, ...lastOptions(timeline.def, ['things'], rest) }),
  takes: ['things', ...AXIS],
  sizes: false,
  sizesWhy: 'it is the whole picture; leave size out',
  scene: SCREEN,
  holds: "write it on the timeline: .to({ name: [2, 6, 'words'] })",
  ownLabel: true,
  hidden: ['label', 'state', 'as'],
  objects: { to: 1, jump: 1 },
  options: { to: ['d', 'sound'], jump: ['from'] },
  size: () => SCREEN,
  arrange: () => [],
  make({ things = {}, ...options }) {
    this.axis = Object.fromEntries(AXIS.map((name) => [name, options[name]]));
    this.begins = placeOf(options.now);
    this.scenes = [];
    this.things = new Map();
    begin(this, things);
  },
  live() {
    plan(this);
  },
  settle(film) {
    for (const node of film.nodes) if (node.def === this && node.homes.length) plan(node);
  },
  get: {
    title() {
      const names = Object.keys(this.scenes[0]?.values ?? {}).slice(0, 2);
      return `the timeline with ${names.map(quote).join(', ')}`;
    },
  },
  find(...keys) {
    return findIn(this, keys.length > 1 ? keys : keys[0]);
  },
  keys() {
    return Object.keys(this.scenes.at(-1).values);
  },
  verbs: timelineVerbs,
});

/** Made anew when a scene has come. */
function plan(node) {
  const { film } = rig;
  const { made } = node;
  if (made?.film === film && made.count === node.scenes.length) return made.plan;
  const next = planOf(film.pen(), node.scenes, node.axis);
  node.made = { film, count: node.scenes.length, plan: next };
  node.plan = next;
  return next;
}
