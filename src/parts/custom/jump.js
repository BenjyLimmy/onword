// A drawing that goes over into another state without moving there: what changes fades away, and comes in as it is then.
import { inspect } from '../../draw/index.js';
import { problem, readBy, seenAt } from '../../part/index.js';
import { quote } from '../../problems.js';
import { clamp, clock, smooth } from '../../time/index.js';

export const JUMP_S = 0.9;
/** The old fades in the first part of the time, the new comes in the last; between them the values change, and nobody sees it. */
const FADE_SHARE = 0.44;

/** The way of a value in a jump: it is there in the middle. */
export const atHalf = (u) => (u < 0.5 ? 0 : 1);

/** How much is seen of what changes, `u` of the time after the beginning. */
const shareSeen = (u) =>
  smooth(clamp((u < 0.5 ? FADE_SHARE - u : u - 1 + FADE_SHARE) / FADE_SHARE));

/** The jump in which a drawing is now: { t, d, names }, or nothing. */
export const jumpNow = ({ jumps }) =>
  jumps?.findLast(({ t, d }) => clock.t >= t && clock.t < t + d);

/** From where a jump goes: 'start', all that is not named is as in the beginning, or 'here', as it is now. */
export function knownStart(from, { title }) {
  if (from === undefined || from === 'start' || from === 'here') return from;
  problem(
    `${title} cannot jump from ${quote(from)}`,
    "write { from: 'start' }: what is not named is as it was at first; or { from: 'here' }: it stays as it is",
  );
  return undefined;
}

/** The states that this drawing had first. */
export const firstOf = ({ tracks, def }) =>
  Object.fromEntries(def.states.map((name) => [name, tracks[name].first]));

/** What a jump left as it was, though the drawing did not begin so: { name, first, now }[]. Told by check when nobody said from where. */
export const keptBy = ({ tracks, def }, { t, names }) =>
  def.states
    .filter((name) => !names.includes(name))
    .map((name) => ({ name, first: tracks[name].target(-Infinity), now: tracks[name].target(t) }))
    .filter(({ first, now }) => JSON.stringify(first) !== JSON.stringify(now));

/** The words and whole numbers of a drawing that turn over now, { t, d, names } for those of one time. What a jump changes fades with that. */
export function turnsNow({ tracks, kinds, def }, jump) {
  const turns = [];
  for (const name of def.states) {
    if (kinds[name] !== 'step' || jump?.names.includes(name)) continue;
    const key = tracks[name].keys.findLast(({ t }) => t <= clock.t);
    if (!key || clock.t >= key.t + key.d) continue;
    const together = turns.find(({ t, d }) => t === key.t && d === key.d);
    if (together) together.names.push(name);
    else turns.push({ t: key.t, d: key.d, names: [name] });
  }
  return turns;
}

/** A real part that stands at a named place does not fade with the drawing: where the place would be another one at once, the author is told. */
export function tellMovedParts(node, next) {
  const { now } = node;
  for (const { def, place, kids } of node.kids) {
    const at = def.isSeat && kids.length ? place.now.where.at : null;
    if (typeof at !== 'function') continue;
    const [here, there] = [now, { ...now, ...next }].map((s) => JSON.stringify(at(s)));
    if (here === there) continue;
    problem(
      `what stands at ${quote(place.now.label)} of ${node.title} would be somewhere else at once`,
      'draw it with pen.part() in the drawing, then it fades with the rest; or let a number say where the place is, and go there with .to()',
    );
  }
}

/** How much is seen, at this very moment, of what differs on the two sides of a jump or a turn; and `drawOther(draw)`: what is drawn with the state on the other side. */
export function bothSides(node, { t, d, names, values = [] }, s) {
  const isBefore = clock.t < t + d / 2;
  const there = isBefore ? t + d : t;
  const drawOther = (draw) =>
    seenAt(values, there, () => {
      const follow = [...values].length
        ? node.def.states.filter((name) => node.tracks[name].live && !names.includes(name))
        : [];
      const other = [
        ...follow.map((name) => [name, node.tracks[name].at(clock.t)]),
        ...names.map((name) => [name, node.tracks[name].at(there)]),
      ];
      draw({ ...s, ...Object.fromEntries(other) });
    });
  return { drawOther, share: shareSeen((clock.t - t) / d) };
}

/** The values that the states of a drawing follow, also inside of functions. */
export const followedBy = ({ tracks, def }) =>
  readBy(() => {
    for (const name of def.states) if (tracks[name].live) tracks[name].target()?.();
  });

const HEAD_LENGTH = { g: 10, k: 6 }; // of a group and a window: all but what follows from the content
const CONTENT = { g: 11, k: 6 };
const contentOf = (op) => op[CONTENT[op[0]]];
const headOf = (op) => HEAD_LENGTH[op[0]] && JSON.stringify(op.slice(0, HEAD_LENGTH[op[0]]));

const EDGE_PX = 40; // a line is wider than its path
function boxOf(ops) {
  const items = inspect(ops);
  return [
    Math.min(...items.map(({ x0 }) => x0)) - EDGE_PX,
    Math.min(...items.map(({ y0 }) => y0)) - EDGE_PX,
    Math.max(...items.map(({ x1 }) => x1)) + EDGE_PX,
    Math.max(...items.map(({ y1 }) => y1)) + EDGE_PX,
  ].map(Math.round);
}

const isFading = new WeakSet();
/** Several shapes that fade as one, so that nothing shines through that one of them covers. */
function faded(ops, share) {
  const group = ['g', 0, 0, 1, 0, 0, 0, share, -1, 0, boxOf(ops), ops];
  isFading.add(group);
  return group;
}

/** What stands in the first list and not in the second one. */
function onlyIn(list, other) {
  const left = Map.groupBy(other, (op) => JSON.stringify(op));
  return new Set(list.filter((op) => !isFading.has(op) && !left.get(JSON.stringify(op))?.pop()));
}

/** For each group that differs in a part of it only: the one that stands in the same place in the other list. */
function pairsOf(gone, come) {
  const others = Map.groupBy([...come].filter(headOf), headOf);
  const pairs = new Map();
  for (const op of gone) {
    const other = headOf(op) && others.get(headOf(op))?.shift();
    if (other && haveInCommon(contentOf(op), contentOf(other))) pairs.set(op, other);
  }
  return pairs;
}

function haveInCommon(list, other) {
  const gone = onlyIn(list, other);
  return gone.size < list.length || pairsOf(gone, onlyIn(other, list)).size > 0;
}

const isShape = ({ kind, fill }) => fill && kind !== 'text' && kind !== 'icon';
const isIn = (item, { x0, y0, x1, y1 }) => {
  const [x, y] = [(item.x0 + item.x1) / 2, (item.y0 + item.y1) / 2];
  return x > x0 && x < x1 && y > y0 && y < y1;
};

/** Whether these are words on one of the shapes: they would stand on nothing without it. */
function areWordsOn(shapes, op) {
  if (!shapes.length) return false;
  const items = inspect([op]);
  return items.every((item) => item.kind === 'text' && shapes.some((shape) => isIn(item, shape)));
}

/**
 * A display list in which everything fades that is not in the other one too, with the words that
 * stand on it. What both have stays as it is, also within a group that stands in the same place, and
 * what fades already in another time.
 */
export function fadeWhatDiffers(list, other, share) {
  const gone = onlyIn(list, other);
  const come = onlyIn(other, list);
  const pairs = pairsOf(gone, come);
  const paired = new Set([...pairs.keys(), ...pairs.values()]);
  const alone = [...gone, ...come].filter((op) => !paired.has(op));
  const shapes = inspect(alone).filter(isShape);
  const out = [];
  let differ = [];
  const flush = () => {
    if (differ.length && share > 0 && inspect(differ).length) out.push(faded(differ, share));
    differ = [];
  };
  for (const op of list) {
    const pair = pairs.get(op);
    if (!pair && (gone.has(op) || areWordsOn(shapes, op))) {
      differ.push(op);
      continue;
    }
    flush();
    const inner = pair && fadeWhatDiffers(contentOf(op), contentOf(pair), share);
    out.push(pair ? op.with(CONTENT[op[0]], inner) : op);
  }
  flush();
  return out;
}

/** Draws one thing while it goes over from one look to another: what both have stays, the rest fades. `p`: how far it is. */
export function bothInOne(pen, drawOld, drawNew, p) {
  const { list } = pen;
  const before = list.length;
  drawOld();
  const old = list.splice(before);
  drawNew();
  const fresh = list.splice(before);
  const [now, other] = p < 0.5 ? [old, fresh] : [fresh, old];
  list.push(...fadeWhatDiffers(now, other, shareSeen(p)));
}
