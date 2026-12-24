// The part message, which travels along a way, and its ride.

import { clamp, linear, mix, Node, panel, part, rig, smooth } from '../../part/index.js';
import { fastest } from '../../stage/index.js';
import { drawDoor, FADE_S, FAIL_S, FALL_S, fallAt, shareLeft } from './failed-message.js';
import { messagePlace } from './message-path.js';
import { lengthOf, pointAt } from './way-geometry.js';
import { CHIP } from './way-words.js';

/** Seconds that a leg takes at least, and to pass a thing in the middle. */
export const LEG_S = 0.9;
const PASS_S = 0.5;

/** For so many legs, of which each takes `one`. */
export const rideSeconds = (legs, one) => legs * one + (legs - 1) * PASS_S;

/** The width of a message that is a closed lock. */
export const LOCKED_PX = 84;
/** The largest that a part is while it is sent. */
const MOST_LOAD_PX = { w: 260, h: 200 };
const LETTERS = { size: 's', weight: 700 };
const ON_ITS_WAY = { x: 0, y: 0, tips: 0 };
const PLAIN_TONE = { fill: 'ink', rim: 'ink', edge: 'ink', text: 'ground' };

export const chipWidth = (pen, text) => Math.max(80, pen.measure(text, LETTERS) + 48);

/** Between two legs it goes into the part there and comes out on the other side: 1 seen, 0 inside. */
function visibleShare(go) {
  const p = go - 2 * Math.floor(go / 2) - 1;
  return p <= 0 ? 1 : smooth(clamp(Math.abs(2 * p - 1) * 1.6 - 0.6));
}

/** A word on a small solid piece, or any part made small enough. Its parent gives the legs in `legs(s)`, and in `stops` the things they run between, one more than legs. */
export const message = part('message', {
  holds: 'it is on its way: let the part hold it to which it goes',
  args: ['text'],
  main: 'text',
  framed: true,
  ownLabel: true,
  enter: 'draw',
  enters: 0.2,
  leaves() {
    return this.fails ? FADE_S : 0.16;
  },
  carrier: true,
  hidden: ['locked', 'go', 'fall', 'label'],
  props: { text: 'text', locked: 'fixed', go: ['number', 0], fall: ['number', 0] },
  size(pen, s) {
    if (!s.kids?.length) return { w: s.locked ? LOCKED_PX : chipWidth(pen, s.text), h: CHIP };
    const [load] = s.kids;
    const k = Math.min(1, MOST_LOAD_PX.w / load.w, MOST_LOAD_PX.h / load.h);
    return { w: load.w * k, h: load.h * k };
  },
  rect(_pen, s, up) {
    const { w, h } = this.naturalSize;
    const legs = this.legs(up);
    const i = clamp(Math.floor(s.go / 2), 0, legs.length - 1);
    const p = s.go - 2 * i;
    const {
      at: [x, y],
      k,
    } = this.stops
      ? messagePlace(this, up, legs, i, p, w, h)
      : { at: placeOnLegs(legs, i, p, w, h), k: mix(0.45, 1, visibleShare(s.go)) };
    this.fallen = s.fall > 0 ? fallAt(this.failure, s.fall, freeSide(up)) : ON_ITS_WAY;
    this.corner = [x - (w * k) / 2 + this.fallen.x, y - (h * k) / 2 + this.fallen.y];
    return { x: this.corner[0], y: this.corner[1], w: w * k, h: h * k, k };
  },
  /** A part that is sent looks the same all the way, also over the thing in the middle. */
  inside(s) {
    if (this.fails) return shareLeft(s.fall);
    return this.load && this.stops ? 1 : visibleShare(s.go);
  },
  arrange(_pen, s) {
    return s.kids.map((load) => {
      const k = Math.min(1, s.w / load.w, s.h / load.h);
      return { x: 0, y: 0, w: load.w * k, h: load.h * k, k };
    });
  },
  draw(pen, s) {
    if (this.failure?.door) drawDoorOf(this, pen, s);
    if (this.kids.length || this.load) return;
    // it grows, and is never pale: the line would show through it
    const alpha = this.stops ? (this.there ?? 1) * shareLeft(s.fall) : visibleShare(s.go);
    const scale = mix(0.7, 1, this.tight ? 1 : (s.enter ?? 1));
    const rotate = this.fallen?.tips;
    pen.group({ alpha, cx: s.w / 2, cy: s.h / 2, scale, rotate }, () => {
      const look = s.hue ? { deep: 6 } : { deep: 0, tone: PLAIN_TONE };
      const mid = panel(pen, s, 0, 0, s.w, s.h, { radius: 18, ...look });
      const ink = s.hue ? s.tone.text : 'ground';
      if (s.locked) pen.icon('lock', mid.x, mid.y, 46, { stroke: ink });
      else pen.text(s.text, mid.x, mid.y, { ...LETTERS, fill: ink, align: 'center' });
    });
  },
});

/** The side of a line running down at which its words do not stand: 1 right, -1 left. */
function freeSide({ label, spot, ways, leg }) {
  if (!label || !spot) return 1;
  const way = ways[leg];
  return way[0][1] < way.at(-1)[1] ? -spot.side : spot.side;
}

/** The door stands still while the message falls. */
function drawDoorOf({ failure: { door }, corner: [x, y] }, pen, { fall }) {
  pen.group({ alpha: shareLeft(fall) }, () =>
    drawDoor(pen, { ...door, x: door.x - x, y: door.y - y }),
  );
}

/** Where the middle of a message without stops is: on leg i (p 0 to 1), or between that and the next (1 to 2). */
function placeOnLegs(legs, i, p, w, h) {
  if (p <= 1) return placeOnLeg(legs[i], p, w, h);
  return placeBetweenLegs(legs[i], legs[Math.min(i + 1, legs.length - 1)], p - 1, w, h);
}

function placeOnLeg(way, p, w, h) {
  const from = stopDistance(way, false, w, h);
  const to = lengthOf(way) - stopDistance(way, true, w, h);
  return pointAt(way, mix(from, to, p));
}

/** How far from its end a message stops on the way, so that it touches the part there and does not cover it. */
function stopDistance(way, atEnd, w, h) {
  const all = lengthOf(way);
  const [, , dx, dy] = pointAt(way, atEnd ? all : 0);
  const meetsSide = Math.abs(dx) * h > Math.abs(dy) * w;
  return Math.min(meetsSide ? w / 2 / Math.abs(dx) : h / 2 / Math.abs(dy), all / 2);
}

/** Into the part between two legs and out of it on the other side, p from 0 to 1. */
function placeBetweenLegs(way, next, p, w, h) {
  const middle = [0, 1].map((axis) => (way.at(-1)[axis] + next[0][axis]) / 2);
  const goesIn = p < 0.5;
  const outside = goesIn ? placeOnLeg(way, 1, w, h) : placeOnLeg(next, 0, w, h);
  const u = goesIn ? p * 2 : 2 - p * 2;
  const depth = u * (0.9 + 0.1 * u); // even: it is small now, and a wide part takes no longer than a narrow one
  return middle.map((v, axis) => mix(outside[axis], v, depth));
}

/** It comes out from behind one thing and goes in behind another: it is under way at both ends, only a little slower there. */
const easeRide = (p) => mix(p, smooth(p), 0.6);
/** What is refused does not slow down before the door: it hits it. */
const easeHit = (p) => mix(p, p ** 1.5, 0.65);

/** Moves a message leg by leg from station `from` to `to` in `d` seconds, of which a leg takes `one` for every PASS_S inside a thing. */
export function rideLegs(m, from, to, start, d, one) {
  const legs = Math.ceil(Math.abs(to - from) / 2);
  const way = Math.sign(to - from);
  const pace = d / rideSeconds(legs, one);
  const ease = m.stops && !m.load ? { ease: easeRide } : {};
  const last = m.fails?.how === 'refused' ? { ease: easeHit } : ease;
  let t = start;
  let at = from;
  for (let i = 0; i < legs; i++) {
    const isLast = i === legs - 1;
    at = isLast ? to : at + way;
    m.change('go', at, { t, d: one * pace, ...(isLast ? last : ease) });
    t += one * pace;
    if (isLast) return;
    at += way;
    m.change('go', at, { t, d: PASS_S * pace, ease: (p) => p });
    t += PASS_S * pace;
  }
}

/** Makes what travels: a word, or any part (a second one of it when it is on the stage already). Several pieces go as their words. */
export function makeMessage(owner, what, options) {
  const { film } = rig;
  const cargo = what.nodes ? what.text : what;
  const isPart = cargo instanceof Node;
  const m = message(isPart ? '' : String(cargo), options);
  m.ends = owner.ends ?? [owner]; // it runs over these on purpose
  if (isPart) {
    m.load = cargo;
    m.setKids([film.onStage(cargo) ? film.copyOf(cargo) : cargo]);
  }
  return { m, isPart };
}

/** What does not arrive falls when its way is over, at t. The narration waits as long as for what arrives; but nothing else sets out in this function before it is gone. */
export function letFall(m, t, remove) {
  const { film } = rig;
  film.later(t - film.t, () => m.change('fall', FAIL_S, { d: FAIL_S, ease: linear }));
  film.later(t - film.t + FALL_S, remove);
  if (film.arrival) film.arrival.clear = Math.max(film.arrival.clear ?? 0, t + FAIL_S);
}

/** The time a message takes for so many legs: as long as an eye needs to follow it. What comes next waits. `m`: what is sent, one or several. */
export function registerTravel(owner, m, one, go, legs, what) {
  owner.journey(
    rideSeconds(legs, one),
    (t, d) => go(t, d, one),
    what,
    (t, d) => fastest(rig.film, t, d, { on: [m].flat() }),
  );
}
