// onword look new.mp4 --against old.mp4 --says 13,19: the same sentences of both side by side, whatever their seconds are.
import { filmFile, inPage } from '../film-file.js';
import { nameOfSays, readSays } from '../says.js';
import { clock } from './clock.js';
import { compareSentences } from './compare.js';
import { savePairs } from './pairs.js';
import { removeSheets } from './sheets.js';

function sentenceText({ fresh, old, oldT, isSame }) {
  const place = `  ${fresh.n}, ${clock(fresh.from)}`;
  if (!old) return `${place}: the old one does not say it: "${fresh.text}"`;
  const words = old.text === fresh.text ? '' : `, where it is "${old.text}"`;
  const picture = isSame ? 'the last picture is the same' : 'the last picture differs';
  return `${place}, in the old one ${old.n}, ${clock(old.from)}${words}: ${picture} (${clock(oldT)})`;
}

/** Two pictures of a sentence: at its middle, in the old film as long after its first word, and its last one. */
function placesOf({ fresh, old, t, oldT, box }) {
  const half = (fresh.to - fresh.from) / 2;
  const oldHalf = Math.min(half, old.to - old.from);
  return [
    { t: fresh.from + half, oldT: old.from + oldHalf },
    { t, oldT, box },
  ];
}

/** @returns {Promise<number>} the exit code: 1 when the last picture of one differs, or the old film does not say it */
export async function lookAtSaysAgainst(file, other, says) {
  const [{ full, folder }, { full: old }] = [await filmFile(file), await filmFile(other)];
  const found = await compareSentences(full, old, (said) => readSays(says, said).flat());
  const { sentences } = found;
  console.log(`of ${sentences.length === 1 ? 'one sentence' : `${sentences.length} sentences`}:`);
  console.log(sentences.map(sentenceText).join('\n'));
  const name = `against-${nameOfSays(says)}`;
  await removeSheets(folder, name);
  const places = sentences.filter((one) => one.old).flatMap(placesOf);
  if (places.length) await inPage((view) => savePairs(view, found, places, { folder, name }));
  return sentences.every(({ isSame }) => isSame) ? 0 : 1;
}
