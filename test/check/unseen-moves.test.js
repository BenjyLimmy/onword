// Movements that are over before their picture comes.
import { test } from 'node:test';
import { board, box, custom, number, row, say, show, timeline } from 'onword';
import { movementsNotSeen } from '../../src/check/unseen-moves.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const notesOn = (body) => movementsNotSeen(build(body)).map(({ text: note }) => note);

const slider = () =>
  custom({
    w: 600,
    h: 300,
    name: 'the slider',
    state: { far: 0 },
    draw(pen, s) {
      pen.rect(10 + 400 * s.far, 100, 80, 80, { fill: 'ink' });
    },
  });

test('unseen: seconds given to a drawing before its show() are told with the line, and after show() they are not', () => {
  const filmWith = (change) =>
    notesOn(() => {
      const pic = slider();
      show(box('a'));
      say`Here is one. ${() => change(pic)}And here it goes to the other side.`;
    });
  const [found, ...more] = filmWith((pic) => {
    pic.to({ far: 1 }, { d: 5, even: true });
    show(pic);
  });
  expectText(
    found,
    /^5\.0 s of movement of "the slider" stand before its show\(\).*after show\(\)/,
  );
  same(more, []);
  const seen = filmWith((pic) => {
    show(pic);
    pic.to({ far: 1 }, { d: 5 });
  });
  same(seen, []);
});

test('unseen: a list of seconds counts as their sum', () => {
  const [found] = notesOn(() => {
    const pic = slider();
    show(box('a'));
    say`Here is one. ${() => {
      pic.to({ far: 1 }, { far: 0 }, { d: [1, 0.6] });
      show(pic);
    }}And here it goes.`;
  });
  expectText(found, /^1\.6 s of movement/);
});

test('unseen: what only has to be so when the picture comes is not told', () => {
  const quiet = (change) =>
    notesOn(() => {
      const pic = slider();
      show(box('a'));
      say`Here is one. ${() => {
        change(pic);
        show(pic);
      }}And here it goes.`;
    });
  same(
    quiet((pic) => pic.to({ far: 1 })),
    [],
  );
  same(
    quiet((pic) => pic.to({ far: 1 }, { d: 0.3 })),
    [],
  );
  same(
    quiet((pic) => pic.set({ far: 1 })),
    [],
  );
});

test('unseen: a board, a timeline and a number are told too, also where no picture has them then', () => {
  const [onBoard, onTime, counted, ...more] = notesOn(() => {
    const map = board({ a: { x: 300, y: 500 }, b: { x: 900, y: 500 } });
    const day = timeline({ eggs: [0, 6] }, { from: 0, to: 60 });
    const count = number(0);
    show(row(box('a'), box('b')));
    say`Here is one. ${() => {
      map.to({ a: { x: 600 } }, { d: 2 });
      show(map);
    }}Then ${() => {
      day.to({ eggs: [0, 12] }, { d: 2 });
      show(day);
    }}another comes, ${() => count.to(24, { d: 3 })}and more of them. ${() => show(count)}At last a number.`;
  });
  expectText(onBoard, /^2\.0 s of movement of .* stand before its show\(\)/);
  expectText(onTime, /^2\.0 s of movement of .* stand before its show\(\)/);
  expectText(counted, /^3\.0 s of movement of .*, and it is not on the stage then/);
  same(more, []);
});
