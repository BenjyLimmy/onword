// What goes on by itself: value.flow(rate).
import { test } from 'node:test';
import { box, custom, number, row, say, show, value } from 'onword';
import { story } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { build, refusalsOf } from '../support/build.js';

const round = (x) => Math.round(x * 100) / 100;

/** A film with a number that `at` is written into, and what it shows at a second. */
function counted(body) {
  let much;
  const film = build(() => {
    much = value(0);
    show(row(box('a'), number(much, { digits: 2 })));
    body(much);
  });
  return { film, at: (t) => round(film.at(t, () => much.now)) };
}

test('flow: it goes on at its rate through every rest, up to the last frame', () => {
  const { film, at } = counted((much) => {
    much.flow(2);
    say`One two three.`;
    say`Four five six.`;
  });
  same([at(0), at(1), at(3.5)], [0, 2, 7]);
  same(at(film.duration), round(2 * film.duration));
});

test('flow: the narration does not wait for it', () => {
  const starts = (body) => counted(body).film.lines.map((line) => line.start);
  const words = (fn) => (much) => {
    say`One ${() => fn(much)}two three.`;
    say`Four ${() => much.flow(0)}five six.`;
  };
  same(starts(words((much) => much.flow(100))), starts(words(() => {})));
});

test('flow: it gets to a new rate softly, and 0 holds it', () => {
  const { film, at } = counted((much) => {
    much.flow(1);
    say`One two three four five ${() => much.flow(0, { d: 1 })}six seven eight nine ten.`;
  });
  const [{ t }] = film.cues;
  same(at(t), round(t));
  same(at(t + 1), round(t + 0.5), 'half the rate on the way:');
  same(at(film.duration), at(t + 1));
});

test('flow: .to() and .run() take it over where it is, without a jump', () => {
  const { film, at } = counted((much) => {
    much.flow(1);
    say`One two three four five ${() => much.to(0, { d: 1 })}six seven eight nine ten.`;
  });
  const [{ t }] = film.cues;
  ok(Math.abs(at(t + 0.02) - at(t)) < 0.1, `${at(t)}, then ${at(t + 0.02)}`);
  same([at(t + 1), at(film.duration)], [0, 0]);
});

test('flow: what is set and goes on in one function goes on from there, as fast as it went before', () => {
  const { film, at } = counted((much) => {
    much.flow(2);
    say`One two three four five ${() => {
      much.set(100);
      much.flow(2);
    }}six seven eight nine ten.`;
  });
  const [{ t }] = film.cues;
  same([at(t), at(t + 0.5), at(t + 2)], [100, 101, 104]);
});

test('flow: it is where it has to be at a word, at one pace up to there, and goes on without a jump', () => {
  const { film, at } = counted((much) => {
    say`One ${() => much.flow(1)}two three four five six seven eight ${() => {
      much.run(30, { lands: true });
      much.flow(2, { d: 0 });
    }}nine ten.`;
  });
  same(film.problems, []);
  const [begin, there] = film.cues.map((cue) => cue.t);
  const paces = [1, 1.5, 2].map((s) => round(at(begin + s + 0.5) - at(begin + s)));
  same([at(begin), at(there), at(there + 1)], [0, 30, 32]);
  ok(Math.max(...paces) - Math.min(...paces) <= 0.02, `it is not even: ${paces}`);
  same(round(film.flows[0].rate), round(2 * paces[0]), 'the rate that is told of it:');
});

test('flow: to be somewhere at a word it has to flow, and the seconds follow from the words', () => {
  const told = (change) =>
    counted((much) => {
      say`One two ${() => change(much)}three four ${() => much.run(30, { lands: true, d: 2 })}five six.`;
    }).film.problems.map(({ what }) => what);
  same(told(() => {}).length, 1);
  ok(/nothing goes on here/.test(told(() => {})[0]), told(() => {})[0]);
  ok(/it takes no d/.test(told((much) => much.flow(1))[0]), 'a d is dropped');
});

test('flow: a rate that is no number is told, with what to write', () => {
  const { film } = counted((much) => {
    much.flow('fast');
    say`One two three.`;
  });
  const [problem] = film.problems;
  ok(/\.flow\('fast'\)|\.flow\("fast"\)/.test(problem.what), problem.what);
  ok(/\.flow\(2\)/.test(problem.fix), problem.fix);
});

const LONG = 'one two three four five six seven eight nine ten, and one two three four five six.';
const WHEEL_PX = 200;

/** A wheel with five spokes that all look the same. */
const wheel = (turn) =>
  custom({
    w: WHEEL_PX,
    h: WHEEL_PX,
    name: 'wheel',
    draw(pen) {
      const mid = WHEEL_PX / 2;
      for (let i = 0; i < 5; i++) {
        const angle = 2 * Math.PI * (turn.now + i / 5);
        pen.line(mid, mid, mid + 90 * Math.cos(angle), mid + 90 * Math.sin(angle));
      }
    },
  });

test('flow: a wheel that only turns is something to look at for a while, and then the picture stands still', () => {
  const lines = (count) =>
    build(() => {
      const turn = value(0);
      show(wheel(turn));
      turn.flow(0.1);
      for (let i = 0; i < count; i++) say([`Word ${LONG}`]);
    });
  same(refusalsOf(lines(1)), []);
  const [told] = refusalsOf(lines(4));
  ok(/^line \d+: nothing changes but what goes on by itself in "wheel", for/.test(told), told);
});

test('flow: the storyboard tells that something goes on, faster, slower, and stops', () => {
  const film = build(() => {
    const turn = value(0);
    show(wheel(turn));
    say`One ${() => turn.flow(0.1)}two three. Four ${() => turn.flow(0.3)}five six. Seven ${() => turn.flow(0.2)}eight nine. And ${() => turn.flow(0)}ten.`;
  });
  same(
    story(film).map((row) => row.told),
    ['by itself', 'faster', 'slower', null].map((how) =>
      how ? `"wheel" goes on ${how}` : '"wheel" stops',
    ),
  );
});
