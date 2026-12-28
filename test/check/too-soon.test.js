// What comes last in a picture and goes with it at once: mostly the result.
import { test } from 'node:test';
import { box, custom, part, rest, row, say, show, text, think } from 'onword';
import { goneTooSoon } from '../../src/check/too-soon.js';
import { wordsTooBrief } from '../../src/check/unread-words.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** A drawing of the whole screen with a text that comes with `n`: "there is" is there from the start. */
const sum = (words = '112', name = 'the sum') =>
  custom({
    w: 1920,
    h: 1080,
    name,
    state: { n: 0 },
    draw(pen, s) {
      pen.text('there is', 400, 300, { size: 80 });
      pen.text(words, 900, 700, { size: 120, alpha: s.n });
    },
  });

/** The remarks on a film whose first picture gets its last thing when its sentence is over, and goes at the next one. */
const soonAfter = (make, between = () => {}) =>
  goneTooSoon(
    build(() => {
      const pic = make();
      show(pic);
      say`Here is the first of all of them, and it stands for a while.`;
      say`And so all of them together make this many. ${() => pic.to({ n: 1 })}`;
      between();
      say`${() => show(box('next'))}Then something else begins, and it goes on for some time.`;
    }),
  );

test('too soon: a number that comes last and goes with its picture is told, with how long it stood, the line and the repair', () => {
  const [{ line, text: told, fix, weight }, ...more] = soonAfter(() => sum());
  same(more, []);
  ok(line > 0 && weight > 0.05, `${line}, ${weight}`);
  expectText(
    told,
    /^"112" comes last and stands for 1\.\d s until the picture goes; needs 1\.4 s$/,
  );
  expectText(
    fix,
    /^let it come earlier in its sentence, or let every picture stand so long before it goes: film\(title, \{ rest: 1\.4 \}, \.\.\.\)$/,
  );
});

test('too soon: the rest() that is told for what needs longer to be read is enough, and half a second less is not', () => {
  const words = 'seven of the twelve machines are left there';
  const [{ fix }] = soonAfter(() => sum(words));
  const seconds = Number(fix.match(/, or write rest\(([\d.]+)\) before the next picture$/)[1]);
  const after = (length) =>
    soonAfter(
      () => sum(words),
      () => rest(length),
    ).map(({ text: told }) => told);
  same(after(seconds), []);
  same(after(seconds - 0.5).length, 1);
});

test('too soon: nothing is told of what the voice says, also in words for figures, nor of what stays or was seen before', () => {
  const said = goneTooSoon(
    build(() => {
      const pic = sum('112 workers');
      show(pic);
      say`Here is the first of all of them, and it stands for a while.`;
      say`Together that makes a hundred and twelve workers. ${() => pic.to({ n: 1 })}`;
      say`${() => show(box('next'))}Then something else begins, and it goes on for some time.`;
    }),
  );
  same(said, []);
  const stays = goneTooSoon(
    build(() => {
      const [a, b] = [box('a'), text('four of them are left')];
      show(a);
      say`Here is the first of all of them, and it stands for a while.`;
      say`And so it goes on from here to there. ${() => show(row(a, b))}`;
      say`${() => show(row(box('c'), b))}Then something else begins, and it goes on for some time.`;
    }),
  );
  same(stays, []);
});

test('too soon: no remark on the marks of an axis, on a clock, on the card of a part, nor after a time to think', () => {
  const axis = () =>
    custom({
      w: 1920,
      h: 1080,
      name: 'the axis',
      state: { n: 0 },
      draw(pen, s) {
        pen.rect(100, 100, 300, 300, { fill: 'blue' });
        for (const [i, mark] of ['0', '5 min', '10 min', '15 min'].entries()) {
          pen.text(mark, 300 + 400 * i, 900, { size: 60, alpha: s.n });
        }
        pen.text('19:05', 900, 200, { size: 60, alpha: s.n });
      },
    });
  same(soonAfter(axis), []);
  same(
    soonAfter(
      () => sum(),
      () => think(5),
    ),
    [],
  );
  const cards = goneTooSoon(
    build(() => {
      part('What does it cost?', { found: 'more than you would have thought' });
      show(box('a'));
      say`Here is the first of all of them, and it stands for a while.`;
      part('Who pays for it?');
      show(box('b'));
      say`Here is the second of all of them, and it stands for a while.`;
    }),
  );
  same(cards, []);
});

test('too soon: a text is told of once, and not again as one that is too short to be read', () => {
  const film = build(() => {
    const pic = sum('two of the twelve are lost at once, and nobody comes');
    show(pic);
    say`Here is the first of all of them, and it stands for a while.`;
    say`And so it goes on from here to there. ${() => pic.to({ n: 1 })}`;
    say`${() => show(box('next'))}Then something else begins, and it goes on for some time.`;
  });
  same(goneTooSoon(film).length, 1);
  same(wordsTooBrief(film), []);
});
