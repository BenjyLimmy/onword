// What check sees inside a drawing of the film's own: words that lie on each other, are crossed or too wide, and marks on nothing.
import { test } from 'node:test';
import { box, col, custom, row, say, show, text, zoom } from 'onword';
import { examine, verdict } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAmong, expectText } from '../support/problems.js';

/** An error whose stack has no line of the film. */
function lineOfOnword() {
  throw Object.assign(new Error('it has no colour'), {
    stack: 'Error: it has no colour\n    at node:internal/colours:1:1',
  });
}

/** What check says of a film with nothing but this drawing. */
const problemsInDrawing = (options) => {
  const film = build(() => {
    show(custom(options));
    say`One two three four five.`;
  });
  return problemsOf(film);
};

test('check: of two texts of one drawing the lower one may be hidden by a shape between them; half hidden or unhidden they lie on each other', () => {
  const timesNamed = (draw) =>
    problemsInDrawing({ w: 500, h: 300, draw }).filter((problem) =>
      /"old words" and "new words" lie on each other/.test(problem),
    ).length;
  const drawTexts = (pen, drawBetween) => {
    pen.text('old words', 60, 150, { align: 'left' });
    drawBetween?.();
    pen.text('new words', 64, 152, { align: 'left' });
  };
  const shapeBetween = (w) => (pen) =>
    drawTexts(pen, () => pen.rect(40, 100, w, 100, { fill: 'blue' }));
  const frameOnTop = (pen) => {
    drawTexts(pen);
    pen.rect(40, 100, 400, 100, { stroke: 'ink' });
  };

  same(timesNamed(shapeBetween(400)), 0, 'hidden:');
  same(timesNamed(shapeBetween(60)), 1, 'half hidden:');
  same(
    timesNamed((pen) => drawTexts(pen)),
    1,
    'nothing between them:',
  );
  same(timesNamed(frameOnTop), 1, 'only a frame round them:');
});

test('check: what stops inside onword while it changes is told, with its line, its second and what to do', () => {
  const film = build(() => {
    const web = box('web');
    show(web);
    say`Now it ${() => web.as('bad')}takes a colour for a moment.`;
    // stands for a part that cannot draw what lies between two colours
    const { draw } = web.def;
    web.def = {
      ...web.def,
      draw(pen, s, up) {
        if (Array.isArray(s.as)) lineOfOnword();
        draw.call(this, pen, s, up);
      },
    };
  });
  const [problem, ...more] = examine(film).problems;
  same(more, []);
  expectText(problem.what, /^box "web" cannot be drawn at \d\.\d s: it has no colour$/);
  expectText(problem.fix, /a fault of onword and not of the film/);
  ok(problem.line > 0, 'it has no line');
});

test('check: under a glass that a drawing lays over a real part nothing collides, without the ground of the glass it does', () => {
  const problemsUnder = (ground) => {
    const film = build(() => {
      const [first, second] = [text('first words'), text('second words')];
      const glass = custom({
        w: 1920,
        h: 1080,
        name: 'glass',
        draw(pen, s) {
          const { x, y, w, h } = s.of(second);
          if (ground) pen.rect(x - 99, y, w + 198, h, { fill: 'ground' });
          pen.part(first, x + w / 2, y + h / 2, { copy: true });
        },
      });
      show(col(first, second), glass);
      say`One two three four five.`;
    });
    return problemsOf(film).filter((problem) => /lie on each other/.test(problem));
  };
  same(problemsUnder(true), []);
  same(problemsUnder(false).length, 1);
});

test('check: inside a custom drawing, a word that its own line crosses', () => {
  const problemsWithWordAt = (y) =>
    problemsInDrawing({
      w: 600,
      h: 300,
      draw(pen) {
        pen.line(0, 150, 600, 150, { stroke: 'ink' });
        pen.text('two pi r', 300, y, { align: 'center' });
      },
    });

  expectText(problemsWithWordAt(150)[0], /"two pi r" is crossed by custom/);
  same(problemsWithWordAt(60), []);
});

test('custom: a mark on a place where nothing is drawn is a finding, one on what is drawn or on another part there is not', () => {
  const problemsWithMarkAt = (spot, { circleAlpha = 1 } = {}) => {
    const film = build(() => {
      const drawing = custom({
        w: 500,
        h: 300,
        name: 'pic',
        state: { circleAlpha },
        places: { spot },
        draw(pen, state) {
          pen.rect(0, 0, 500, 300, { fill: 'surface' });
          pen.circle(100, 100, 40, { fill: 'red', alpha: state.circleAlpha });
        },
      });
      show(row(drawing, box('x')));
      say`One ${() => drawing.at('spot').mark()}two three four five.`;
    });
    return problemsOf(film);
  };
  const onCircle = [100, 100];
  const besideCircle = [400, 250];

  same(problemsWithMarkAt(onCircle), []);

  const [found, ...more] = problemsWithMarkAt(besideCircle);
  expectText(
    found,
    /custom "pic" has nothing drawn at its place "spot" while that is marked at 0\.\d s/,
  );
  same(more, []);

  same(
    problemsWithMarkAt(onCircle, { circleAlpha: 0 }).length,
    1,
    'what cannot be seen is not there:',
  );
});

test('custom: two texts of one drawing that lie on each other when it has come to rest are a finding', () => {
  const problemsAfterRiseOf = (px) => {
    const film = build(() => {
      const drawing = custom({
        w: 600,
        h: 300,
        name: 'pic',
        state: { rise: 0 },
        draw(pen, state) {
          pen.text('first words', 100, 60, { align: 'left' });
          pen.text('second words', 100, 230 - state.rise, { align: 'left' });
        },
      });
      show(row(drawing));
      say`One ${() => drawing.to({ rise: px })}two three four five six seven.`;
    });
    return problemsOf(film);
  };

  same(problemsAfterRiseOf(40), []);
  expectAmong(problemsAfterRiseOf(160), /lie on each other in custom "pic"/);
});

test('custom: a word that runs into another one of the drawing is a finding, not words side by side, nor one that glides past or lies under a shape', () => {
  const textsOnEachOther = (drawMore, { state = {}, speak } = {}) => {
    const film = build(() => {
      const drawing = custom({
        w: 900,
        h: 300,
        name: 'pic',
        state,
        draw(pen, now) {
          pen.text('CPU of web', 20, 60, { size: 'm', align: 'left' });
          drawMore(pen, now);
        },
      });
      show(drawing);
      if (speak) speak(drawing);
      else say`One two three.`;
    });
    return problemsOf(film).filter((problem) => /lie on each other/.test(problem));
  };
  const wantsAt = (x, y) => (pen) => pen.text('wants 3 cores', x, y, { size: 'm', align: 'left' });
  const overShape = (pen) => {
    pen.rect(0, 0, 700, 120, { fill: 'surface' });
    wantsAt(270, 70)(pen);
  };
  const glidesPast = textsOnEachOther((pen, now) => wantsAt(270, now.y)(pen), {
    state: { y: -200 },
    speak: (drawing) => say`One ${() => drawing.to({ y: 250 })}two three four five six seven.`,
  });

  expectText(
    textsOnEachOther(wantsAt(270, 70))[0],
    /^"CPU of web" and "wants 3 cores" lie on each other in custom "pic"/,
  );
  same(textsOnEachOther(wantsAt(340, 60)), [], 'beside it:');
  same(
    textsOnEachOther((pen) => pen.text('90%', 20, 104, { size: 'm', align: 'left' })),
    [],
    'the next line:',
  );
  same(textsOnEachOther(overShape), [], 'over a shape:');
  same(glidesPast, [], 'on its way:');
});

test('check: words of an own drawing that are wider than their shape are named; on several shapes of one colour they are not', () => {
  const tooWide = (draw) =>
    problemsInDrawing({ w: 800, h: 300, name: 'the bar', draw }).filter((problem) =>
      /wider than the shape/.test(problem),
    );
  const drawName = (pen, x) => pen.text('a long name', x, 140, { align: 'center' });
  const onNarrowShape = tooWide((pen) => {
    pen.rect(300, 100, 120, 80, { fill: 'red' });
    drawName(pen, 360);
  });
  const onThreeShapes = tooWide((pen) => {
    for (const x of [200, 330, 460]) pen.rect(x, 100, 125, 80, { fill: 'surface' });
    drawName(pen, 392);
  });
  const beginsBetweenBars = (x) =>
    tooWide((pen) => {
      for (let i = 0; i < 30; i++) pen.rect(100 + 20 * i, 60, 17, 120, { fill: 'red' });
      drawName(pen, x);
    });
  const onWideShape = tooWide((pen) => {
    pen.rect(100, 100, 600, 80, { fill: 'red' });
    drawName(pen, 360);
  });

  ok(onNarrowShape.length === 1, `named ${onNarrowShape.length} times`);
  expectText(onNarrowShape[0], /^"a long name" in custom "the bar" is \d+ px wider/);
  same(onThreeShapes, []);
  for (let x = 350; x < 370; x += 2) same(beginsBetweenBars(x), [], `on bars, at ${x}:`);
  same(onWideShape, []);
});

/** What check says of a film with one drawing in it, each problem with its repair. */
const saidOf = (body) =>
  verdict(examine(build(body))).problems.map(({ what, fix }) => `${what}; ${fix}`);

test('check: what goes too fast in a drawing is named by its piece, with the limit and with what moves it', () => {
  const race = (options, change) => () => {
    const track = custom({
      w: 1700,
      h: 300,
      name: 'the track',
      state: { at: 0 },
      draw(pen, s) {
        pen.circle(60 + 1500 * s.at, 80, 40, { fill: 'blue' });
        if (options.words) pen.text(options.words, 60 + 1500 * s.at, 200);
      },
    });
    show(track);
    say`One ${() => change(track)}two.`;
  };
  const byState = saidOf(race({ words: '100' }, (track) => track.change('at', 1, { d: 0.5 })));
  expectAmong(
    byState,
    /"100" in "the track" goes .*with words 1,500 px a second is the most, without 4,000: "at" moves it: give that \d\.\d s or more, \.to\(\{ at: 1 \}, \{ d: \d\.\d \}\)/,
  );
  const quoted = saidOf(race({ words: '"100"' }, (track) => track.change('at', 1, { d: 0.5 })));
  expectAmong(quoted, /^[^"]*"100" in "the track" goes/);
  const plain = saidOf(race({}, (track) => track.change('at', 1, { d: 0.5 })));
  expectAmong(
    plain,
    /the blue circle in "the track" goes .*; 4,000 px a second is the most: "at" moves it: give that/,
  );
});

test('check: a piece of a drawing is as fast as the camera shows it, and one that is off the screen is not told of', () => {
  const swiftIn = (near) => {
    const film = build(() => {
      const land = custom({
        w: 1920,
        h: 1080,
        name: 'the land',
        state: { u: 0 },
        places: { town: [800, 500, 96, 54], shore: [100, 100, 96, 54] },
        draw(pen, s) {
          pen.rect(0, 0, 1920, 1080, { fill: 'sunk' });
          pen.circle(810 + 70 * s.u, 527, 4, { fill: 'red' });
        },
      });
      show(land);
      say`One two ${() => near && zoom(land.at(near))}three four five six seven eight nine ten.`;
      say`And then ${() => land.to({ u: 1 }, { d: 0.3 })}it goes over there and stays there for a while.`;
    });
    return examine(film).findings.filter(({ text }) => /px a second/.test(text)).length;
  };
  same(swiftIn(null), 0, 'from far away:');
  same(swiftIn('town'), 1, 'close by:');
  same(swiftIn('shore'), 0, 'off the screen:');
});

test('check: a repair for words in a drawing names the size, the edge or the place that would do', () => {
  const drawn = (draw) =>
    saidOf(() => {
      show(custom({ w: 900, h: 400, name: 'the plan', draw }));
      say`One two three.`;
    });
  expectAmong(
    drawn((pen) => pen.text('tiny', 300, 200, { size: 20 })),
    /"tiny" in custom "the plan" is 30 px high .*; write them with size: 24 or more$/,
  );
  expectAmong(
    drawn((pen) => pen.text('far out', -480, 200)),
    /"far out" in custom "the plan" reaches \d+ px past the edge .*; write it further in: the words of a drawing stay 24 px inside/,
  );
  const aside = drawn((pen) => {
    pen.rect(200, 100, 300, 80, { fill: 'blue.soft' });
    pen.text('aside', 490, 140, { align: 'left' });
  });
  expectAmong(
    aside.length ? aside : ['nothing'],
    /nothing|there is room for them: write them at the middle/,
  );
});

test('check: a drawing that stands still is told to move its states, not to send a message', () => {
  const still = (state) =>
    saidOf(() => {
      show(
        custom({
          w: 900,
          h: 400,
          name: 'the plan',
          state,
          draw: (pen) => pen.circle(300, 200, 90, { fill: 'blue' }),
        }),
      );
      say`This pushes the next one, and that one pushes the next one again, and so it goes on and on until the very last of them all has been pushed over.`;
      say`And nobody in the whole room has ever seen anything as beautiful as that long line of them, one falling after the other without an end.`;
    });
  expectAmong(still({ fallen: 0 }), /stands still .*\.to\(\{ fallen \}\) moves the drawing/);
  expectAmong(still({}), /stands still .*give the drawing a state and move it/);
});

test('check: a word that a drawing paints over in part is told of, one that it covers is not', () => {
  const covered = (w) =>
    saidOf(() => {
      show(
        custom({
          w: 900,
          h: 400,
          name: 'the plan',
          draw(pen) {
            pen.text('a long word', 300, 200);
            pen.rect(300, 150, w, 100, { fill: 'blue.soft' });
          },
        }),
      );
      say`One two three.`;
    });
  expectAmong(
    covered(300),
    /"a long word" in custom "the plan" is partly under what is drawn after it .*; draw the words later/,
  );
  const plain = saidOf(() => {
    show(
      custom({
        w: 900,
        h: 400,
        name: 'the plan',
        draw(pen) {
          pen.text('a long word', 300, 200);
          pen.rect(100, 150, 400, 100, { fill: 'blue.soft' });
        },
      }),
    );
    say`One two three.`;
  });
  same(
    plain.filter((one) => /partly under/.test(one)),
    [],
  );
});

test('check: words written for the camera have to fit on the screen when it is there, others may be cut', () => {
  const near = (x) =>
    saidOf(() => {
      const land = custom({
        w: 1920,
        h: 1080,
        name: 'the land',
        places: { town: [1000, 500, 19.2, 10.8] },
        draw(pen, s) {
          pen.text('an island', 1010, 420);
          pen.text('the only town', x, 505, { size: 52 / s.zoom });
        },
      });
      show(land);
      say`One ${() => zoom(land.at('town'))}two three four five six seven.`;
      say`This is the only town that the whole island has.`;
    });
  expectAmong(
    near(1001),
    /"the only town" in custom "the land" reaches \d+ px past the edge while the camera is near/,
  );
  same(
    near(1009).filter((one) => /past the edge/.test(one)),
    [],
  );
});

test('check: two pieces that look alike and change places are no jump', () => {
  const twins = saidOf(() => {
    const cars = custom({
      w: 1700,
      h: 300,
      name: 'the cars',
      state: { at: 0 },
      draw(pen, s) {
        const isOver = s.at > 0.5;
        pen.rect(100 + 200 * s.at, 100, 60, 40, { fill: isOver ? 'red' : 'blue' });
        pen.rect(1400 + 200 * s.at, 100, 60, 40, { fill: isOver ? 'blue' : 'red' });
        for (let i = 0; i < 3; i++)
          pen.circle(300 + i * 100 + 300 * s.at, 200, 20, { fill: 'green' });
      },
    });
    show(cars);
    say`One ${() => cars.to({ at: 1 })}two three four five six seven eight.`;
  });
  same(
    twins.filter((one) => /nobody can follow/.test(one)),
    [],
  );
});

test('check: a part that only a drawing names is not in the picture, and the repair says how it gets there', () => {
  const film = build(() => {
    const web = box('web');
    show(custom({ w: 800, h: 600, name: 'pic', draw: (pen) => pen.part(web, 400, 300) }));
    say`One two three four five.`;
  });
  problemsOf(film);
  const never = film.problems.find(({ what }) => /made and never shown/.test(what));
  expectText(never?.fix, /places: \{ here: \[x, y\] \}.*\.at\('here'\)\.put\(part\)/);
});
