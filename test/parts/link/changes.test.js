// What becomes of a link that is cut and mended, or given to another part.
import { test } from 'node:test';
import { add, box, link, row, say, show } from 'onword';
import { ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { lastPlaceOf } from '../../support/links.js';
import { middleX, placeAt, right, sameBackwards } from '../../support/probe.js';

test('link: cut, a message is lost in the gap; mended, the next arrives', () => {
  let a;
  let b;
  let lost;
  let arrives;
  const film = build(() => {
    a = box('a');
    b = box('b');
    const line = link(a, b, { label: 'line' });
    show(row(a, b), line);
    say`one ${() => {
      line.cut();
      lost = line.send('x');
    }}two three four five six`;
    say`one ${() => {
      line.mend();
      arrives = line.send('y');
    }}two three four five six`;
  });

  const receiver = placeAt(film, b, 1);
  const gap = (right(placeAt(film, a, 1)) + receiver.x) / 2;
  ok(middleX(lastPlaceOf(film, lost)) <= gap + 6, 'it goes further than the cut');
  ok(lastPlaceOf(film, arrives).x >= receiver.x - 4, 'it does not arrive');
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('link.swap: the same line goes to another part from then on', () => {
  let c;
  let oldLine;
  let newLine;
  const film = build(() => {
    const [a, b] = [box('a'), box('b')];
    c = box('c');
    const cards = row(a, b);
    oldLine = link(a, b, { label: 'asks', as: 'good' });
    show(cards, oldLine);
    say`One ${() => {
      cards.swap(b, c);
      newLine = oldLine.swap(b, c);
    }}two three four five six.`;
  });

  same(
    [
      placeAt(film, oldLine, film.duration).here,
      placeAt(film, newLine, film.duration).here,
      newLine.tracks.as.target(),
      newLine.tracks.label.target(),
      newLine.ends[1] === c,
    ],
    [0, 1, 'green', 'asks', true],
  );
  same(problemsOf(film), []);
});

test('link: what is asked of a line that was given to another part is asked of the new line', () => {
  const requests = [
    (line) => line.send('hi'),
    (line) => add(line),
    (line) => line.set({ label: 'uses' }),
  ];
  for (const request of requests) {
    let oldLine;
    let newLine;
    const film = build(() => {
      const chart = box('chart');
      const cluster = box('cluster');
      const tag = box('web:2', { size: 's' });
      oldLine = link(chart, cluster);
      show(row(chart, cluster), oldLine);
      say`One ${() => {
        chart.hold(tag);
        newLine = oldLine.swap(chart, tag);
      }}two three four five.`;
      say`Then ${() => request(oldLine)}goes one, and more is said.`;
    });

    const isThere = (line) => Math.round(placeAt(film, line, film.duration - 0.2).here);
    same([oldLine, newLine].map(isThere), [0, 1]);
  }
});
