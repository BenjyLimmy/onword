// again.js <film.js> <lines.json>: the voice runs this when its turn has come and the film file was changed while it waited.
import { writeFileSync } from 'node:fs';
import { lineText } from '../problems.js';
import { plain } from '../voice/index.js';
import { inPage, open } from './film-file.js';

const [file, out] = process.argv.slice(2);

try {
  const film = await inPage((view) => open(view, file));
  const [wrong] = film.problems;
  if (wrong && (film.failed || !film.lines.length)) {
    throw new Error(`line ${lineText(wrong.line)}: ${wrong.what}`);
  }
  if (!film.lines.length) throw new Error('nobody says anything in it');
  writeFileSync(out, JSON.stringify(plain(film)));
} catch (error) {
  console.error(error.message.split('\n')[0]);
  process.exit(1);
}
process.exit(0);
