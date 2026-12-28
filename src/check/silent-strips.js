// What happens while nobody speaks, for look --strips: no word says there what is to be seen, so each change that begins has a frame of its own.
import { inSeconds } from './wording.js';

const LEAST_S = 2; // a shorter silence is a rest between two sentences
const TOGETHER_S = 0.1; // changes that begin so close to each other are one
const JUST_S = 0.05;
const LEAST_CHANGES = 3; // fewer are seen in the five frames of the sentence
const WAYS = ['journey', 'move', 'arrange'];
const LONG_WAY_S = 0.5; // such a way has a frame in its middle too
const MANY = 20; // frames of one silence: beyond that no way has a middle

export const beginsIn = ({ from, to }, e) => e.t >= from - JUST_S && e.t < to - JUST_S;

/** The moments at which something begins, in their order, each with all that begins there. */
function beginnings(events) {
  const list = [];
  for (const e of events.toSorted((a, b) => a.t - b.t)) {
    const last = list.at(-1);
    if (last && e.t - last.t < TOGETHER_S) last.events.push(e);
    else list.push({ t: e.t, events: [e] });
  }
  return list;
}

/**
 * The silences between two rows of the storyboard, and after the last one, in which so much changes that five frames beside those of the sentence do not show it.
 * @param {object[]} events what can be seen, without what flows
 */
export const silencesOf = (film, rows, events) =>
  rows
    .map((before, i) => ({ before, from: before.end, to: rows[i + 1]?.start ?? film.duration }))
    .filter(({ from, to }) => to - from > LEAST_S)
    .map((one) => ({ ...one, own: events.filter((e) => beginsIn(one, e)) }))
    .filter(({ own }) => beginnings(own).length >= LEAST_CHANGES);

const middleOf = ({ events }) => {
  const way = events.find(({ kind, d }) => WAYS.includes(kind) && d > LONG_WAY_S);
  return way ? [way.t + way.d / 2] : [];
};

/** Just before the first change; and of each what it has led to when the next one begins. */
function momentsOf(events, end) {
  const all = beginnings(events);
  const over = Math.max(...events.map(({ t, d }) => t + d)) + JUST_S;
  const ends = all.map((_, i) => (all[i + 1]?.t ?? Math.min(over, end)) - 0.02);
  const withWays = all.flatMap((one, i) => [...middleOf(one).filter((t) => t < ends[i]), ends[i]]);
  return [all[0].t - JUST_S, ...(withWays.length < MANY ? withWays : ends)];
}

/**
 * The frames of one silence, `across` to a row.
 * @returns {{ row: object, times: number[] }[]} row: with what stands under the frames in place of a sentence
 */
export function rowsOfSilence(film, { before, from, to, own }, across) {
  const last = film.duration - 0.02;
  const times = momentsOf(own, to).map((t) => Math.min(Math.max(0, t), last));
  const count = Math.ceil(times.length / across);
  return Array.from({ length: count }, (_, i) => {
    const part = count > 1 ? `, ${i + 1} of ${count}` : '';
    const text = `nobody speaks for ${inSeconds(to - from)}, a frame for each change that begins${part}`;
    const line = own.find((e) => e.cue)?.cue.source ?? before.line.line;
    const row = {
      ...before,
      n: `after ${before.n}`,
      after: before.n,
      text,
      line: { ...before.line, line },
    };
    return { row, times: times.slice(i * across, (i + 1) * across) };
  });
}
