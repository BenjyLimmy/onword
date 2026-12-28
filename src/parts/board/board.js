// The part board: a drawing that is written as scenes. Each sentence gives the next picture as a small patch of the last one.

import { lastOptions, part, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { begin, boardVerbs } from './board-verbs.js';
import { joinFamily, planFamily } from './family.js';
import { onlyThese } from './only.js';
import { isLifted } from './passing.js';
import { refuseWhatIsWrong } from './refusals.js';
import { ringEach } from './rings.js';
import { findIn, mean } from './scenes.js';

export const board = part('board', {
  doc:
    "board({ gut: { at: [1, 1] }, 'gut -> blood': {} }): named things in one picture, and each sentence changes a few. .to({ name: { ... } }) is the next scene, a patch of the last: what it leaves out stands still, numbers glide, words and states change in place, a new name comes, null goes. " +
    "A thing is a plate: { at: [column, row], icon, runs: ['a line'], ran: 1 (lines that have run), holds: ['a row'], sub: 'small words', name }. Or { card: 'words', in: 'a plate or row', sub }, { words, size }: at the foot if it has no at, { bar: 0.4, name, sub }, { cells: 3, of: 8 }, { code: 'text' }, { draw(pen, v) { }, w, h, angle: 0 }: v.angle glides. Each of these may stand in a plate: { cells: 8, in: 'folder' }; a drawing gets all the room below the name there, v.w and v.h, and grows with the letters. 'a -> b': {} is an arrow between things, lines or rows, there while both are. " +
    "Each takes as, and state: 'no' (dead), 'off', 'ghost' (not sure yet), 'ok'; null takes a value back. at: [1, [2, 3]] is column 1, rows 2 to 3; or x, y in px of 1920 × 1080, its middle. Columns are laid out for all scenes at once, so nothing moves when something comes. " +
    "A card with another in goes there along the arrows. .to(patch, { move: { job: 'queue' } }): a new one starts there; { job: ['a', [900, 200]] }: past these names or points; { 'GET /': ['a', 'b'] }: words that pass and are gone. The rest of the patch changes when it has arrived; { sound: 'arrive' } is heard then. .jump({ ... }): the first scene again, with this patch, for another case; { from: 'here' }: the last one. " +
    ".only(['queue', 'worker']): another board with only these, all that is in them and the arrows between them, as they are now, whole and large: show(map.only([...])) for a sentence about two to four things. What changes there is written for map too, before it is shown again. board(things, { like: map }) has the columns and letters of map, { letters: 1.2 } letters of that size; with 1 a name has 48 px. " +
    ".mark('a line'), focus(map.at('name')), zoom([map.at('a'), map.at('b')]) take the name of anything on it, .mark(['a', 'c']) several. It is the whole picture; another subject is a second board",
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
  objects: { to: 1, jump: 1 },
  options: { to: ['move', 'd', 'sound'], jump: ['d', 'from'], only: ['like', 'letters'] },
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
    return keys.flat().flatMap((key) => nodesOf(this, key));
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
