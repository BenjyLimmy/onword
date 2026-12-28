// How much of a whole film is silent.
import { test } from 'node:test';
import { box, part, pause, say, show, think } from 'onword';
import { muchSilence } from '../../src/check/much-silence.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** Ten sentences of four seconds each; `between` stands behind each of them. */
const filmWith = (between) =>
  build(() => {
    show(box('store'));
    for (let i = 0; i < 12; i++) {
      say`The sender gives it to the store and goes on with what it has to do now.`;
      between(i);
    }
  });

test('much silence: a film that is silent for more than 35 % is told once, with its longest rests', () => {
  const film = filmWith((i) => (i === 4 ? think(9) : pause(3 + i / 4)));
  const [{ line, text: told, fix }, ...more] = muchSilence(film);
  same(more, []);
  ok(line > 0, `${line}`);
  expectText(
    told,
    /^nobody speaks for (3[6-9]|4\d) % of the film; 27 to 33 % are usual\. 11 rests/,
  );
  const seconds = [...told.matchAll(/([\d.]+) s at [\d.]+ s \(before line \d+\)/g)].map(
    ([, s]) => +s,
  );
  same(seconds.length, 5);
  ok(seconds[0] < 9 && seconds.every((s, i) => !i || s <= seconds[i - 1]), seconds.join());
  expectText(
    fix,
    /^let what comes in a rest come earlier, .* take out the pause\(\) or rest\(\) behind it\. .*film\(title, \{ rest: 1\.4 \}, \.\.\.\) adds only what is missing$/,
  );
});

test('much silence: the card of a part has its name there', () => {
  const film = filmWith((i) => {
    if (i % 2) return pause(4);
    part(`What does it cost in the end, all of it together, and who pays for number ${i}?`, {
      list: false,
    });
    show(box(`store ${i}`));
  });
  expectText(muchSilence(film)[0].text, /s at [\d.]+ s \(the card of part \d\)/);
});

test('much silence: nothing is told of a film that speaks most of its time, nor of a short one', () => {
  same(muchSilence(filmWith(() => {})), []);
  const short = build(() => {
    show(box('store'));
    say`One two three.`;
    pause(8);
    say`And four five six.`;
  });
  same(muchSilence(short), []);
});
