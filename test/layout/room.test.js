// Room is kept from the start for what comes later.
import { test } from 'node:test';
import {
  add,
  axes,
  box,
  cells,
  col,
  custom,
  number,
  remove,
  row,
  say,
  show,
  text,
  value,
} from 'onword';
import { near, ok } from '../support/assert.js';
import { build } from '../support/build.js';
import { placesOf } from '../support/movement.js';
import { cueAt, middleX, placeAt, propAt, right, wordsAt } from '../support/probe.js';
import { words } from '../support/words.js';

/** A thing has the same x, y, w or h all the time. */
const expectSteady = (film, thing, key, { from = 0, to = film.duration } = {}) => {
  const values = placesOf(film, thing, from, to).map((place) => place[key]);
  const spread = Math.max(...values) - Math.min(...values);
  near(spread, 0, 0.001, `${thing.title} changes its ${key} by`);
};

test('layout: a part keeps the room of its largest content, so neighbours never move', () => {
  let neighbour;
  const film = build(() => {
    const count = number(1);
    const line = text('a');
    neighbour = box('a');
    show(row(count, neighbour, line));
    say`One ${() => {
      count.to(1000000);
      line.to('a much longer text');
    }}two three four five six.`;
  });

  expectSteady(film, neighbour, 'x');
  expectSteady(film, neighbour, 'w');
});

test('layout: a number that follows a value has its widest room from the start', () => {
  let neighbour;
  const film = build(() => {
    const power = value(1);
    neighbour = box('a');
    show(
      row(
        number(() => 10 ** power.now),
        neighbour,
      ),
    );
    say`One ${() => power.to(6)}two three four five six.`;
  });

  expectSteady(film, neighbour, 'x');
  ok(wordsAt(film, film.duration).includes('1,000,000'), 'the end value is not drawn');
});

test('layout: what comes has its place from the start, and what goes leaves its place empty: nobody else moves', () => {
  let a;
  let leaves;
  let comes;
  const film = build(() => {
    a = box('a');
    leaves = box('b');
    comes = box('c');
    show(row(a, leaves));
    say`One ${() => add(comes)}two three four. ${() => remove(leaves)}Five six seven eight.`;
  });
  const [added, removed] = [cueAt(film, 0, 'two'), cueAt(film, 0, 'Five')];

  expectSteady(film, a, 'x');
  expectSteady(film, leaves, 'x', { to: removed - 0.02 });
  expectSteady(film, comes, 'x', { from: added });
  ok(
    placeAt(film, comes, added + 0.8).x > placeAt(film, leaves, added + 0.8).x,
    'what comes is not at the right',
  );
  near(placeAt(film, leaves, removed + 0.6).here, 0);
});

test('layout: company that comes late moves nothing that is there; a chart keeps its size and what enters stands in its place', () => {
  let chart;
  let a;
  let late;
  let later;
  const film = build(() => {
    chart = axes({ x: [0, 1], y: [0, 1] });
    a = box('a');
    late = box('b');
    later = box('c');
    const middle = col(a);
    const side = col();
    show(row(chart, middle, side));
    say`${words(30)} ${() => side.add(late)}${words(30)} ${() => middle.add(later)}${words(20)}`;
  });
  const [lateComes, laterComes] = film.cues.map((cue) => cue.t);
  ok(lateComes > 8, 'it does not come late, so this shows nothing');

  for (const key of ['x', 'y', 'w', 'h']) expectSteady(film, chart, key);
  for (const key of ['x', 'y']) expectSteady(film, a, key);
  expectSteady(film, late, 'x', { from: lateComes + 0.02 });
  expectSteady(film, later, 'x', { from: laterComes + 0.02 });
});

test('layout: what comes when another has left takes its place', () => {
  let a;
  let leaves;
  let comes;
  const film = build(() => {
    a = box('a');
    leaves = box('b');
    comes = box('c');
    const cards = row(a, leaves);
    show(cards);
    say`one two ${() => cards.remove(leaves)}three four ${() => cards.add(comes)}five six seven`;
  });

  expectSteady(film, a, 'x');
  near(middleX(placeAt(film, comes, film.duration)), middleX(placeAt(film, leaves, 0)), 1);
});

test('layout: many cells take the room that is left, a text beside them keeps its size', () => {
  let heap;
  let line;
  const film = build(() => {
    heap = cells(100, { columns: 10 });
    line = text('words');
    show(row(heap, line));
    say`One ${() => show(row(text('words')))}two three.`;
  });

  const { h } = placeAt(film, heap, 0);
  ok(h > 640, `the cells are ${h} px high`);
  near(placeAt(film, line, 0).k, film.scales[0].k);
});

test('custom: a number in its state moves with to()', () => {
  let drawing;
  const film = build(() => {
    drawing = custom({
      w: 200,
      h: 200,
      state: { angle: 0 },
      draw(pen, s) {
        pen.line(0, 0, 100, s.angle, { stroke: 'ink' });
      },
    });
    show(drawing);
    say`One ${() => drawing.to({ angle: 90 })}two three four.`;
  });

  const [{ t, d }] = drawing.tracks.angle.keys;
  near(t, cueAt(film, 0, 'two'), 0.001);
  near(propAt(film, drawing, 'angle', t + d / 2), 45, 0.01, 'half way:');
});

test('layout: a piece shown on its own keeps the size it had in its part', () => {
  let piece;
  let neighbour;
  const film = build(() => {
    const heap = cells(24, { columns: 8 });
    piece = heap.at(5);
    neighbour = box('a');
    show(heap);
    say`One ${() => show(row(piece, neighbour))}two three four five six.`;
  });
  const [before, after] = [placeAt(film, piece, 0), placeAt(film, piece, film.duration)];

  near(before.w / film.scales[0].k, after.w / film.scales[1].k, 0.01);
  ok(after.w > 40, `it is ${after.w} px wide`);
  ok(right(after) < placeAt(film, neighbour, film.duration).x, 'it lies under its neighbour');
});
