// The camera: where it looks, and how it gets there. x and y of its middle, and how many times closer it is.

import { STAGE } from '../draw/index.js';
import { rig, standsIn } from '../part/index.js';
import { clamp, LAST, mix, setClock, TRAVEL, travel } from '../time/index.js';
import { seconds } from './travel-time.js';

/** The camera on the whole frame. */
export const HOME = [960, 540, 1];

const MOST_ZOOM = 2.2;
/** px that a thing may fill when the camera is close to it. */
const FILLED = { w: 1728, h: 888 };
/** Seconds for each time that everything grows to 2.72 of its size: a hundredfold takes 2.4 s. */
const SECONDS_TO_GROW = 0.52;

/** So little may the shape of a place differ from that of the screen: it was written in whole px. */
const SAME_SHAPE = 0.02;

/** Whether a place of a whole picture has the shape of the screen: then it is the view that the author wants. */
const isView = (place, w, h) =>
  place.maker?.def.scene && Math.abs((w / STAGE.w) * (STAGE.h / h) - 1) < SAME_SHAPE;

/**
 * The camera close to a thing, without showing what lies outside the frame. A part is brought as
 * near as it needs; a place that a drawing names fills the frame, however small it is, and one in
 * the shape of the screen is shown exactly, also past the edge of the picture.
 */
export function closeTo(x, times) {
  const box = rig.film.place(x);
  const w = box.w * box.k;
  const h = box.h * box.k;
  const isPlace = x.def.name === 'place' && !x.isPoint;
  // what stands in a drawing may be made as small as its place there
  const most = isPlace ? Infinity : MOST_ZOOM / (x.home?.parent?.def.isSeat ? box.k : 1);
  const fits = clamp(Math.min(FILLED.w / Math.max(w, 1e-6), FILLED.h / Math.max(h, 1e-6)), 1, most);
  const middle = [box.x + w / 2, box.y + h / 2];
  if (isPlace && !times && isView(x, w, h)) return [...middle, STAGE.w / w];
  const zoom = times ?? fits;
  const inside = (at, half) => clamp(at, half / zoom, 2 * half - half / zoom);
  return [inside(middle[0], HOME[0]), inside(middle[1], HOME[1]), zoom];
}

/**
 * Between two places of the camera: in equal times everything grows by equal ratios, and one point
 * of the picture stands still all the way, so that it goes straight in and straight out.
 */
export function onItsWay([x0, y0, z0], [x1, y1, z1], p) {
  const ratio = z1 / z0;
  const z = z0 * ratio ** p;
  const gone = Math.abs(Math.log(ratio)) < 1e-4 ? p : (1 - z0 / z) / (1 - 1 / ratio);
  return [mix(x0, x1, gone), mix(y0, y1, gone), z];
}

/** Seconds that the eye needs for this flight. To the side it needs them only where nothing grows. */
function secondsBetween([x0, y0, z0], [x1, y1, z1]) {
  const ratio = Math.max(z1 / z0, z0 / z1);
  const aside = Math.hypot(x1 - x0, y1 - y0) * Math.min(z0, z1);
  return Math.max(Math.log(ratio) * SECONDS_TO_GROW, seconds(aside / ratio));
}

/** Sends the camera there from t on, in `d` seconds or as many as the eye needs. Gives the seconds. */
export function fly(film, t, to, d) {
  if (film.still) {
    film.camera.key(t, 0, to);
    return 0;
  }
  const speedOf = (from, lasts) =>
    film.at(from, () => {
      const target = typeof to === 'function' ? to() : to;
      const before = film.camera.at(from - 1e-6);
      return (secondsBetween(before, target) * TRAVEL.speed) / lasts;
    });
  const lasts = d ?? film.way('camera', null, LAST.camera, speedOf, t);
  film.camera.key(t, lasts, to, travel);
  if (to === HOME)
    for (const one of film.docked) if (!one.leaves) one.until = Math.min(one.until, t + lasts);
  return lasts;
}

/**
 * The camera is at once where a new picture begins that has nothing of the last one. What leaves
 * goes pale where it was seen, as large as it was: so no picture is seen flying, and none comes in
 * cut off.
 */
export function cut(film, picture, to) {
  const { t, last, isCut } = picture;
  if (!isCut) {
    picture.isCut = true;
    for (const one of film.docked) if (one.until > t) one.leaves = true;
    if (last) {
      const { keys } = film.camera;
      film.docked.push({ node: last, from: t, until: Infinity, leaves: true, keys });
    }
    film.camera.keys = film.camera.keys.filter((key) => key.t <= t); // the rest was for the last one
  }
  film.camera.key(t, 0, to);
}

/** Whether the camera is, or is still on its way, anywhere but on the whole picture. */
export const isAway = ({ camera }, t) => camera.target() !== HOME || camera.end > t;

/**
 * The picture that was shown at this very place of the film: a zoom written right after it says
 * where it begins.
 */
export function justShown(film) {
  const picture = film.pictures.at(-1);
  const isHere =
    picture?.cue === film.cue &&
    picture.lines === film.lines.length &&
    picture.rests === film.rests.length;
  return isHere && !picture.view ? picture : null;
}

/**
 * The picture that was just shown begins near. What stays from the last one is still seen: then the
 * camera goes there straight, while all else goes to its place. Gives the seconds.
 */
export function beginNear(film, picture, to) {
  picture.view = to;
  if (!picture.stay.length) {
    cut(film, picture, to);
    return 0;
  }
  const { camera } = film;
  camera.keys = camera.keys.filter((key) => key.t !== picture.t || key.to !== HOME);
  for (const one of picture.kept) one.until = Infinity; // the camera does not come back
  return fly(film, picture.t, to);
}

/**
 * These stay where they are on the screen from t on, as large as they are, until the camera is back
 * on the whole picture.
 */
export function dock(film, t, things, target) {
  for (const node of things) {
    if (!film.onStage(node)) {
      film.problem(
        `${node.title} is not in the picture here, and is to stay in it`,
        'show it first',
      );
    } else if (standsIn(target, node, Infinity)) {
      film.problem(
        `the camera goes to ${target.title}, and ${node.title} is to stay where it is`,
        'keep what stands beside it, not what it goes to',
      );
    } else if (!film.docked.some((one) => one.node === node && one.until > t)) {
      film.docked.push({ node, from: t, until: Infinity });
    }
  }
}

/**
 * Says that a flight goes nowhere, as soon as everything has its place. `begins`: a new picture
 * begins with it, and would be seen whole without it.
 */
export function tellIfStill(film, x, { t, lasts, site, begins }) {
  film.whenPlaced.push(() => {
    const at = (time) => {
      setClock(time);
      return film.camera.at(time);
    };
    const [from, to] = [begins ? HOME : at(t - 1e-6), at(t + lasts)];
    const goes = Math.hypot(to[0] - from[0], to[1] - from[1]) * to[2] > 1;
    if (goes || Math.abs(Math.log(to[2] / from[2])) > 0.005) return;
    film.problem(
      x
        ? `zoom() to ${x.title} moves nothing: it is as near already as it can be`
        : 'zoom() moves nothing: the whole picture is there already',
      x
        ? 'leave it out, or go to a piece of it, or to a place [x, y, w, h] in a drawing'
        : 'leave it out',
      site,
    );
  });
}
