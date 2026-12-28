// A narration by itself: how long it is, and which of its sentences are hard to follow.
import { test } from 'node:test';
import { box, part, pause, say, show } from 'onword';
import { judgeWords, partsOfFilm } from '../../src/check/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';

const LONG =
  'The worker takes the job from the queue and converts the film for every kind of phone and every kind of television there is.';

const hardIn = (rows) =>
  judgeWords(rows.map((row, i) => ({ n: i + 1, who: 'narrator', rest: 0, ...row }))).hard.map(
    (run) => run.map(({ n }) => n),
  );

test('words: three hard sentences are a run until a question, a short sentence or a rest ends it', () => {
  const clauses = { text: 'One finishes first, stores its file, and writes the row.' };
  const long = { text: LONG };
  const short = { text: 'It is there.' };
  same(hardIn([clauses, long, clauses]), [[1, 2, 3]]);
  same(hardIn([clauses, long]), []);
  same(hardIn([clauses, long, short, clauses, long]), []);
  same(
    hardIn([clauses, long, { text: 'And who says, after all of this, that it is there?' }, long]),
    [],
  );
  same(hardIn([clauses, { ...long, rest: 2 }, clauses, long]), []);
  same(hardIn([short, clauses, long, long, clauses]), [[2, 3, 4, 5]]);
});

test('words: a film has its sentences by their lines, and its parts as long as it is', () => {
  const film = build(() => {
    show(box('a'));
    say`One two three. Four five six.`;
    part('What for?');
    say`Seven eight.`;
    pause(3);
    say`Nine ten.`;
  });
  const [first, second, ...more] = partsOfFilm(film);
  same(more, []);
  same(
    first.rows.map(({ text }) => text),
    ['One two three.', 'Four five six.'],
  );
  same(new Set(first.rows.map(({ n }) => n)).size, 1);
  same([second.title, second.rows.length], ['What for?', 2]);
  ok(second.rows[0].rest > 3, `a rest of ${second.rows[0].rest} s`);
  near(first.seconds + second.seconds, film.duration);
});
