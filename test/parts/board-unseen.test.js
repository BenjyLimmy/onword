// What is changed while it is not on the screen, of the parts whose things say themselves where they stand: board, system, custom.
import { test } from 'node:test';
import { board, box, custom, say, show, system, text } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { clearWordsAt, momentsBetween } from '../support/probe.js';

const LONG = 'and it goes on for so many words that all of it is over by now.';

/** A part is shown, then another picture, and meanwhile or at its return it changes. */
function changedUnseen(make, change, look = () => null) {
  let thing;
  const film = build(() => {
    thing = make();
    show(thing);
    say`This is the first ${() => look(thing)}case, ${LONG}`;
    say`Now ${() => show(box('another'))}something else, ${LONG}`;
    say`And back ${() => {
      change(thing);
      show(thing);
    }}again, ${LONG}`;
  });
  return { film, thing };
}

for (const [name, make, change, word] of [
  [
    'a board that jumps',
    () => board({ a: { at: [1, 1], holds: ['x'] }, b: { at: [2, 1] }, 'a -> b': {} }),
    (map) =>
      map.jump({ job: { card: 'later', in: 'x' }, c: { at: [2, 1], sub: 'later' }, b: null }),
    'later',
  ],
  [
    'a board that goes on',
    () => board({ a: { at: [1, 1], holds: ['x'] }, b: { at: [2, 1] } }),
    (map) => map.to({ job: { card: 'later', in: 'x' }, 'a -> b': {} }),
    'later',
  ],
  [
    'a system that gets a program',
    () => system('a and b', { a: { holds: 1 }, b: { holds: 1 } }, { ways: { a: 'b' } }),
    (all) => all.add('later', { between: ['a', 'b'] }),
    'later',
  ],
  [
    'a drawing that jumps',
    () =>
      custom({
        w: 900,
        h: 400,
        state: { on: 0 },
        draw(pen, s) {
          pen.rect(0, 0, 900, 400, { fill: 'surface' });
          pen.text('later', 450, 200, { size: 60, alpha: s.on });
        },
      }),
    (pic) => pic.jump({ on: 1 }),
    'later',
  ],
  [
    'a drawing on which a part is put',
    () =>
      custom({
        w: 900,
        h: 400,
        places: { tip: [450, 200] },
        draw: (pen) => pen.rect(0, 0, 900, 400, { fill: 'surface' }),
      }),
    (pic) => pic.at('tip').put(text('later')),
    'later',
  ],
])
  test(`out of sight: ${name} shows nothing of it before`, () => {
    const { film } = changedUnseen(make, change);
    const back = film.pictures.at(-1).t;
    const moments = momentsBetween(0.1, back - 0.05, 0.1);
    ok(moments.length > 50);
    for (const t of moments)
      ok(!clearWordsAt(film, t).includes(word), `it is there at ${t.toFixed(1)} s`);
    ok(clearWordsAt(film, back + 1.2).includes(word), 'it is there with its picture');
    same(problemsOf(film), []);
  });
