// What check sees inside a drawing of the film's own: words that lie on each other, are crossed or too wide, and marks on nothing.
import { test } from 'node:test';
import { box, col, custom, row, say, show, text } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAmong, expectText } from '../support/problems.js';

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
  const onWideShape = tooWide((pen) => {
    pen.rect(100, 100, 600, 80, { fill: 'red' });
    drawName(pen, 360);
  });

  ok(onNarrowShape.length === 1, `named ${onNarrowShape.length} times`);
  expectText(onNarrowShape[0], /^"a long name" in custom "the bar" is \d+ px wider/);
  same(onThreeShapes, []);
  same(onWideShape, []);
});
