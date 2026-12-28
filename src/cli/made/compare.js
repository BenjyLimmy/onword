// Where two films that are made differ: in their pictures, their sentences and their sound.
import { run, Stop } from '../../system/index.js';
import { pairUp } from '../compare-words.js';
import { difference, greys, lastPictures, STEP_S } from './greys.js';
import { readMade } from './made-film.js';

/** Two moments that differ, so close to each other, are one stretch. */
const ONE_STRETCH_S = 0.35;
/** A sentence that begins so much later or earlier than in the other film stands at another time. */
export const SHIFTED_S = 0.03;
/** The sound is compared at this rate, and heard to differ from this share of the full scale on. */
const RATE = 8000;
const HEARD = 0.004;

/** Stretches of the seconds that differ. Of each its moment of largest difference. */
function stretchesOf(moments) {
  const stretches = [];
  for (const { t, size, box } of moments) {
    const last = stretches.at(-1);
    if (!last || t - last.to > ONE_STRETCH_S) {
      stretches.push({ from: t, to: t, t, size, box });
      continue;
    }
    last.to = t;
    if (size > last.size) Object.assign(last, { t, size, box });
  }
  return stretches;
}

/** Where the pictures differ up to a second, compared at the same seconds. */
async function comparePictures(fresh, old, until) {
  const moments = [];
  let count = 0;
  for await (const [a, b] of greys([fresh.file, old.file], until)) {
    const found = difference(a, b);
    if (found) moments.push({ t: count * STEP_S, size: found.count, box: found.box });
    count += 1;
  }
  return { count, stretches: stretchesOf(moments) };
}

const streamOf = async ({ file }, ...words) => {
  const { out } = await run(
    'ffmpeg',
    ['-v', 'error', '-nostdin', '-i', file, '-map', '0:a:0', ...words, '-'],
    { raw: true },
  );
  return out;
};

/** Where the sound differs up to a second, or null when there is none in either. */
async function compareSound(fresh, old, until) {
  if (fresh.isHeard !== old.isHeard) return { isOnlyIn: fresh.isHeard ? fresh : old };
  if (!fresh.isHeard) return null;
  const both = [fresh, old];
  const sums = await Promise.all(both.map((made) => streamOf(made, '-c', 'copy', '-f', 'md5')));
  if (sums[0].equals(sums[1])) return { isSame: true, stretches: [] };
  const as = ['-ac', '1', '-ar', String(RATE), '-f', 's16le'];
  const [a, b] = await Promise.all(both.map((made) => streamOf(made, ...as)));
  const step = RATE * STEP_S;
  const most = Math.min(a.length, b.length, 2 * RATE * until);
  const moments = [];
  for (let k = 0; (k + 1) * step * 2 <= most; k++) {
    let sum = 0;
    for (let i = k * step; i < (k + 1) * step; i++) {
      sum += (a.readInt16LE(2 * i) - b.readInt16LE(2 * i)) ** 2;
    }
    const size = Math.sqrt(sum / step) / 32768;
    if (size > HEARD) moments.push({ t: k * STEP_S, size });
  }
  return { stretches: stretchesOf(moments) };
}

/** The sentences of both, side by side, and from which on they stand at other times. */
function compareSaid(fresh, old) {
  const pairs = pairUp(old.said, fresh.said).map(({ a, b }) => ({ old: a?.row, fresh: b?.row }));
  const isShifted = ({ old, fresh }) => old && fresh && Math.abs(fresh.from - old.from) > SHIFTED_S;
  const at = pairs.findIndex(isShifted);
  return {
    pairs,
    changed: pairs.filter(({ old, fresh }) => old?.text !== fresh?.text),
    shifted: at < 0 ? [] : pairs.slice(at).filter(({ old, fresh }) => old && fresh),
  };
}

/** The last picture of each of these sentences in both films: when it is there, whether it is the same, and else where it differs. */
async function compareLast(fresh, old, pairs) {
  const [news, olds] = [await lastPictures(fresh), await lastPictures(old)];
  return pairs.map((pair) => {
    const [a, b] = [news[pair.fresh.n - 1], olds[pair.old.n - 1]];
    const found = difference(a.grey, b.grey);
    return { ...pair, t: a.t, oldT: b.t, isSame: !found, box: found?.box };
  });
}

async function bothOf(file, other) {
  const [fresh, old] = await Promise.all([file, other].map(readMade));
  if (fresh.width * old.height !== fresh.height * old.width) {
    throw new Stop(
      `they have other shapes, ${fresh.width} × ${fresh.height} and ${old.width} × ${old.height}, so they cannot be compared`,
    );
  }
  return { fresh, old };
}

/**
 * @param {(said: object[]) => object[]} choose which of the sentences of the new film
 * @returns {Promise<{ fresh, old, sentences: object[] }>} of each its row in both films, `old` where that one says it, and what compareLast finds
 */
export async function compareSentences(file, other, choose) {
  const { fresh, old } = await bothOf(file, other);
  const wanted = new Set(choose(fresh.said).map(({ n }) => n));
  const pairs = compareSaid(fresh, old).pairs.filter((pair) => wanted.has(pair.fresh?.n));
  const inBoth = pairs.filter((pair) => pair.old);
  const compared = inBoth.length ? await compareLast(fresh, old, inBoth) : [];
  const alone = pairs.filter((pair) => !pair.old);
  const sentences = [...compared, ...alone].sort((a, b) => a.fresh.n - b.fresh.n);
  return { fresh, old, sentences };
}

/**
 * @returns {Promise<{ fresh, old, count: number, until: number, stretches: object[], last: object[], said: object, sound: object | null }>}
 *   count: the pictures compared at the same second, up to `until`; stretches: where they differ; last: the sentences behind that with another last picture
 */
export async function compareFilms(file, other) {
  const { fresh, old } = await bothOf(file, other);
  const said = compareSaid(fresh, old);
  const [first] = said.shifted;
  const until = Math.min(
    ...[fresh.duration, old.duration],
    ...(first ? [first.fresh.from, first.old.from] : []),
  );
  const [pictures, sound] = [
    await comparePictures(fresh, old, until),
    await compareSound(fresh, old, until),
  ];
  const compared = first ? await compareLast(fresh, old, said.shifted) : [];
  const last = compared.filter(({ isSame }) => !isSame);
  return { fresh, old, until, ...pictures, last, said, sound };
}
