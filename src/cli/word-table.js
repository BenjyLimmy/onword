// The words of a film that are written in a table of a markdown file, before there is a film: | n | voice | sentence | ... |
import { sentencesOf } from '../check/index.js';

/** Seconds of a rest whose row says none. */
const RESTS_S = { think: 5, silent: 2, pause: 1 };
const REST_ROW = /\b(think|silent|pause)\b\D{0,3}(\d+(?:\.\d+)?)?/i;

const plain = (cell) => cell.replace(/[*`]/g, '').replace(/\\\|/g, '|').trim();
const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||(?<!\\)\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(plain);

/** Where the voice and the sentence stand in a table whose first column has the numbers; null for any other table. */
function columnsOf(cells) {
  const names = cells.map((cell) => cell.toLowerCase());
  const [voice, sentence] = [names.indexOf('voice'), names.indexOf('sentence')];
  return voice > 0 && sentence > 0 ? { voice, sentence } : null;
}

function readRow(cells, { voice, sentence }, rows) {
  const n = cells[0];
  const text = cells[sentence] ?? '';
  if (/\d/.test(n) && text) {
    const who = /learner/i.test(cells[voice]) ? 'learner' : 'narrator';
    for (const { text: one } of sentencesOf(text.split(/\s+/)))
      rows.push({ n, who, text: one, rest: 0 });
    return;
  }
  const [, kind, seconds] = REST_ROW.exec(text) ?? [];
  if (!kind || !rows.length) return;
  rows.at(-1).rest += Number(seconds ?? RESTS_S[kind.toLowerCase()]);
}

/**
 * The parts are the headings that have rows under them; a row without a number that says think 8, silent 2 or pause is a rest.
 * @returns {{ title: string, rows: { n: string, who, text, rest }[] }[]}
 */
export function readWordTable(source) {
  const parts = [{ title: '', rows: [] }];
  let columns = null;
  for (const line of source.split('\n')) {
    const [, heading] = /^#+\s+(.*)/.exec(line) ?? [];
    if (heading) parts.push({ title: plain(heading), rows: [] });
    if (!line.trim().startsWith('|')) {
      columns = null;
      continue;
    }
    const cells = cellsOf(line);
    if (columns) readRow(cells, columns, parts.at(-1).rows);
    else columns = columnsOf(cells);
  }
  return parts.filter(({ rows }) => rows.length);
}
