// onword words: what can be said of the narration before anything is drawn, of a film file or of a table of sentences.
import { readFile } from 'node:fs/promises';
import { judgeWords, partsOfFilm, secondsOf } from '../../check/index.js';
import { Stop } from '../../system/index.js';
import { filmFile, inPage, open } from '../film-file.js';
import { reportProblems } from '../report.js';
import { reportWords } from '../report-words.js';
import { readWordTable } from '../word-table.js';

const CARD_S = 3; // what the card of a part takes, with the rest before it

/** The parts of a table of words, each with its estimated seconds. */
function partsOfTable(source, file) {
  const parts = readWordTable(source);
  if (!parts.length) {
    throw new Stop(
      `${file} has no table of sentences: | n | voice | sentence |, with a number in each row, and narrator or learner as the voice`,
    );
  }
  return parts.map(({ title, rows }) => {
    const card = /^(part\b|\d+\s*[.:)])/i.test(title) ? CARD_S : 0;
    const seconds = rows.reduce((sum, row) => sum + secondsOf(row) + row.rest, card);
    return { title, rows, seconds };
  });
}

async function openFilm(full) {
  return inPage(async (view) => {
    const film = await open(view, full);
    if (film.failed) {
      reportProblems(film);
      throw new Stop('the film stopped there, so its words were not read', 1);
    }
    return film;
  });
}

export async function words([file]) {
  const isTable = /\.(md|markdown|txt)$/i.test(file ?? '');
  if (isTable) {
    const source = await readFile(file, 'utf8').catch(() => {
      throw new Stop(`there is no file ${file}`);
    });
    const parts = partsOfTable(source, file);
    reportWords({ parts, isTable, ...judgeWords(parts.flatMap(({ rows }) => rows)) });
    return;
  }
  const { full } = await filmFile(file);
  const parts = partsOfFilm(await openFilm(full));
  if (!parts.some(({ rows }) => rows.length)) throw new Stop('nobody speaks in this film');
  reportWords({ parts, isTable, ...judgeWords(parts.flatMap(({ rows }) => rows)) });
}
