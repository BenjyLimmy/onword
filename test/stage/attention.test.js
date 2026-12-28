// focus, mark, visit, zoom, out() and back(): what is pointed at, and for how long.
import { test } from 'node:test';
import {
  all,
  box,
  cells,
  col,
  custom,
  focus,
  link,
  list,
  number,
  row,
  say,
  show,
  text,
  zoom,
} from 'onword';
import { itemsOf } from '../../src/check/drawn-items.js';
import { part } from '../../src/part/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { cueAt, drawnFor, placeAt, propAt, textsAt, wordStart } from '../support/probe.js';
import { expectAmong } from '../support/problems.js';

/** How far the colours of a thing have sunk towards the ground, from 0 to 1. */
const quietAt = (film, thing, t) => drawnFor(film, thing, t)[0]?.quiet;

const zoomAt = (film, t) => film.at(t, () => film.camera.read())[2];

test('focus: what is said on a part that is `nameless` is no name of it, and leaves it pale', () => {
  const chip = (more) =>
    part('chip', {
      args: ['text'],
      main: 'text',
      props: { text: 'text' },
      size: () => ({ w: 200, h: 80 }),
      draw: (pen, s) => pen.text(s.text, 100, 40, { align: 'center' }),
      ...more,
    });
  const quietWhenSaid = (more) => {
    let other;
    const film = build(() => {
      const seen = box('seen');
      other = chip(more)('nothing');
      show(row(seen, other));
      say`${() => focus(seen, { hold: true })}So that nothing gets lost here.`;
    });
    film.frame(film.duration - 0.1);
    return other.s.quiet;
  };
  same([quietWhenSaid({}), quietWhenSaid({ nameless: true })], [0, 1]);
});

test('out: what is pale still tells its colour, and what had none has none', () => {
  let red;
  let blue;
  let plain;
  let words;
  let heap;
  const film = build(
    () => {
      red = box('write', { as: 'bad' });
      blue = box('read', { as: 'cold' });
      plain = box('other');
      words = text('gone', { as: 'bad' });
      heap = cells(2, { as: 'cold' });
      show(col(row(red, blue, plain), row(words, heap)));
      say`one ${() => all(red, blue, plain, words, heap).out()}two three four`;
    },
    { colours: { bad: 'red', cold: 'blue' } },
  );

  const coloursOf = (thing) => {
    const items = drawnFor(film, thing, film.duration);
    ok(items[0].quiet > 0.5, 'it is not pale');
    return new Set(items.flatMap(({ fill, stroke }) => `${fill} ${stroke}`.match(/red|blue/g)));
  };
  same([...coloursOf(red)], ['red']);
  same([...coloursOf(blue)], ['blue']);
  same([...coloursOf(words)], ['red']);
  same([...coloursOf(heap.at(1))], ['blue']);
  same([...coloursOf(plain)], [null]);
});

test('out: a thing or a piece stays in its place, pale, through the lines that follow, also under a focus on it, until back()', () => {
  let items;
  let web;
  const film = build(() => {
    items = list(['a', 'b', 'c', 'd'], { across: true });
    web = box('web', { as: 'good' });
    show(col(items, web));
    say`one ${() => {
      items.at([1, 2]).out();
      web.out();
    }}two three four`;
    say`five ${() => focus(items.at(1), web)}six seven eight`;
    say`nine ${() => {
      items.at(1).back();
      web.reset();
    }}ten eleven twelve`;
  });
  const [goesOut, , comesBack] = film.cues.map((cue) => cue.t);
  const outAt = (thing, t) => propAt(film, thing, 'out', t);

  const underTheFocus = film.lines[1].start + 1.4;
  const { x } = placeAt(film, items.at(1), 0);
  for (const t of [goesOut + 0.5, underTheFocus, comesBack - 0.05]) {
    near(outAt(items.at(1), t), 1, 0, `out at ${t}`);
    ok(quietAt(film, web, t) >= 0.8, `quiet at ${t}`);
    near(placeAt(film, items.at(1), t).x, x);
  }

  for (const t of [comesBack + 0.6, film.duration]) {
    near(outAt(items.at(1), t), 0);
    near(outAt(items.at(2), t), 1);
    near(outAt(web, t), 0);
  }

  const halfWay = outAt(web, goesOut + 0.17);
  ok(halfWay > 0.2 && halfWay < 0.8, `half way ${halfWay}`);
  same(problemsOf(film), []);
});

test('out: what stands in a thing that is out is out with it, and has no fill', () => {
  let web;
  const film = build(() => {
    web = box('web', { as: 'good' });
    const cards = row(web, box('api'));
    show(cards);
    say`one ${() => cards.out()}two three four`;
  });

  near(propAt(film, web, 'out', film.duration), 1);
  const fills = drawnFor(film, web, film.duration).map((item) => item.fill);
  ok(fills.length > 0 && !fills.includes('green'), `filled ${JSON.stringify(fills)}`);
});

test('focus, mark: both end with their line; hold keeps a focus until the next show', () => {
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b));
    say`One ${() => {
      focus(a);
      a.mark();
    }}two three.`;
    say`Four four four four ${() => focus(b, { hold: true })}five.`;
    say`Six ${() => show(b)}seven eight.`;
  });
  const [ofTheLine, held] = film.focuses;

  near(ofTheLine.until, film.lines[0].end, 0.001);
  near(film.marks[0].until, film.lines[0].end, 0.001);
  near(held.until, film.pictures[1].t, 0.001);
});

test('focus: what is changed or named while the rest is dim is not dim', () => {
  let client;
  let server;
  let cache;
  const film = build(() => {
    client = box('client');
    server = box('server');
    cache = box('cache');
    show(row(client, server, cache));
    say`one ${() => focus(client)}two three ${() => server.set({ sub: 'busy' })}four five six seven`;
  });
  const t = film.cues[1].t + 0.6;

  ok(quietAt(film, server, t) < 0.05, `the one that changes: ${quietAt(film, server, t)}`);
  ok(quietAt(film, client, t) < 0.05, `the one in focus: ${quietAt(film, client, t)}`);
  ok(quietAt(film, cache, t) > 0.4, `the third: ${quietAt(film, cache, t)}`);
});

test('focus: another thing of the same name stays quiet, also when the name is spoken', () => {
  const film = build(() => {
    const ofWeb = box('Service', { sub: 'web' });
    const ofOrders = box('Service', { sub: 'orders' });
    show(col(ofWeb, ofOrders));
    say`One ${() => focus(ofWeb)}two three. The Service of web stays bright here.`;
  });

  const texts = textsAt(film, wordStart(film, 0, 'stays'));
  const [web, orders] = ['web', 'orders'].map(
    (sub) => texts.find((item) => item.text === sub).quiet,
  );
  ok(orders > 0.5 && web < 0.1, `quiet: orders ${orders}, web ${web}`);
});

test('mark: a new one on the same part slides from the old one', () => {
  const film = build(() => {
    const heap = cells(4);
    show(heap);
    say`One ${() => heap.mark(1)}two three ${() => heap.mark(2)}four five.`;
  });
  const [first, second] = film.marks;

  ok(second.before === first, 'two marks, not one that slides');
  near(first.until, second.from, 0.001);
});

test('mark: two pieces marked in one function have a ring each, and the next one ends both', () => {
  const film = build(() => {
    const heap = cells(6);
    show(heap);
    say`One ${() => {
      heap.mark(1);
      heap.mark(4);
    }}two three ${() => heap.mark(6)}four five.`;
  });
  const [first, second, next] = film.marks;

  same(first.from, second.from);
  ok(second.before !== first, 'the second ring slides out of the first');
  near(first.until, next.from, 0.001);
  near(second.until, next.from, 0.001);
});

test('mark: a long way is not slid: it goes out here and comes there', () => {
  const film = build(() => {
    const heap = cells(9);
    show(heap);
    say`One ${() => heap.mark(1)}two three ${() => heap.mark(9)}four five.`;
  });

  ok(!film.marks[1].before, 'it slides');
});

test('visit: it goes from thing to thing until the next cue', () => {
  let heap;
  let count;
  const film = build(() => {
    heap = cells(5);
    count = number(0);
    show(row(heap, count));
    say`One ${() => {
      heap.visit(heap.kids, (_cell, i) => count.to(i));
      heap.at(1).as('good');
    }}two three four five six ${() => count.as('good')}seven.`;
  });

  same(film.marks.length, 5);
  const stepS = film.marks[1].from - film.marks[0].from;
  near(stepS * 5, wordStart(film, 0, 'seven') - wordStart(film, 0, 'two'), 0.001);
  near(heap.at(1).tracks.as.keys[0].t, cueAt(film, 0, 'seven'), 0.001);
  near(propAt(film, count, 'value', film.duration), 5);
});

test('zoom: it brings one thing close and goes back', () => {
  const film = build(() => {
    const a = box('a');
    show(row(a, box('b')));
    say`One ${() => zoom(a, 2)}two three four five. ${() => zoom()}Six seven eight nine ten.`;
  });

  const halfWay = zoomAt(film, cueAt(film, 0, 'two') + 0.6);
  ok(halfWay > 1.2 && halfWay < 1.8, `half way the scale is ${halfWay}`);
  near(zoomAt(film, wordStart(film, 0, 'Six') - 0.2), 2);
  same(zoomAt(film, film.duration), 1);
});

test('focus: a link that was swapped is the one that stands in its place', () => {
  const film = build(() => {
    const [a, b, c] = [box('a'), box('b'), box('c')];
    const line = link(a, b);
    show(row(a, b, c), line);
    say`One ${() => line.swap(b, c)}two three four. ${() => focus(line)}Five six seven eight.`;
  });
  same(problemsOf(film), []);
});

/** [x, y, z] of the camera at t. */
const cameraAt = (film, t) => film.at(t, () => film.camera.at(t));

/** A picture that fills the screen, with a small town in it that is flown to and left again. */
const flight = (options) =>
  build(() => {
    const world = custom({
      w: 1920,
      h: 1080,
      name: 'the world',
      places: { town: [1200, 600, 17.28, 8.88] },
      draw(pen, s) {
        pen.rect(0, 0, 1920, 1080, { fill: 'sunk' });
        pen.rect(1200, 600, 17.28, 8.88, { stroke: 'ink' });
        pen.text('the town', 1208.64, 602, { size: 40 / s.zoom });
        pen.text('a sign', 1208.64, 607, { size: 0.5 });
        pen.circle(1203, 607, 5 / s.zoom, { fill: 'ink' });
      },
    });
    const note = text('the whole');
    show(world, note);
    say`One. ${() => zoom(world.at('town'), { keep: note, ...options })}Two three four five six seven eight nine ten. ${() => zoom()}Eleven twelve.`;
  });

test('zoom: a place that a drawing names fills the frame, however small it is', () => {
  const film = flight();
  const [{ settled }] = film.cues;
  const [x, y, z] = cameraAt(film, settled);
  near(x, 1208.64, 0.01);
  near(y, 604.44, 0.01);
  near(z, 100, 0.01);
  same(problemsOf(film), []);
});

test('zoom: a place of a whole picture in the shape of the screen is shown exactly, also past the edge; any other one with air round it', () => {
  const viewOf = (place, size = {}) => {
    const film = build(() => {
      const draw = (pen) => pen.circle(960, 540, 400, { stroke: 'ink' });
      const land = custom({ w: 1920, h: 1080, name: 'the land', places: { place }, draw, ...size });
      show(land);
      say`One. ${() => zoom(land.at('place'))}Two three four five six seven eight.`;
    });
    same(problemsOf(film), []);
    return cameraAt(film, film.duration).map((x) => Math.round(x * 100) / 100);
  };
  same(viewOf([720, 405, 480, 270]), [960, 540, 4]);
  same(viewOf([-240, -135, 960, 540]), [240, 135, 2]);
  same(viewOf([700, 400, 481, 270])[2], 3.99, 'written in whole px:');
  same(viewOf([720, 405, 480, 200])[2], 3.6);
  same(viewOf([100, 100, 480, 270], { w: 1600, h: 800 })[2], 3.29, 'in a drawing that is a part:');
});

test('zoom: it grows by equal ratios in equal times, one point of the picture stands still, and it lasts as long as an eye needs or as the author says', () => {
  for (const [options, lasts] of [
    [{}, Math.log(100) * 0.52],
    [{ d: 5 }, 5],
  ]) {
    const film = flight(options);
    const [{ t, d }] = film.camera.keys;
    near(d, lasts, 0.01);
    const at = (share) => cameraAt(film, t + d * share);
    near(at(0.5)[2], 10, 0.01, 'half way:');
    near(at(0.6)[2] / at(0.5)[2], at(0.5)[2] / at(0.4)[2], 0.01);
    // where the point is on the screen that is in the same place before and after
    const [x1, , z1] = at(1);
    const still = (x1 * z1 - 960) / (z1 - 1);
    for (const share of [0.2, 0.5, 0.8]) {
      const [x, , z] = at(share);
      near(960 + (still - x) * z, still, 0.5, `at ${share} of the way:`);
    }
  }
});

test('zoom: under a close camera a line stays as thin as it was, words and shapes grow, and what is kept stays in its place', () => {
  const film = flight();
  const [{ settled }] = film.cues;
  const itemsAt = (t) => film.seen(t).flatMap(itemsOf);
  const [far, close] = [0, settled].map((t) => {
    const items = itemsAt(t);
    const words = (said) => items.find((item) => item.text === said);
    const outline = items.find((item) => item.stroke === 'ink');
    return {
      town: words('the town').size,
      sign: words('a sign').size,
      dot:
        items.find((item) => item.kind === 'circle').x1 -
        items.find((item) => item.kind === 'circle').x0,
      wide: outline.x1 - outline.x0,
      line: outline.width * cameraAt(film, t)[2],
      note: ['x0', 'y0', 'x1', 'y1'].map((side) => Math.round(words('the whole')[side])),
    };
  });
  near(close.town, far.town, 0.01);
  near(close.dot, far.dot, 0.1);
  near(close.line, far.line, 0.01);
  near(close.sign, 50, 0.01);
  near(close.wide, 1728, 0.5);
  same(close.note, far.note);
});

test('check: words that only the camera makes large enough are none before', () => {
  const smallIn = (options) =>
    problemsOf(flight(options)).filter((problem) => /px high/.test(problem));
  same(smallIn(), []);
  const film = build(() => {
    show(
      custom({
        w: 1920,
        h: 1080,
        name: 'x',
        draw: (pen) => pen.text('a sign', 960, 607, { size: 5 }),
      }),
    );
    say`One two three.`;
  });
  expectAmong(problemsOf(film), /a sign.*5 px high/);
});

test('zoom: what the camera goes to cannot be kept where it is', () => {
  const film = build(() => {
    const a = box('a');
    show(row(a, box('b')));
    say`One ${() => zoom(a, 2, { keep: a })}two three four five.`;
  });
  expectAmong(problemsOf(film), /the camera goes to box "a", and box "a" is to stay where it is/);
});

test('zoom: a real part that a kept drawing draws stays as large as it is, like the drawing', () => {
  let web;
  const film = build(() => {
    web = box('web');
    const town = custom({
      w: 1920,
      h: 1080,
      places: { door: [1000, 500, 19.2, 10.8] },
      draw: (pen) => pen.rect(900, 400, 300, 200, { fill: 'blue.soft' }),
    });
    const head = custom({ w: 1920, h: 1080, draw: (pen) => pen.part(web, 300, 120) });
    show(town, head, web);
    say`One ${() => zoom(town.at('door'), { keep: [head] })}two three four five.`;
  });
  const sizeAt = (t) =>
    film
      .seen(t)
      .flatMap((entry) => itemsOf(entry))
      .find((item) => item.text === 'web').size;
  near(sizeAt(film.duration - 0.1), sizeAt(0.1), 0.01);
});

test('zoom: a call that moves nothing, or keeps nothing, is told', () => {
  const toldOf = (run) =>
    problemsOf(
      build(() => {
        const web = box('web');
        const road = custom({
          w: 1920,
          h: 1080,
          name: 'the road',
          draw: (pen) => pen.rect(0, 0, 1920, 1080, { fill: 'sunk' }),
        });
        show(road, web);
        say`One ${() => run({ web, road })}two three four five six seven.`;
        say`And so it goes on for a while, as long as it has to.`;
      }),
    );
  expectAmong(
    toldOf(({ road }) => zoom(road)),
    /zoom\(\) to custom "the road" moves nothing: it is as near already/,
  );
  expectAmong(
    toldOf(() => zoom()),
    /zoom\(\) moves nothing: the whole picture is there already/,
  );
  expectAmong(
    toldOf(({ web }) => zoom(web, { d: -1 })),
    /takes seconds as d, not -1/,
  );
  expectAmong(
    toldOf(({ web }) => zoom(web, { keep: box('far') })),
    /box "far" is not in the picture here/,
  );
  same(
    toldOf(({ web }) => zoom(web, { d: 2 })),
    [],
  );
});
