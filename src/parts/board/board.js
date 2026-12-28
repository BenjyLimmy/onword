// The part board: a drawing that is written as scenes. Each sentence gives the next picture as a small patch of the last one.

import { lastOptions, part, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { begin, boardVerbs, TO_TAKES } from './board-verbs.js';
import { joinFamily, planFamily } from './family.js';
import { onlyThese } from './only.js';
import { isLifted } from './passing.js';
import { refuseWhatIsWrong } from './refusals.js';
import { ringEach } from './rings.js';
import { findIn, mean } from './scenes.js';

export const board = part('board', {
  doc: `board({ gut: { at: [1, 1] }, 'gut -> blood': {} }): named things in one picture.
.to({ name: { ... } }) is the next scene: all else stands still, numbers glide, a new name comes, null goes.
.to(a, b): one after the other, b when all of a is over; { d: 4 } behind them: the seconds of all, { d: [0.4, 2] } of each.
.to(a).to(b): both at once. Where a sends a card, b begins on its arrival, together with what a changes then.
A card with another in goes there along the arrows, and the rest of its patch changes on arrival. .to(patch, { move: { job: 'queue' } }): a new one starts there; more ways of it below.
.jump({ ... }): the first scene again, with this patch; { from: 'here' }: the last one.
A thing is a plate: { at: [column, row], icon, runs: ['a line'], ran: 1, holds: ['a row'], tray: true, sub: 'small words', name }. Or { card: 'words', in: 'a plate or row', sub }, { words, size }: without at, at the foot, { bar: 0.4, name, sub }, { cells: 3, of: 8 }, { code: 'text' }, { draw(pen, v) { }, w, h, angle: 0 }: v.angle glides. Each may stand in a plate, with in. 'a -> b': {} is an arrow between things, lines or rows.
at: [1, [2, 3]] is column 1, rows 2 to 3; or px, its middle. Each takes as, a colour, and state: 'no' (dead), 'off', 'ghost' (unsure), 'ok'; null takes a value back.
.only(['queue', 'worker']): a board of these alone, large. board(things, { like: map }): its columns and letters. .mark(['a', 'a line']), zoom([map.at('a')]) take any names.`,
  example: `const body = board({
  gut: { at: [1, 1] }, blood: { at: [2, [1, 2]] }, muscle: { at: [3, [1, 2]], sub: 'doors shut' }, pancreas: { at: [1, 2] },
  'gut -> blood': {}, 'pancreas -> blood': {}, 'blood -> muscle': { state: 'no' },
  level: { bar: 0.3, name: 'sugar in the blood', as: 'sugar', at: [[1, 3], 3] },
  meal: { card: 'sugar', in: 'gut' },
});
show(body);
say\`Sugar goes \${() => body.to({ meal: { in: 'blood' }, level: { bar: 0.9 } })}into the blood.\`;
say\`The pancreas sends \${() => body.to({ key: { card: 'insulin', in: 'blood' } }, { move: { key: 'pancreas' } })}insulin,\`;
say\`which opens \${() => body.to({ key: { in: 'muscle' }, muscle: { sub: 'doors open' }, 'blood -> muscle': { state: null } })}the muscle.\`;
say\`Then the sugar \${() => body.to({ meal: { in: 'muscle' }, level: { bar: 0.35 } })}goes in, and the level falls.\`;
say\`Without a pancreas \${() => body.jump({ pancreas: { state: 'no' }, meal: { in: 'blood' }, level: { bar: 0.9 } })}it stays in the blood.\`;`,
  colours: { sugar: 'yellow', insulin: 'blue' },
  args: (things, ...rest) => ({ things, ...lastOptions(board.def, ['things'], rest) }),
  takes: ['things', 'like', 'letters'],
  sizes: false,
  sizesWhy: 'it is the whole picture; leave size out',
  scene: { w: 1920, h: 1080 },
  holds: 'put it on the board: .to({ name: { at: [2, 1] } })',
  ownLabel: true,
  wordsLast: true,
  hidden: ['label', 'state', 'as'],
  objects: { to: Infinity, jump: 1 },
  options: { to: TO_TAKES, jump: ['d', 'from', 'sound'], only: ['like', 'letters'] },
  size: () => ({ w: 1920, h: 1080 }),
  arrange: () => [],
  make({ things = {}, like, letters }) {
    this.scenes = [];
    this.things = new Map();
    this.passings = [];
    joinFamily(this, { like, letters });
    begin(this, things);
  },
  live() {
    planFamily(this.family, rig.film.pen());
  },
  settle(film) {
    const boards = film.nodes.filter((node) => node.def === this && node.homes.length);
    for (const family of new Set(boards.map((node) => node.family)))
      planFamily(family, film.pen(), true);
    for (const node of boards) {
      refuseWhatIsWrong(node, film);
      ringEach(node, film);
    }
  },
  get: {
    title() {
      const names = Object.keys(this.scenes[0]?.values ?? {}).slice(0, 2);
      return `the board with ${names.map((name) => JSON.stringify(name)).join(', ')}`;
    },
  },
  find(...keys) {
    const names = keys.flat();
    const inside = pieceIn(this, names);
    return inside ? [inside].flat() : names.flatMap((key) => nodesOf(this, key));
  },
  keys() {
    return Object.keys(this.scene);
  },
  inner: ['isPassed', 'pathOf', 'routeOf', 'thingNow'],
  verbs: {
    ...boardVerbs,
    /** Another board with only these things, as they are now, whole and large: for a picture of its own. */
    only(names, options = {}) {
      const few = board(onlyThese(this, [names].flat()), options);
      few.family.isClose = true;
      return few;
    },
    isPassed(node) {
      return isLifted(this, node);
    },
    pathOf(node, n) {
      const { scene, key } = node.trips[n] ?? {};
      return this.plan.scenes[scene]?.paths.get(key);
    },
    routeOf(node, n) {
      return this.plan.scenes[node.routes[n]]?.ways.get(node.key)?.points;
    },
    thingNow(name) {
      return this.members.target(clock.t).find(({ key }) => key === name);
    },
  },
});

/** ['update', 2]: a piece of the code, the cells or the drawing that stands there, if no thing on the board is called so. */
function pieceIn({ scene, things }, [name, key, ...more]) {
  const own = scene[name] && things.get(name)?.kids[0];
  if (key === undefined || more.length || !own?.def.find || scene[key]) return null;
  return own.at(key);
}

/**
 * What a name means for a mark, a focus or the camera: a thing with the cards that it holds, a row, a line or a way.
 * What has left is still known. A drawing that asks while it is drawn gets the thing alone that has the name then.
 */
function nodesOf(node, name) {
  const { scene, things } = node;
  const had = things.get(name);
  if (!clock.settled && had) return [node.thingNow(name) ?? had];
  if (scene[name] && had) {
    const inside = Object.entries(scene)
      .filter(([, value]) => value.in !== undefined && mean(scene, value.in)?.key === name)
      .map(([key]) => things.get(key));
    return [had, ...inside].filter(Boolean);
  }
  const found = mean(scene, name);
  if (found) return [things.get(found.key).places.get(found.row ?? found.line)].filter(Boolean);
  const gone = had ?? [...things.values()].find((one) => one.places?.has(name))?.places.get(name);
  if (gone) return [gone];
  findIn(node, scene, name);
  return [];
}
