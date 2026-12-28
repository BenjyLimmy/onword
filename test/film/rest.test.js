// How long a picture stands before it goes: counted from when everything in it stands, not from the last word.
import { test } from 'node:test';
import { box, film, pause, rest, row, say, show, think, value } from 'onword';
import { goneTooSoon } from '../../src/check/too-soon.js';
import { near, ok, same } from '../support/assert.js';
import { build, evenWords } from '../support/build.js';
import { expectText } from '../support/problems.js';

const SENTENCE = 'One two three four five six seven eight nine ten.';

/** A film that says at its head how long each picture stands. */
const restful = (body, seconds = 1.4) =>
  film('test', { colours: { good: 'green' }, rest: seconds }, body).build(evenWords);

/** How long the first picture stands still until it goes. */
function stood(made) {
  const [, next] = made.pictures;
  const before = made.events.filter(({ t, passing }) => t < next.t - 0.05 && !passing);
  return next.t - Math.max(...before.map(({ t, d }) => t + d));
}

const silence = ({ lines: [before, after] }) => after.words[0].start - before.words.at(-1).end;

/** A picture whose number moves at a word or behind the sentence, and the next picture: with the next sentence, or before it. */
const twoPictures = ({ at = 'end', d = 1, between = () => {}, isAlone = false } = {}) => {
  const n = value(0);
  show(box(n));
  if (at === 'end') say`${SENTENCE} ${() => n.run(9, { d })}`;
  else say`One ${() => n.run(9, { d })}two three four five six seven eight nine ten.`;
  between();
  if (isAlone) show(box('two'));
  say`${() => !isAlone && show(box('two'))}One two three four five.`;
};

test('rest: with { rest: 1.4 } at the head of a film the last thing of a picture stands 1.4 s before the picture goes, wherever the next one is written', () => {
  for (const isAlone of [false, true]) {
    const plain = stood(build(() => twoPictures({ isAlone })));
    ok(plain < 1.2, `${plain}: it stands long enough anyway, so this shows nothing`);
    near(stood(restful(() => twoPictures({ isAlone }))), 1.4, 0.035);
    near(stood(restful(() => twoPictures({ isAlone }), 2)), 2, 0.035);
  }
});

test('rest: what came early costs nothing: such a film is not one second longer', () => {
  const [plain, resting] = [build, restful].map((make) => make(() => twoPictures({ at: 'word' })));
  ok(stood(plain) > 1.4, 'it does not stand so long, so this shows nothing');
  same(
    resting.pictures.map(({ t }) => t),
    plain.pictures.map(({ t }) => t),
  );
  near(silence(resting), silence(plain), 0.001);
});

test('rest: a ring stays until the picture goes, for its going would be the last thing that moves', () => {
  const ends = (make) => {
    const made = make(() => {
      const a = box('a');
      show(row(a, box('b')));
      say`One two three four five six seven ${() => a.mark()}eight nine ten.`;
      pause(1.5);
      say`${() => show(box('two'))}One two three four five.`;
    });
    return made.pictures[1].t - made.marks[0].until;
  };
  ok(ends(build) > 0.2, `it stays anyway: ${ends(build)}`);
  ok(ends(restful) < 0.05, `${ends(restful)}`);
});

test('rest: rest(3) holds a picture for 3 s from when everything in it stands, and pause(3) counts from the last word', () => {
  near(stood(build(() => twoPictures({ between: () => rest(3) }))), 3, 0.035);
  near(stood(restful(() => twoPictures({ between: () => rest(3) }))), 3, 0.035);
  const paused = stood(build(() => twoPictures({ between: () => pause(3) })));
  ok(paused < 2.5, `${paused}`);
});

test('rest: what is said while the picture stands counts, so that a rest which has been there adds nothing', () => {
  const early = (between) => build(() => twoPictures({ at: 'word', between }));
  near(silence(early(() => rest(2))), silence(early(() => {})), 0.001);
  ok(silence(early(() => pause(2))) > silence(early(() => {})) + 0.5, 'a pause is heard');
});

test('rest: it holds what changes next in the same picture too, and the end of the film', () => {
  let n;
  const made = build(() => {
    n = value(0);
    show(box(n));
    say`${SENTENCE} ${() => n.run(9, { d: 1 })}`;
    rest(3);
    say`${() => n.run(0, { d: 1 })}One two three four five.`;
    rest(5);
  });
  const [first, second] = made.events.filter(({ kind }) => kind === 'value');
  ok(second.t - (first.t + first.d) >= 2.99, `${second.t - (first.t + first.d)}`);
  ok(made.duration - (second.t + second.d) >= 4.99, `${made.duration}`);
});

test('rest: what is no number of seconds, or stands inside a sentence, is told', () => {
  const problems = (body) => build(body).problems.map(({ what, fix }) => `${what}: ${fix}`);
  const [no] = problems(() => {
    show(box('one'));
    say`One two.`;
    rest('long');
    say`One two.`;
  });
  expectText(no, /^rest\(\) takes seconds, not 'long': write rest\(3\)$/);
  const [inside] = problems(() => {
    show(box('one'));
    say`One ${() => rest(3)}two.`;
  });
  expectText(inside, /^rest\(\) is inside a sentence: write it between two lines/);
  for (const seconds of [0, 9, '2 s', true]) {
    const [head] = restful(() => twoPictures(), seconds).problems;
    expectText(
      `${head.what}: ${head.fix}`,
      /^rest is .*: write rest: 1\.4, from 1 to 4 s: .*rest\(3\)/,
    );
  }
});

test('rest: a think() has its own time, and nothing is added behind it', () => {
  const [plain, resting] = [build, restful].map((make) =>
    make(() => twoPictures({ between: () => think(5) })),
  );
  near(silence(resting), silence(plain), 0.001);
});

test('rest: with { rest: 1.4 } no picture is told to go too soon', () => {
  const told = (make) => goneTooSoon(make(() => twoPictures({ d: 1.2 }))).length;
  same(told(restful), 0);
});
