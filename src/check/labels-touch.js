// Labels that run into each other while something moves: the checks of a moment look at frames that stand still, and do not see it.
import { called, lineOf, short } from '../problems.js';
import { isDrawing } from './drawing-repairs.js';
import { commonOf, hasLetters, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { isInMessage, isLaid, partOnStage } from './where.js';

const LOOK_S = 0.05; // from one look to the next
const GLANCE_LOOKS = 6; // what lasts no longer than 0.3 s is not noticed
const TOUCH_PX = 6; // words no farther apart than this read as one
const LINES_SHARE = 0.15; // of the size of the letters
const MOVES_PX = 1; // from one look to the next: what goes less far stands

/** A label keeps its name while the number in it runs. */
const nameOf = (text) => text.replace(/\d+/g, '#');

/** The labels and the filled shapes at t, in the order of drawing. */
function drawnAt(film, t) {
  const count = new Map();
  return film.seen(t).flatMap((entry) => {
    const { node, op, alpha } = entry;
    if (alpha < 0.5 || !op || node.def.layout) return [];
    return itemsOf(entry).flatMap((item) => {
      if (item.kind !== 'text') return isSolid(item) ? [item] : [];
      if (item.alpha < 0.5 || !hasLetters(item.text)) return [];
      const name = `${node.id} ${nameOf(item.text)}`;
      count.set(name, (count.get(name) ?? 0) + 1);
      return [{ ...item, node, key: `${name} ${count.get(name)}` }];
    });
  });
}

/** Where one label is from the other, in sizes of its letters: a picture that grows leaves it as it is. */
const apart = (a, b) => [
  (a.x0 + a.x1 - b.x0 - b.x1) / 2 / a.size,
  (a.y0 + a.y1 - b.y0 - b.y1) / 2 / a.size,
];

/** Side by side, less than a few px apart; or one over the other so far that their letters meet: lines of one text stand closer than that. */
function areClose(a, b) {
  const [w, h] = commonOf(a, b);
  return w > -TOUCH_PX && h > LINES_SHARE * Math.min(a.size, b.size);
}

/** A part moves its own words, and what goes from place to place is lifted over the others. */
function isOwnWay(film, a, b, t) {
  const [one, other] = [a, b].map(({ node }) => partOnStage(node, t));
  return (one === other && !isDrawing(one)) || [a, b].some(({ node }) => film.moving(node, t));
}

/** Whether something filled lies between the two, so that nothing of the lower one is seen there. */
function isHidden(items, i, j) {
  const [a, b] = [items[i], items[j]];
  const near = {
    x0: Math.max(a.x0, b.x0) - TOUCH_PX,
    y0: Math.max(a.y0, b.y0) - TOUCH_PX,
    x1: Math.min(a.x1, b.x1) + TOUCH_PX,
    y1: Math.min(a.y1, b.y1) + TOUCH_PX,
  };
  return items.slice(i + 1, j).some((item) => item.kind !== 'text' && shareIn(item, near) > 0.6);
}

/** The pairs of labels that touch at t: [key, a, b][]. */
function touchingAt(film, t) {
  const items = drawnAt(film, t);
  const pairs = [];
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (a.kind !== 'text') continue;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (b.kind !== 'text' || !areClose(a, b) || nameOf(a.text) === nameOf(b.text)) continue;
      if (isLaid(a.node, t) || isLaid(b.node, t) || isOwnWay(film, a, b, t)) continue;
      if (isInMessage(a.node, t) !== isInMessage(b.node, t)) continue; // passing.js looks at messages
      if (isHidden(items, i, j)) continue;
      pairs.push([`${a.key}|${b.key}`, a, b]);
    }
  }
  return pairs;
}

/** The looks at which the two are on their way past each other. What only stands close together was written so, or is told of by the checks of a moment. */
const passing = (looks) =>
  looks.filter(({ at, size }, i) => {
    const before = looks[i - 1] ?? looks[i + 1];
    return before && Math.hypot(at[0] - before.at[0], at[1] - before.at[1]) * size > MOVES_PX;
  });

/** The looks at which something changes or goes on by itself: only then can a label go past another one. */
function looksOf(film) {
  const looks = new Set();
  const all = [
    ...film.events.map(({ t, d }) => [t, t + d]),
    ...film.flows.map(({ t, until }) => [t, until ?? film.duration]),
  ];
  for (const [from, to] of all) {
    const last = Math.min(to, film.duration - LOOK_S);
    for (let i = Math.floor(from / LOOK_S); i * LOOK_S <= last; i++) looks.add(i);
  }
  return [...looks].sort((a, b) => a - b).map((i) => i * LOOK_S);
}

/** Every stretch in which two labels touch: { a, b, looks }[]. */
function stretchesOf(film) {
  const open = new Map();
  const done = [];
  for (const t of looksOf(film)) {
    const now = new Set();
    for (const [key, a, b] of touchingAt(film, t)) {
      now.add(key);
      if (!open.has(key)) open.set(key, { a, b, looks: [] });
      open.get(key).looks.push({
        t,
        at: apart(a, b),
        size: a.size,
        depth: Math.min(...commonOf(a, b)),
        a: a.text,
        b: b.text,
      });
    }
    for (const [key, stretch] of open) {
      if (now.has(key)) continue;
      done.push(stretch);
      open.delete(key);
    }
  }
  return [...done, ...open.values()];
}

/** Words that lie on other words, or touch them, while a drawing or a part of the film goes past. */
export function labelsThatTouch(film) {
  const told = new Set();
  return stretchesOf(film).flatMap(({ a, b, looks }) => {
    const moving = passing(looks);
    const key = `${a.key}|${b.key}`;
    if (moving.length <= GLANCE_LOOKS || told.has(key)) return [];
    told.add(key);
    const worst = moving.reduce((x, y) => (y.depth > x.depth ? y : x));
    const part = partOnStage(b.node, worst.t);
    const how = worst.depth > 0 ? 'lie on each other' : 'touch';
    return {
      line: lineOf(part.site),
      t: worst.t,
      text: `"${short(worst.a)}" and "${short(worst.b)}" in ${called(part, film)} ${how} for ${(moving.length * LOOK_S).toFixed(1)} s while they go past each other: let one of them go another way, stand on another side of what it names, or be away until the other has passed`,
    };
  });
}
