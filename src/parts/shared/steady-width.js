// Keeps the room of a number that counts from jumping: the stretches of the film in which its width is the same.
import { clamp, clock, LAST, mix, smooth } from '../../time/index.js';

export const TICK = 0.1;
/** Changes with a shorter rest than this between them, in seconds, are one: the place stays from the first to the last. */
export const REST = 4;
const GLIDE = 0.5;

/** Stretches of rest and of change, `{ still, from, to }` in ticks: those of change that follow each other soon become one. */
export function joinedStretches(spells) {
  const out = [];
  for (const spell of spells) {
    const last = out.at(-1);
    const before = out.at(-2);
    if (!spell.still && last?.still && before && (last.to - last.from) * TICK < REST) {
      out.pop();
      before.to = spell.to;
    } else {
      out.push({ ...spell });
    }
  }
  return out;
}

/** Stretches in which `alike(i)`, whether tick i and the next one are the same, holds or does not. */
export function stretches(n, alike) {
  const out = [];
  for (let i = 0; i + 1 < n; i++) {
    const still = alike(i);
    const last = out.at(-1);
    if (last?.still === still) last.to = i + 1;
    else out.push({ still, from: i, to: i + 1 });
  }
  return out;
}

/** What is written and how wide, at each tick of a picture. */
function readTicks(setClock, read, from, until) {
  const n = Math.max(2, Math.ceil((until - from) / TICK) + 1);
  return Array.from({ length: n }, (_, i) => {
    setClock(Math.min(from + i * TICK, until - 1e-3));
    const [words, width] = read();
    return { words, width };
  });
}

/** The room of one picture: `step(tick, width, lead)` for each change of it, `lead` seconds before the tick. */
function roomsOf(ticks, slack, step) {
  const widest = (from, to) => Math.max(...ticks.slice(from, to + 1).map(({ width }) => width));
  const most = widest(0, ticks.length - 1);
  const least = Math.min(...ticks.map(({ width }) => width));
  if (most - least <= slack) {
    step(0, most);
    return;
  }
  const isSame = (i) => ticks[i].words === ticks[i + 1].words;
  const spells = joinedStretches(stretches(ticks.length, isSame));
  spells.forEach(({ still, from, to }, i) => {
    if (still) {
      if (!i) step(0, ticks[from].width);
      return;
    }
    step(from, widest(from, to));
    if (spells[i + 1]) step(to, ticks[to].width, 0.15);
  });
}

/**
 * Settles for every picture how much room the words of a part take: `read()` gives [what is
 * written, its width] at the moment that is set. The room is the widest there is, if that is at
 * most `slack` px more than the narrowest; else it widens once as the changes begin and narrows
 * once when they are over.
 */
export function settleWidths(film, setClock, node, read, slack) {
  const steps = [];
  node.steady = steps;
  film.pictures.forEach((picture, i) => {
    const until = Math.min(film.pictures[i + 1]?.t ?? Infinity, film.duration);
    if (!(until > picture.t)) return;
    const ticks = readTicks(setClock, read, picture.t, until);
    roomsOf(ticks, slack, (tick, w, lead = 0) => {
      const isNewPicture = steps.length && !tick;
      const t = picture.t + tick * TICK - lead;
      steps.push({ t, w, d: isNewPicture ? LAST.move : GLIDE });
    });
  });
}

/** The room at this frame, or nothing before it is settled. */
export function widthNow({ steady }) {
  if (!steady?.length) return undefined;
  let { w } = steady[0];
  for (let i = 1; i < steady.length && steady[i].t < clock.t; i++) {
    w = mix(w, steady[i].w, smooth(clamp((clock.t - steady[i].t) / steady[i].d)));
  }
  return w;
}
