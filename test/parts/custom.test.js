// The part `custom`: a drawing of the author, with places and states of its own.
import { test } from 'node:test';
import { add, box, brace, custom, formula, icon, link, row, say, show, value } from 'onword';
import { isSolid } from '../../src/check/drawn-items.js';
import { examine, verdict } from '../../src/check/index.js';
import { inspect } from '../../src/draw/index.js';
import { SOUNDS } from '../../src/part/index.js';
import { KINDS } from '../../src/sound/effects.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import { facesAt } from '../support/faces.js';
import {
  drawnFor,
  middleX,
  placeAt,
  propAt,
  right,
  sameBackwards,
  textsAt,
} from '../support/probe.js';
import { expectAmong, expectText } from '../support/problems.js';

const [WHEEL_W, WHEEL_H] = [600, 500];
const [HUB_X, HUB_Y, RADIUS] = [300, 250, 200];

/** A wheel whose place 'end' goes round on its rim with the state `turn`. */
const wheel = (more = {}) =>
  custom({
    w: WHEEL_W,
    h: WHEEL_H,
    name: 'the wheel',
    state: { spoke: 0, turn: 0 },
    places: {
      radius: [HUB_X, HUB_Y - 10, RADIUS, 20],
      end: (s) => [HUB_X + RADIUS * Math.cos(s.turn), HUB_Y - RADIUS * Math.sin(s.turn)],
    },
    draw(pen, s, { ease, mix }) {
      pen.circle(HUB_X, HUB_Y, RADIUS, { stroke: 'ink' });
      pen.line(HUB_X, HUB_Y, mix(HUB_X, HUB_X + RADIUS, s.spoke), HUB_Y, {
        stroke: 'red',
        alpha: ease(s.spoke, 0, 0.5),
      });
      pen.write('r', 400, 300, { fill: 'red.ink' });
    },
    ...more,
  });

/** All that is said about a film in which this drawing is shown. */
const problemsWith = (options) =>
  problemsOf(
    build(() => {
      show(custom({ w: 99, h: 99, ...options }));
      say`One.`;
    }),
  );

const nothing = () => {};
const fullSquare = (pen) => pen.rect(0, 0, 300, 300, { fill: 'ink' });

test('custom: messages call it by its name, and say which place or state is not there', () => {
  const film = build(() => {
    const drawing = wheel();
    show(drawing);
    drawing.at('hub');
    drawing.to({ sppoke: 1 });
    say`One.`;
  });

  const said = problemsOf(film).join('\n');
  expectText(said, /custom "the wheel" has no piece 'hub'/);
  expectText(said, /"the wheel".*sppoke/);
});

test('custom: a place can be marked, braced, linked; it moves with the state', () => {
  const SLACK_PX = 2;
  let drawing;
  const film = build(() => {
    drawing = wheel();
    const end = box('end');
    show(row(drawing, end));
    const line = link(end, drawing.at('end'));
    add(line, brace(drawing.at('radius'), 'r', { side: 'bottom' }));
    say`One ${() => drawing.mark('radius')}two. ${() => drawing.to({ turn: Math.PI })}Three four five six.`;
  });

  same(problemsOf(film), []);
  /** How far the place 'end' stands from x, a length in the drawing. */
  const distanceTo = (x, t) => {
    const whole = placeAt(film, drawing, t);
    return Math.abs(
      middleX(placeAt(film, drawing.at('end'), t)) - whole.x - (x / WHEEL_W) * whole.w,
    );
  };
  ok(distanceTo(HUB_X + RADIUS, 0.4) < SLACK_PX, 'it does not stand on the rim');
  ok(distanceTo(HUB_X - RADIUS, film.duration) < SLACK_PX, 'it did not go round');
});

test('custom: the term r of a formula sets out from the place named r, the others do not', () => {
  const SLACK_PX = 60;
  let drawing;
  let sum;
  const film = build(() => {
    drawing = wheel({ places: { r: [300, 240, 200, 20] } });
    show(drawing);
    sum = formula('2 + r');
    say`One two. ${() => add(sum, { from: [drawing.at('r')], copy: true })}Three four five six.`;
  });

  same(problemsOf(film), []);
  const t = film.cues.at(-1).t + 0.1;
  const [two, , r] = sum.kids.map((term) => placeAt(film, term, t));
  const place = placeAt(film, drawing.at('r'), t);
  ok(
    Math.abs(middleX(r) - middleX(place)) < SLACK_PX,
    `r does not begin at its place: ${r.x} ${place.x}`,
  );
  ok(two.x > right(place), 'the 2 begins there too');
});

test('custom: a formula that is asked to come from a place when it is made is told to be added instead', () => {
  const film = build(() => {
    const drawing = wheel();
    show(drawing, formula('r', { from: [drawing.at('radius')] }));
    say`One.`;
  });

  expectAmong(problemsOf(film), /formula\(\) itself takes nothing/);
});

test('custom: an r in a drawing is the r of a formula', () => {
  const film = build(() => {
    show(row(wheel(), formula('r')));
    say`One.`;
  });

  const faces = facesAt(film, 0.6)
    .filter((item) => item.text === 'r')
    .map((item) => item.face);
  same(faces, ['math.italic', 'math.italic']);
});

test('custom: a style the pen does not know is a problem that names those it knows', () => {
  const cases = [
    {
      draw: (pen) => pen.text('r', 9, 9, { italic: true }),
      said: /text\(\) has no style 'italic'.*font/,
    },
    {
      draw: (pen) => pen.circle(9, 9, 9, { colour: 'red' }),
      said: /circle\(\) has no style 'colour'.*stroke/,
    },
    {
      draw: (pen) => pen.group({ alpha: 1 }, (inner) => inner.rect(0, 0, 9, 9, { fil: 'red' })),
      said: /rect\(\) has no style 'fil'/,
    },
  ];
  for (const { draw, said } of cases) expectAmong(problemsWith({ draw }), said);
});

test('custom: a light has a fill, and what lies under it is seen', () => {
  const drawn = (style) => {
    let drawing;
    const film = build(() => {
      drawing = custom({ w: 300, h: 300, draw: (pen) => pen.circle(150, 150, 99, style) });
      show(drawing);
      say`One.`;
    });
    return drawnFor(film, drawing, 1);
  };
  ok(!drawn({ fill: 'yellow', fade: true }).some(isSolid), 'a light hides what is under it');
  ok(drawn({ fill: 'yellow' }).some(isSolid), 'a disc hides nothing');
  expectAmong(
    problemsWith({ draw: (pen) => pen.circle(9, 9, 9, { stroke: 'ink', fade: true }) }),
    /fade needs a fill/,
  );
  expectAmong(
    problemsWith({ draw: (pen) => pen.rect(0, 0, 9, 9, { fill: 'red', fade: true }) }),
    /rect\(\) has no style 'fade'/,
  );
});

test('custom: a turn is in degrees, and a text has its middle at its point unless it says otherwise', () => {
  const film = build(() => {
    show(
      custom({
        w: 600,
        h: 400,
        draw(pen) {
          pen.group({ x: 100, y: 100, rotate: 90 }, () => pen.rect(0, 0, 80, 20, { fill: 'blue' }));
          pen.text('middle', 300, 200);
          pen.text('pale', 300, 260, { alpha: 0.5 });
          pen.text('begins', 300, 320, { align: 'left' });
        },
      }),
    );
    say`One.`;
  });

  const drawing = drawnFor(film, film.nodes[0], 0);
  const [turned] = drawing.filter((item) => item.kind === 'rect');
  const { x, y, k } = film.at(0, () => film.place(film.nodes[0]));
  near((turned.x0 - x) / k, 80, 0.1);
  near((turned.x1 - x) / k, 100, 0.1);
  near((turned.y1 - y) / k, 180, 0.1);
  const at = (text) => drawing.find((item) => item.text === text);
  for (const text of ['middle', 'pale']) near(((at(text).x0 + at(text).x1) / 2 - x) / k, 300, 0.1);
  near((at('begins').x0 - x) / k, 300, 0.1);
});

test('custom: s.of tells where a real part stands, and pen.part draws it there or elsewhere; the part itself is gone meanwhile, unless it is a copy', () => {
  let web;
  const film = build(() => {
    web = box('web');
    const play = custom({
      w: 1920,
      h: 1080,
      name: 'play',
      state: { go: 0, twin: 0 },
      draw(pen, s) {
        const { x, y, w, h } = s.of(web);
        pen.rect(x, y, w, h, { stroke: 'red' });
        if (s.go > 0) pen.part(web, 300, 900, { scale: 2 });
        if (s.twin > 0) pen.group({ y: -300 }, () => pen.part(web, { copy: true }));
      },
    });
    show(row(web, box('db')), play);
    say`One. ${() => play.to({ go: 1 })}Two three four. ${() => play.set({ go: 0, twin: 1 })}Three four five.`;
  });

  const { x, y, w, h, k } = film.at(0, () => ({ ...film.place(web) }));
  const outline = inspect(film.frame(0)).find((item) => item.stroke === 'red' && !item.fill);
  same(
    [outline.x0, outline.y0, outline.x1, outline.y1].map(Math.round),
    [x, y, x + w * k, y + h * k].map(Math.round),
  );
  const middlesOfWeb = (t) =>
    textsAt(film, t)
      .filter(({ text }) => text === 'web')
      .map((item) => [Math.round((item.x0 + item.x1) / 2), Math.round((item.y0 + item.y1) / 2)]);
  const [home] = middlesOfWeb(0);
  const [{ settled: gone }, { settled: back }] = film.cues;
  same(middlesOfWeb(0).length, 1);
  same(
    middlesOfWeb(gone).map(([at]) => at),
    [300],
  );
  same(middlesOfWeb(back), [home, [home[0], home[1] - 300]]);
  same(drawnFor(film, web, gone), [], 'the part in its own place:');
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('custom: pen.part says what it cannot draw', () => {
  const said = problemsWith({ draw: (pen) => pen.part('web', 9, 9) });
  expectAmong(said, /part\(\) draws a part of the film, not 'web'/);
});

test('custom: one without draw, and a place that is neither a point nor a box, are told', () => {
  expectAmong(problemsWith({}), /custom\(\) needs draw/);
  expectAmong(
    problemsWith({ places: { tip: [1, 2, 3] }, draw: fullSquare }),
    /the place 'tip' is \[1, 2, 3\].*a circle \{ x, y, r \}/,
  );
});

test('custom: several states come one after the other, and share the time there is', () => {
  let drawing;
  const film = build(() => {
    drawing = wheel();
    show(drawing);
    say`One two. ${() => drawing.to({ spoke: 1 }, { turn: 2 })}Three four five six seven eight nine ten.`;
  });

  same(problemsOf(film), []);
  const [spoke] = drawing.tracks.spoke.keys;
  const [turn] = drawing.tracks.turn.keys;
  ok(Math.abs(spoke.t + spoke.d - turn.t) < 1e-6, 'the second does not wait for the first');
  const ends = turn.t + turn.d;
  ok(spoke.d >= 0.6 && ends <= film.duration, `${spoke.d} s, ends at ${ends} of ${film.duration}`);
  same(propAt(film, drawing, 'spoke', turn.t), 1);
  same(propAt(film, drawing, 'turn', turn.t), 0);
});

/** What is heard of a drawing that gets this .to(), or what a function does with it: [the sound, seconds after it began][]. */
function heardOf(...given) {
  const film = build(() => {
    const drawing = wheel();
    show(drawing);
    const move = typeof given[0] === 'function' ? given[0] : () => drawing.to(...given);
    say`One two. ${() => move(drawing)}Three four five six seven eight nine ten.`;
  });
  same(film.problems, []);
  const [begin] = film.cues.map((cue) => cue.t);
  const own = film.sounds.filter(({ t }) => t >= begin);
  return own.map(({ kind, t }) => [kind, Math.round((t - begin) * 100) / 100]);
}

test('custom: steps in turn may have a length each, and are heard at the end of each', () => {
  let drawing;
  const film = build(() => {
    drawing = wheel();
    show(drawing);
    say`One ${() => drawing.to({ spoke: 1 }, { turn: 1 }, { d: [0.4, 2] })}two three four five six seven eight nine ten.`;
  });
  const { t } = drawing.tracks.spoke.keys[0];
  near(propAt(film, drawing, 'spoke', t + 0.4), 1);
  near(propAt(film, drawing, 'turn', t + 0.4), 0);
  near(propAt(film, drawing, 'turn', t + 1.4), 0.5);
  near(propAt(film, drawing, 'turn', t + 2.4), 1);
  same(heardOf({ spoke: 1 }, { turn: 1 }, { d: [0.4, 2], sound: 'arrive' }), [
    ['arrive', 0.4],
    ['arrive', 2.4],
  ]);
});

test('custom: steps that are 6 s long together may go on without the voice, however they are divided', () => {
  const steps = [0.2, 0.4, 0.6, 0.8, 1].map((spoke) => ({ spoke }));
  for (const d of [6, [1.2, 1.2, 1.2, 1.2, 1.2], [1.1, 1.3, 0.7, 1.7, 1.2]]) {
    for (const words of ['One.', 'One two three.', 'One two three four five six seven.']) {
      const film = build(() => {
        const drawing = wheel();
        show(drawing);
        say(Object.assign([words], { raw: [words] }));
        drawing.to(...steps, { d });
        say`And that is all of it.`;
      });
      same(verdict(examine(film)).problems, [], `${words} ${d}:`);
    }
  }
});

test('custom: a list of seconds that has not one number for each step is told', () => {
  for (const d of [[1], [1, 2, 3], [1, '2'], []]) {
    const film = build(() => {
      const drawing = wheel();
      show(drawing);
      say`One ${() => drawing.to({ spoke: 1 }, { turn: 1 }, { d })}two three four five six.`;
    });
    same(film.problems.length, 1);
    expectText(film.problems[0].what, /\.to\(\) has 2 steps, and \{ d: \[.*\] \} is not a number/);
    same(film.problems[0].fix.includes('{ d: [0.6, 0.6] }'), true);
  }
});

test('custom: a movement is heard with the sound that it is given: at its end, at its beginning what sets out, all along what writes', () => {
  same(heardOf({ spoke: 1 }, { d: 1 }), []);
  same(heardOf({ spoke: 1 }, { d: 1, sound: 'arrive' }), [['arrive', 1]]);
  same(heardOf({ spoke: 1 }, { d: 1, sound: 'send' }), [['send', 0]]);
  same(heardOf({ spoke: 1 }, { turn: 1 }, { d: 1, sound: 'tick' }), [
    ['tick', 0.5],
    ['tick', 1],
  ]);
  same(heardOf({ spoke: 1 }, { d: 0.5, sound: 'write' }), [
    ['write', 0],
    ['write', 0.2],
    ['write', 0.4],
  ]);
});

test('custom: each of several steps is heard, and one sound for all of them stands in a call of its own', () => {
  const steps = [{ spoke: 1 }, { turn: 1 }];
  same(heardOf(...steps, { d: 2, sound: 'arrive' }), [
    ['arrive', 1],
    ['arrive', 2],
  ]);
  const once = (sound) => (drawing) => drawing.to(...steps, { d: 2 }).to({}, { d: 2, sound });
  same(heardOf(once('arrive')), [['arrive', 2]]);
  same(heardOf(once('leave')), [['leave', 0]]);
});

test('custom: a list of sounds has one for each step, and a step without one is silent', () => {
  const steps = [{ spoke: 1 }, { turn: 1 }];
  same(heardOf(...steps, { d: [0.5, 1], sound: ['no'] }), [['no', 0.5]]);
  same(heardOf(...steps, { d: [0.5, 1], sound: [false, 'arrive'] }), [['arrive', 1.5]]);
  same(heardOf(...steps, { d: 2, sound: ['send', 'ok'] }), [
    ['send', 0],
    ['ok', 2],
  ]);
});

test('custom: a list with more sounds than steps is told, and so is a sound in it that there is not', () => {
  const problemsWith = (sound) => {
    const film = build(() => {
      const drawing = wheel();
      show(drawing);
      say`One ${() => drawing.to({ spoke: 1 }, { turn: 1 }, { d: 1, sound })}two three.`;
    });
    return film.problems.map(({ what }) => what);
  };
  same(problemsWith(['no', false, 'ok']), [
    '.to() has 2 steps, and { sound: [...] } names 3 sounds',
  ]);
  same(problemsWith(['no', 'bang']), ["there is no sound 'bang'"]);
});

test('custom: the sounds that a movement may have are those that there are, and another one is told with the list', () => {
  same([...SOUNDS].sort(), [...KINDS].sort());
  const film = build(() => {
    const drawing = wheel();
    show(drawing);
    say`One ${() => drawing.to({ spoke: 1 }, { sound: 'bang' })}two three.`;
  });
  const [{ what, fix }] = film.problems;
  same(what, "there is no sound 'bang'");
  for (const sound of KINDS) ok(fix.includes(sound), `${sound} is not named: ${fix}`);
});

test('custom: seconds that are no number are told, with a sound and without one, and any number is taken', () => {
  const filmWith = (options) =>
    build(() => {
      const drawing = wheel();
      show(drawing);
      say`One ${() => drawing.to({ spoke: 1 }, options)}two three four five six.`;
    });
  for (const d of ['soon', '2', Number.NaN, Number.POSITIVE_INFINITY]) {
    for (const more of [{}, { sound: 'tick' }]) {
      const { problems, duration, sounds } = filmWith({ d, ...more });
      same(problems.length, 1, `${d}:`);
      ok(problems[0].what.endsWith('d is how many seconds the change takes'), problems[0].what);
      same(problems[0].fix, 'write .to(state, { d: 0.3 })');
      ok(duration > 0 && sounds.every(({ t }) => t > 0), `${duration} s`);
    }
  }
  for (const d of [undefined, 0, 0.4, 30, -1]) same(filmWith({ d }).problems, [], `${d}:`);
});

test('custom: an option that .to() does not have is told', () => {
  const film = build(() => {
    const drawing = wheel();
    show(drawing);
    say`One ${() => drawing.to({ spoke: 1 }, { d: 1, slow: true })}two three.`;
  });
  expectText(film.problems[0].what, /the wheel"\.to\(\) has no option "slow"/);
});

test('custom: a value in state is followed', () => {
  let drawing;
  const film = build(() => {
    const level = value(2);
    const state = { count: level, double: () => level.now * 2 };
    drawing = custom({ w: 9, h: 9, state, draw: nothing });
    show(drawing);
    say`one ${() => level.to(8)}two three four.`;
  });

  same(film.problems, []);
  same(
    [
      propAt(film, drawing, 'count', 0),
      propAt(film, drawing, 'count', film.duration),
      propAt(film, drawing, 'double', film.duration),
    ],
    [2, 8, 16],
  );
});

test('custom: every name that onword writes into s is refused as a state, or the state goes before it', () => {
  const drawnWith = (state) => {
    let last;
    const film = build(() => {
      const pic = custom({
        w: 600,
        h: 300,
        name: 'the drawing',
        state,
        draw(pen, s) {
          last = { ...s };
          pen.rect(0, 0, 600, 300, { fill: 'surface' });
        },
      });
      show(row(pic, box('a')));
      say`One ${() => pic.mark()}two three ${() => pic.set({ as: 'good', state: 'busy' })}four five.`;
      say`One ${() => pic.out()}two three four five.`;
    });
    film.frame(film.duration - 0.1);
    return { film, last };
  };
  const names = Object.keys(drawnWith({ own: 7 }).last).filter((name) => name !== 'own');
  ok(names.length > 15, names.join());
  for (const name of names) {
    const { film, last } = drawnWith({ [name]: 7 });
    const isRefused = film.problems.some(({ what }) =>
      what.includes(`the state "${name}" of a cu`),
    );
    ok(isRefused || last[name] === 7, `the state "${name}" does nothing, and nobody says so`);
  }
});

test('custom: a state with a name that onword fills in itself is refused', () => {
  const film = build(() => {
    const draw = (pen, s) => pen.rect(0, 0, 10 + s.t, 9, { fill: 'ink' });
    show(custom({ w: 300, h: 200, name: 'chart', state: { t: 0 }, draw }));
    say`One two three.`;
  });

  expectText(
    film.problems[0]?.what,
    /^the state "t" of a custom\(\) has a name that onword fills in itself/,
  );
});

test('custom: a state may be called ghost, and is what its author says', () => {
  let drawing;
  const film = build(() => {
    drawing = wheel({ state: { ghost: 0.2, spoke: 0, turn: 0 } });
    show(drawing);
    say`One ${() => drawing.to({ ghost: 1 })}two three four.`;
  });
  same(film.problems, []);
  same(
    [0, film.duration].map((t) => propAt(film, drawing, 'ghost', t)),
    [0.2, 1],
  );
});

/** The rectangles of a display list that are drawn as a mark is, with a line and no fill: { w, h, radius }[]. */
const marksIn = (list) =>
  list.flatMap((op) => {
    if (op[0] === 'g') return marksIn(op[11]);
    const [kind, , , w, h, radius, fill, line] = op;
    return kind === 'r' && line === 'ink' && !fill ? [{ w, h, radius }] : [];
  });

test('custom: the mark of a place that is a circle is a ring round it, also where a function gives the circle', () => {
  const film = build(() => {
    const drawing = wheel({
      places: {
        rim: { x: HUB_X, y: HUB_Y, r: RADIUS },
        hub: (s) => ({ x: HUB_X + s.turn, y: HUB_Y, r: 40 }),
        box: [HUB_X - RADIUS, HUB_Y - RADIUS, 2 * RADIUS, 2 * RADIUS],
      },
    });
    show(drawing);
    say`One ${() => drawing.mark('rim')}two three four. Five ${() => drawing.mark('hub')}six seven eight. Nine ${() => drawing.mark('box')}ten.`;
  });
  same(problemsOf(film), []);
  const [rim, hub, box] = film.cues.map(({ t }) => marksIn(film.frame(t + 0.9))[0]);
  same([rim.radius, hub.radius], [rim.w / 2, hub.w / 2]);
  near(rim.w - hub.w, 2 * (RADIUS - 40), 1);
  same(box.w, rim.w);
  ok(box.radius < box.h / 4, `a box gets a ring: ${JSON.stringify(box)}`);
});

test('custom: a line goes straight through one that draws nothing, and round one that draws', () => {
  const wayPast = (draw) => {
    let line;
    const film = build(() => {
      const [a, b] = [box('a'), box('b')];
      line = link(a, b);
      show(row(a, custom({ w: 300, h: 300, name: 'room', draw }), b), line);
      say`One two three.`;
    });
    return film.at(1.5, () => {
      film.place(line);
      return line.plan[0].legs[0].kind;
    });
  };

  const unseenSquare = (pen) => pen.group({ alpha: 0 }, () => fullSquare(pen));
  same([nothing, unseenSquare, fullSquare].map(wayPast), ['swing', 'swing', 'bridge']);
});

test('custom: one that draws nothing need not be there when its name is said', () => {
  const lateNames = (draw) => {
    const film = build(() => {
      show(box('a'));
      say`Now the registry is still to come for all of us here.`;
      const registry = custom({ w: 300, h: 300, name: 'registry', draw });
      say`And after a few more words it ${() => add(registry)}comes right now.`;
    });
    return everyProblem(film).filter((what) => /spoken of/.test(what)).length;
  };

  same([lateNames(nothing), lateNames(fullSquare)], [0, 1]);
});

/** A drawing with a place that goes with its state, one with a box, and what `run` does with them. */
const withPlaces = (run) =>
  build(() => {
    const town = custom({
      w: 1920,
      h: 1080,
      name: 'the town',
      state: { u: 0 },
      places: {
        road: (s) => [300 + 900 * s.u, 850],
        door: [1200, 200, 100, 80],
        near: [1230, 240],
      },
      draw(pen) {
        pen.rect(0, 0, 1920, 1080, { fill: 'sunk' });
      },
    });
    show(town);
    run(town);
  });

test('custom: a part that is put at a named place stands in its middle, goes where it goes and fits into its box', () => {
  let car;
  let web;
  const film = withPlaces((town) => {
    car = box('car');
    web = box('web', { icon: 'cube' });
    say`One ${() => town.at('road').put(car)}two three four ${() => town.to({ u: 1 }, { d: 2 })}five six seven eight nine ten eleven.`;
    say`Then ${() => town.at('door').put(web)}it is there.`;
    say`And at last ${() => town.at('door').put(car)}the other one goes there.`;
  });
  const middleOf = (thing, t) => {
    const { x, y, w, h, k } = film.at(t, () => ({ ...film.place(thing) }));
    return [x + (w * k) / 2, y + (h * k) / 2, w * k, h * k];
  };
  const [comes, goes, webComes, carGoes] = film.cues.map((cue) => cue.t);
  near(middleOf(car, comes + 0.5)[0], 300, 1);
  near(middleOf(car, comes + 0.5)[1], 850, 1);
  near(middleOf(car, goes + 2.1)[0], 1200, 1);
  const [x, y, w, h] = middleOf(web, webComes + 1);
  near(x, 1250, 1);
  near(y, 240, 1);
  ok(w <= 100.1 && h <= 80.1 && h > 79, `it is ${w} x ${h} px`);
  near(middleOf(car, carGoes + 1.5)[0], 1250, 1);
  same(
    film.at(film.duration, () => film.presence(web)),
    0,
  );
});

test('check: parts at the places of a drawing are told of when they overlap, are too small or go too fast', () => {
  const overlap = withPlaces((town) => {
    say`One ${() => town.at('near').put(box('one'))}two three four ${() => town.at('door').put(box('two'))}five six seven.`;
  });
  expectAmong(problemsOf(overlap), /box "one" and box "two" overlap by \d+ px/);
  expectAmong(problemsOf(overlap), /"two" in box "two" is \d+ px high .*below 36/);
  const fast = withPlaces((town) => {
    say`One ${() => town.at('road').put(box('car'))}two three four five ${() => town.to({ u: 1 }, { d: 0.4 })}six seven eight.`;
  });
  const { findings } = examine(fast);
  expectAmong(
    findings.map(({ text, fix }) => `${text}; ${fix}`),
    /"car" goes 900 px .*\.to\(\{ u: 1 \}, \{ d: 1 \}\)/,
  );
});

test('check: a part that stands on the words of a drawing is told of', () => {
  const film = build(() => {
    const plan = custom({
      w: 1920,
      h: 1080,
      name: 'the plan',
      places: { gate: [600, 400] },
      draw: (pen) => pen.text('the old gate', 600, 440),
    });
    show(plan);
    say`One two three ${() => plan.at('gate').put(box('web', { icon: 'cube' }))}four five six seven.`;
  });
  expectAmong(problemsOf(film), /"the old gate" is partly under box "web"/);
});

test('custom: the label of a part that stands on the drawing has a rim of the ground, one beside it has none', () => {
  let on;
  let beside;
  const film = build(() => {
    const sea = custom({
      w: 600,
      h: 400,
      places: { middle: [300, 200] },
      draw: (pen) => pen.rect(0, 0, 600, 400, { fill: 'blue' }),
    });
    on = icon('server', { label: 'ship' });
    beside = icon('server', { label: 'harbour' });
    show(row(sea, beside));
    sea.at('middle').put(on);
    say`one two three`;
  });

  const drawn = JSON.stringify(film.frame(film.duration));
  const rimsOf = (word) =>
    drawn.match(new RegExp(`"h","${word}"[^\\]]*"ground"`, 'g'))?.length ?? 0;
  same(rimsOf('ship'), 1);
  same(rimsOf('harbour'), 0);
});
