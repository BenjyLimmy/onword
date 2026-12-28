// How large a picture is drawn, and that neighbours have one scale.
import { current, secondsShown } from './current.js';
import { roomForDetours, roomForHindered } from './lines.js';
import { LARGER, LEAST, STAGE_HIGH, STEPS } from './measures.js';
import { natural } from './natural.js';
import { layoutsIn, leavingTimes } from './phases.js';

const SLACK = 1.01; // nobody sees a margin that is one hundredth of the frame smaller

/** A picture up to so many times larger than the one beside it is not worth a change of size. */
export const NEARLY = 1.26;

const wished = (size) => [size.w, size.h];
const least = (size) => size.min;

/** How wide and high a picture may be for the lines that go round it. */
function roomBesideLines(k, more) {
  if (k <= 0.9) return [Infinity, Infinity];
  return more > 1 ? roomForDetours(k) : roomForHindered(k);
}

/** Whether all states of a picture fit at this scale; `room`: "wish" or "least". */
function fitsAt(sizes, k, room, more = 1) {
  const [x, y] = roomBesideLines(k, more);
  return sizes.every((size) => {
    const [w, h] = room(size);
    return (
      w * k <= Math.min(current.frame.w * more + 0.5, x) &&
      h * k <= Math.min(current.frame.h * more + 0.5, y)
    );
  });
}

function scaleFor(sizes) {
  const largestOf = (steps, room) =>
    steps.find(
      (k) =>
        (k <= 1 || !current.scene) && (fitsAt(sizes, k, room) || fitsAt(sizes, k, room, SLACK)),
    );
  return largestOf(STEPS, wished) ?? largestOf([1, 0.9], least);
}

const timesTooLarge = (sizes) =>
  Math.max(
    0,
    ...sizes.flatMap(({ min }) => [
      (min[0] * STEPS.at(-1)) / current.frame.w,
      (min[1] * STEPS.at(-1)) / current.frame.h,
    ]),
  );

/**
 * The largest scale at which a picture fits in all its states, or none and how many times it is too
 * large. `cut`: what is gone may give up its room.
 */
export function largestScale(laid, again, cut) {
  const picture = {
    ...laid,
    measure() {
      Object.assign(picture, again());
    },
  };
  let k = stackWhereLarger(picture, scaleFor(picture.sizes));
  evenWhereFree(picture, k);
  if ((k ?? 0) < 1) k = tightened(picture, k);
  if (cut && !k) k = withoutTheGone(picture);
  if (!k && fitsAt(picture.sizes, STEPS.at(-1), least, SLACK)) k = STEPS.at(-1);
  const { list, sizes } = picture;
  if (!k) return { k: null, over: timesTooLarge(sizes), list, sizes };
  return { k: scaleOfLow(sizes, k), list, sizes };
}

/** What add() put at the side of a picture stands below it, where that keeps things larger. */
function stackWhereLarger(picture, k) {
  const grown = [...new Set(picture.list.map((phase) => phase.root))].filter(
    (r) => r.grown && r.def.name === 'row' && !r.framedAt(current.t0),
  );
  if (!grown.length) return k;
  const scaleWhen = (on) => {
    for (const r of grown) r.stacked = on;
    picture.measure();
    return scaleFor(picture.sizes);
  };
  const beside = scaleWhen(false);
  const below = scaleWhen(true);
  if (below > (beside ?? 0) * 1.15) return below;
  scaleWhen(false);
  return beside;
}

/** Equal things look equal, where that costs no size. */
function evenWhereFree(picture, k) {
  current.even = evenBoxes(picture.list);
  if (!current.even) return;
  picture.measure();
  if ((scaleFor(picture.sizes) ?? 0) >= (k ?? 0)) return;
  current.even = null;
  picture.measure();
}

/**
 * Before anything is written smaller than it should be: lines as short as what travels on them
 * allows.
 */
function tightened(picture, k) {
  current.tight = true;
  picture.measure();
  const tight = scaleFor(picture.sizes);
  if (!k || (tight ?? 0) > k) return tight;
  current.tight = false;
  picture.measure();
  return k;
}

/** Room only for what is there at one time: from such a moment on the others stand elsewhere. */
function withoutTheGone(picture) {
  for (let n = 0; n < 3; n++) {
    const { cuts } = current;
    const best = bestCut(picture, cuts ?? []);
    current.cuts = best ? [...(cuts ?? []), best.t] : cuts;
    picture.measure();
    if (!best) return undefined;
    if (best.k) return best.k;
  }
  return undefined;
}

function bestCut(picture, cuts) {
  const was = timesTooLarge(picture.sizes);
  let best = null;
  for (const t of leavingTimes(picture.list)) {
    current.cuts = [...cuts, t];
    picture.measure();
    const k = scaleFor(picture.sizes) ?? 0;
    const x = timesTooLarge(picture.sizes);
    const nearer = !k && !best?.k && x < (best?.x ?? was) - 0.01;
    if (k > (best?.k ?? 0) || nearer) best = { k, x, t };
  }
  return best;
}

/** A low picture that is shown for long is drawn larger than usual. */
function scaleOfLow(sizes, k) {
  if (secondsShown() <= LEAST.seconds || current.scene) return k;
  let most = k;
  for (const larger of LARGER) {
    const low = largest(sizes, most) < LEAST.share * STAGE_HIGH;
    if (low && larger > most && fitsAt(sizes, larger, wished)) most = larger;
  }
  return most;
}

export const largest = (sizes, k) => Math.max(...sizes.map((s) => s.h * k));

export const fills = (sizes, k, frame) =>
  Math.max(largest(sizes, k) / frame.h, Math.max(...sizes.map((s) => s.w * k)) / frame.w) > 0.8;

/**
 * Pictures that follow each other and share things take the scale of the smaller one, where that is
 * only a little smaller. Null when all stay as they are.
 */
export function levelScales(plans) {
  const scales = new Map(plans.map((o) => [o.p, o.k]));
  for (let n = 0, some = true; some && n < plans.length; n++) {
    some = false;
    for (let i = 1; i < plans.length; i++) some = levelPair(plans[i - 1], plans[i], scales) || some;
  }
  return plans.some((o) => o.k !== scales.get(o.p)) ? scales : null;
}

function levelPair(one, next, scales) {
  const [a, b] = [scales.get(one.p), scales.get(next.p)];
  const large = a <= b ? next : one;
  const k = Math.min(a, b);
  if (a === b || !next.p.stay?.length || large.k > k * NEARLY + 1e-6) return false;
  if (!large.fills(k) && !(large.high(k) >= LEAST.share * STAGE_HIGH)) return false;
  scales.set(large.p, k);
  return true;
}

/**
 * Boxes of one size and kind in a picture are as wide and high as the largest of them, unless that
 * is much more than one of them needs.
 */
export function evenBoxes(list) {
  const groups = new Map();
  const even = new Map();
  for (const [node, phase] of boxesOf(list)) {
    if (even.has(node) || !node.homes.length) continue;
    current.phase = phase;
    const n = natural(node, phase.t);
    const own = { w: n.w - n.pad.left - n.pad.right, h: n.h - n.pad.top - n.pad.bottom };
    const kind = `${node.tracks.size.target()} ${!!node.tracks.icon.target(current.t0)}`;
    even.set(node, own);
    groups.set(kind, [...(groups.get(kind) ?? []), own]);
  }
  let some = false;
  for (const all of groups.values())
    for (const side of ['w', 'h']) some = evenSide(all, side) || some;
  return some ? even : null;
}

function* boxesOf(list) {
  for (const phase of list)
    for (const layout of layoutsIn(phase.root, phase.t))
      if (!layout.def.lanes)
        for (const node of layout.ever)
          if (
            node.def.name === 'box' &&
            phase.times.some((t) => layout.members.target(t).includes(node))
          )
            yield [node, phase];
}

function evenSide(all, side) {
  const most = Math.max(...all.map((z) => z[side]));
  const least = Math.min(...all.map((z) => z[side]));
  if (most <= least + 0.5 || most > least * 1.6) return false;
  for (const z of all) z[side] = most;
  return true;
}
