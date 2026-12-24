// What check says about changes that come too early for the one before them: after a journey, during a .run(), one state after the other.
import { test } from 'node:test';
import { box, link, number, row, say, show, value } from 'onword';
import { same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import { expectAmong, expectText } from '../support/problems.js';

const neverSeen = (body, options) =>
  problemsOf(build(body, options)).filter((problem) => /nobody sees it/.test(problem));

/** Every word takes 0.3 s: a change at the next word comes before this one has been seen. */
const hurriedWords = (_who, line) => {
  const words = line.split(' ').map((_, i) => [i * 0.3, i * 0.3 + 0.2]);
  return { words, duration: words.length * 0.3 };
};

/** A pod that gets a message, with these words. */
const podWith = (speak) => () => {
  const api = box('api');
  const pod = box('pod', { sub: 'empty' });
  const line = link(api, pod);
  show(row(api, pod), line);
  speak(line, pod);
};

test('check: with estimated times a change right after a journey is told, with the real ones it is not', () => {
  const body = () => {
    const shop = box('shop');
    const bank = box('bank');
    const line = link(shop, bank);
    show(row(shop, bank), line);
    say`One ${() => line.send('tiger')}two three ${() => bank.as('good')}four.`;
  };
  const timesTold = (film) =>
    everyProblem(film).filter((problem) => /comes just when/.test(problem)).length;

  for (let silence = 0.5; silence < 1.4; silence += 0.05) {
    const words = [
      [0, 0.2],
      [0.3, 0.5],
      [0.6, 0.8],
      [0.3 + silence, 0.5 + silence],
    ];
    const film = build(body, { times: () => ({ words, duration: 0.9 + silence }) });
    same(timesTold(film), 0, 'the voice has said it:');

    const journey = film.events.find((event) => event.kind === 'journey');
    const late = journey.t + journey.d - film.cues[1].at;
    film.times = null; // as if they were estimated
    film.problems.length = 0;
    const isClose = late > 0.72 && late <= 1.02;
    same(timesTold(film), isClose ? 1 : 0, `${late.toFixed(2)} s over:`);
  }
});

test('check: a .run() that does not arrive because its value changes again is named, with .to() as the repair', () => {
  const film = build(() => {
    const level = value(0);
    show(number(level));
    say`One ${() => level.run(10)}two three four five six ${() => level.to(20)}seven eight nine ten eleven twelve thirteen.`;
  });
  const found = problemsOf(film).find((problem) => problem.startsWith('.run'));

  expectText(found, /^\.run\(10\) does not arrive: the same value changes again at \d/);
  expectText(film.problems.find(({ what }) => what === found).fix, /use \.to\(10\)/);
});

test('check: a .run() that is still on its way when what shows it changes is named', () => {
  const film = build(() => {
    const level = value(0);
    const pod = row(box('job'), number(level), { label: 'pod' });
    show(pod);
    say`One ${() => level.run(10)}two three four five six ${() => pod.as('failed')}seven eight nine ten eleven twelve thirteen.`;
  });

  expectAmong(problemsOf(film), /^\.run\(10\) is still on its way when .*"pod" changes at/);
});

test('value: .to(v, { d }) takes its own time, given in seconds', () => {
  let level;
  const filmWith = (seconds) =>
    build(() => {
      level = value(0);
      show(number(level));
      say`One ${() => level.to(14, { d: seconds })}two three four five six seven eight nine ten eleven twelve thirteen.`;
    });
  const quick = filmWith(0.3);
  const [from, to] = level.changes[0];

  same(Math.round((to - from) * 100), 30);
  same(
    quick.at(to, () => level.now),
    14,
  );
  same(
    problemsOf(quick).filter((problem) => /\.run|\.to/.test(problem)),
    [],
  );

  expectAmong(problemsOf(filmWith('fast')), /d is how many seconds/);
});

test('check: a state that the next one replaces before anybody sees it is named', () => {
  const [found, ...more] = neverSeen(
    () => {
      const pod = box('pod', { sub: 'empty' });
      show(pod);
      say`One two ${() => pod.set({ sub: 'starting' })}three ${() => pod.set({ sub: 'runs' })}four five six seven.`;
    },
    { times: hurriedWords },
  );

  expectText(found, /^box "pod" is "starting"/);
  same(more, []);
});

test('check: a state that is seen, or only written over in one function, is not named', () => {
  const longEnough = podWith((line, pod) => {
    say`One two ${() => {
      line.send('start');
      pod.set({ sub: 'starting' });
    }}three four five six seven eight ${() => pod.set({ sub: 'runs' })}nine ten.`;
  });
  const writtenOver = podWith((_line, pod) => {
    say`One two ${() => {
      pod.set({ sub: 'starting' });
      pod.set({ sub: 'runs' });
    }}three four five.`;
  });

  same(neverSeen(longEnough), []);
  same(neverSeen(writtenOver), []);
});

test('check: what a message brings about is seen before the next change comes, also where the words would allow it sooner', () => {
  const found = neverSeen(
    podWith((line, pod) => {
      say`One two ${() => {
        line.send('start');
        pod.set({ sub: 'starting', state: 'busy' }).as('bad');
      }}three four ${() => pod.set({ sub: 'runs', state: 'ok' }).as('good')}five six seven.`;
    }),
  );

  same(found, []);
});
