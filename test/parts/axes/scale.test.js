// The window of axes: zoom, the places that move with it, and the order in which an author may write.
import { test } from 'node:test';
import { add, axes, box, focus, link, remove, row, say, show, text, zoom } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { SQUARE_WINDOW, square } from '../../support/plot.js';
import { cueAt, middleX, momentsBetween, placeAt, propAt, wordsAt } from '../../support/probe.js';
import { toldBy } from '../../support/told.js';

const FRAME_S = 1 / 60;

/** Zooms in 24 times on a dot at 3, and out again. */
function zoomOnDot() {
  let ax;
  let dot;
  const film = build(() => {
    ax = axes(SQUARE_WINDOW);
    const curve = ax.curve(square);
    dot = ax.dot(3);
    show(ax);
    add(curve, dot);
    say`Look ${() => zoom(dot, 24)}closer at it now please, and then go ${() => zoom()}back out again to see all.`;
  });
  return { film, ax, dot, zoomsIn: cueAt(film, 0, 'closer') };
}

test('axes: zoom keeps its point still, and every stroke as wide as it was', () => {
  const { film, dot, zoomsIn } = zoomOnDot();

  const before = placeAt(film, dot, zoomsIn);
  for (const t of momentsBetween(zoomsIn, zoomsIn + 1.2)) {
    const now = placeAt(film, dot, t);
    near(now.x, before.x, 0.01, 'x');
    near(now.y, before.y, 0.01, 'y');
  }

  const strokeWidths = (t) => {
    const strokes = inspect(film.frame(t)).filter((item) => item.kind !== 'text' && item.width);
    return [...new Set(strokes.map((stroke) => stroke.width))].sort().join();
  };
  same(strokeWidths(zoomsIn + 0.6), strokeWidths(zoomsIn));
  same(strokeWidths(zoomsIn + 1.5), strokeWidths(zoomsIn));
});

test('axes: zoom narrows the window without a rush and writes finer numbers, zoom() returns', () => {
  const MOST_IN_ONE_FRAME = 1.13; // times narrower
  const { film, ax, zoomsIn } = zoomOnDot();

  const windowWidth = (t) => {
    const [from, to] = propAt(film, ax, 'x', t);
    return to - from;
  };
  near(windowWidth(zoomsIn + 1.4), 6 / 24, 1e-9, 'the window');
  const narrower = momentsBetween(zoomsIn + 0.05, zoomsIn + 1.15).map(
    (t) => windowWidth(t) / windowWidth(t + FRAME_S),
  );
  const fastest = Math.max(...narrower);
  ok(fastest < MOST_IN_ONE_FRAME, `the zoom rushes: ${fastest} in one frame`);

  ok(wordsAt(film, zoomsIn - 0.01).includes('20'), 'no 20 before it');
  ok(wordsAt(film, zoomsIn + 1.5).includes('2.95'), 'no finer numbers');

  const [from, to] = propAt(film, ax, 'x', film.duration - 0.1);
  near(from, 0, 1e-9);
  near(to, 6, 1e-9);
});

test('axes: places follow the window; parts, links and held things use them', () => {
  const BELOW_PX = 60;
  let ax;
  let note;
  let here;
  const film = build(() => {
    ax = axes(SQUARE_WINDOW);
    const curve = ax.curve(square);
    note = text('here');
    const far = box('why');
    show(row(ax, far));
    add(curve);
    here = ax.at(4, 16);
    const line = link(far, here);
    say`Hold ${() => here.hold(note)}something, link ${() => add(line)}something, then look ${() => zoom(here, 3)}closer.`;
  });

  same(problemsOf(film), []);
  const [place, held] = [here, note].map((thing) => placeAt(film, thing, film.duration - 0.1));
  const below = held.y - place.y;
  ok(held.here > 0.9 && below > 0 && below < BELOW_PX, `not held under the place: ${below}`);
  near(middleX(held), middleX(place), 1, 'centred');
  same(ax.at(4, 16) === here, true, 'the same place is the same piece');
});

test('axes: pieces may be changed, marked, taken away and shown again in any order', () => {
  let ax;
  let dot;
  let curve;
  const film = build(() => {
    ax = axes(SQUARE_WINDOW);
    curve = ax.curve(square, { as: 'good' });
    dot = ax.dot(1);
    const chord = ax.line(dot, [5, 25]);
    dot.to(2);
    curve.to((x) => 36 - x * x); // before it is shown: that is how it starts
    add(dot); // on axes that are not in the picture yet
    show(ax, curve);

    const moveTwice = () => {
      dot.to(3);
      dot.to(4);
      dot.mark();
    };
    const addAndColour = () => {
      add(chord);
      chord.as('bad');
      chord.mark();
    };
    const focusAndName = () => {
      focus(chord);
      dot.set({ label: 'dot' });
    };
    say`One ${moveTwice}two ${addAndColour}three ${focusAndName}four ${() => remove(dot)}five ${() => add(dot)}six ${() => ax.reset()}seven eight.`;
    const other = text('b');
    say`Away ${() => show(other)}and ${() => show(ax)}back again, with ${() => dot.set({ show: 'both' })}all of it.`;
  });

  same(problemsOf(film), []);
  near(propAt(film, dot, 'x', 0.3), 2, 1e-9, 'its first place');
  same(propAt(film, curve, 'fn', 0.3)(2), 32);
  const lastMove = dot.tracks.x.keys.find((key) => key.to === 4);
  near(propAt(film, dot, 'x', lastMove.t + lastMove.d), 4, 0.01, 'two in one cue: the last one');
  near(propAt(film, dot, 'x', film.duration), 2, 1e-9, 'reset');
  const areBack = [dot, curve].every(
    (piece) => placeAt(film, piece, film.duration - 0.1).here > 0.9,
  );
  ok(areBack, 'shown again without what was on it');
});

test('axes: mistakes name the line and the repair', () => {
  const mistakes = [
    [(ax) => ax.dot(3), 'a dot needs a curve to lie on, or its height'],
    [(ax) => ax.curve('x^2'), "a curve needs a function or points, not 'x^2'"],
    [(ax) => ax.curve(() => undefined), 'the curve has no value between 0 and 6'],
    [(ax) => ax.area(0, 3), 'an area needs a curve over it'],
    [(ax) => ax.line('a', 'b'), "a line cannot start or end at 'a'"],
    [(ax) => ax.points([1, 2]), 'points need pairs of numbers'],
    [(ax) => ax.dot(9, 3), 'the dot at x = 9 is outside the axes'],
    [(ax) => ax.at(2, 99), 'the place at y = 99 is outside the axes'],
    [(ax) => ax.set({ x: [6, 0] }), 'x: [6, 0] is not a window'],
    [(ax) => ax.set({ zoom: 3 }), 'axes has no option "zoom"'],
    [(ax) => ax.at('nothing'), "axes has no piece 'nothing'"],
  ];
  for (const [mistake, said] of mistakes) {
    const film = build(() => {
      const ax = axes(SQUARE_WINDOW);
      show(ax);
      const makeAndAdd = () => {
        const made = mistake(ax);
        const isPiece = made?.def?.name && made !== ax && made.owner;
        if (isPiece) add(made);
      };
      say`Do ${makeAndAdd}it.`;
    });

    ok(
      film.problems.some(({ what, fix, line }) => what.startsWith(said) && fix && line > 0),
      `${said}: got ${JSON.stringify(toldBy(film))}`,
    );
    ok(!film.broken && film.frame(1).length, `${said}: the film does not draw`);
  }
});
