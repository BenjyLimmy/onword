// The part board: a drawing that is written as scenes. Each sentence gives the next picture as a small patch of the last one.

import { part, rig } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { begin, boardVerbs } from './board-verbs.js';
import { planBoard } from './plan.js';
import { refuseWhatIsWrong } from './refusals.js';
import { findIn, mean } from './scenes.js';

/** What lies over what. */
const LAYERS = ['way', 'plate', 'bar', 'cells', 'code', 'draw', 'words', 'card'];

export const board = part('board', {
  doc:
    "board({ gut: { at: [1, 1] }, 'gut -> blood': {} }): named things in one picture, and each sentence changes a few. .to({ name: { ... } }) is the next scene, a patch of the last: what it leaves out stands still, numbers glide, words and states change in place, a new name comes, null goes. " +
    "A thing is a plate: { at: [column, row], icon, runs: ['a line'], ran: 1 (lines that have run), holds: ['a row'], sub: 'small words', name }. Or { card: 'words', in: 'a plate or row', sub }, { words, size }: at the foot if it has no at, { bar: 0.4, name, sub }, { cells: 3, of: 8 }, { code: 'text' }, { draw(pen, v) { }, w, h, angle: 0 }: v.angle glides. 'a -> b': {} is an arrow between things, lines or rows, there while both are. " +
    "Each takes as, and state: 'no' (dead), 'off', 'ghost' (not sure yet), 'ok'; null takes a value back. at: [1, [2, 3]] is column 1, rows 2 to 3; or x, y in px of 1920 × 1080, its middle. Columns are laid out for all scenes at once, so nothing moves when something comes. " +
    "A card with another in goes there along the arrows. .to(patch, { move: { job: 'queue' } }): a new one starts there; { job: ['a', [900, 200]] }: past these names or points; { 'GET /': ['a', 'b'] }: words that pass and are gone. The rest of the patch changes when it has arrived. .jump({ ... }): the first scene again, with this patch, for another case. " +
    ".mark('a line'), focus(map.at('name')), zoom(map.at('name')) take the name of anything on it. It is the whole picture; another subject is a second board",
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
  args: ['things'],
  sizes: false,
  sizesWhy: 'it is the whole picture; leave size out',
  scene: { w: 1920, h: 1080 },
  holds: 'put it on the board: .to({ name: { at: [2, 1] } })',
  ownLabel: true,
  wordsLast: true,
  hidden: ['label', 'state', 'as'],
  objects: { to: 1, jump: 1 },
  options: { to: ['move', 'd'], jump: ['d'] },
  size: () => ({ w: 1920, h: 1080 }),
  arrange: () => [],
  make({ things = {} }) {
    this.scenes = [];
    this.things = new Map();
    this.passings = [];
    begin(this, things);
  },
  live() {
    this.plan = planOf(this, rig.film.pen());
  },
  settle(film) {
    for (const node of film.nodes)
      if (node.def === this && node.homes.length) {
        node.plan = planOf(node, film.pen(), true);
        refuseWhatIsWrong(node, film);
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
    isPassed(node) {
      return this.passings.some(
        ({ from, until, names }) => clock.t >= from && clock.t < until && names.has(node.key),
      );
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

/** What a name means for a mark, a focus or the camera: a thing with the cards that it holds, a row, a line or a way. */
function nodesOf(node, name) {
  const { scene, things } = node;
  if (scene[name] && things.has(name)) {
    const inside = Object.entries(scene)
      .filter(([, value]) => value.in !== undefined && mean(scene, value.in)?.key === name)
      .map(([key]) => things.get(key));
    return [things.get(name), ...inside].filter(Boolean);
  }
  const found = findIn(node, scene, name);
  if (!found) return [];
  return [things.get(found.key).places.get(found.row ?? found.line)].filter(Boolean);
}

/** The columns stay the same all through the film: they are worked out from all scenes that there are. */
function planOf(node, pen, isLast = false) {
  const { scenes, planned } = node;
  if (!isLast && planned?.film === rig.film && planned.count === scenes.length) return node.plan;
  const guests = (key) => {
    const one = node.guests?.get(key);
    return one?.naturalSize ?? one?.kids[0]?.naturalSize ?? { w: 300, h: 200 };
  };
  const plan = planBoard(pen, scenes, guests);
  for (const [i, { boxes }] of scenes.entries())
    for (const [key, at] of boxes) {
      const { boxes: all, cards } = plan.scenes[i];
      const one = cards.get(key);
      const box = all.get(key);
      if (one) at.splice(0, 3, one.x, one.y, one.isBeside ? 1 : 0);
      else if (box && at.isPoint) at.splice(0, 3, box.x + box.w / 2, box.y + box.h / 2, 0);
      else if (box) at.splice(0, 4, box.x, box.y, box.w, box.h);
    }
  node.planned = { film: rig.film, count: scenes.length };
  const sizeOf = ({ key }) => {
    const box = plan.scenes.map(({ boxes }) => boxes.get(key)).find(Boolean);
    return box ? box.w * box.h : 0;
  };
  const layerOf = ({ kind }) => LAYERS.indexOf(kind);
  node.ever = new Set(
    [...node.ever].sort((a, b) => layerOf(a) - layerOf(b) || sizeOf(b) - sizeOf(a)),
  );
  return plan;
}
