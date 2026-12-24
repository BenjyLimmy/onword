// What a recorded change does to the picture.
import { isCarried } from './where.js';

/** Attention: it is gone when its line ends. */
export const isPointing = (e) => e.kind === 'mark' || e.kind === 'focus';

/** Something is on its way, and afterwards the picture is what it was. */
export function isPassing({ kind, node, sent }) {
  if (kind === 'camera') return true;
  if (!node) return false;
  if (isCarried(node)) return true;
  return (
    node.def.overlay && (kind === 'journey' || kind === 'arrange' || (kind === 'enter' && sent))
  );
}

/** The parts on the stage that follow a value while it moves in this event. */
export function followersOf(film, { t, d }) {
  const follows = (node) =>
    node.changes?.some(([from, to]) => from === t && Math.abs(to - t - d) < 1e-6) &&
    node.names.some((name) => node.tracks[name].live);
  return film.nodes.filter(
    (node) => follows(node) && film.at(t + d / 2, () => film.presence(node)) > 0.3,
  );
}
