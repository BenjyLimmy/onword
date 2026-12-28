// The camera between two pictures: what leaves goes as it was seen, and what comes is there as it is to be seen.
import { test } from 'node:test';
import { box, custom, link, pause, row, say, show, text, zoom } from 'onword';
import { story } from '../../src/check/story.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { textsAt } from '../support/probe.js';
import { expectAmong, expectText } from '../support/problems.js';

const FRAME_S = 1 / 60;
const HOME = [960, 540, 1];
const LEFT = [480, 540, 2];
const RIGHT = [1440, 540, 2];

/** A street of three houses, each with its name; "left" and "right" are views of a half of it. */
const street = (...names) =>
  custom({
    w: 1920,
    h: 1080,
    name: names.join(' '),
    places: { left: [0, 270, 960, 540], right: [960, 270, 960, 540] },
    draw(pen) {
      names.forEach((name, i) => {
        pen.rect(120 + i * 600, 400, 480, 300, { stroke: 'ink' });
        pen.text(name, 360 + i * 600, 560, { size: 60 });
      });
    },
  });
const mill = () => street('baker', 'smith', 'mill');
const port = () => street('inn', 'pilot', 'crane');

const cameraAt = (film, t) => film.at(t, () => film.camera.at(t));
const expectView = (film, t, view) => {
  for (const [i, v] of cameraAt(film, t).entries()) near(v, view[i], 0.01, `the camera at ${t}:`);
};

const flightsOf = (film) => film.camera.keys.map(({ t, d }) => [t, d]);

/** Where a word is on the screen and how large, in every frame round picture i in which it is seen. */
function waysOf(film, i, word) {
  const { t } = film.pictures[i];
  const times = Array.from({ length: 100 }, (_, n) => t + (n - 2) * FRAME_S);
  return times.flatMap((at) =>
    textsAt(film, at)
      .filter((item) => item.text === word)
      .map(({ x0, y0, size }) => [x0, y0, size]),
  );
}

/** That these words stand still all the while; `at`: the frame of which the place counts. */
function expectAtRest(film, i, words, at) {
  for (const word of words) {
    const all = waysOf(film, i, word);
    ok(all.length > 5, `"${word}" is seen in ${all.length} frames`);
    const rest = all.at(at);
    for (const [i, v] of all.flat().entries()) near(v, rest[i % 3], 0.5, `"${word}":`);
  }
}

/** A film that is near one street, and changes the picture at the word "Then". */
const nearThen = (run) =>
  build(() => {
    const one = mill();
    show(one);
    zoom(one.at('left'));
    say`One two three four five six seven.`;
    say`Then ${run}two three four five six seven eight.`;
    say`One two three four five six seven eight.`;
  });

test('show: after a near view the new picture is whole from its first frame, and the old one goes where it was seen', () => {
  const film = nearThen(() => show(row(box('the plan'), box('the cost'))));
  expectAtRest(film, 1, ['baker'], 0);
  expectAtRest(film, 1, ['the plan', 'the cost'], -1);
  expectView(film, film.pictures[1].t, HOME);
  same(problemsOf(film), []);
});

test('show: a drawing of the whole picture goes with the parts that stood on it', () => {
  const film = build(() => {
    const [one, note] = [mill(), box('a note')];
    show(one, note);
    zoom(one.at('left'));
    say`One two three four five six seven.`;
    say`Then ${() => show(box('the plan'))}two three four five six seven eight.`;
  });
  expectAtRest(film, 1, ['baker', 'smith', 'a note'], 0);
  expectAtRest(film, 1, ['the plan'], -1);
});

test('zoom: right after show() the picture begins near, in mid-film as before the first line', () => {
  const nearToNear = nearThen(() => {
    const other = port();
    show(other);
    zoom(other.at('right'));
  });
  expectAtRest(nearToNear, 1, ['baker'], 0);
  expectAtRest(nearToNear, 1, ['crane'], -1);
  expectView(nearToNear, nearToNear.pictures[1].t, RIGHT);
  expectView(nearToNear, nearToNear.duration, RIGHT);
  same(problemsOf(nearToNear), []);
  expectText(story(nearToNear)[1].told, /the camera begins near "right"/);

  const withoutSeconds = nearThen(() => {
    const other = port();
    show(other);
    zoom(other.at('right'), { d: 0 });
  });
  same(flightsOf(withoutSeconds), flightsOf(nearToNear), 'd: 0:');

  const betweenLines = build(() => {
    const [one, other] = [box('the plan'), port()];
    show(one);
    say`One two three four five.`;
    show(other);
    zoom(other.at('left'));
    say`One two three four five.`;
  });
  expectAtRest(betweenLines, 1, ['the plan'], 0);
  expectAtRest(betweenLines, 1, ['inn'], -1);
  expectView(betweenLines, betweenLines.pictures[1].t, LEFT);
});

test('zoom: with seconds of its own, after a rest or at a later word it is a flight in the new picture', () => {
  const flights = {
    'with seconds': (other) => {
      say`Then ${() => {
        show(other);
        zoom(other.at('right'), { d: 2 });
      }}two three four five six seven eight.`;
    },
    'after a rest': (other) => {
      show(other);
      pause(1);
      zoom(other.at('right'));
      say`One two three four.`;
    },
    'at a later word': (other) => {
      say`Then ${() => show(other)}two three four five six seven ${() => zoom(other.at('right'))}eight nine ten.`;
    },
  };
  for (const [name, run] of Object.entries(flights)) {
    const film = build(() => {
      show(box('the plan'));
      say`One two three four five.`;
      run(port());
    });
    const [flight, ...more] = film.camera.keys;
    same(more, [], name);
    ok(flight.d > 1, `${name}: ${flight.d} s`);
    ok(flight.t > film.pictures[1].t + 0.4, `${name}: the picture stands first`);
    expectView(film, film.pictures[1].t + 0.4, HOME);
  }
});

test('show: what is on its way when the picture changes goes on, without a jump', () => {
  const film = build(() => {
    const [one, web, db] = [mill(), box('web'), box('db')];
    show(one);
    say`One two three four five six ${() => zoom(one.at('left'), { d: 3 })}seven.`;
    say`Then ${() => show(row(web, db))}two three four five six.`;
  });
  const [flight] = film.camera.keys;
  const { t } = film.pictures[1];
  flight.d = t + 0.6 - flight.t; // still on its way
  const all = waysOf(film, 1, 'baker');
  const steps = all.slice(1).map(([x], i) => Math.abs(x - all[i][0]));
  ok(Math.max(...steps) < 25, `it goes ${Math.max(...steps)} px in a frame`);
});

test('show: lines, and what the camera had kept, stay as they were seen while the last picture goes', () => {
  const film = build(() => {
    const [web, db, note] = [box('web'), box('db'), text('a note')];
    show(row(web, db, note), link(web, db, { label: 'asks' }));
    say`One two ${() => zoom(web, 2, { keep: note })}three four five six seven.`;
    say`Then ${() => show(box('the plan'))}two three four five six.`;
  });
  expectAtRest(film, 1, ['web', 'asks', 'a note'], 0);
  expectAtRest(film, 1, ['the plan'], -1);
});

test('show: a picture that comes back stands where it belongs', () => {
  const film = build(() => {
    const [one, other] = [mill(), port()];
    show(one);
    zoom(one.at('left'));
    say`One two three four five six seven.`;
    say`Then ${() => show(other)}two three four five six seven eight.`;
    say`Then ${() => show(one)}two three four five six seven eight.`;
  });
  expectAtRest(film, 2, ['baker', 'smith', 'mill'], -1);
  near(textsAt(film, film.duration).find(({ text }) => text === 'baker').size, 60, 0.1);
});

test('show: where something stays the camera flies with it, and a zoom right after goes there straight', () => {
  const grown = (then) =>
    build(() => {
      const [one, two] = [box('one'), box('two')];
      show(one);
      zoom(one, 2);
      say`One two three four five six.`;
      say`Then ${() => {
        show(row(one, two));
        then(two);
      }}two three four five six seven.`;
    });
  const back = grown(() => {});
  const { t } = back.pictures[1];
  same(flightsOf(back).slice(1), [[t, 1.2]]);
  expectView(back, back.duration, HOME);

  const on = grown((two) => zoom(two, 2));
  same(on.camera.keys.length, 2);
  same(on.camera.keys[1].t, on.pictures[1].t);
  for (let at = t; at < on.duration; at += 0.1) ok(cameraAt(on, at)[2] > 1.7, `near at ${at}`);
});

test('zoom: that a picture would be whole without it is told', () => {
  const film = nearThen(() => {
    const other = port();
    show(other);
    zoom(other);
  });
  expectAmong(problemsOf(film), /zoom\(\) to custom "inn pilot crane" moves nothing/);
});

/** A sheet full of lines of writing. */
const sheet = (word) =>
  custom({
    w: 1600,
    h: 900,
    name: `the ${word}`,
    draw(pen) {
      for (let y = 100; y < 900; y += 100) pen.text(`${word} ${y}`, 200, y, { size: 60 });
    },
  });

const TRACE = 0.05; // of its strength: nobody sees what is as pale as that

/** The words that are drawn in each frame after a change of picture, with how strong they are. */
const framesAfter = (film, { t }, seconds) =>
  Array.from({ length: Math.round(seconds / FRAME_S) }, (_, n) =>
    textsAt(film, t + n * FRAME_S).filter(({ alpha }) => alpha > 0),
  );

test('one picture after another: only a trace of the old one is left when the new one begins, and the screen is never bare', () => {
  const film = build(() => {
    const [first, second] = [sheet('first'), sheet('second')];
    show(first);
    say`This is the first sheet, with a lot of writing on it.`;
    say`${() => show(second)}This is the second sheet, and it is as full as the other one.`;
    say`${() => show(first)}And here is the first one again, as it was before.`;
    say`${() => show(second)}Then it is the turn of the second one for the last time.`;
  });
  const has = (items, word) => items.some(({ text }) => text.startsWith(word));
  for (const picture of film.pictures.slice(1)) {
    const frames = framesAfter(film, picture, 0.8);
    const seen = frames.map((items) => items.filter(({ alpha }) => alpha > TRACE));
    same(seen.filter((items) => has(items, 'first') && has(items, 'second')).length, 0);
    same(frames.filter((items) => !items.length).length, 0);
  }
});
