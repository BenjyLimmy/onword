// The camera: where it looks, and how it gets there. x and y of its middle, and how many times closer it is.

import { rig, standsIn } from '../part/index.js';
import { clamp, LAST, mix, TRAVEL, travel } from '../time/index.js';
import { seconds } from './travel-time.js';

/** The camera on the whole frame. */
export const HOME = [960, 540, 1];

const MOST_ZOOM = 2.2;
/** px that a thing may fill when the camera is close to it. */
const FILLED = { w: 1728, h: 888 };
/** Seconds for each time that everything grows to 2.72 of its size: a hundredfold takes 2.4 s. */
const SECONDS_TO_GROW = 0.52;

/**
 * The camera close to a thing, without showing what lies outside the frame. A part is brought as
 * near as it needs; a place that a drawing names fills the frame, however small it is.
 */
export function closeTo(x, times) {
  const box = rig.film.place(x);
  const w = box.w * box.k;
  const h = box.h * box.k;
  const most = x.def.name === 'place' && !x.isPoint ? Infinity : MOST_ZOOM;
  const fits = clamp(Math.min(FILLED.w / Math.max(w, 1e-6), FILLED.h / Math.max(h, 1e-6)), 1, most);
  const zoom = times ?? fits;
  const inside = (middle, half) => clamp(middle, half / zoom, 2 * half - half / zoom);
  return [inside(box.x + w / 2, HOME[0]), inside(box.y + h / 2, HOME[1]), zoom];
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
  if (to === HOME) for (const one of film.docked) one.until = Math.min(one.until, t + lasts);
  return lasts;
}

/**
 * These stay where they are on the screen from t on, as large as they are, until the camera is back
 * on the whole picture.
 */
export function dock(film, t, things, target) {
  for (const node of things) {
    if (standsIn(target, node, Infinity)) {
      film.problem(
        `the camera goes to ${target.title}, and ${node.title} is to stay where it is`,
        'keep what stands beside it, not what it goes to',
      );
    } else if (!film.docked.some((one) => one.node === node && one.until > t)) {
      film.docked.push({ node, from: t, until: Infinity });
    }
  }
}
