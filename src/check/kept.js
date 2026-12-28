// What a drawing that starts again leaves as it was: the author named what differs, and may have forgotten one.
import { keptBy } from '../parts/custom/jump.js';

const value = (v) => (typeof v === 'number' ? String(Number(v.toFixed(3))) : JSON.stringify(v));

/** One note for each .jump() that does not say from where it goes. */
export const keptByJumps = (film) =>
  film.nodes.flatMap((node) =>
    (node.jumps ?? [])
      .filter(({ from }) => from === undefined)
      .flatMap((jump) => {
        const kept = keptBy(node, jump);
        if (!kept.length) return [];
        const list = kept.map(
          ({ name, now, first }) => `${name}: ${value(now)} (at first ${value(first)})`,
        );
        const text = `${node.title} jumps and keeps ${list.join(', ')}: if the case starts again, write .jump({ ... }, { from: 'start' }); if it is meant so, { from: 'here' }`;
        return [{ line: jump.line, t: jump.t, text }];
      }),
  );
