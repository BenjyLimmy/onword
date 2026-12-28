// A state that is a step and goes there as an amount does: from the third word to the first a drawing shows the second one on the way, and that was never so.
import { bare, short } from '../problems.js';
import { itemsOf } from './drawn-items.js';
import { oncePerFilm } from './once.js';

const LOOK_S = 0.05;
const READ_S = 0.7; // what stands longer is there to be read: a drawing that goes through its phases
const LEAST_S = 0.05;
const STEPS = [2, 9]; // from one whole number to another: what goes further is an amount
const SEEN = 0.3; // of its strength
const MOST = 3; // texts that are told

const isWord = (text) => /\p{L}{2}/u.test(text) && !/\d/.test(text);
const isCount = (text) => /^\d+$/.test(text);

/** Whether a number goes from one step to another that is not the next one. */
function skips({ track, t, d }) {
  const [from, to] = [track.at(t), track.at(t + d)];
  if (!Number.isInteger(from) || !Number.isInteger(to)) return false;
  const far = Math.abs(to - from);
  return far >= STEPS[0] && far <= STEPS[1];
}

const isJump = ({ node, t }) => (node?.jumps ?? []).some((jump) => jump.t === t);

const textsAt = (film, node, t) =>
  new Set(
    film
      .drawn(t)
      .filter((entry) => entry.node === node)
      .flatMap(itemsOf)
      .filter(({ kind, alpha }) => kind === 'text' && alpha > SEEN)
      .map(({ text }) => text.trim()),
  );

/** The texts that this drawing shows only between the two moments: text -> seconds. */
function onlyBetween(film, node, { t, d }, [before, after]) {
  const count = Math.max(4, Math.ceil(d / LOOK_S));
  const seconds = new Map();
  for (let i = 1; i < count; i++) {
    for (const text of textsAt(film, node, t + (d * i) / count)) {
      if (before.has(text) || after.has(text)) continue;
      seconds.set(text, (seconds.get(text) ?? 0) + d / count);
    }
  }
  return seconds;
}

/** The words that one of the two moments has alone: what it goes from, or to. */
const wordsOnlyIn = (texts, other) =>
  [...texts].filter((text) => isWord(text) && !other.has(text)).map((text) => `"${short(text)}"`);

const drawingsWith = (film, { node, t }) =>
  node
    ? [node]
    : film.nodes.filter(
        (one) =>
          one.def.name === 'custom' && one.homes.length && film.at(t, () => film.presence(one)) > 0,
      );

/** What one drawing shows on the way of the changes that begin at one moment, as a note, or nothing. */
function noteOn(film, node, changes) {
  const [{ cue, t }] = changes;
  const d = Math.max(...changes.map((change) => change.d));
  const ends = [textsAt(film, node, t), textsAt(film, node, t + d)];
  const between = [...onlyBetween(film, node, { t, d }, ends)];
  const words = between.filter(([text, s]) => isWord(text) && s >= LEAST_S && s < READ_S);
  if (!words.length) return [];
  const [[, longest]] = words.toSorted((a, b) => b[1] - a[1]);
  const [from, to] = [wordsOnlyIn(ends[0], ends[1]), wordsOnlyIn(ends[1], ends[0])];
  const way = from.length && to.length ? ` on the way from ${from[0]} to ${to[0]}` : ' on the way';
  const names = words.slice(0, MOST).map(([text]) => `"${short(text)}"`);
  const counts = between.map(([text]) => text).filter(isCount);
  const beside = counts.length ? `, and so do ${counts.slice(0, STEPS[1]).join(', ')}` : '';
  const stand = names.length > 1 ? 'stand' : 'stands';
  const states = changes.flatMap(({ track }) => {
    const name = node.names.find((one) => node.tracks[one] === track);
    return name ? [{ name, value: track.at(t + d) }] : [];
  });
  const patch = states.map(({ name, value }) => `${name}: ${value}`).join(', ') || '...';
  const named = states.map(({ name }) => `'${name}'`).join(', ');
  const steps =
    named && node.def.name === 'custom'
      ? `; or write steps: [${named}] beside its state, and every .to() does that`
      : '';
  return [
    {
      line: cue?.source ?? film.lines.find((line) => line.start > t)?.line ?? 0,
      t,
      until: t + d,
      words: new Set(words.map(([text]) => text)),
      text: `${names.join(', ')} ${stand} in ${bare(node, film, t)} for ${longest.toFixed(1)} s${way}${beside}: it is never so there. A number that chooses a word, or a count that begins again, is no amount that goes there: .jump({ ${patch} }) lets the old fade out and the new fade in${steps}`,
    },
  ];
}

/** One entry for all that one drawing does at one moment: its note, `until` when it goes on, and all the `words` that are seen on the way only. */
export const passages = oncePerFilm((film) => {
  const changes = film.trackChanges.filter(
    (change) => !change.isUnseen && skips(change) && !isJump(change),
  );
  const each = changes.flatMap((change) =>
    drawingsWith(film, change).map((node) => ({ node, change })),
  );
  const together = Map.groupBy(
    each,
    ({ node, change }) => `${film.nodes.indexOf(node)}|${change.t}`,
  );
  return [...together.values()].flatMap((all) =>
    noteOn(
      film,
      all[0].node,
      all.map(({ change }) => change),
    ),
  );
});

export const passedThrough = (film) =>
  passages(film).map(({ line, t, text }) => ({ line, t, text }));
