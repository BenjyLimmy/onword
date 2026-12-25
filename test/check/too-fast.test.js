// What check says of a piece of a drawing that goes too fast: which piece, what moves it, and what to write.
import { test } from 'node:test';
import { custom, say, show, value } from 'onword';
import { findings } from '../../src/check/pace-findings.js';
import { same } from '../support/assert.js';
import { build, everyProblem, refusalsOf } from '../support/build.js';
import { expectAmong, expectText } from '../support/problems.js';

const SCREEN = { w: 1920, h: 1080, name: 'the wall' };

const fastIn = (film) => findings(film).filter(({ kind }) => kind === 'fast');

test('too fast: the repair names the value that moves the piece, not one that only runs', () => {
  const film = build(() => {
    const [clock, cover] = [value(0), value(0)];
    const wall = custom({
      ...SCREEN,
      state: { clock, day: 0, cover },
      draw(pen, s) {
        pen.circle(960, 540, 60 + 5 * Math.sin(s.clock), { stroke: 'ink' });
        pen.text(`day ${Math.round(s.day)}`, 960, 900);
        pen.rect(-3000 + 6000 * s.cover, 100, 100, 100, { fill: 'red' });
      },
    });
    show(wall);
    say`${() => clock.flow(1)}One two three. Now ${() => {
      wall.to({ day: 14 });
      cover.to(1, { d: 1.5 });
    }}it flies over it, one two three four five six.`;
  });
  const [{ text, fix }, ...more] = fastIn(film);

  same(more, []);
  expectText(text, /^the red rect in "the wall" goes/);
  expectText(
    fix,
    /the value\(\) that "cover" follows moves it, but only in 0\.\d s of its 1\.5 s: /,
  );
  expectText(
    fix,
    /let it go for more of them, or give that 2\.\d s or more, \.to\(1, \{ d: 2\.\d \}\)/,
  );
});

test('too fast: what is never on the screen does not count', () => {
  const film = build(() => {
    const wall = custom({
      ...SCREEN,
      state: { up: 0 },
      draw(pen, s) {
        pen.circle(960, 540, 100 + 40 * s.up, { fill: 'red' });
        pen.rect(9000 - 6500 * s.up, 500, 80, 80, { fill: 'blue' });
      },
    });
    show(wall);
    say`One two three ${() => wall.to({ up: 1 }, { d: 2 })}four five six seven eight.`;
  });
  same(refusalsOf(film), []);
});

test('too fast: the way of a light that runs on is not joined with that of a name that comes', () => {
  const film = build(() => {
    const looked = value(0);
    const wall = custom({
      ...SCREEN,
      state: { looked, up: 0 },
      draw(pen, s) {
        pen.circle((s.looked * 700) % 1900, 200, 30, { fill: 'yellow' });
        pen.text('jim', 300, 1000 - 850 * s.up, { size: 'xl', alpha: s.up > 0 ? 1 : 0 });
      },
    });
    show(wall);
    say`One ${() => looked.flow(1)}two three four five six seven eight nine ten.`;
    say`Then ${() => wall.to({ up: 1 }, { d: 0.6 })}one two three four five six seven.`;
  });
  const [{ text, fix }, ...more] = fastIn(film);

  same(more, []);
  expectText(text, /^"jim" in "the wall" goes 8\d0 px in 0\.\d s/);
  expectText(fix, /"up" moves it: .*\.to\(\{ up: 1 \}, \{ d: \d(\.\d)? \}\)/);
});

test('too fast, past the edge: every piece is told at once, each with its own repair', () => {
  const film = build(() => {
    const wall = custom({
      ...SCREEN,
      state: { a: 0, b: 0 },
      draw(pen, s) {
        pen.text('low', 960, 1070);
        pen.text('left', 30, 500);
        pen.text('one', 200 + 1500 * s.a, 300);
        pen.text('two', 200 + 1500 * s.b, 700);
      },
    });
    show(wall);
    say`Now ${() => wall.to({ a: 1 }, { d: 1 })}it goes over there and stays there for long.`;
    say`Then ${() => wall.to({ b: 1 }, { d: 1 })}it goes over there and stays there for long.`;
  });

  const told = refusalsOf(film);
  expectAmong(told, /"one" in "the wall" goes/);
  expectAmong(told, /"two" in "the wall" goes/);
  expectAmong(
    fastIn(film).map(({ fix }) => fix),
    /"b" moves it: .*\.to\(\{ b: 1 \}/,
  );
  expectAmong(everyProblem(film), /past the edge at 0\.0 s; so does "l\w+" by \d+ px$/);
});

test('too fast: with estimated times what is near the limit is a remark, unless its seconds are written', () => {
  const nearIn = (options) => {
    const film = build(
      () => {
        const wall = custom({
          ...SCREEN,
          state: { u: 0 },
          draw: (pen, s) => pen.text('one', 200 + 1000 * s.u, 300),
        });
        show(wall);
        say`Now ${() => wall.to({ u: 1 }, options)}it goes over there. And it stays there for long.`;
      },
      { times: null },
    );
    same(refusalsOf(film), []);
    return findings(film).filter(({ kind }) => kind === 'near');
  };
  const [found, ...more] = nearIn();
  same([more, found.refuses, found.untilSpoken], [[], false, true]);
  expectText(found.text, /^"one" in "the wall" goes 1,\d\d0 px a second with estimated times/);
  expectText(found.fix, /\.to\(\{ u: 1 \}, \{ d: 1\.\d \}\)/);
  same(nearIn({ d: 1.4 }), []);
});
