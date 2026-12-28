// The card of a part: what the part before found stands large on a line of its own, and then goes to its place in the list.
import { test } from 'node:test';
import { box, part, say, show } from 'onword';
import { resolve } from '../../src/draw/colour.js';
import { inspect, themes } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { momentsBetween, sameBackwards } from '../support/probe.js';

const SIX = [
  ['Why not in your server?', 'a crash takes it along'],
  ['What about the table?', 'a row waits, and is taken once'],
  ['What if the worker dies?', 'lend the job, renew by signs'],
  ['The table, or a queue?', 'a queue when others make it'],
  ['Where else?', undefined],
  ['Say it yourself', undefined],
];
const filmOf = (parts) =>
  build(() => {
    for (const [title, found] of parts) {
      part(title, { found });
      show(box('one'));
      say`One two three four five six seven eight.`;
    }
  });

/** The words on the card of part n at this second: { text: { size, x0, y, alpha } }. */
const wordsOn = (film, t) =>
  Object.fromEntries(
    inspect(film.frame(t))
      .filter(({ text, alpha = 1 }) => text && alpha > 0.02)
      .map((op) => [op.text, op]),
  );
/** The second at which what was found is there, and the frame has not gone on. */
const toldAt = ({ chapters }, n) => chapters[n - 1].t + 1.5;
const restAt = ({ chapters }, n) => chapters[n - 1].until - 0.05;

test('card: what the part before found stands at 92 px on a line of its own, what was found earlier at 52', () => {
  const film = filmOf(SIX);
  same(problemsOf(film), []);
  const words = wordsOn(film, toldAt(film, 4));
  const [title, found] = SIX[2];
  same(words[found].size, 92);
  ok(words[found].y0 >= words[title].y1 - 12, 'it stands under its title');
  near(words[found].x0, words[title].x0, 8);
  for (const [, older] of SIX.slice(0, 2)) same(words[older].size, 52);
});

test('card: six parts have large titles where all fit, seven the smaller ones, and a finding stays at 52 px', () => {
  const six = wordsOn(filmOf(SIX), restAt(filmOf(SIX), 4));
  same([six[SIX[3][0]].size, six[SIX[2][1]].size], [60, 52]);
  const seven = [...SIX, ['And then?', undefined]];
  const words = wordsOn(filmOf(seven), restAt(filmOf(seven), 4));
  same([words[SIX[3][0]].size, words[SIX[2][1]].size], [52, 52]);
});

test('card: a finding that finds no room beside its title at 52 px still is 44 px there', () => {
  const long = [
    ['What happens when two ask?', 'the second takes what is next'],
    ['And then?', undefined],
  ];
  const film = filmOf(long);
  same(problemsOf(film), []);
  same(wordsOn(film, restAt(film, 2))[long[0][1]].size, 44);
});

test('card: while a finding goes to its place nothing lies on it, and no row leaves the picture', () => {
  for (const count of [2, 3, 6, 9]) {
    const parts = Array.from(
      { length: count },
      (_, i) => SIX[i] ?? [`Question ${i}?`, `answer ${i}`],
    );
    const film = filmOf(parts);
    for (const { t, until } of film.chapters)
      for (const at of momentsBetween(t + 0.6, until - 0.05, 1 / 20)) {
        const all = inspect(film.frame(at)).filter(({ text, alpha = 1 }) => text && alpha > 0.3);
        for (const [i, one] of all.entries()) {
          ok(one.y0 > 20 && one.y1 < 1060, `"${one.text}" at ${one.y0} of ${count}`);
          for (const other of all.slice(i + 1)) {
            const apart = Math.max(
              one.x0 - other.x1,
              other.x0 - one.x1,
              one.y0 - other.y1,
              other.y0 - one.y1,
            );
            ok(
              apart > -14,
              `"${one.text}" and "${other.text}" ${apart} of ${count} at ${(at - t).toFixed(2)}`,
            );
          }
        }
      }
  }
});

test('card: with nine parts, as many as there may be, a number stays large enough to be read, and its circle holds it', () => {
  for (const count of [7, 8, 9]) {
    const parts = Array.from(
      { length: count },
      (_, i) => SIX[i] ?? [`Question ${i}?`, `answer ${i}`],
    );
    const film = filmOf(parts);
    for (const t of [toldAt(film, 4), restAt(film, 4), toldAt(film, count)]) {
      const all = inspect(film.frame(t));
      const circles = all.filter(({ kind }) => kind === 'circle');
      const numbers = all.filter(({ text }) => /^\d+$/.test(text ?? ''));
      same([circles.length, numbers.length], [count, count]);
      for (const [i, one] of numbers.entries()) {
        ok(one.size >= 40, `"${one.text}" of ${count} is ${one.size} px`);
        const r = (circles[i].x1 - circles[i].x0) / 2;
        const corner = Math.hypot((one.x1 - one.x0) / 2, (one.size * 0.72) / 2);
        ok(
          r >= corner + 2,
          `the circle of "${one.text}" of ${count} has ${r} px, and needs ${corner}`,
        );
      }
    }
  }
});

test('card: nothing moves when the finding comes, only when the frame goes on', () => {
  const film = filmOf(SIX);
  const { t } = film.chapters[3];
  const at = (s) => wordsOn(film, t + s)[SIX[5][0]].y0;
  same(at(0.5), at(1.5));
  ok(
    Math.abs(at(1.5) - wordsOn(film, restAt(film, 4))[SIX[5][0]].y0) > 5,
    'then the rows close up',
  );
  sameBackwards(film);
});

/** The light of a colour, from 0 to 1. */
const lightOf = (name, theme) => {
  const parts = resolve(name, themes[theme].colours, 0).match(/\d+/g).slice(0, 3);
  const [r, g, b] = parts.map((x) => (Number(x) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (...names) => {
  const [dark, light] = names.sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

test('card: the number of a part can be read in every frame while its circle turns dark', () => {
  const film = filmOf(SIX);
  let turning = 0;
  for (let t = toldAt(film, 4) - 0.5; t < restAt(film, 4); t += 1 / 60) {
    const items = inspect(film.frame(t));
    const digit = items.find(({ text }) => text === '4');
    const circle = items.find(
      ({ kind, y0, y1 }) => kind === 'circle' && y0 < digit.y0 && y1 > digit.y1,
    );
    if (circle.fill.includes('~')) turning += 1;
    for (const theme of ['paper', 'night']) {
      const share = contrast(lightOf(digit.fill, theme), lightOf(circle.fill, theme));
      ok(share >= 3, `${theme}, ${t.toFixed(2)} s: ${share.toFixed(1)}`);
    }
  }
  ok(turning > 10, `the circle was seen turning in ${turning} frames`);
});
