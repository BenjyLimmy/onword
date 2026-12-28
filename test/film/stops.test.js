// Where a film stops on purpose: the card of a part.
import { test } from 'node:test';
import { box, part, row, say, show } from 'onword';
import { examine } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { wordsAt } from '../support/probe.js';
import { expectAmong } from '../support/problems.js';

const remarksOn = (film) => examine(film).findings.map(({ kind }) => kind);

/** A film of three parts, which shows the same two boxes in each of them. */
const inParts = () =>
  build(() => {
    const pair = row(box('sender'), box('store'));
    part('What do we need?', { found: 'two of them' });
    show(pair);
    say`The sender gives it to the store and goes on.`;
    part('What does it cost?', { found: 'a look now and then' });
    show(pair);
    say`The store has to be looked at now and then.`;
    part('Where else?');
    show(pair);
    say`The sender can be anything that has to go on.`;
  });

test('part: its card lists all parts of the film, and what those before it found', () => {
  const film = inParts();
  const at = (i) => wordsAt(film, film.chapters[i].until - 0.05);
  const titles = ['What do we need?', 'What does it cost?', 'Where else?'];
  for (const i of [0, 1, 2])
    same(
      titles.filter((title) => !at(i).includes(title)),
      [],
      `card ${i + 1}`,
    );
  same(
    ['two of them', 'a look now and then'].map((found) => at(0).includes(found)),
    [false, false],
  );
  same(
    ['two of them', 'a look now and then'].map((found) => at(1).includes(found)),
    [true, false],
  );
  same(
    ['two of them', 'a look now and then'].map((found) => at(2).includes(found)),
    [true, true],
  );
});

test('part: nobody speaks while the card stands, and it is long enough to read', () => {
  const film = inParts();
  for (const { t, until } of film.chapters) {
    ok(until - t >= 1.2, `the card stands for ${until - t} s`);
    ok(!film.lines.some((line) => line.start < until && line.end > t), 'somebody speaks');
  }
});

test('part: a new picture before and after it, and the same things back, are no remark', () => {
  const film = inParts();
  same(problemsOf(film), []);
  same(
    remarksOn(film).filter((kind) => ['pictures', 'back', 'silence', 'early'].includes(kind)),
    [],
  );
});

test('part: a number of its own is not told twice', () => {
  const film = build(() => {
    part('1. What do we need?');
    show(box('store'));
    say`One two three.`;
  });
  same(film.chapters[0].title, 'What do we need?');
});

test('part: inside a sentence, without a title, or with a finding that no card shows, it is a problem', () => {
  const show3 = () => show(box('store'));
  const inside = build(() => {
    show3();
    say`One two ${() => part('What now?')}three.`;
  });
  expectAmong(problemsOf(inside), /part\(\) is inside a sentence/);
  const bare = build(() => {
    part();
    show3();
    say`One two three.`;
  });
  expectAmong(problemsOf(bare), /part\(\) has no title/);
  const last = build(() => {
    part('What now?', { found: 'nothing' });
    show3();
    say`One two three.`;
  });
  expectAmong(problemsOf(last), /what part 1 found is never seen: 'nothing'/);
});

test('part: words that have no room in their row are a problem', () => {
  const film = build(() => {
    part('What happens to all the letters that nobody has read?', {
      found: 'they stay where they are until somebody comes',
    });
    show(box('store'));
    say`One two three.`;
    part('And then?');
    show(box('post'));
    say`One two three.`;
  });
  expectAmong(problemsOf(film), /part 1 is \d+ px too wide for its row/);
});
