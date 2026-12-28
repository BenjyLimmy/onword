// onword look film.mp4: frames of a film that is made, in sheets that can be read, each with its second and the sentence that is spoken there.
import { Stop } from '../../system/index.js';
import { filmFile, inPage } from '../film-file.js';
import { nameOfSays, SAYS_ALONE, stretchesOfSays } from '../says.js';
import { clock, readSeconds } from './clock.js';
import { lastPictures } from './greys.js';
import { lookAgainst } from './look-against.js';
import { readMade } from './made-film.js';
import { lookAtSaysAgainst } from './says-against.js';
import { drawn, framesAt, inOrder, removeSheets, save } from './sheets.js';

/**
 * Whoever looks at a sheet sees at most about 1900 px of it: so wide are the frames that letters of
 * 52 px in the film are 17 px high on it. A phone held upright shows the film 390 px wide.
 */
const SHEET = { width: 620, columns: 3, rows: 4 };
const PHONE = { width: 390, columns: 4, rows: 5 };
const MOST_SHEETS = 100;
const IN_A_STRETCH = 12; // frames of --from --to without --every
/** Options of `look` that need the film file, or a theme or a voice that the mp4 has already. */
const OF_THE_FILE = ['strips', 'theme', 'voice'];

const nameOf = (t) => t.toFixed(2).padStart(6, '0');

/** What is asked for that an mp4 cannot give. */
function refuse({ every, words, from, to, says, ...others }, seconds) {
  const other = OF_THE_FILE.find((name) => others[name] !== undefined);
  if (other === 'strips') throw new Stop('--strips needs the film file: look film.js --strips');
  if (other === 'voice') throw new Stop('the mp4 has its voice already: leave --voice out');
  if (other) throw new Stop('the mp4 has its theme already: leave --night and --paper out');
  const isTimed = seconds.length || words || every !== undefined || from !== undefined;
  if (says !== undefined && (isTimed || to !== undefined)) throw new Stop(SAYS_ALONE);
  if (words && every !== undefined) throw new Stop('--words or --every, not both');
  if ((from === undefined) !== (to === undefined)) {
    throw new Stop('--from and --to belong together: --from 66 --to 68');
  }
  if (seconds.length && (words || every !== undefined || from !== undefined)) {
    throw new Stop('give seconds, or --every, --words, --from a --to b, not both');
  }
  if (!isTimed && says === undefined) {
    throw new Stop(
      'give --every 2 for a frame each 2 s, or seconds, or --from a --to b, or --says 98-101, or --words',
    );
  }
}

function secondOf(word, { duration }) {
  const second = readSeconds(word);
  if (second <= duration) return second;
  throw new Stop(
    `"${word}" is not a second of the film, which lasts ${clock(duration)}: give 506.4 or 8:26.4`,
  );
}

/** From where to where the film is looked at. */
function rangeOf({ from, to }, made) {
  if (from === undefined) return { first: 0, last: made.duration };
  const [first, last] = [from, to].map((word) => secondOf(word, made));
  if (last > first) return { first, last };
  throw new Stop(`--from ${from} --to ${to}: give two seconds, the later one last`);
}

function eachSeconds(every, { first, last }, { fps }) {
  const step = Number(every);
  if (!(step * fps >= 0.99)) {
    throw new Stop(
      `--every ${every}: give seconds, at least the ${(1 / fps).toFixed(3)} of a frame`,
    );
  }
  const count = Math.floor((last - first) / step + 1e-6) + 1;
  const times = Array.from({ length: count }, (_, i) => first + i * step);
  // at its very end there is no frame any more
  return times.filter((t) => t < last || t < 1 / fps || last - first < step);
}

/** The seconds of the frames of a stretch. */
const evenly = ({ from, to }) =>
  Array.from({ length: IN_A_STRETCH }, (_, i) => from + (i * (to - from)) / (IN_A_STRETCH - 1));

/** Which seconds are looked at, and how the sheets of them are called. */
async function chosen({ every, words, from, to, says }, seconds, made) {
  if (says !== undefined) {
    const stretches = stretchesOfSays(says, made.said, made.duration);
    return { times: stretches.flatMap(evenly), name: nameOfSays(says), isOne: true };
  }
  const range = rangeOf({ from, to }, made);
  const stretch = from === undefined ? '' : `-${nameOf(range.first)}-${nameOf(range.last)}`;
  if (seconds.length) {
    const times = seconds.map((word) => secondOf(word, made));
    const name = times.length > 6 ? [times[0], times.at(-1)] : times;
    return { times, name: `look-${name.map(nameOf).join('-')}`, isOne: true };
  }
  if (words) {
    if (!made.said.length) throw new Stop('the mp4 has no subtitles, so there is no sentence');
    const last = await lastPictures(made);
    const own = made.said.filter(({ from, to }) => to > range.first && from < range.last);
    if (!own.length) throw new Stop('nobody speaks there');
    return { times: own.map(({ n }) => last[n - 1].t), said: own, name: `words${stretch}` };
  }
  if (every !== undefined) {
    return { times: eachSeconds(every, range, made), name: `every-${every}${stretch}` };
  }
  const times = evenly({ from: range.first, to: range.last });
  return { times, name: stretch.slice(1), isOne: true };
}

const columnsFor = (count, most) => (count === 4 ? 2 : Math.min(count, most));

/** The frames in their full size, one file for each. */
async function saveSingle(view, made, times, { folder, phone }) {
  const width = phone ? PHONE.width : made.width;
  for (const t of times) {
    const frames = await framesAt(view, made, [t], { width });
    await save(folder, `${nameOf(t)}${phone ? '-phone' : ''}`, await drawn(view, frames));
  }
}

/** All the frames on sheets. The only sheet of single seconds or of a stretch has no number. */
async function saveSheets(view, made, { times, said, name, isOne }, { folder, size }) {
  const most = size.columns * size.rows;
  const starts = Array.from({ length: Math.ceil(times.length / most) }, (_, i) => i * most);
  if (!isOne) await removeSheets(folder, name);
  const sheets = inOrder(starts, async (at) => {
    const [own, sentences] = [times, said].map((list) => list?.slice(at, at + most));
    const frames = await framesAt(view, made, own, { width: size.width, said: sentences });
    return drawn(view, frames, columnsFor(own.length, size.columns));
  });
  let count = 0;
  for await (const data of sheets) {
    count += 1;
    await save(folder, isOne && starts.length === 1 ? name : `${name}-${count}`, data);
  }
}

function lengthText({ duration, said }) {
  const sentences = `${said.length || 'no'} ${said.length === 1 ? 'sentence' : 'sentences'}`;
  return `${clock(duration)} long, ${sentences} in its subtitles`;
}

function lookAtOther(file, seconds, { against, says, ...others }) {
  if (seconds.length || Object.values(others).some((value) => value !== undefined)) {
    throw new Stop('--against takes the other mp4, and --says 13,19, and nothing more');
  }
  return says === undefined ? lookAgainst(file, against) : lookAtSaysAgainst(file, against, says);
}

/** @returns {Promise<number | undefined>} the exit code, when there is one to tell */
export async function lookAtMade(file, seconds, options) {
  if (options.against !== undefined) return lookAtOther(file, seconds, options);
  refuse(options, seconds);
  const { full, folder } = await filmFile(file);
  const made = await readMade(full);
  const { phone } = options;
  const size = phone ? PHONE : SHEET;
  const wanted = await chosen(options, seconds, made);
  const sheets = Math.ceil(wanted.times.length / (size.columns * size.rows));
  if (sheets > MOST_SHEETS) {
    throw new Stop(
      `that is ${wanted.times.length} frames on ${sheets} sheets: take fewer, or a stretch with --from a --to b`,
    );
  }
  console.log(lengthText(made));
  const name = phone ? `${wanted.name}-phone` : wanted.name;
  await inPage(async (view) => {
    if (seconds.length) await saveSingle(view, made, wanted.times, { folder, phone });
    if (seconds.length !== 1) await saveSheets(view, made, { ...wanted, name }, { folder, size });
  });
}
