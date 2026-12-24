// Inner verbs of axes: their numbers over the whole film,
// the margins these need, and the numbers at a frame.
import { clamp, mix, rig, smooth } from '../../part/index.js';
import { clock, setClock } from '../../time/index.js';
import { withUnit } from '../shared/numbers.js';
import {
  coarser,
  EDGE_FADE_PX,
  formatTick,
  isAttachedUnit,
  ownTicks,
  roundStepFor,
  stepShares,
  TICK_PX,
  trimFloat,
  UNIT_CHANGE_S,
} from './ticks.js';

const UNSEEN = 0.004;
/**
 * Steps other than 1, 5, 10, 50 ... that last shorter than this are left out: no time to read them.
 */
const BRIEF_S = 0.25;
const TICK_STYLE = { size: TICK_PX, weight: 500 };

/** The moments at which a window is looked at: often while it moves. */
function lookTimes(track, film) {
  const times = [-1];
  if (track.live) {
    for (let t = 0; t < film.duration; t += 0.05) times.push(t);
  }
  for (const key of track.keys) {
    for (let i = 0; i <= 60; i++) times.push(key.t + (key.d * i) / 60);
  }
  return times;
}

/**
 * The round steps a window goes through, [{ t, step, rest }]; `rest`
 * is how wide the window is where the step can be read at rest.
 */
function stepChanges(track, windowAt, times) {
  const changes = [];
  for (const t of times) {
    const [from, to] = windowAt(t);
    const step = roundStepFor(to - from);
    if (step && changes.at(-1)?.step !== step) changes.push({ t, step });
  }
  const rests = track.live
    ? []
    : [-1, ...track.keys.map((key) => key.t + key.d)].map((t) => ({ t, window: windowAt(t) }));
  changes.forEach((change, i) => {
    const until = changes[i + 1]?.t ?? Infinity;
    const rest = rests.findLast((r) => r.t >= change.t - 1e-6 && r.t < until);
    change.rest = rest ? rest.window[1] - rest.window[0] : null;
  });
  for (let i = changes.length - 2; i > 0; i--) {
    const isBrief = changes[i + 1].t - changes[i].t < BRIEF_S;
    if (isBrief && !/^[15]/.test(changes[i].step.toExponential())) changes.splice(i, 1);
  }
  return changes;
}

/** The first, the last and one more round number of a window: the widest is among them. */
function outerTicks([from, to]) {
  const step = roundStepFor(to - from);
  const first = Math.ceil(from / step - 1e-9) * step;
  const last = Math.floor(to / step + 1e-9) * step;
  return [first, last, first + step].map(trimFloat);
}

/** The numbers an author asked for, as far as they lie in the window. */
function writtenMarks(axes, { name, lo, hi, px, place }, own) {
  return ownTicks(own, (v) => axes.tick(name, v))
    .map(([v, words]) => {
      const outside = Math.max(lo - v, v - hi) * px;
      const a = clamp(1 - outside / EDGE_FADE_PX);
      return { v, words, at: place(v), inside: outside < 0.5, a };
    })
    .filter((mark) => mark.a > UNSEEN);
}

/** How much a window moves at t: 0 at rest, 1 on its way. */
function motionOf(track, t) {
  let motion = track.live ? 1 : 0;
  for (const key of track.keys) {
    if (!key.d || t <= key.t || t >= key.t + key.d) continue;
    const p = (t - key.t) / key.d;
    motion = Math.max(motion, clamp(Math.min(p, 1 - p) * 8));
  }
  return motion;
}

/** How much of each round number is there: Map(value → share). */
function tickShares(facts, { name, isX, lo, hi, px, t }, motion) {
  const shares = new Map();
  for (const [fine, share] of stepShares(facts[name], t)) {
    const { rest } = facts[name].findLast((c) => c.step === fine && c.t <= t + 1e-6) ?? {};
    const step = rest ? coarser(fine, (px * (hi - lo)) / rest, isX ? facts.xWide + 34 : 64) : fine;
    const first = Math.ceil((lo - EDGE_FADE_PX / px) / step - 1e-6);
    const last = Math.floor((hi + EDGE_FADE_PX / px) / step + 1e-6);
    const need = isX ? 1.1 * facts.xWide + 16 : 60;
    // on the way the old numbers draw too close
    const thin = mix(1, smooth(clamp((step * px - need) / (0.5 * need))), motion);
    if (share * thin <= UNSEEN) continue;
    for (let i = first; i <= last; i++) {
      const v = trimFloat(i * step) + 0; // no -0
      shares.set(v, (shares.get(v) ?? 0) + share * thin);
    }
  }
  return shares;
}

export const tickVerbs = {
  tick(name, v) {
    const unit = this.now[`${name}Unit`];
    return withUnit(formatTick(v), isAttachedUnit(unit) ? unit : '');
  },
};

/**
 * What holds for the whole film: `x` and `y`, the round steps of each window it goes through, and
 * `xWide` and `yWide`, the room for the widest number.
 */
function readTickFacts(axes, pen) {
  const { film } = rig;
  if (axes.tickFacts?.film === film) return axes.tickFacts;
  const { t, settled } = clock;
  const facts = { film };
  for (const name of ['x', 'y']) {
    const track = axes.tracks[name];
    const windowAt = (t) => {
      if (track.live) setClock(t);
      return track.at(t, axes.def.blends[name]);
    };
    const times = lookTimes(track, film);
    const rests = [times[0], times.at(-1), ...track.keys.map((key) => key.t + key.d)];
    const own = ticksOf(axes, name);
    const write = (v) => axes.tick(name, v);
    const words = own
      ? ownTicks(own, write).map(([, text]) => text)
      : rests.flatMap((t) => outerTicks(windowAt(t))).map(write);
    facts[name] = stepChanges(track, windowAt, times);
    facts[`${name}Wide`] =
      own === false ? 0 : Math.max(...words.map((text) => pen.measure(text, TICK_STYLE)));
  }
  if (clock.t !== t) setClock(t, settled);
  axes.tickFacts = facts;
  return facts;
}

/** The numbers an author wants on an axis; false for none, undefined for round ones. */
export function ticksOf(axes, name) {
  const { ticks, [`${name}Ticks`]: own } = axes.now;
  return own ?? ticks;
}

/** The room beside the plot. Charts below each other over the same stretch of x have the same. */
export function marginsOf(axes, pen) {
  const facts = [axes, ...sameAxisBelow(axes)].map((one) => readTickFacts(one, pen));
  const most = (name) => Math.max(...facts.map((one) => one[name]));
  return {
    left: Math.round(most('yWide')) + 24,
    right: Math.max(12, Math.round(most('xWide') / 2)),
  };
}

/** The other axes that stand in one column with these at any time, with the same first window of x. */
function sameAxisBelow(axes) {
  const [from, to] = axes.tracks.x.first;
  const isSame = ({ def, tracks }) =>
    def === axes.def && tracks.x.first[0] === from && tracks.x.first[1] === to;
  return axes.homes
    .filter(({ parent }) => parent?.def.name === 'col')
    .flatMap(({ parent }) => [...parent.ever])
    .filter((other) => other !== axes && isSame(other));
}

/**
 * The numbers of one axis at this frame, [{ v, words, at,
 * inside, a }]: `at` in px, `a` how much of it is there.
 */
export function marksShown(axes, s, name) {
  const own = ticksOf(axes, name);
  if (own === false) return [];
  const isX = name === 'x';
  const [lo, hi] = s[name];
  const px = (isX ? s.x1 - s.x0 : s.y0 - s.y1) / (hi - lo);
  const axis = { name, isX, lo, hi, px, place: isX ? s.toX : s.toY, t: s.t };
  const marks = own ? writtenMarks(axes, axis, own) : marksAt(axes, axis);
  const changes = (axes.unitChanges ?? []).filter((c) => c.name === name && c.film === rig.film);
  const there = Math.min(1, ...changes.map((c) => clamp(Math.abs(s.t - c.t) / UNIT_CHANGE_S)));
  return there < 1 ? marks.map((mark) => ({ ...mark, a: mark.a * there })) : marks;
}

/** The round numbers of an axis. */
function marksAt(axes, axis) {
  const motion = motionOf(axes.tracks[axis.name], axis.t);
  return [...tickShares(axes.tickFacts, axis, motion)]
    .map(([v, share]) => {
      const outside = Math.max(axis.lo - v, v - axis.hi) * axis.px;
      const inside = outside < 0.5;
      const at = axis.place(v);
      return {
        v,
        words: axes.tick(axis.name, v),
        at: mix(Math.round(at), at, motion),
        inside,
        a: share * (inside ? 1 : motion * (1 - outside / EDGE_FADE_PX)),
      };
    })
    .filter((mark) => mark.a > UNSEEN);
}
