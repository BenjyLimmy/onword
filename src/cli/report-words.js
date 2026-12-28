// What `onword words` prints about a narration.
import { lineText } from '../problems.js';
import { wrap } from './report.js';

const WIDTH = 130; // letters of a printed line
const TITLE = 44;

const clockOf = (seconds) => {
  const all = Math.round(seconds);
  return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
};

const count = (rows) => rows.length;
const cut = (text, most) => (text.length > most ? `${text.slice(0, most - 3).trimEnd()}...` : text);

const sentencesOf = (n) => `${n} ${Number(n) === 1 ? 'sentence' : 'sentences'}`;

function reportParts(parts, sentences, words, say) {
  const total = parts.reduce((sum, { seconds }) => sum + seconds, 0);
  say(`about ${clockOf(total)} long, estimated: ${sentencesOf(sentences)}, ${words} words`);
  if (parts.length < 2) return;
  let from = 0;
  for (const { title, rows, seconds } of parts) {
    const about = sentencesOf(String(count(rows)).padStart(4));
    say(
      `  ${clockOf(from).padStart(5)}  ${cut(title, TITLE).padEnd(TITLE)} ${clockOf(seconds).padStart(5)}${about}`,
    );
    from += seconds;
  }
}

/** `what`: the place of a row, as the author finds it: its number in a table, its line in a film file. */
function reportRows(rows, { is, mend }, what, say) {
  say(rows.length ? `${rows.length} ${is}: ${mend}` : `0 ${is}`);
  for (const { n, text } of rows) {
    const place = `  ${what} ${lineText(n)}: `;
    say(`${place}${cut(text, WIDTH - place.length)}`);
  }
}

function reportRuns(runs, what, say) {
  const is = 'runs of three hard sentences or more, each 5 s long or with three clauses';
  say(runs.length ? `${runs.length} ${is}` : `0 ${is}`);
  if (runs.length) say('  put a short sentence, a question or a pause() between them');
  for (const run of runs) {
    const place = `  ${what}s ${placesOf(run)}: `;
    say(`${place}${cut(run[0].text, WIDTH - place.length)}`);
  }
}

const behind = (row, what) => (row ? `, behind ${what} ${lineText(row.n)}` : ', at the beginning');

/** The lines about one difference between the table and the film. */
function difference({ is, row, line }) {
  const quoted = (one) => `"${one.text}"`;
  if (is === 'missing')
    return [`row ${row.n} is missing in the film${behind(line, 'line')}: ${quoted(row)}`];
  if (is === 'more')
    return [`line ${lineText(line.n)} is not in the table${behind(row, 'row')}: ${quoted(line)}`];
  const place = `row ${row.n}, line ${lineText(line.n)}`;
  if (is === 'voice')
    return [`${place}: the ${row.who} in the table, the ${line.who} in the film: ${quoted(line)}`];
  return [`${place}: other words`, `    table  ${row.text}`, `    film   ${line.text}`];
}

/** @param {{ differences: object[], table: object[], film: object[] }} found see compare-words.js; table and film: all their sentences */
export function reportDifferences({ differences, table, film }, say = console.log) {
  const sizes = `${sentencesOf(count(table))} in the table, ${count(film)} in the film`;
  say(
    differences.length
      ? `${differences.length} different: ${sizes}`
      : `no difference, word for word and voice for voice: ${sizes}`,
  );
  for (const one of differences) for (const text of difference(one)) say(`  ${text}`);
}

/** Each number once, in its order. */
const placesOf = (rows) => [...new Set(rows.map(({ n }) => lineText(n)))].join(', ');

export function reportWords(found, say = console.log) {
  const { parts, isTable, words, long, hard, refused, absolute } = found;
  const what = isTable ? 'row' : 'line';
  const sentences = parts.reduce((sum, { rows }) => sum + count(rows), 0);
  reportParts(parts, sentences, words, say);
  reportRows(long, { is: 'over 20 words', mend: 'make two of each' }, what, say);
  reportRuns(hard, what, say);
  const is = 'beginning with a letter and a figure';
  const mend = 'the voice says it wrong there, so put another word before it';
  reportRows(refused, { is, mend }, what, say);
  if (absolute.length) {
    say('words that allow no exception: is there really none?');
    for (const { word, rows } of absolute) {
      const [first, ...rest] = wrap(`${count(rows)} in ${what} ${placesOf(rows)}`, WIDTH - 12);
      say(`  ${word.padEnd(8)}${first}`);
      for (const text of rest) say(`          ${text}`);
    }
  }
}
