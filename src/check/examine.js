// All that is said about a film, as data that can leave the page.
import { lineOf } from '../problems.js';
import { check } from './check.js';
import { largestMovement } from './largest.js';
import { notes } from './notes.js';
import { findings } from './pace-findings.js';
import { table } from './pace-table.js';
import { stands } from './stands.js';
import { story } from './story.js';
import { whatComes } from './what-comes.js';

const rowFacts = ({ line, n, who, text, start, end, lasting, moving, told, running, points }) => {
  const said = { n, who, text, start, end, line: line.line };
  return { ...said, lasting, moving, told, running, points };
};

const stillFacts = ({ from, to, speech, limit, over, rows }) => {
  const n = rows.map((row) => row.n);
  return { from, to, speech, limit, over, n };
};

/** What was made smaller while the film was built. */
const smallPictures = (film) =>
  film.pictures
    .filter((picture) => picture.small)
    .map(({ small }) => ({
      kind: 'shrunk',
      line: lineOf(small.site),
      t: small.t,
      text: small.text,
    }));

function storyFacts(film) {
  if (film.broken || !film.lines.length) {
    return { comes: [], story: [], stands: [], pace: [], findings: [], still: [], share: 0 };
  }
  const rows = story(film);
  const busy = rows.busy.reduce((sum, [from, to]) => sum + to - from, 0);
  return {
    comes: whatComes(film),
    story: rows.map(rowFacts),
    stands: stands(film),
    pace: table(film),
    findings: findings(film),
    still: rows.still.map(stillFacts),
    share: 1 - busy / film.duration,
  };
}

/** @returns {{ broken, pictures, problems, comes, story, stands, pace, findings, still, share, small }} comes: what is seen for the first time, and when; stands: what is still so from an earlier sentence; share: of the film in which the picture stands still; small: what the author has to judge, each with its kind */
export function examine(film) {
  const broken = !!film.broken;
  if (!broken) check(film);
  return {
    broken,
    pictures: film.pictures.map((p) => ({ t: p.t, line: lineOf(p.site) })),
    problems: film.problems.map(({ line, what, fix, key }) => ({ line, what, fix, key })),
    ...storyFacts(film),
    largest: broken ? null : largestMovement(film),
    small: [...smallPictures(film), ...(broken ? [] : notes(film))],
  };
}
