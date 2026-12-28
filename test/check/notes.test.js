// What check notes for the author to judge: none of it refuses a film.
import { test } from 'node:test';
import { ask, box, col, custom, link, number, row, ruler, say, show, value } from 'onword';
import { emptyBelow, smallDrawings } from '../../src/check/filled.js';
import {
  changesForNothing,
  lateNumbers,
  messagesOnTheClock,
  questionsWithoutSign,
  stillAtWork,
} from '../../src/check/notes.js';
import { emptyScreens } from '../../src/check/nothing-there.js';
import { oldStates } from '../../src/check/old-state.js';
import { wordsStruckThrough } from '../../src/check/struck.js';
import { ok, same } from '../support/assert.js';
import { build, everyProblem } from '../support/build.js';
import { expectText } from '../support/problems.js';

const EIGHTEEN_WORDS = 'and so on and on for quite a while with more and more and more words of it';

const problemsAbout = (film, what) => everyProblem(film).filter((problem) => what.test(problem));

test('check: a question at which nothing changes and nothing is ringed gets a note, a short one does not', () => {
  const notesOn = (question) => {
    const film = build(() => {
      const kubelet = box('kubelet');
      const pod = box('pod');
      show(row(kubelet, pod));
      say`One ${() => kubelet.set({ sub: 'runs' })}two three four.`;
      question(kubelet, pod);
      say`That ${() => pod.set({ sub: 'runs' })}is why it is there.`;
    });
    same(problemsAbout(film, /asks/), []);
    return questionsWithoutSign(film).map((note) => note.text);
  };

  const [found, ...more] = notesOn(() => ask`Why is it there and not on the other one?`);
  expectText(found, /asks "Why is it there and not on the other one\?"/);
  same(more, []);
  same(
    notesOn(() => ask`Why there?`),
    [],
  );

  const ringed = notesOn(
    (kubelet) => ask`Why ${() => kubelet.mark()}is it there and not on the other one?`,
  );
  const changed = notesOn(
    (_kubelet, pod) => ask`Why ${() => pod.as('red')}is it there and not on the other one?`,
  );
  same(ringed, []);
  same(changed, []);
});

test('check: a part that stays busy long after the last thing that had to do with it gets a note, and is no fault', () => {
  const notesWith = (endWork) => {
    const film = build(() => {
      const argo = box('Argo');
      const pod = box('pod');
      show(row(argo, pod));
      say`One ${() => argo.set({ state: 'busy' })}two three four five.`;
      say`Then ${() => endWork(argo)}something else, ${EIGHTEEN_WORDS}, ${() => pod.set({ sub: 'new' })}${EIGHTEEN_WORDS}.`;
    });
    same(problemsAbout(film, /busy/), []);
    return stillAtWork(film).map((note) => note.text);
  };

  const [found, ...more] = notesWith(() => {});
  expectText(found, /^box "Argo" stays busy until \d+\.\d s/);
  same(more, []);

  same(
    notesWith((argo) => argo.set({ state: null })),
    [],
  );
});

test('check: a number that only begins to count when the words about it are over gets a note', () => {
  const SENTENCE = 'Hours pass, and nothing at all happens to any of them.';
  const comesWithItsCount = build(() => {
    const count = number(0);
    const column = col(box('a'));
    show(column);
    say`${() => {
      column.add(count);
      count.to(24);
    }}${SENTENCE}`;
  });
  const isThereBefore = build(() => {
    const count = number(0);
    const column = col(box('a'));
    show(column);
    say`Look ${() => column.add(count)}at this one here.`;
    say`${() => count.to(24)}${SENTENCE}`;
  });

  const [found, ...more] = lateNumbers(comesWithItsCount);
  expectText(found?.text, /"Hours pass," is over/);
  same(more, []);
  same(lateNumbers(isThereBefore), []);
});

test('check: time that passes on a ruler while a message is on its way is told, and is no fault', () => {
  const wordsNoted = (speak) => {
    const film = build(() => {
      const kubelet = box('kubelet');
      const apiServer = box('API server');
      const line = link(kubelet, apiServer);
      const now = value(0);
      show(col(row(kubelet, apiServer), ruler({ from: 0, to: 60, now })), line);
      speak(line, now);
    });
    same(problemsAbout(film, /ruler|time passes/), []);
    return messagesOnTheClock(film).map((note) => note.word);
  };
  const together = wordsNoted((line, now) => {
    say`One two three ${() => {
      now.to(20);
      line.send('sign');
    }}four five six seven eight nine.`;
  });
  const oneAfterTheOther = wordsNoted((line, now) => {
    say`One two three ${() => now.to(20)}four five six seven eight ${() => line.send('sign')}nine ten eleven twelve.`;
  });
  const onlyTheMessage = wordsNoted((line) => {
    say`One two three ${() => line.send('sign')}four five six seven eight nine.`;
  });

  same(together, ['four']);
  same(oneAfterTheOther, []);
  same(onlyTheMessage, []);
});

test('check: a state of a drawing that nothing ever follows gets a note, and one that counts later gets none', () => {
  const notesWith = (radius) => {
    const film = build(() => {
      const pic = custom({
        w: 300,
        h: 300,
        name: 'the loan',
        state: { there: 0, large: 0 },
        draw(pen, s) {
          pen.rect(0, 0, 40, 40, { fill: 'red' });
          if (s.there) pen.circle(150, 150, radius(s), { fill: 'blue' });
        },
      });
      show(pic);
      say`One ${() => pic.to({ large: 1 })}two three four five.`;
      say`And ${() => pic.to({ there: 1 })}there it is at last.`;
    });
    return changesForNothing(film).map((note) => note.text);
  };

  const [forgotten, ...more] = notesWith(() => 50);
  expectText(
    forgotten,
    /the state "large" of custom "the loan" changes, and nothing .* follows it/,
  );
  same(more, []);
  same(
    notesWith((s) => 50 + 50 * s.large),
    [],
  );
});

/** A film of about 10 s with one full-screen drawing. */
const drawn = (draw, options = {}) =>
  build(() => {
    const plan = custom({ w: 1920, h: 1080, name: 'the plan', state: { on: 0 }, draw, ...options });
    show(plan);
    say`One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen.`;
    say`Now ${() => plan.to({ on: 1 })}it comes, one two three four five six.`;
  });

test('check: a line through the words of a full-screen drawing gets a note, and is no fault', () => {
  const notesOn = (draw) => {
    const film = drawn(draw);
    same(problemsAbout(film, /3 seconds/), []);
    return wordsStruckThrough(film).map((note) => note.text);
  };
  const words = (pen) => pen.text('3 seconds', 600, 500, { size: 'l' });
  const line = (pen, style) => pen.line(200, 495, 1000, 495, { stroke: 'red', ...style });

  const [found, ...more] = notesOn((pen) => {
    line(pen);
    words(pen);
  });
  expectText(found, /^a line of "the plan" runs through "3 seconds" at \d+\.\d s/);
  same(more, []);

  const allowed = {
    'a pale line of the scaffolding': (pen) => {
      line(pen, { stroke: 'line' });
      words(pen);
    },
    'a plate between the two': (pen) => {
      line(pen);
      pen.rect(400, 440, 400, 110, { fill: 'surface' });
      words(pen);
    },
    'a bar on which the words are written': (pen) => {
      line(pen, { width: 90 });
      words(pen);
    },
    'a halo round the words': (pen) => {
      line(pen);
      pen.text('3 seconds', 600, 500, { size: 'l', halo: 'ground' });
    },
    'a line beside them': (pen) => {
      line(pen);
      pen.text('3 seconds', 600, 420, { size: 'l' });
    },
    'a slanted line with the words along it': (pen) =>
      pen.group({ x: 600, y: 500, rotate: 16 }, () => {
        pen.line(-400, 0, 400, 0, { stroke: 'red' });
        pen.text('3 seconds', 0, -45, { size: 'l', align: 'center' });
      }),
  };
  for (const [name, draw] of Object.entries(allowed)) same(notesOn(draw), [], name);
});

test('check: a full-screen drawing that uses little of the screen for long gets a note, or in which nothing is to be seen', () => {
  const notesOn = (draw) => smallDrawings(drawn(draw)).map((note) => note.text);
  const large = (pen, s) => pen.rect(300, 300, 900, 600, { fill: 'red', alpha: s.on });

  const [small, ...more] = notesOn((pen, s) => {
    pen.rect(120, 800, 160, 160, { fill: 'blue' });
    large(pen, s);
  });
  expectText(
    small,
    /^for \d s "the plan" uses \d % of the screen, at the lower left: draw it larger/,
  );
  same(more, []);
  expectText(notesOn(large)[0], /^for \d s nothing is to be seen in "the plan"/);
  same(
    notesOn((pen) => pen.rect(300, 300, 900, 600, { fill: 'red' })),
    [],
  );
});

test('check: a drawing of the whole screen that leaves its lower part empty for long is told, with how far down it goes', () => {
  const drawing = (height, name = 'the plan') =>
    custom({
      ...{ w: 1920, h: 1080, name },
      draw: (pen) => pen.rect(300, 100, 1300, height, { fill: 'red' }),
    });
  const notesOn = (make) =>
    emptyBelow(
      build(() => {
        show(make());
        say`One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen.`;
      }),
    );
  const [{ line, text: told, fix, weight }, ...more] = notesOn(() => drawing(400));
  same(more, []);
  ok(line > 0 && weight >= 6, `${line}, ${weight}`);
  expectText(
    told,
    /^for \d s the lower part of the screen is empty: "the plan" ends at 46 % of its height$/,
  );
  expectText(fix, /^draw it larger/);
  same(
    notesOn(() => drawing(700)),
    [],
  );
  // parts are placed by onword, and one of them alone stands in the middle
  same(
    notesOn(() => box('a')),
    [],
  );
  // what uses next to nothing has a remark of its own
  same(
    notesOn(() => drawing(60)),
    [],
  );
});

test('check: one small thing that goes a long way uses the screen on which it goes', () => {
  const film = build(() => {
    const plan = custom({
      w: 1920,
      h: 1080,
      state: { u: 0 },
      draw: (pen, s) => pen.circle(150 + 1600 * s.u, 200 + 600 * s.u, 60, { fill: 'red' }),
    });
    show(plan);
    say`One ${() => plan.to({ u: 1 }, { d: 7 })}two three four five six seven eight nine ten eleven twelve thirteen.`;
  });
  same(smallDrawings(film), []);
});

/** A drawing of a dot; nothing of it is there until `there` is 1. */
const dot = (state) =>
  custom({
    ...{ w: 400, h: 200, name: 'the dot', state },
    draw: (pen, s) => {
      const { x = 0, there = 1 } = s;
      if (there) pen.circle(50 + 300 * x, 100, 30, { fill: 'blue', alpha: there });
    },
  });

test('check: a screen on which nothing stands for a while gets a note', () => {
  const notesOf = (comes) =>
    emptyScreens(
      build(() => {
        show(box('store'));
        say`One two three four.`;
        comes(dot({ there: 0 }));
      }),
    ).map(({ text }) => text);
  const later = notesOf((pic) => {
    show(pic);
    say`Five six seven eight nine ${() => pic.to({ there: 1 })}ten eleven twelve.`;
  });
  same(later.length, 1);
  expectText(later[0], /^from \d+\.\d to \d+\.\d s nothing at all is on the screen/);
  const both = (pic) => {
    pic.to({ there: 1 });
    show(pic);
  };
  same(
    notesOf((pic) => say`Five ${() => both(pic)}six seven eight nine ten.`),
    [],
  );
});

test('check: what comes back as it was and changes only then gets one note with every place', () => {
  const notesOf = (comes) =>
    oldStates(
      build(() => {
        const pic = dot({ x: 0 });
        const web = box('web');
        show(row(pic, web));
        say`One two three four.`;
        for (const x of [1, 0.5]) {
          say`Here ${() => show(box('other'))}something else comes.`;
          say`Now ${() =>
            comes(
              () => pic.to({ x }),
              () => show(row(pic, web)),
            )}we are back at it again.`;
        }
      }),
    ).map(({ text }) => text);
  const late = notesOf((change, comesBack) => {
    comesBack();
    change();
  });
  same(late.length, 1);
  expectText(
    late[0],
    /the dot.* comes back as it was .*, at "we" \(line \d+\), "we" \(line \d+\): .*, write the change before show\(\.\.\.\), in the same cue and with \.set\(\{ \.\.\. \}\): it is so/,
  );
  const before = notesOf((change, comesBack) => {
    change();
    comesBack();
  });
  same(before, []);
});

test('check: what comes back and changes then is not told when the author has said how it begins, nor with { again: true }', () => {
  const notesOf = (comes) =>
    oldStates(
      build(() => {
        const pic = dot({ x: 0 });
        show(pic);
        say`One two three four.`;
        show(box('other'));
        say`Here is something else for a while.`;
        say`Now ${() => comes(pic)}we are back at it again.`;
      }),
    ).map(({ text }) => text);
  const [told] = notesOf((pic) => {
    show(pic);
    pic.to({ x: 1 });
  });
  expectText(told, /if the change is to be seen, show\(\.\.\., \{ again: true \}\)$/);
  const answers = {
    'its first value, also where it has it already'(pic) {
      pic.set({ x: 0 });
      show(pic);
      pic.to({ x: 1 });
    },
    'another first value'(pic) {
      pic.set({ x: 0.5 });
      show(pic);
      pic.to({ x: 1 });
    },
    'again: true'(pic) {
      show(pic, { again: true });
      pic.to({ x: 1 });
    },
  };
  for (const [name, comes] of Object.entries(answers)) same(notesOf(comes), [], name);
});

test('check: what is written before show() is so from the first frame on, with .set() as with .to(), but a value() glides with .to()', () => {
  /** Where the state is while the picture comes back, from the first frame in which it is seen. */
  const wayOf = (change, make = () => 0) => {
    let pic;
    const film = build(() => {
      const x = make();
      pic = dot({ x });
      show(pic);
      say`One two three four.`;
      show(box('other'));
      say`Here is something else for a while.`;
      say`Now ${() => {
        change(pic, x);
        show(pic);
      }}we are back at it again.`;
    });
    const { t } = film.pictures.at(-1);
    return [0.26, 0.3, 0.4, 0.6].map((after) => film.at(t + after, () => pic.read().x));
  };
  same(
    wayOf((it) => it.set({ x: 1 })),
    [1, 1, 1, 1],
  );
  same(
    wayOf((it) => it.to({ x: 1 })),
    [1, 1, 1, 1],
  );
  const zero = () => value(0);
  same(
    wayOf((_, x) => x.set(1), zero),
    [1, 1, 1, 1],
  );
  ok(wayOf((_, x) => x.to(1), zero)[0] < 1, 'it is on its way while the picture comes');
});
