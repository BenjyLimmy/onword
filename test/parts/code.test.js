// code: lines that glide, colours, typing, marks and size.
import { test } from 'node:test';
import { code, row, say, show, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  bottom,
  cueAt,
  momentsBetween,
  placeAt,
  right,
  ringAt,
  textsAt,
} from '../support/probe.js';
import { seenAt, sentenceAt, textNamed } from '../support/screen.js';
import { toldBy } from '../support/told.js';

const EMPTY_PLACE = '\u25a1';

test('code: lines that stay glide, new ones come after them, and what does not change does not move', () => {
  const film = build(() => {
    const program = code('js', 'first();\nlast();');
    show(program);
    say`Now ${() => program.to('first();\nmiddle();\nlast();')}a line comes between the two of them.`;
  });

  const start = cueAt(film, 0, 'a');
  const heightOf = (line, late) => textNamed(film, start + late, line).y0;
  const before = heightOf('last();', 0);
  const after = heightOf('last();', 1.2);
  near(heightOf('first();', 0.5), heightOf('first();', 0));
  near(textNamed(film, start + 0.3, 'last();').alpha, 1, 0.001);
  const onItsWay = heightOf('last();', 0.3);
  ok(onItsWay > before && onItsWay < after, 'it does not glide');
  ok(!sentenceAt(film, start + 0.55).includes('middle'), 'the new line comes too early');
  near(after - heightOf('middle();', 1.2), after - before, 1);
});

test('code: only declared words are coloured; a piece follows its text through a change and keeps its colour', () => {
  let replicas;
  const film = build(() => {
    const program = code('yaml', 'name: ivy\nreplicas: 3');
    show(program);
    replicas = program.at('replicas: 3');
    say`Now ${() => replicas.as('good')}it is green. ${() => program.to('name: ivy\nkind: Pod\nreplicas: 5')}Then a line comes in above it, and so on.`;
  });

  const fillOf = (words) => textNamed(film, film.duration, words).fill;
  same(fillOf('ivy'), 'yellow.ink');
  same(fillOf('name: '), 'ink');
  same(fillOf('replicas: 5'), 'green.ink');

  const piece = placeAt(film, replicas, film.duration);
  const text = textNamed(film, film.duration, 'replicas: 5');
  ok(
    piece.x < text.x0 && right(piece) > text.x1 && piece.y < text.y0 && bottom(piece) > text.y1,
    'the piece is not where its text is',
  );
});

test('code: type() shows letters one after another; a mark on words that are still coming waits for them', () => {
  let typed;
  const film = build(() => {
    typed = code('', 'abc def');
    const program = code('js', 'one();');
    show(row(typed, program));
    say`Now ${() => typed.type()}it is written letter by letter here. ${() => {
      program.to('one();\ntwo();');
      program.mark('two();');
    }}And then a new line, with a ring round it.`;
  });

  const { t: start, d: seconds } = typed.tracks.typed.keys.at(-1);
  ok(!sentenceAt(film, start - 0.1).includes('abc'), 'it is there before');
  const half = textsAt(film, start + seconds / 2)[0].text;
  ok(half.startsWith('a') && half.length < 6, `half way there is "${half}"`);
  const wait = film.marks[0].from - cueAt(film, 0, 'And');
  ok(wait > 0.3 && wait < 1.1, `marked ${wait} s after`);
});

test('code: lines by number, a range, the second hit, a wrong key', () => {
  const film = build(() => {
    const program = code('js', '\n    a = user;\n    b = user;\n      deep();\n  ');
    show(program);
    same(program.text, 'a = user;\nb = user;\n  deep();');
    say`Look ${() => {
      program.mark([2, 3]);
    }}at these two lines. ${() => program.at('user', 2).as('good')}And there. ${() => program.mark('usr')}Oh.`;
  });

  const [mark] = film.marks;
  const marked = mark.from + 0.5;
  const range = placeAt(film, mark.target, marked);
  const [above, first, last] = ['a = user;', 'b = user;', 'deep();'].map((line) =>
    textNamed(film, marked, line),
  );
  ok(range.y < first.y0 && bottom(range) > last.y1 && range.y > above.y1 - 4, 'the range is wrong');
  const green = textsAt(film, film.duration).filter((item) => item.fill === 'green.ink');
  same(
    green.map((item) => item.text),
    ['user'],
  );
  near(green[0].y0, textNamed(film, film.duration, 'b = ').y0);
  same(toldBy(film), ['code "a = user;" has no piece \'usr\'']);
});

test('code: a source that follows a value, a change off stage, two changes in one cue, reset', () => {
  const film = build(() => {
    const level = value(1);
    const counting = code('js', () => `n = ${Math.round(level.now)};`);
    const changing = code('js', 'x();');
    changing.to('y();');
    show(row(counting, changing));
    say`Now ${() => {
      level.to(9);
      changing.to('no();');
      changing.to('z();\ny();');
    }}it counts up for a good while, and then ${() => changing.reset()}back again to what it was.`;
  });

  const start = cueAt(film, 0, 'it');
  const atFirst = sentenceAt(film, start - 0.1);
  ok(atFirst.includes('n = 1;') && atFirst.includes('y();'), `wrong at first: ${atFirst}`);
  for (const t of momentsBetween(start, start + 1.2, 0.05))
    ok(!/no|x\(/.test(sentenceAt(film, t)), 'a state that was replaced is seen');
  same(sentenceAt(film, film.duration), 'n = 9; y();');
});

test('code: an empty place is a narrow box in its colour, which .at(), .mark(), .type() and .to() follow', () => {
  const film = build(() => {
    const program = code('yaml', 'url: http://orders:80');
    let host;
    show(program);
    say`One ${() => {
      program.to(`url: http://${EMPTY_PLACE}:80`);
      host = program.at(EMPTY_PLACE).as('good');
    }}two three four five ${() => host.mark()}six seven eight ${() => program.to(`# new\nurl: http://${EMPTY_PLACE}:80`)}nine ten eleven twelve.`;
  });
  same(problemsOf(film), []);

  const boxesAt = (t) =>
    seenAt(film, t).filter(
      (item) => item.kind === 'rect' && item.stroke === 'green.line' && item.alpha > 0.9,
    );
  const [emptied, marked] = film.cues.map((cue) => cue.t);
  const whileMarked = marked + 0.8;
  const atTheEnd = film.duration - 0.05;
  same(boxesAt(emptied - 0.1).length, 0);
  for (const t of [emptied + 1.2, whileMarked, atTheEnd]) {
    const boxes = boxesAt(t);
    ok(boxes.length === 1, `at ${t.toFixed(1)}: ${boxes.length}`);
    const [{ x0, x1, y0, y1 }] = boxes;
    ok(x1 - x0 < 0.7 * (y1 - y0), 'it is not narrow');
    ok(!sentenceAt(film, t).includes(EMPTY_PLACE), 'a letter is written');
  }

  const [box] = boxesAt(whileMarked);
  ok(boxesAt(atTheEnd)[0].y0 > box.y0 + 10, 'it does not follow');
  const ring = ringAt(film, whileMarked);
  ok(ring.x0 < box.x0 && ring.x1 > box.x1 && ring.x1 - ring.x0 < 90, 'the ring is elsewhere');
});

test('code: size makes letters, rows and pieces larger together', () => {
  const measure = (size) => {
    let program;
    let piece;
    const film = build(() => {
      program = code('js', 'let a = 1\nlet b = 2', { label: 'x.js', size });
      show(program);
      piece = program.at('b = 2');
      say`one ${() => program.mark('b = 2')}two.`;
    });
    same(problemsOf(film), []);

    const letters = textsAt(film, 1).find((item) => /let b/.test(item.text));
    const place = placeAt(film, piece, 1);
    return {
      size: (letters.size / place.k) * placeAt(film, program, 1).k,
      toRight: (place.x - letters.x0) / letters.size,
      down: (place.y - letters.y0) / letters.size,
    };
  };
  const [medium, large] = [measure('m'), measure('l')];
  near(large.size / medium.size, 1.3, 0.01);
  near(large.toRight, medium.toRight, 0.02);
  near(large.down, medium.down, 0.02);
});
