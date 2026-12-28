// Which effects of a film are heard.

import { COUNT_STEPS, KINDS, PRIORITY, unknownKind } from './effects.js';

const MIN_GAP_S = 0.12; // between two effects, always
const LAST_START_S = 0.02; // before the end of the film
const RUN_GAP_S = 0.4; // effects of one kind that follow each other faster are a run
const COUNT_GAP_S = 0.6; // after a longer pause a count begins its steps anew
const MOST_IN_A_PART = 10; // with more of them a new picture comes without a sound

// so many of a kind in a row are thinned, and get this spacing
const LONGEST_RUN = 3;
const RUN_SPACING_S = {
  arrive: 0.32,
  leave: 0.4,
  tick: 0.26,
  count: 0.22,
  write: 0.18,
  send: 0.4,
  ok: 0.5,
  no: 0.5,
};

function refuseBad(sound, i) {
  if (!sound || typeof sound !== 'object') throw new Error(`sounds[${i}] is not an object`);
  const { t, kind, gain = 1 } = sound;
  if (!(kind in PRIORITY)) throw new Error(`sounds[${i}]: ${unknownKind(kind)}`);
  if (!Number.isFinite(t))
    throw new Error(`sounds[${i}] (${kind}): t must be a number of seconds, got ${t}`);
  if (!Number.isFinite(gain) || gain < 0)
    throw new Error(`sounds[${i}] (${kind}): gain must be a number of 0 or more, got ${gain}`);
}

function runsOf(events) {
  const runs = [];
  for (const event of events) {
    const run = runs.at(-1);
    if (run && event.t - run.at(-1).t < RUN_GAP_S) run.push(event);
    else runs.push([event]);
  }
  return runs;
}

/** What is kept of a long run: its first, then one per spacing, softer, and its last. */
function thinned(run) {
  const end = run.at(-1);
  const kept = [run[0]];
  for (const event of run) {
    if (event.t - kept.at(-1).t >= RUN_SPACING_S[event.kind]) kept.push(event);
  }
  if (kept.at(-1) !== end) {
    const isFar = end.t - kept.at(-1).t >= MIN_GAP_S * 2;
    if (!isFar && kept.length > 1) kept.pop();
    kept.push(end);
  }
  for (const event of kept.slice(1)) event.gain *= event === end ? 0.85 : 0.7;
  return kept;
}

function withoutLongRuns(events) {
  const dropped = new Set();
  for (const kind of KINDS) {
    for (const run of runsOf(events.filter((event) => event.kind === kind))) {
      if (run.length <= LONGEST_RUN) continue;
      const kept = new Set(thinned(run));
      for (const event of run) if (!kept.has(event)) dropped.add(event);
    }
  }
  return events.filter((event) => !dropped.has(event));
}

const mattersMore = (a, b) =>
  PRIORITY[a.kind] > PRIORITY[b.kind] || (PRIORITY[a.kind] === PRIORITY[b.kind] && a.gain > b.gain);

const tooClose = (event, last) => last && event.t - last.t < MIN_GAP_S;

function apart(events) {
  const kept = [];
  for (const event of events) {
    const last = kept.at(-1);
    if (tooClose(event, last)) {
      if (!mattersMore(event, last)) continue;
      kept.pop();
      if (tooClose(event, kept.at(-1))) continue;
    }
    kept.push(event);
  }
  return kept;
}

function stepCounts(events) {
  let step = 0;
  let last = -Infinity;
  for (const event of events) {
    if (event.kind !== 'count') continue;
    step = event.t - last > COUNT_GAP_S ? 0 : step + 1;
    event.variant = step % COUNT_STEPS.length;
    last = event.t;
  }
}

const inOrder = (sounds, duration) =>
  sounds
    .map(({ gain = 1, ...sound }, i) => ({ ...sound, gain, i }))
    .filter(({ t }) => t >= 0 && t < duration - LAST_START_S)
    .sort((a, b) => a.t - b.t || a.i - b.i);

const thinnedOut = (sounds, duration) => apart(withoutLongRuns(inOrder(sounds, duration)));

/** The sounds without those of new pictures, in every part of the film in which too many would be heard. */
function withoutPictures(sounds, duration) {
  const count = new Map();
  for (const { part } of thinnedOut(sounds, duration)) count.set(part, (count.get(part) ?? 0) + 1);
  return sounds.filter(
    ({ part, isPicture }) => !isPicture || (count.get(part) ?? 0) <= MOST_IN_A_PART,
  );
}

/**
 * Which effects play: none outside the film, few of a long run, never two at once.
 * @param {{ t, kind, gain?, part?, isPicture? }[]} sounds part: of the film, by its number; isPicture: show() asks for it, and not the author
 */
export function schedule(sounds, duration) {
  sounds.forEach(refuseBad);
  const heard = thinnedOut(withoutPictures(sounds, duration), duration);
  stepCounts(heard);
  return heard;
}
