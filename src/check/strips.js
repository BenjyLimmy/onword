// The sentences in which something goes somewhere or changes, each with frames across that: what is wrong on the way is not to be seen at their ends.
import { inspect, STAGE } from '../draw/index.js';
import { boundsOf } from './drawn-items.js';
import { fleeting } from './fleeting.js';
import { oncePerFilm } from './once.js';
import { beginsIn, rowsOfSilence, silencesOf } from './silent-strips.js';
import { story } from './story.js';

const FRAMES = 5; // to a sentence
const FRAMES_ASKED = 10; // to a stretch that the author names
const KINDS = ['journey', 'move', 'change', 'value', 'arrange', 'flow'];
const JUST_S = 0.05; // so long before it begins, and after it is over
/** Of the window that shows what changes: what stays free round it, how small it may be, and from which width on the whole frame is shown. */
const WINDOW = { margin: 60, least: 960, whole: 1500 };
const SEEN = 0.05; // of its strength

const isShown = (e) => KINDS.includes(e.kind) && !e.isUnseen;

/** The stretches in which something changes in a sentence, in their order; those that touch are one. */
function spansOf({ events, start, end }) {
  const spans = events
    .filter(isShown)
    .map(({ t, d, kind }) =>
      kind === 'flow' ? [Math.max(t, start), Math.min(t + d, end)] : [t, t + d],
    )
    .filter(([from, to]) => to >= from)
    .sort((a, b) => a[0] - b[0]);
  const list = [];
  for (const [from, to] of spans) {
    const last = list.at(-1);
    if (last && from <= last[1] + 2 * JUST_S) last[1] = Math.max(last[1], to);
    else list.push([from, to]);
  }
  return list.map(([from, to]) => [from - JUST_S, to + JUST_S]);
}

/** So many seconds, evenly spread over the stretches as if these followed each other at once. */
function spread(spans, count, duration) {
  const total = spans.reduce((sum, [from, to]) => sum + to - from, 0);
  return Array.from({ length: count }, (_, i) => {
    let left = (total * i) / (count - 1);
    const [from] = spans.find(([a, b]) => {
      if (left <= b - a + 1e-9) return true;
      left -= b - a;
      return false;
    }) ?? [spans.at(-1)[1] - left];
    return Math.min(Math.max(0, from + left), duration - 0.02);
  });
}

/** The part of the frame in which these moments differ, in its shape: [x, y, width]. The sign for time to think runs in a corner of it and is no difference. */
function windowOf(film, times) {
  const frames = times.map((t) =>
    inspect(film.picture(t))
      .filter(({ alpha }) => alpha > SEEN)
      .map((item) => [JSON.stringify(item), item]),
  );
  const names = frames.map((items) => new Set(items.map(([name]) => name)));
  const changed = frames.flatMap((items) =>
    items.filter(([name]) => !names.every((all) => all.has(name))).map(([, item]) => item),
  );
  if (!changed.length) return [0, 0, STAGE.w];
  const { x0, y0, x1, y1 } = boundsOf(changed);
  const [left, top] = [Math.max(0, x0), Math.max(0, y0)];
  const [right, bottom] = [Math.min(STAGE.w, x1), Math.min(STAGE.h, y1)];
  const shape = STAGE.w / STAGE.h;
  const least = Math.max(right - left, (bottom - top) * shape) + 2 * WINDOW.margin;
  const w = Math.max(WINDOW.least, least);
  if (w > WINDOW.whole) return [0, 0, STAGE.w];
  const within = (middle, size, all) => Math.min(Math.max(0, middle - size / 2), all - size);
  return [
    within((left + right) / 2, w, STAGE.w),
    within((top + bottom) / 2, w / shape, STAGE.h),
    w,
  ];
}

/** The rows of the silences: what begins in one is not told in the sentence beside it. */
const silentStrips = (film, silences) =>
  silences.flatMap((silence) => {
    const rows = rowsOfSilence(film, silence, FRAMES);
    const times = rows.flatMap((one) => one.times);
    const whole = {
      window: windowOf(film, times),
      fleeting: fleeting(film, times[0], times.at(-1)),
    };
    return rows.map((one) => ({ ...one, from: one.times[0], to: one.times.at(-1), ...whole }));
  });

const all = oncePerFilm((film) => {
  const rows = story(film);
  const seen = rows
    .flatMap(({ events }) => events)
    .filter((e) => (isShown(e) || e.kind === 'show') && e.kind !== 'flow');
  const silences = silencesOf(film, rows, seen);
  const isInSilence = (e) => e.kind !== 'flow' && silences.some((one) => beginsIn(one, e));
  const spoken = rows.map((row) => ({
    ...row,
    events: row.events.filter((e) => !isInSilence(e)),
  }));
  return [...spokenStrips(film, spoken), ...silentStrips(film, silences)].sort(
    (a, b) => a.from - b.from,
  );
});

const spokenStrips = (film, rows) =>
  rows.flatMap((row) => {
    const spans = spansOf(row);
    if (!spans.length) return [];
    const [from, to] = [spans[0][0], spans.at(-1)[1]];
    const times = spread(spans, FRAMES, film.duration);
    const brief = fleeting(film, times[0], times.at(-1));
    return [{ row, from, to, times, window: windowOf(film, times), fleeting: brief }];
  });

/** Whether a row is asked for. What happens in the silence behind a sentence belongs to that sentence. */
function isIn({ row, from: begins, to: ends }, { from = 0, to = Infinity, first, last }) {
  const n = row.after ?? row.n;
  return first === undefined ? ends >= from && begins <= to : n >= first && n <= last;
}

/**
 * First those in which something is wrong or gone only for a moment, for at the end of the sentence nobody finds it; then the others.
 * @param {object | object[]} [asked] only those in which something changes in this stretch or one of these, { from, to } in seconds, or that are these sentences, { first, last } by their numbers
 * @returns {{ row: object, times: number[], window: [number, number, number], fleeting: string[] }[]} row: of the storyboard; times: from just before the first change to just after the last one, without the time between them; window: the part of the frame in which something changes: x, y and width; fleeting: what is so only for a moment
 */
export function strips(film, asked = {}) {
  if (!film.lines.length || film.broken) return [];
  const list = [asked].flat();
  const within = all(film).filter((strip) => list.some((one) => isIn(strip, one)));
  return [
    ...within.filter((strip) => strip.fleeting.length),
    ...within.filter((strip) => !strip.fleeting.length),
  ];
}

/**
 * The same of stretches that the author names, in their order.
 * @param {{ from: number, to: number }[]} list
 * @returns {{ rows: object[], times: number[], window: [number, number, number] }[]} rows: the sentences that are spoken in it
 */
export const stretches = (film, list) =>
  list.map(({ from, to }) => {
    const times = spread([[from, to]], FRAMES_ASKED, film.duration);
    const rows = film.lines.length ? story(film) : [];
    return {
      rows: rows.filter(({ start, end }) => start < to && end > from),
      times,
      window: windowOf(film, times),
    };
  });
