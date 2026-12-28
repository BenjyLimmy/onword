// onword look new.mp4 --against old.mp4: where two films that are made differ, so that after a small mend only that is looked at again.
import path from 'node:path';
import { filmFile, inPage } from '../film-file.js';
import { clock } from './clock.js';
import { compareFilms, SHIFTED_S } from './compare.js';
import { STEP_S } from './greys.js';
import { savePairs } from './pairs.js';
import { removeSheets } from './sheets.js';

const MOST_TOLD = 20;

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const stretchText = ({ from, to }) =>
  `${clock(from)} to ${clock(to + STEP_S)}   ${from.toFixed(1)} to ${(to + STEP_S).toFixed(1)} s`;

/** The first ones of a list, a line each, and how many more there are. */
function told(list, textOf) {
  const more = list.length - MOST_TOLD;
  return [
    ...list.slice(0, MOST_TOLD).map((one) => `  ${textOf(one)}`),
    ...(more > 0 ? [`  and ${more} more`] : []),
  ];
}

function saidText({ said, fresh, old }) {
  if (!fresh.said.length && !old.said.length) return ['neither has subtitles'];
  const { changed, shifted } = said;
  const lines = [];
  if (changed.length) {
    const one = changed.length === 1;
    lines.push(
      `${count(changed.length, 'sentence')} of the subtitles ${one ? 'differs' : 'differ'}:`,
    );
    lines.push(
      ...told(changed, ({ old, fresh }) => {
        if (!old) return `${fresh.n}, ${clock(fresh.from)}, only in the new one: "${fresh.text}"`;
        if (!fresh) return `${old.n}, ${clock(old.from)}, only in the old one: "${old.text}"`;
        return `${fresh.n}, ${clock(fresh.from)}: "${old.text}" is now "${fresh.text}"`;
      }),
    );
  }
  const [first] = shifted;
  if (!first && !changed.length) lines.push(`the subtitles are the same, ${fresh.said.length}`);
  if (first) {
    const by = first.fresh.from - first.old.from;
    lines.push(
      `from sentence ${first.fresh.n} on, at ${clock(first.fresh.from)}, the new one is at other seconds: that one begins ${Math.abs(by).toFixed(2)} s ${by > 0 ? 'later' : 'earlier'}`,
    );
  }
  return lines;
}

function soundText({ sound, said, until }) {
  if (!sound) return ['neither has sound'];
  if (sound.isOnlyIn) return [`only ${path.basename(sound.isOnlyIn.file)} has sound`];
  if (sound.isSame) return ['the sound is the same, to the byte'];
  const where = said.shifted.length
    ? ` up to ${clock(until)}, and is not compared behind that`
    : '';
  if (!sound.stretches.length) {
    return [where ? `the sound is the same${where}` : 'the sound is the same, encoded otherwise'];
  }
  return [
    `the sound differs in ${count(sound.stretches.length, 'stretch', 'stretches')}${where}:`,
    ...told(sound.stretches, stretchText),
  ];
}

function pictureText({ count: compared, until, stretches, last, said }) {
  const looked = `${count(compared, 'picture')}, ten a second up to ${clock(until)}`;
  const lines = stretches.length
    ? [
        `the pictures differ in ${count(stretches.length, 'stretch', 'stretches')}, of ${looked}:`,
        ...told(stretches, stretchText),
      ]
    : [`the pictures are the same, of ${looked}`];
  if (!said.shifted.length) return lines;
  const all = count(said.shifted.length, 'sentence');
  const found = `${last.length || 'none'} ${last.length > 1 ? 'differ' : 'differs'}`;
  lines.push(
    `behind that the last picture of each sentence was compared, of ${all}: ${found}`,
    ...told(last, ({ fresh, t, oldT }) => `${fresh.n}, ${clock(t)}, in the old one ${clock(oldT)}`),
  );
  return lines;
}

/** What is said of it, line by line. */
function differencesText(found) {
  const { fresh, old } = found;
  const by = fresh.duration - old.duration;
  const length =
    Math.abs(by) < SHIFTED_S
      ? [`both are ${clock(fresh.duration)} long`]
      : [`${clock(fresh.duration)} long, the old one ${clock(old.duration)}`];
  return [...length, ...pictureText(found), ...saidText(found), ...soundText(found)];
}

const isDifferent = ({ fresh, old, stretches, last, said, sound }) =>
  Boolean(
    stretches.length ||
      last.length ||
      said.changed.length ||
      said.shifted.length ||
      sound?.isOnlyIn ||
      sound?.stretches.length ||
      Math.abs(fresh.duration - old.duration) >= SHIFTED_S,
  );

/** Each place that differs, as the second in either film. */
const placesOf = ({ stretches, last }) => [
  ...stretches.map(({ t, box }) => ({ t, oldT: t, box })),
  ...last.map(({ t, oldT, box }) => ({ t, oldT, box })),
];

/** @returns {Promise<number>} the exit code: 1 when anything differs */
export async function lookAgainst(file, other) {
  const [{ full, folder }, { full: old }] = [await filmFile(file), await filmFile(other)];
  const found = await compareFilms(full, old);
  console.log(differencesText(found).join('\n'));
  await removeSheets(folder, 'against');
  const places = placesOf(found);
  if (!places.length) return isDifferent(found) ? 1 : 0;
  await inPage((view) => savePairs(view, found, places, { folder, name: 'against' }));
  return 1;
}
