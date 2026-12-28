// What an author gives to a verb arrives, or the author is told: every verb of every part, with one thing more than it takes.
import { test } from 'node:test';
import { box, say, show, timeline } from 'onword';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { DRAWING_VERBS } from '../support/calls/drawing-verbs.js';
import { MORE_VERBS } from '../support/calls/more-verbs.js';
import { COMMON_VERBS, VERBS } from '../support/calls/verbs.js';

const LOOKS = [1.5, 1.8, 2.6, 3.9, 6.5];
/** They stand for a verb of the film and not of a part. */
const OF_THE_FILM = ['focus', 'remove'];

function filmOf(make, change) {
  return build(() => {
    const made = make();
    say`one two three four ${() => change(made)}five six seven eight nine ten.`;
    say`Then it goes on for a while longer.`;
  });
}

/** The same parts, where this verb gets one thing more behind all that it is given. `whenUsed`: it was called. */
function withOneMore(made, verb, whenUsed) {
  for (const x of Object.values(made)) {
    const run = x?.[verb];
    if (typeof run !== 'function' || Object.isFrozen(x)) continue;
    x[verb] = (...given) => {
      whenUsed();
      while (given.length && given.at(-1) === undefined) given.pop();
      return run.apply(x, [...given, {}, 'one thing more']);
    };
  }
  return made;
}

const framesOf = (film) => LOOKS.map((t) => JSON.stringify(film.frame(t))).join();

for (const [part, [make, own]] of Object.entries({ ...VERBS, ...MORE_VERBS, ...DRAWING_VERBS }))
  test(`dropped: every verb of ${part} takes what it is given, or tells that it does not`, () => {
    const dropped = [];
    for (const [verb, [call]] of Object.entries({ ...COMMON_VERBS, ...own })) {
      if (OF_THE_FILM.includes(verb)) continue;
      const usual = filmOf(make, (made) => call(made));
      let isUsed = false;
      const use = () => {
        isUsed = true;
      };
      const film = filmOf(make, (made) => call(withOneMore(made, verb, use)));
      if (!isUsed) continue;
      if (film.problems.length > usual.problems.length || framesOf(film) !== framesOf(usual))
        continue;
      dropped.push(`${part}.${verb}()`);
    }
    same(dropped, []);
  });

test('dropped: the author hears what the verb does not take, and what to write', () => {
  const told = (make, change) => {
    const film = build(() => {
      const made = make();
      show(made);
      change(made);
    });
    return film.problems.map(({ what, fix }) => `${what}: ${fix}`);
  };
  const line = () => timeline({ a: { bar: [0, 1] } }, { from: 0, to: 3 });
  ok(
    told(line, (x) => x.to({ a: { bar: [0, 2] } }, {}, { a: { end: 'over' } }))[0],
    /timeline\.to\(\) does not take .*: write a second \.to\(\) for it/,
  );
  const [ofBox] = told(
    () => box('a'),
    (x) => x.set({ as: 'good' }, {}, { state: 'ok' }),
  );
  ok(/^box\.set\(\) does not take/.test(ofBox), ofBox);
  same(
    told(
      () => box('a'),
      (x) => x.to('b', undefined, undefined),
    ),
    [],
  );
});
