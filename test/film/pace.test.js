// How long journeys take and how long a film rests after a sentence, a line, a question and a picture.
import { test } from 'node:test';
import { ask, box, col, custom, link, row, say, show, value } from 'onword';
import { steps } from '../../src/check/steps.js';
import { travels } from '../../src/check/travels.js';
import { REST, STAND, TRAVEL, travel } from '../../src/time/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { emptySpace, rollingDot } from '../support/drawings.js';
import { journeyOf, momentsBetween, sentOn, wordStart } from '../support/probe.js';
import { arrivedAt, colouredAt } from '../support/tracks.js';

test('pace: a travel gathers speed, keeps it and comes to rest, and never goes much faster than its mean', () => {
  const STEP = 0.01;
  const speeds = momentsBetween(0, 1, STEP).map(
    (share) => (travel(share + STEP) - travel(share)) / STEP,
  );

  near(travel(0), 0);
  near(travel(0.5), 0.5, 0.001);
  near(travel(1), 1, 0.001);
  near(Math.max(...speeds), TRAVEL.peak, 0.02);
  ok(TRAVEL.peak < 1.6, `it goes at ${TRAVEL.peak} times its mean`);
});

test('pace: a message takes the longer the farther it goes, at a speed that can be followed, and what comes next waits for it', () => {
  const filmWith = (gapPx) => {
    let b;
    let line;
    const film = build(() => {
      const a = box('a');
      b = box('b');
      line = link(a, b);
      show(row(a, emptySpace(gapPx), b), line);
      say`Now it ${() => line.send('hey')}goes there. ${() => b.as('good')}And there it is.`;
    });
    const [from, to] = journeyOf(sentOn(line));
    return { film, seconds: to - from, landsAt: to, changesAt: colouredAt(b) };
  };
  const short = filmWith(100);
  const long = filmWith(1100);

  ok(long.seconds > short.seconds * 1.3, `${short.seconds} and ${long.seconds} s`);
  for (const { film, landsAt, changesAt } of [short, long]) {
    const way = travels(film).find(({ carrier }) => carrier);
    ok(way && way.peak < TRAVEL.speed * 1.12, `${way?.peak} px a second`);
    ok(changesAt > landsAt + STAND - 0.05, 'the result has no time to stand');
  }
});

test('pace: a dot in a drawing of the film goes as long as the words last, and what the same function sends goes with it', () => {
  let line;
  const film = build(() => {
    const turn = value(0);
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(col(rollingDot(turn, 1300), row(a, b)), line);
    say`Now it ${() => {
      turn.to(1);
      line.send('hey');
    }}goes there and all of that is seen.`;
  });
  const way = travels(film).find(({ node }) => node.def.name === 'custom');
  const [sentAt] = journeyOf(sentOn(line));

  ok(way && way.d > 2, `it takes ${way?.d} s`);
  near(sentAt, way.t, 0.25, 'one after the other:');
});

test('pace: the rests rise from a sentence to a line, the other voice, a question and a new picture', () => {
  const film = build(() => {
    show(box('a'));
    say`One two three. Four five six.`;
    say`One two three.`;
    ask`One two three?`;
    say`One two three.`;
    show(box('b'));
    say`One two three.`;
  });
  const [firstLine] = film.lines;
  const restAfterLine = (i) => film.lines[i + 1].words[0].start - film.lines[i].words.at(-1).end;
  const afterSentence = firstLine.words[3].start - firstLine.words[2].end;
  const afterLine = restAfterLine(0);
  const beforeQuestion = restAfterLine(1);
  const afterQuestion = restAfterLine(2);
  const beforePicture = restAfterLine(3);
  const rests = [afterSentence, afterLine, beforeQuestion, afterQuestion, beforePicture];

  near(afterSentence, REST.sentence, 0.01);
  near(afterLine, REST.line, 0.04);
  near(beforeQuestion, REST.turn, 0.04);
  near(afterQuestion, REST.question, 0.04);
  ok(beforePicture < 2, `${beforePicture} s before a new picture`);
  ok(
    rests.every((rest, i) => i === 0 || rest > rests[i - 1] - 0.001),
    `they do not rise: ${rests}`,
  );

  const [added] = firstLine.rests;
  same(firstLine.rests.length, 1);
  near(added.add, REST.sentence - (added.to - added.from), 0.001);
});

test('pace: a new picture at the first words of a sentence comes in the silence before it and is still when the first word is said', () => {
  let b;
  const film = build(() => {
    const a = box('a');
    b = box('b');
    show(a);
    say`One two three. Now ${() => show(row(a, b))}there are two of them.`;
  });
  const setsOut = film.pictures[1].t;
  const sentenceBefore = film.lines[0].words[2].end;
  const firstWord = wordStart(film, 0, 'Now');

  ok(setsOut > sentenceBefore, `it sets out at ${setsOut}, during the sentence before`);
  ok(setsOut < firstWord - 1, `it sets out at ${setsOut}, the first word is at ${firstWord}`);
  ok(arrivedAt(b) < firstWord - 0.2, 'it is still on its way');
  same(problemsOf(film), []);
});

test('pace: after a step a second passes before the next, unless the line is a quick series', () => {
  const secondsAfterStep = (line) => {
    const film = build(() => {
      const a = box('a');
      const b = box('b');
      const wire = link(a, b);
      show(row(a, b), wire);
      line`It ${() => {
        wire.send('hey');
        b.as('good');
      }}goes. ${() => wire.send('you')}Again.`;
    });
    const [firstStep] = steps(film);
    return firstStep.stands;
  };
  const plain = secondsAfterStep(say);
  const quick = secondsAfterStep(say.quick);

  ok(plain > 0.95 && plain < 1.2, `${plain} s`);
  ok(quick < 0.5, `${quick} s in a quick series`);
});

test('pace: in one function the parts move a second after what arrived', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b), line);
    say`Now it ${() => {
      line.send('hey');
      show(row(b, a));
    }}goes there and then they change places.`;
  });
  const [, landsAt] = journeyOf(sentOn(line));

  near(film.pictures[1].t, landsAt + STAND, 0.2);
});

test('pace: a change of which nothing is seen keeps nobody waiting, and is no step', () => {
  const lineAfter = (change) => {
    const film = build(() => {
      const held = value(0);
      const pic = custom({
        w: 400,
        h: 300,
        state: { up: 0, seen: 0, held },
        draw(pen, s) {
          pen.rect(100, 20, 100, 60 + 180 * s.up, { fill: 'red' });
          if (s.up > 2) pen.circle(60 + s.seen, 60 + s.held, 20, { fill: 'blue' });
        },
      });
      show(pic);
      say`This is how large it is.`;
      change(pic, held);
      say`So ${() => pic.to({ up: 1 })}it grows as you look.`;
    });
    return { start: film.lines[1].start, steps: steps(film).length };
  };
  const alone = lineAfter(() => {});

  same(
    lineAfter((pic) => pic.to({ seen: 1 })),
    alone,
  );
  same(
    lineAfter((_, held) => held.to(1, { d: 3 })),
    alone,
  );
  const visible = lineAfter((pic) => pic.to({ up: 0.5 }));
  ok(visible.start > alone.start + 0.5, `${visible.start} s, and ${alone.start} s without it`);
  same(visible.steps, alone.steps + 1);
});
