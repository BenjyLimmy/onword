// What things do while a film runs: whether they stay in sight, keep still, go smoothly, or leave
// their frame.
import { near, ok } from './assert.js';
import { bottom, momentsBetween, placeAt, right, textsAt } from './probe.js';

const JUMP_PX = 40;
const FRAME_SLACK_PX = 1.5;

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a thing stands, twenty looks a second. */
export const placesOf = (film, thing, from = 0, to = film.duration) =>
  momentsBetween(from, to, 0.05).map((t) => placeAt(film, thing, t));

/** A box is never gone or pale, not in a single frame. */
export function expectAlwaysSeen(film, box) {
  for (const t of momentsBetween(0, film.duration)) {
    const { here } = placeAt(film, box, t);
    const drawn = textsAt(film, t)
      .filter((item) => item.text === box.text)
      .reduce((sum, item) => sum + item.alpha, 0);

    ok(
      here > 0.999 && drawn > 0.999,
      `${box.title} is there with ${here.toFixed(2)}, drawn with ${drawn.toFixed(2)} at ${t.toFixed(2)} s`,
    );
  }
}

/** From one frame of the film to the next a thing goes only a short way. */
export function expectNoJump(film, thing, from = 0, to = film.duration) {
  let last = placeAt(film, thing, from);
  for (const t of momentsBetween(from, to).slice(1)) {
    const now = placeAt(film, thing, t);
    ok(distance(now, last) < JUMP_PX, `${thing.title} jumps at ${t.toFixed(2)} s`);
    last = now;
  }
}

/** A thing keeps its place and its size. */
export function expectUnmoved(film, thing, from = 0, to = film.duration) {
  const first = placeAt(film, thing, from);
  for (let t = from; t <= to; t += 0.1) {
    const now = placeAt(film, thing, t);
    for (const key of ['x', 'y', 'w', 'h'])
      near(now[key], first[key], 0.01, `${thing.title} changes its ${key} at ${t.toFixed(1)} s`);
  }
}

const isFrame = (thing) => thing.def.layout && thing.framed;

/** All but messages, what covers the whole picture, and layouts that are not drawn. */
const standsInFrames = ({ nodes, def, homes, framed }) =>
  !nodes && !def.overlay && !def.carrier && homes.length > 0 && (!def.layout || framed);

/** The place a thing belongs to at second t. */
const homeAt = (thing, t) => thing.homes.findLast((home) => home.t <= t) ?? thing.homes[0];

const isOnItsWay = (thing, t) => {
  const home = homeAt(thing, t);
  return home !== thing.homes[0] && home.d > 0 && t < home.t + home.d;
};

/** The frames that a thing has to be inside of; not those round something still on its way there. */
function framesRound(thing, t) {
  const holders = [];
  let inner = thing;
  while (inner && !isOnItsWay(inner, t)) {
    inner = homeAt(inner, t).parent;
    if (inner) holders.push(inner);
  }
  return holders.filter(isFrame);
}

/** Nothing sticks out of the frame it stands in while that grows, shrinks or travels. */
export function expectInsideFrames(film) {
  const placeNow = (thing) => {
    const { x, y, w, h, k } = film.place(thing);
    return { x, y, w: w * k, h: h * k };
  };
  const isSeen = (thing) => film.presence(thing) >= 0.05;

  for (const t of momentsBetween(0, film.duration, 1 / 30))
    film.at(t, () => {
      for (const thing of film.nodes.filter((node) => standsInFrames(node) && isSeen(node)))
        for (const frame of framesRound(thing, t).filter(isSeen)) {
          const [inner, outer] = [placeNow(thing), placeNow(frame)];
          const outside = Math.max(
            outer.x - inner.x,
            outer.y - inner.y,
            right(inner) - right(outer),
            bottom(inner) - bottom(outer),
          );
          ok(
            outside < FRAME_SLACK_PX,
            `${thing.title} is ${outside.toFixed(1)} px outside ${frame.title} at ${t.toFixed(2)} s`,
          );
        }
    });
}
