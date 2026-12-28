// Words and named boxes that the edge of the screen cuts while the camera rests near something else: nobody can read them, and they take the eye from what is meant.
import { bare, lineOf, short } from '../problems.js';
import { isDrawing } from './drawing-repairs.js';
import { boundsOf, hasLetters, itemsOf, shareIn } from './drawn-items.js';
import { isInMessage } from './where.js';

const SCREEN = { x0: 0, y0: 0, x1: 1920, y1: 1080 };
const LOOK_S = 0.25;
const RESTS_S = 1; // so long it is cut, or nobody minds
const SHARE = [0.05, 0.95]; // of it on the screen
const PALE = 0.5; // what a focus takes back, or what is hardly there, is no part of what is looked at
const NAMED = 3;
/** What takes so much of the screen is what the camera went into. */
const LOOKED_INTO = 0.4;

const isCut = (box) => {
  const share = shareIn(SCREEN, box);
  return share > SHARE[0] && share < SHARE[1];
};

/** The stretches in which the camera rests near something: { from, until }[]. */
function restsNear(film) {
  const keys = [...film.camera.keys].sort((a, b) => a.t - b.t);
  return keys.flatMap((key, i) => {
    const from = key.t + key.d;
    const until = Math.min(keys[i + 1]?.t ?? Infinity, film.duration);
    const [, , nearness] = film.at(from + 0.01, () => film.camera.at(from + 0.01));
    return nearness > 1.001 && until - from >= RESTS_S ? [{ from, until }] : [];
  });
}

/** The names of what is cut at t: name -> how much of it is on the screen. */
function cutAt(film, t) {
  const cut = new Map();
  for (const entry of film.seen(t)) {
    const { node, op, alpha } = entry;
    const isPart = op && alpha >= PALE && !node.def.layout && !node.def.overlay;
    if (!isPart || isInMessage(node, t) || film.moving(node, t)) continue;
    if (film.at(t, () => film.isDocked(node))) continue;
    // without its window: what the edge of the screen cuts away counts
    const items = itemsOf({ ...entry, window: null }).filter(
      (item) => item.alpha >= PALE && !(item.quiet > PALE),
    );
    const words = items.filter((item) => item.kind === 'text' && hasLetters(item.text));
    if (!words.length) continue;
    // of a drawing only the words: a road or a sky is cut on purpose; and so of what the camera looks into
    const box = boundsOf(items);
    if (isDrawing(node) || shareIn(box, SCREEN) > LOOKED_INTO) {
      for (const word of words.filter(isCut)) cut.set(`"${short(word.text)}"`, node);
    } else if (isCut(box)) cut.set(bare(node, film, t), node);
  }
  return cut;
}

/** One note for each stretch in which the camera rests. */
export function cutByEdge(film) {
  return restsNear(film).flatMap(({ from, until }) => {
    const found = new Map(); // name -> { node, looks }
    for (let t = from + 0.05; t < until; t += LOOK_S) {
      for (const [name, node] of cutAt(film, t)) {
        const one = found.get(name) ?? { node, from: t, looks: 0 };
        found.set(name, { ...one, until: Math.min(t + LOOK_S, until), looks: one.looks + 1 });
      }
    }
    const lasting = [...found].filter(([, { looks }]) => looks * LOOK_S >= RESTS_S);
    if (!lasting.length) return [];
    const names = lasting.map(([name]) => name);
    const more = names.length > NAMED ? ` and ${names.length - NAMED} more` : '';
    const [begins, ends] = [
      Math.min(...lasting.map(([, one]) => one.from)),
      Math.max(...lasting.map(([, one]) => one.until)),
    ];
    const cue = film.cues.findLast(({ t }) => t <= from + 0.01);
    const text = `${names.slice(0, NAMED).join(', ')}${more} ${names.length > 1 ? 'are' : 'is'} cut by the edge of the screen from ${begins.toFixed(1)} to ${ends.toFixed(1)} s, while the camera is near: show only the things of this sentence, whole`;
    return [{ line: cue?.source ?? lineOf(lasting[0][1].node.site), t: begins, text }];
  });
}
