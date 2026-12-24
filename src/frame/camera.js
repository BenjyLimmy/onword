// What the camera makes of a picture: how much closer things are, and what stays where it is on the screen.
import { chainOf, holderAt } from '../part/index.js';
import { clock } from '../time/index.js';

const WHOLE = [960, 540, 1];

export function cameraNow({ film }) {
  let readAt = 0;
  let now = WHOLE;
  let isLooking = false;

  /** [x, y, z] of the camera at this moment. */
  function camera() {
    if (readAt === clock.id) return now;
    // it asks where a thing stands to know where to go
    if (isLooking) return WHOLE;
    isLooking = true;
    try {
      now = film.camera.at(clock.t);
      readAt = clock.id;
    } finally {
      isLooking = false;
    }
    return now;
  }

  const isNamed = (node) =>
    film.docked.some((one) => one.node === node && clock.t >= one.from && clock.t < one.until);

  const holdersOf = (node) => chainOf(node, (up) => holderAt(up));

  /** Whether a thing, or what it stands in, stays where it is on the screen. */
  function isDocked(node) {
    if (!film.docked.length) return false;
    if (node.ends?.length) return node.ends.some(isDocked);
    return (node.nodes ?? [node]).some((one) => holdersOf(one).some(isNamed));
  }

  /** How many times closer than on the whole picture a thing is seen. */
  const nearness = (node) => (isDocked(node) ? 1 : camera()[2]);

  /** The place, on the picture under the camera, of what stands at `place` on the screen. */
  function docked(node, place) {
    const isOwn = node.ends?.length ? isDocked(node) : isNamed(node);
    if (!isOwn || !place) return place;
    const [cx, cy, z] = camera();
    const { x, y, w, h, k } = place;
    return { x: cx + (x - WHOLE[0]) / z, y: cy + (y - WHOLE[1]) / z, w, h, k: k / z };
  }

  /** The other way round: where on the screen a place of the picture is seen. */
  function onScreen({ x, y, w, h, k }) {
    const [cx, cy, z] = camera();
    return { x: WHOLE[0] + (x - cx) * z, y: WHOLE[1] + (y - cy) * z, w, h, k: k * z };
  }

  return { cameraNow: camera, isDocked, nearness, docked, onScreen };
}
