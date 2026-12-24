// reply() turns the arrowhead of a link while the answer travels.
import { test } from 'node:test';
import { box, link, row, say, show } from 'onword';
import { inspect } from '../../../src/draw/index.js';
import { near, ok, same } from '../../support/assert.js';
import { build } from '../../support/build.js';
import { lineAt } from '../../support/links.js';
import { journeyOf, middleX, placeAt, sentOn } from '../../support/probe.js';

const HEAD_PX = { least: 8, most: 40 };

/** The middles of the arrowheads on the screen, from left to right. */
const arrowheadsAt = (film, t) =>
  inspect(film.frame(t))
    .filter((item) => {
      const [w, h] = [item.x1 - item.x0, item.y1 - item.y0];
      const isSmall = w > HEAD_PX.least && w < HEAD_PX.most && h < HEAD_PX.most;
      return item.kind === 'path' && item.fill && isSmall;
    })
    .map((head) => (head.x0 + head.x1) / 2);

test('reply: the arrowhead is at the end to which the answer goes while it travels, and back at rest', () => {
  let a;
  let b;
  let line;
  let answer;
  const film = build(() => {
    a = box('a');
    b = box('b');
    line = link(a, b);
    show(row(a, b), line);
    say`One ${() => {
      answer = line.reply('OK');
    }}two three four five six seven eight nine ten eleven twelve.`;
  });
  const [start, arrival] = journeyOf(answer);
  const turnAt = (t) => lineAt(film, line, t).turn;
  const atRest = 0.2;
  const onItsWay = (start + arrival) / 2;

  same([atRest, onItsWay, film.duration - 0.1].map(turnAt), [0, 1, 0]);

  const halfway = (middleX(placeAt(film, a, atRest)) + middleX(placeAt(film, b, atRest))) / 2;
  const endsWithHead = (t) => arrowheadsAt(film, t).map((x) => (x < halfway ? 'a' : 'b'));
  same([...new Set(endsWithHead(atRest))], ['b'], 'at rest it is at');
  same([...new Set(endsWithHead(onItsWay))], ['a'], 'while the answer travels it is at');

  // it turns back as part of the landing: later it would look like news
  near(turnAt(start + 0.7 * (arrival - start)), 1, 0.01);
  for (const late of [0.02, 0.2, 0.5, 0.8])
    near(turnAt(arrival + late), 0, 0.01, `${late} s after the landing`);
});

test('reply: a line that comes only for the answer has its arrowhead at that end from the start', () => {
  let line;
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    line = link(a, b);
    show(row(a, b));
    say`One ${() => line.reply('OK')}two three four five six seven eight.`;
  });

  const [start] = journeyOf(sentOn(line));
  ok(lineAt(film, line, start + 0.1).turn === 1, 'it turns when the line is there already');
});
