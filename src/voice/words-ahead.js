// What the word lists of the built-in voice say of a film that nobody speaks yet: no model is loaded for it, and nothing is spoken.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { run, scratch } from '../system/index.js';
import { builtIn, runsHere } from './built-in.js';
import { plain } from './speak.js';

/**
 * @param {{ lines: object[], terms?: object }} film
 * @returns {Promise<{ guessed: object[], refused: object[] }>} as `speak` gives them; both empty where the built-in voice is not on this computer
 */
export async function wordsAhead(film) {
  const nothing = { guessed: [], refused: [] };
  if (!runsHere() || !film.lines.length) return nothing;
  const files = ['json', 'out.json'].map((end) => path.join(scratch(), `words.${end}`));
  writeFileSync(files[0], JSON.stringify(plain(film)));
  const [program, words] = builtIn.wordsOf(files);
  const ended = await run(program, words).catch(() => null);
  if (ended?.code !== 0 || !existsSync(files[1])) return nothing;
  return { ...nothing, ...JSON.parse(readFileSync(files[1], 'utf8')) };
}
