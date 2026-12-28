// onword look: frames of a film, one by one and side by side, and the numbers behind them.
import { readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { Stop } from '../../system/index.js';
import { chooseSpeaker } from '../../voice/index.js';
import { filmFile, inPage, openSpoken } from '../film-file.js';
import { readSeconds } from '../made/clock.js';
import { lookAtMade } from '../made/look-at-made.js';
import { savePicture } from '../pictures.js';
import { reportNumbers, reportProblems } from '../report.js';
import { nameOfSays, SAYS_ALONE, saidIn, stretchesOfSays } from '../says.js';

const FRAMES = 12; // of a stretch
const NAMED = 6; // a file of so many frames has every second in its name

const nameOf = (t) => t.toFixed(2).padStart(6, '0');

/** A stretch as it is given, `as` these words, in seconds: { from, to }. That of some sentences has its seconds already. */
function readStretch({ from, to, as = `--from ${from} --to ${to}`, ...others }, duration) {
  if (others.first) return { from, to, ...others };
  const first = readSeconds(from);
  const last = Math.min(readSeconds(to), duration);
  if (first >= 0 && last > first) return { from: first, to: last };
  throw new Stop(
    `${as}: give two seconds, the later one last; the film lasts ${duration.toFixed(1)} s`,
  );
}

/** The seconds from `from` to `to`, evenly spread. */
function stretch(given, duration) {
  const { from: first, to: last } = readStretch(given, duration);
  return Array.from({ length: FRAMES }, (_, i) => first + ((last - first) * i) / (FRAMES - 1));
}

/** Named by its seconds, so that the next look leaves it there. */
function nameOfAll(times) {
  if (times.length <= NAMED) return `look-${times.map(nameOf).join('-')}`;
  return `look-${nameOf(times[0])}-${nameOf(times.at(-1))}-${times.length}`;
}

/** The stretches among the words, `83-89` or `1:20-1:26.5`; none when the words are seconds. */
function stretchesOf(words) {
  const list = words.flatMap((word) => {
    const [, from, to] = /^([\d:.]+)-([\d:.]+)$/.exec(word) ?? [];
    return from ? [{ from, to, as: word }] : [];
  });
  if (list.length && list.length < words.length) {
    throw new Stop('give seconds or stretches, not both: 12 14.5, or 83-89 120-124');
  }
  return list;
}

function secondOf(word) {
  const second = readSeconds(word);
  if (second >= 0) return second;
  throw new Stop(
    `"${word}" is not a second of the film: give seconds, or --from a --to b, or stretches: 83-89 120-124`,
  );
}

/** Ends the name of each picture in a theme that was asked for, so that one does not replace another. */
const endOf = (theme) => (theme ? `-${theme}` : '');

/** What is asked for by the numbers of sentences: one stretch, several, or their strips. */
function sentencesAsked({ says, strips }, film) {
  const list = stretchesOfSays(says, saidIn(film), film.duration);
  const as = { times: [], name: nameOfSays(says) };
  if (strips) return { ...as, kind: 'strips', many: list, name: `strips-${as.name}` };
  return list.length > 1 ? { ...as, kind: 'stretches', many: list } : { ...as, one: list[0] };
}

/** The sheets of sentences: what they are asked for with, and what the author has to ask of them. */
const SHEETS = {
  words: {
    none: 'nobody speaks in this film, so there is no sentence to look at',
    ask: 'of each frame: what does it claim by itself, and does the sentence under it say that? above: the middle of the sentence, where what comes late is still missing',
  },
  strips: {
    none: 'nothing goes anywhere and nothing changes there while somebody speaks',
    ask: 'of each row: who sends what goes, and is that still alive? does each thing change at its words, and in their order?',
  },
  stretches: {
    ask: 'of each stretch, from left to right and then the second line: is there anything in one frame that is in none beside it, and does anything lie on something else?',
  },
};

/** The name of the sheets, without their number: a stretch has its seconds in it, so that another look leaves them there. */
function sheetsOf(kind, asked) {
  const list = [asked].flat().filter(({ from }) => from !== undefined);
  const names = list.map(({ from, to }) => `${nameOf(from)}-${nameOf(to)}`);
  if (names.length <= NAMED / 2) return [kind, ...names].join('-');
  return [kind, nameOf(list[0].from), nameOf(list.at(-1).to), names.length].join('-');
}

/** Removes the sheets of the same sentences as they were in this theme: there may have been more. */
async function removeSheets(name, folder, theme) {
  const names = await readdir(folder).catch(() => []);
  const sheet = new RegExp(`^${name.replaceAll('.', '\\.')}-\\d+${endOf(theme)}\\.png$`);
  const old = names.filter((name) => sheet.test(name));
  await Promise.all(old.map((name) => rm(path.join(folder, name))));
}

/** The sentences whose strips stand first, and why. */
function reportFleeting(rows) {
  if (!rows.length) return;
  console.log(
    `read the first ${rows.length > 1 ? `${rows.length} rows` : 'row'}: something is so there only for a moment, and the end of the sentence does not show it`,
  );
  for (const { n, t, what } of rows) console.log(`  ${n}, ${t.toFixed(1)} s: ${what.join('; ')}`);
}

/** Every sentence with its frames, one sheet after the other. */
async function saveSheets(view, kind, { folder, theme, stretch, save, name: given }) {
  const name = given ?? sheetsOf(kind, stretch);
  await removeSheets(name, folder, theme);
  let count = 0;
  for (;;) {
    const data = await view.call(kind, count, theme, stretch);
    if (!data) break;
    count += 1;
    await save(`${name}-${count}`, data);
  }
  if (!count) throw new Stop(SHEETS[kind].none);
  if (kind === 'strips') reportFleeting(await view.call('fleeting', stretch));
  console.log(SHEETS[kind].ask);
}

/** Which sheets of sentences are asked for, if any: 'words' or 'strips'. */
function kindOf({ words, strips, from, to }, times) {
  if (words && strips) throw new Stop('--words or --strips, not both');
  if (words && (times.length || from !== undefined || to !== undefined)) {
    throw new Stop('--words shows every sentence: give no seconds with it');
  }
  if (strips && times.length) {
    throw new Stop(
      '--strips shows what happens in sentences: give no seconds with it, or --from a --to b',
    );
  }
  const kind = (words && 'words') || (strips && 'strips');
  if (from === undefined && to === undefined && !times.length && !kind) {
    throw new Stop('give seconds, or --from a --to b, or --words, or --strips, or --says 98-101');
  }
  return kind;
}

const isMade = (file) => /\.(mp4|m4v|mov|mkv|webm)$/i.test(file ?? '');

/** Which of the options are for an mp4 alone, and what they are written like. */
const OF_AN_MP4 = { every: '--every 2', phone: '--phone', against: '--against old.mp4' };

export async function look([file, ...seconds], options) {
  if (isMade(file)) return lookAtMade(file, seconds, options);
  const wrong = Object.keys(OF_AN_MP4).find((name) => options[name] !== undefined);
  if (wrong) throw new Stop(`${OF_AN_MP4[wrong]} is for a film that is made: look film.mp4`);
  return lookAtFile(file, seconds, options);
}

/** What is asked for: single seconds, one stretch, several of them, or the sheets of a kind. */
function askedFor(seconds, options) {
  const { from, to } = options;
  const many = stretchesOf(seconds);
  const times = many.length ? [] : seconds.map(secondOf);
  const kind = kindOf(options, seconds);
  if ((from === undefined) !== (to === undefined)) {
    throw new Stop('--from and --to belong together: --from 66 --to 68');
  }
  if (many.length && from !== undefined) {
    throw new Stop('stretches as 83-89, or --from a --to b, not both');
  }
  if (many.length > 1) return { times, kind: 'stretches', many };
  const [one = from === undefined ? undefined : { from, to }] = many;
  return { times, kind, one };
}

async function lookAtFile(file, seconds, options) {
  const { theme, voice } = options;
  const speaker = chooseSpeaker(voice);
  const { full, folder } = await filmFile(file);
  const { says } = options;
  const isTimed = [options.from, options.to, options.words].some((given) => given !== undefined);
  if (says !== undefined && (seconds.length || isTimed)) throw new Stop(SAYS_ALONE);
  const inSeconds = says === undefined && askedFor(seconds, options);
  await inPage(async (view) => {
    const { film } = await openSpoken(view, full, speaker);
    if (film.failed) {
      reportProblems(film);
      throw new Stop('the film stopped there, so nothing was drawn', 1);
    }
    const save = async (name, data) => {
      const out = path.join(folder, `${name}${endOf(theme)}.png`);
      await savePicture(out, data);
      console.log(out);
    };
    const { times, kind, one, many, name } = inSeconds || sentencesAsked(options, film);
    const frames = one ? stretch(one, film.duration) : [];
    const list = many?.map((given) => readStretch(given, film.duration));
    const found = await view.call('problemsAt', kind ? undefined : [...frames, ...times]);
    reportProblems(found);
    if (found.isUndrawn) throw new Stop('a drawing cannot be drawn so, so nothing was drawn', 1);
    if (kind) {
      const within = list ?? { from: frames[0], to: frames.at(-1) };
      await saveSheets(view, kind, { folder, theme, stretch: within, save, name });
      return;
    }
    await saveFrames(view, { full, frames, times, theme, save, name });
  });
}

/** A stretch in one picture, or each second by itself and then all of them side by side. */
async function saveFrames(view, { full, frames, times, theme, save, name: given }) {
  const numbered = frames.length ? frames : times;
  reportNumbers(await view.call('numbers', numbered), numbered, await readFile(full, 'utf8'));
  if (frames.length) {
    const name = given ?? `${nameOf(frames[0])}-${nameOf(frames.at(-1))}`;
    await save(name, await view.call('tiles', frames, theme));
  }
  for (const t of times) await save(nameOf(t), await view.call('look', t, theme));
  if (times.length > 1) await save(nameOfAll(times), await view.call('tiles', times, theme));
}
