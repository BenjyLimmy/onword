// onword words: what can be said of the narration before anything is drawn, of a film file or of a table of sentences; and whether a film says what stands in its table.
import { readFile } from 'node:fs/promises';
import { judgeWords, partsOfFilm, secondsOf } from '../../check/index.js';
import { Stop } from '../../system/index.js';
import { compareWords } from '../compare-words.js';
import { filmFile, inPage, open } from '../film-file.js';
import { reportProblems } from '../report.js';
import { reportDifferences, reportWords } from '../report-words.js';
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

const isTable = (file) => /\.(md|markdown|txt)$/i.test(file ?? '');
const rowsOf = (parts) => parts.flatMap(({ rows }) => rows);

async function readTable(file) {
  const source = await readFile(file, 'utf8').catch(() => {
    throw new Stop(`there is no file ${file}`);
  });
  return partsOfTable(source, file);
}

async function readFilm(file) {
  const { full } = await filmFile(file);
  const parts = partsOfFilm(await openFilm(full));
  if (!rowsOf(parts).length) throw new Stop('nobody speaks in this film');
  return parts;
}

/** Every sentence of the table with its voice, held against the film. */
async function compare(file, other) {
  if (!isTable(file) || isTable(other))
    throw new Stop('the table comes first: words WORDS.md --against film.js');
  const table = rowsOf(await readTable(file));
  const film = rowsOf(await readFilm(other));
  const differences = compareWords(table, film);
  reportDifferences({ differences, table, film });
  return differences.length ? 1 : 0;
}

/** @param {{ against?: string }} options the film that is to say what stands in the table */
export async function words([file], { against } = {}) {
  if (against !== undefined) return compare(file, against);
  const parts = isTable(file) ? await readTable(file) : await readFilm(file);
  reportWords({ parts, isTable: isTable(file), ...judgeWords(rowsOf(parts)) });
}
