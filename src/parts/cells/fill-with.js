// As many cells are filled as a value says, at every frame.
import { clamp, isLive, rig } from '../../part/index.js';

/**
 * The first `now()` are filled, the others empty. What was filled in another colour before keeps
 * it until its turn comes: one amount gives way to the other.
 */
export function fillWith(cells, now, as) {
  const hue = as === undefined ? undefined : (rig.film?.hue(as) ?? null);
  cells.kids.forEach((kid, i) => {
    const share = () => clamp(now() - i);
    const had = kid.tracks.as.target();
    const isOther = hue && had && had !== hue && !isLive(had) && kid.tracks.on.target() === 1;
    if (isOther) {
      const between = () => [had, hue, share()];
      kid.change('as', () => settled(between()), { known: true });
      return;
    }
    if (as !== undefined) kid.as(as);
    kid.setOwn({ on: share });
  });
  return cells;
}

const settled = ([from, to, share]) => {
  if (share <= 0) return from;
  return share >= 1 ? to : [from, to, share];
};
