// The list of all parts on the cards of a film: from some part on it tells nothing new, and nobody speaks while it stands there.
import { lineText } from '../problems.js';

const FROM_PART = 4;
const SILENT_S = 5;

/** How long nobody speaks round the beginning of a part. */
function silenceAt(film, t) {
  const words = film.lines.flatMap((line) => line.words);
  const next = words.find(({ start }) => start >= t);
  const last = words.findLast(({ end }) => end <= t);
  return (next?.start ?? film.duration) - (last?.end ?? 0);
}

/** One note with all of them. */
export function silentLists(film) {
  const parts = film.chapters
    .map((part, i) => ({ ...part, n: i + 1, silent: silenceAt(film, part.t) }))
    .filter(({ n, isListed, silent }) => n >= FROM_PART && isListed && silent > SILENT_S);
  if (!parts.length) return [];
  const each = parts.map(
    ({ n, silent, line }) => `part ${n} (line ${lineText(line)}) ${silent.toFixed(1)} s`,
  );
  const text = `the list of the parts stands there while nobody speaks: ${each.join(', ')}. After three cards it is known; { list: false } shows what the last part found, and this part alone: part('What does it cost?', { list: false })`;
  return [{ line: parts[0].line, t: parts[0].t, text }];
}
