// A frame is drawn only round what is there of all that it keeps room for.
import { clock, numbers, Track, travel } from '../time/index.js';
import { placesUnshifted, visibleBox } from './boxes.js';
import { current, scaleOf } from './current.js';
import { framedHere } from './phases.js';
import { wasSeen } from './place.js';

/**
 * Writes down for every frame how much of the room it keeps is not drawn, from each change on: at
 * the left, the top, the right and the bottom, in its own px.
 */
export function noteHugs(list, k) {
  list.forEach((phase, i) => {
    const root = placesUnshifted(phase, scaleOf(phase, k));
    phase.times.forEach((t, j) => {
      const d = i || j ? current.film.paceAt(t) : current.d;
      const told = (node, own, box) => {
        if (node.framedAt(t) || framedHere(node)) noteHug(node, t, d, own, box);
      };
      visibleBox(phase, root, t, told);
      if (framedHere(phase.root)) told(phase.root, root.box, visibleBox(phase, root, t));
    });
  });
}

function noteHug(node, t, d, [x, y, w, h, scale], box) {
  const less = [box[0] - x, box[1] - y, x + w - box[0] - box[2], y + h - box[1] - box[3]].map(
    (v) => Math.max(0, v) / scale,
  );
  node.hug ??= new Track([0, 0, 0, 0], numbers);
  const was = node.hug.target(t);
  if (less.some((v, n) => Math.abs(v - was[n]) > 0.5))
    node.hug.key(t, wasSeen(node, t) ? d : 0, less, travel);
}

export function hugged(node, w, h) {
  const [l, t, r, b] = node.hug?.at(clock.t) ?? [0, 0, 0, 0];
  return [l, t, w - l - r, h - t - b];
}
