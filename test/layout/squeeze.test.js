// What gives way, and in which order, when a picture is too large.
import { test } from 'node:test';
import { box, code, col, film as defineFilm, list, row, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { textsAt } from '../support/probe.js';

/** A film of one picture, and the layout in it. */
const onePicture = (make) => {
  let root;
  const film = build(() => {
    root = make();
    show(root);
    say`One two three four five.`;
  });
  return { film, root };
};

const cards = (count, options = {}) =>
  Array.from({ length: count }, (_, i) => box(`card ${i + 1}`, options));

const isTooLarge = (what) => /than the frame by/.test(what);
const tooLarge = (film) => problemsOf(film).filter(isTooLarge);

const sizeOf = (thing) => thing.tracks.size.target();
const hasIconBeside = (thing) => thing.tracks.beside.target();

/** The size in px of the smallest words at the end of a film. */
const smallestWords = (film) =>
  Math.min(
    ...textsAt(film, film.duration - 0.01)
      .filter((item) => item.alpha > 0.9)
      .map((item) => item.size),
  );

test('fit: a picture that fits is left as it is', () => {
  const { film } = onePicture(() => col(...cards(4)));

  same([tooLarge(film).length, !!film.pictures[0].close], [0, false]);
});

test('fit: closer gaps come first, and nothing else changes when they are enough', () => {
  const { film, root } = onePicture(() => col(...cards(6)));

  same(tooLarge(film), []);
  ok(film.pictures[0].close, 'the gaps are not closer');
  for (const card of root.kids) same([sizeOf(card), hasIconBeside(card)], ['m', false]);
});

test('fit: then the icon goes beside the name, for all boxes alike', () => {
  const { film, root } = onePicture(() => col(...cards(4, { icon: 'gear' })));

  same(tooLarge(film), []);
  same(
    root.kids.map((card) => [sizeOf(card), hasIconBeside(card)]),
    Array(4).fill(['m', true]),
  );
});

test('fit: then a list goes on in a second column', () => {
  let rows;
  const { film, root } = onePicture(() => {
    rows = list(Array.from({ length: 9 }, (_, i) => `row ${i + 1}`));
    return col(rows, ...cards(3));
  });

  same(tooLarge(film), []);
  same(rows.tracks.columns.target(), 2);
  same(root.kids.slice(1).map(sizeOf), ['m', 'm', 'm']);
});

test('fit: then all words are one size smaller, those of one kind alike, and none under the least size', () => {
  const { film, root } = onePicture(() => col(...cards(6, { sub: 'some more words' })));

  same(tooLarge(film), []);
  same([...new Set(root.kids.map(sizeOf))], ['s']);
  ok(smallestWords(film) >= 35.5, `${smallestWords(film)} px`);
  same(problemsOf(film), []);
});

test('fit: code never goes under the size at which its letters can be read', () => {
  const { film, root } = onePicture(() =>
    row(
      ...['a', 'b', 'c'].map((name) =>
        code('js', `const ${name} = some.value(of.a.name)`, { size: 'm' }),
      ),
    ),
  );

  ok(tooLarge(film).length === 1, 'it fits');
  for (const program of root.kids) same(sizeOf(program), 'm');
});

test('fit: a thing has the same form in every picture that shows it, and pictures without it stay as they were', () => {
  let crowded;
  let beside;
  let alone;
  const film = build(() => {
    crowded = cards(4, { icon: 'gear' });
    beside = box('beside it', { icon: 'cloud' });
    alone = box('alone', { icon: 'cloud' });
    show(row(crowded[0], beside));
    say`One two three.`;
    say`One ${() => show(col(...crowded))}two three.`;
    say`One ${() => show(alone)}two three.`;
  });

  same(tooLarge(film), []);
  same([...crowded, beside].map(hasIconBeside), Array(5).fill(true));
  same(hasIconBeside(alone), false);
});

test('fit: a film that is built again is as it was', () => {
  const definition = defineFilm('test', () => {
    show(col(...cards(4, { icon: 'gear' })));
    say`One two three.`;
  });
  const scales = () => definition.build().scales.map((scale) => scale.k);

  same(scales(), scales());
});

test('fit: what is gone gives its room to what comes, before a picture is refused as too large', () => {
  const card = (name) =>
    box(name, { icon: 'cloud', sub: 'a long second line of words', beside: true });
  const film = build(() => {
    const pair = row(card('a'), card('b'));
    const removeFirst = () => pair.remove(pair.kids[0]);
    show(pair);
    say`One two ${removeFirst}three four ${() => pair.add(card('c'))}five six ${removeFirst}seven ${() => pair.add(card('d'))}eight nine.`;
  });

  same(tooLarge(film), []);
});

test('fit: what is too large all the same is refused in one line, with what is largest and what can go', () => {
  const { film } = onePicture(() =>
    row(
      code('js', 'a line of code which is as long as this one is'),
      box('small'),
      code('js', 'another line of code, as long as the first'),
    ),
  );

  const refused = film.problems.find((problem) => isTooLarge(problem.what));
  ok(refused, 'it fits');
  ok(
    /^take out code "another line.*" \(the largest is code "a line of.*", \d+ px\), put some of it in a col, or show it in two pictures;/.test(
      refused.fix,
    ),
    refused.fix,
  );
  ok(!refused.fix.includes('\n'), 'more than one line');
});
