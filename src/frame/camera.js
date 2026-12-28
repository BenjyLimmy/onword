// What the camera makes of a picture: how much closer things are, and what stays where it is on the screen.
import { chainOf, holderAt } from '../part/index.js';
import { clock, setClock } from '../time/index.js';

const WHOLE = [960, 540, 1];
/** A picture that leaves is read this shortly before the next one: from then on it is held. */
const JUST_S = 1e-6;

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

  /** What holds this very thing where it is on the screen now. */
  const holdOf = (node) =>
    film.docked.find((one) => one.node === node && clock.t >= one.from && clock.t < one.until);

  const holdersOf = (node) => chainOf(node, (up) => holderAt(up));

  /** What holds a thing, or what it stands in, where it is on the screen. */
  function heldBy(node) {
    if (!film.docked.length) return undefined;
    for (const one of node.ends?.length ? node.ends : (node.nodes ?? [node])) {
      const hold = node.ends?.length ? heldBy(one) : firstHold(holdersOf(one));
      if (hold) return hold;
    }
    return undefined;
  }

  const firstHold = (nodes) => holdOf(nodes.find(holdOf));

  /** Whether a thing, or what it stands in, stays where it is on the screen. */
  const isDocked = (node) => !!heldBy(node);

  /** Whether it goes with the last picture, as the camera saw that, while the next one is there. */
  const isLeftBehind = (node) => !!heldBy(node)?.leaves;

  /** The camera with which a hold is seen: the one on the whole picture, or the one of the last picture. */
  const viewOf = (hold) => {
    if (!hold) return camera();
    return hold.view?.at(clock.t) ?? WHOLE;
  };

  /** [x, y, z] of the camera with which a thing is seen. */
  const viewOn = (node) => viewOf(heldBy(node));

  /** How many times closer than on the whole picture a thing is seen. */
  const nearness = (node) => viewOn(node)[2];

  /**
   * Where a thing stands in its own picture, or on the screen if it is kept there: only when this
   * changes does it go somewhere itself, and is not only seen from elsewhere.
   */
  function ownPlace(node, place) {
    const hold = heldBy(node);
    return hold ? through(camera(), viewOf(hold), place) : place;
  }

  /** The place, on the picture under the camera, of what stands at `place` on the screen. */
  function docked(node, place) {
    if (!film.docked.length || !place) return place;
    // a line and a drawing of the whole picture have the same place, whatever they stand in
    const isByItself = !!node.ends?.length || !!node.def.scene;
    const hold = isByItself ? heldBy(node) : holdOf(node);
    if (!hold) return place;
    // what it stands in may be held already, and its place is counted in that
    const around = isByItself ? undefined : firstHold(holdersOf(node).slice(1));
    const stands = around ? through(camera(), viewOf(around), place) : place;
    return through(viewOf(hold), camera(), stands);
  }

  /** Where on the screen a place of the picture is seen. */
  function onScreen(place) {
    const [cx, cy, z] = camera();
    return z === 1 && cx === WHOLE[0] && cy === WHOLE[1]
      ? place
      : through([cx, cy, z], WHOLE, place);
  }

  /** What leaves with a picture goes on as the camera saw it, whatever moves or is moved later. */
  function settleViews() {
    for (const hold of film.docked) {
      if (!hold.keys) continue;
      setClock(hold.from - JUST_S);
      hold.view = film.camera.goingOn(hold.from, hold.keys);
    }
  }

  return {
    cameraNow: camera,
    isDocked,
    isLeftBehind,
    viewOn,
    nearness,
    ownPlace,
    docked,
    onScreen,
    settleViews,
  };
}

/** Where a place has to be under camera b to be seen as it is under camera a. */
function through([ax, ay, a], [bx, by, b], { x, y, w, h, k }) {
  const grows = a / b;
  return { x: bx + (x - ax) * grows, y: by + (y - ay) * grows, w, h, k: k * grows };
}
