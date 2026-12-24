// When a link comes into the picture, how long it stays, and how it goes.
import { test } from 'node:test';
import { add, box, cells, col, link, remove, row, say, show, text } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, evenWords, problemsOf } from '../../support/build.js';
import { lineAt, wayAt } from '../../support/links.js';
import { bottom, drawnFor, momentsBetween, placeAt, right } from '../../support/probe.js';

const STEP_S = 1 / 30;

const presenceAt = (film, part, t) => placeAt(film, part, t).here;

test('link: changed before it is shown and twice in one cue; it leaves with an end and comes back whole', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    line.cut();
    line.mend();
    line.as('good');
    show(row(a, b));
    say`one ${() => {
      add(line);
      line.as('bad');
      line.set({ label: 'now' });
    }}two three four ${() => remove(b)}five six`;
    say`one ${() => show(row(a, b), line)}two three four`;
  });

  const [, removed, shownAgain] = film.cues;
  near(presenceAt(film, line, removed.t - 0.05), 1);
  near(presenceAt(film, line, shownAgain.t - 0.05), 0);
  near(presenceAt(film, line, film.duration), 1);
  same(problemsOf(film), []);
});

test('link: what is put into a layout between two lines is in the picture that comes with the second, and its line begins at it', () => {
  /** A voice ends some time after its last word. */
  const times = (who, words) => {
    const spoken = evenWords(who, words);
    return { ...spoken, duration: spoken.duration + 0.2 };
  };
  let deployment;
  let line;
  const film = build(
    () => {
      deployment = box('dep');
      const pod = box('pod');
      const actors = col();
      const stage = row(actors, col(pod));
      const showBoth = () => {
        line = link(deployment, pod);
        show(stage, line);
      };
      show(row(box('z'), pod));
      say`One two three four five six seven eight nine ten.`;
      actors.add(deployment);
      say`Run ${showBoth}it two three four five six seven.`;
    },
    { times },
  );
  same(problemsOf(film), []);

  const t = film.duration - 0.5;
  const place = placeAt(film, deployment, t);
  const [[x, y]] = wayAt(film, line, t);
  ok(place.here > 0.9 && place.w > 100, 'it is not in the picture');
  near(x, right(place) + 18, 8, 'the line begins');
  ok(y > place.y && y < bottom(place), 'the line does not begin beside it');
});

test('link: one whose end has no place in the picture is not drawn, and check says it', () => {
  const linkOfTwo = () => {
    let b;
    let line;
    const film = build(() => {
      const a = box('a');
      b = box('b');
      line = link(a, b);
      show(row(a, b), line);
      say`One two three four five six.`;
    });
    return { film, b, line };
  };
  same(problemsOf(linkOfTwo().film), []);

  const { film, b, line } = linkOfTwo();
  const { slot } = b.home;
  for (const key of slot.keys) key.to = null;
  if ('first' in slot) slot.first = null;
  ok(presenceAt(film, line, 1) === 0, 'it is drawn');
  const problems = problemsOf(film);
  ok(
    problems.some((what) => /link from "a" to "b" is not drawn .*box "b" has no place/.test(what)),
    JSON.stringify(problems),
  );
});

test('link: one that comes only to carry leaves with the sentence; added, or with stay, it is there for good', () => {
  let once;
  let added;
  let stays;
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    once = link(a, b);
    added = link(b, c);
    stays = link(a, c);
    show(row(a, b, c));
    say`one ${() => {
      once.send('x');
      stays.send('z', { stay: true });
    }}two three four five six seven`;
    say`eight ${() => {
      added.send('y');
      add(added);
    }}nine ten eleven twelve`;
    say`and thirteen fourteen fifteen`;
  });

  ok(presenceAt(film, once, film.lines[0].end - 0.2) === 1, 'it goes while it is told');
  near(presenceAt(film, once, film.lines[1].start + 0.5), 0);
  near(presenceAt(film, added, film.duration), 1);
  near(presenceAt(film, stays, film.duration), 1);
});

test('link: one that has just begun to leave comes back whole when it is used again', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`one ${() => line.send('x')}two three four`;
    say`${() => line.send('y')}five six seven eight`;
  });

  for (const t of momentsBetween(film.cues[0].t + 0.7, film.lines[1].end - 0.1, STEP_S))
    near(presenceAt(film, line, t), 1, 0.01, `at ${t}`);
});

test('link: when a picture comes that shares nothing with the old one, its lines fade at the ends they had, and at once', () => {
  let line;
  const film = build(() => {
    const one = box('one');
    const two = box('two');
    const six = [...'abcdef'].map((name) => box(name));
    line = link(one, two);
    show(row(one, two), line);
    say`One two ${() => show(row(cells(200), col(...six)))}three four five six seven.`;
  });
  ok(Math.abs(film.scales[0].k - film.scales[1].k) > 0.05, 'both pictures have one scale');

  const { t } = film.pictures[1];
  const before = wayAt(film, line, t - 0.02);
  for (const late of momentsBetween(0, 0.6)) {
    if (presenceAt(film, line, t + late) < 0.01) continue;
    for (const [i, [x, y]] of wayAt(film, line, t + late).entries()) {
      near(x, before[i][0], 1, `an end of the line at ${late.toFixed(2)}`);
      near(y, before[i][1], 1, `an end of the line at ${late.toFixed(2)}`);
    }
  }
  const left = presenceAt(film, line, t + 0.31);
  ok(left < 0.001, `after 0.3 s there is still ${left} of it`);
});

test('link: while a picture leaves its lines go pale as they stand, and are not drawn anew', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b), line);
    say`one two`;
    say`three ${() => show(text('else'))}four five`;
  });

  const lookAt = (t) => {
    const [way] = lineAt(film, line, t).ways;
    const strokes = drawnFor(film, line, t).filter((item) => item.stroke);
    return {
      start: way[0][0],
      end: way.at(-1)[0],
      drawn: Math.max(...strokes.map((stroke) => stroke.x1 - stroke.x0)),
    };
  };
  const { t } = film.pictures[1];
  const before = lookAt(t - 0.05);
  for (const moment of momentsBetween(t + 0.03, t + 0.27, STEP_S)) {
    const now = lookAt(moment);
    near(now.start, before.start, 0.5, `start at ${moment}`);
    near(now.end, before.end, 0.5, `end at ${moment}`);
    near(now.drawn, before.drawn, 1, `drawn back at ${moment}:`);
  }
});
