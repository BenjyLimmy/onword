// The moments of a film that are looked at: by the checks, and on the contact sheet.
import { story } from './story.js';

const LONG_CHANGE_S = 1.5; // such a change has a frame of its own
const LONG_STILL_S = 3; // and so has a stretch without one
const SOON_S = 0.8; // a change at the last words of a sentence is over by then
const SAME_S = 0.12; // two things sent so close together are one picture
const SETTLED_S = 1.6; // after a new picture

const cueBefore = (film, t) => film.cues.findLast((cue) => cue.t <= t + 0.01) ?? null;

/** Every cue, when its changes are over or just before the next one. */
function afterCues({ cues }, end) {
  return cues.map((cue, i) => {
    const next = cues[i + 1]?.from ?? Infinity;
    return { t: Math.min(cue.settled + 0.05, next - 0.02, end), cue };
  });
}

/** Adds one in every message, one in the fall of a message that does not arrive, and three in a long change. */
function addMovements(film, list) {
  const isFar = (t, by) => list.every((m) => Math.abs(m.t - t) > by);
  const add = (t) => {
    if (isFar(t, SAME_S)) list.push({ t, cue: cueBefore(film, t), during: true });
  };
  for (const e of film.events) {
    if (e.kind === 'journey' && e.node?.def.overlay) add(e.t + e.d * 0.6);
    if (e.after && e.kind === 'change' && e.node?.fails) add(e.t + e.d * 0.4);
  }
  for (const e of film.events.filter((e) => e.d >= LONG_CHANGE_S && e.kind !== 'show')) {
    const shares = e.d >= 2 * LONG_CHANGE_S - 0.5 ? [0.22, 0.5, 0.8] : [0.5];
    for (const share of shares) {
      const t = e.t + e.d * share;
      if (isFar(t, 0.3)) add(t);
    }
  }
}

/** The stretches without a change, also those in which nobody speaks: the storyboard does not have these. */
function stillStretches(film, end) {
  const { still, attended } = story(film);
  const list = [...still];
  let from = 0;
  for (const [begins, ends] of [...attended, [end, end]]) {
    const isKnown = list.some((s) => Math.abs(s.from - from) < 0.05);
    if (begins - from > LONG_STILL_S && !isKnown) list.push({ from, to: begins, speech: 0 });
    from = Math.max(from, ends);
  }
  return list.filter((s) => s.to - s.from > LONG_STILL_S || s.over);
}

/** Adds one in the middle of each long stretch without a change, unless there is one close to it. */
function addStills(film, list, end) {
  for (const { from, to, speech, over } of stillStretches(film, end)) {
    const middle = (from + to) / 2;
    const still = { length: to - from, speech, over: !!over };
    const near = list.find((m) => Math.abs(m.t - middle) <= 1 && m.t > from && m.t < to);
    if (near) near.still = still;
    else list.push({ t: middle, cue: cueBefore(film, middle), still });
  }
}

/**
 * The first and the last frame, every cue, every message, the long changes and the long stretches without one.
 * @returns {{ t, cue, during?, end?, still?: { length, speech, over } }[]}
 */
export function moments(film) {
  const end = film.duration - 0.02;
  const first = { t: 0, cue: null };
  const last = { t: end, cue: null, end: true };
  if (!film.lines.length || film.broken) return [first, last];
  const list = afterCues(film, end);
  addMovements(film, list);
  addStills(film, list, end);
  return [first, ...list, last]
    .sort((a, b) => a.t - b.t)
    .map((m) => ({ ...m, t: Math.round(m.t * 1000) / 1000 }));
}

/** The seconds at which the checks look: every moment that shows something new, and each picture when it has settled. */
export const lookedAt = (film) => [
  ...moments(film).map(({ t }) => t),
  ...film.pictures.map(({ t }) => Math.min(t + SETTLED_S, film.duration)),
];

/** One half way through every change of the picture: there things pass each other, and nothing at rest shows it. */
function halfWays(film) {
  return film.pictures
    .filter(({ t }) => t > 0)
    .map((picture) => {
      const { t, d, stay } = picture;
      const change = film.events.find((e) => e.kind === 'show' && Math.abs(e.t - t) < 0.01);
      const lasts = stay?.length ? d : (change?.d ?? d);
      const cue = picture.cue ?? cueBefore(film, t);
      return { t: Math.round((t + lasts / 2) * 1000) / 1000, cue, during: true, turns: true };
    });
}

/** The end of every sentence, and the middle of every long rest, in which no frame lies yet: what goes on by itself has no cue. */
function betweenCues(film, known) {
  if (film.broken) return [];
  const rows = story(film);
  const isEmpty = (from, to) => !known.some(({ t }) => t >= from && t <= to);
  return rows.flatMap(({ n, start, end }, i) => {
    const next = rows[i + 1]?.start ?? film.duration;
    const list = isEmpty(Math.max(start, end - LONG_STILL_S), end + SOON_S)
      ? [{ t: end, note: `the end of sentence ${n}` }]
      : [];
    if (next - end > LONG_STILL_S && isEmpty(end, next)) {
      list.push({ t: (end + next) / 2, note: 'nobody speaks' });
    }
    return list;
  });
}

/** The moments that show different pictures: of those that look the same the first, with the note of the others. Each sentence in which the picture changes has one. */
export function sheetFrames(film) {
  const list = [];
  let last = '';
  const known = [...moments(film), ...halfWays(film)];
  const all = [...known, ...betweenCues(film, known)].sort((a, b) => a.t - b.t);
  for (const moment of all) {
    const now = JSON.stringify(film.frame(moment.t));
    const before = list.at(-1);
    if (before && now === last) {
      before.still ??= moment.still;
      before.end ??= moment.end;
      before.during &&= moment.during;
      before.turns &&= moment.turns;
    } else {
      list.push({ ...moment });
    }
    last = now;
  }
  return list;
}

/**
 * What every sentence leaves on the screen: the moment at which its last word is said and what it brought is there, before anything of the next sentence begins. And the middle of its words: what comes late is still missing there.
 * @returns {{ t: number, middle: number, row: object }[]} row: of the storyboard
 */
export function sentenceFrames(film) {
  if (!film.lines.length || film.broken) return [];
  const rows = story(film);
  return rows.map((row, i) => {
    const next = rows[i + 1];
    const isAfter = (e) => !e.cue && e.t > row.end - 0.1; // what is done behind the line
    const own = row.events.filter((e) => !isAfter(e) && e.kind !== 'flow');
    const others = [...row.events.filter(isAfter), ...(next?.events ?? [])];
    const begins = Math.min(next?.start ?? film.duration, ...others.map((e) => e.t));
    const settled = Math.max(row.end, ...own.map((e) => e.t + e.d + 0.05));
    const t = Math.min(settled, begins - 0.02);
    const middle = Math.round(((row.start + row.end) / 2) * 1000) / 1000;
    return { t: Math.round(Math.max(row.start, t) * 1000) / 1000, middle, row };
  });
}
