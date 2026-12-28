// Words in a bar that grows, and two words of which one gives way to the other: what a film would else reckon out by hand.
import { test } from 'node:test';
import { custom, say, show } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { momentsBetween } from '../support/probe.js';
import { toldBy } from '../support/told.js';

/** What is seen while the state `u` goes from 0 to 1: at each moment the width of the bar and how strong each text is. */
function onTheWay(draw) {
  const film = build(() => {
    const pic = custom({
      ...{ w: 1920, h: 1080, name: 'the drawing', state: { u: 0 } },
      draw(pen, s) {
        pen.rect(0, 100, 1920, 60, { fill: 'line' });
        pen.rect(100, 400, 1000 * s.u, 200, { fill: 'blue' });
        draw(pen, s);
      },
    });
    show(pic);
    say`One two three. ${() => pic.to({ u: 1 }, { d: 3 })}Then four five six seven eight nine ten eleven.`;
  });
  same(toldBy(film), []);
  return momentsBetween(0.5, film.duration - 0.1, 1 / 60).map((t) => {
    const items = inspect(film.frame(t));
    const bar = items.find(({ kind, y0 }) => kind === 'rect' && y0 > 300);
    const texts = items.filter(({ text, alpha = 1 }) => text && alpha > 0.001);
    return {
      wide: bar ? bar.x1 - bar.x0 : 0,
      seen: Object.fromEntries(texts.map(({ text, alpha = 1 }) => [text, alpha])),
      widths: Object.fromEntries(texts.map(({ text, x0, x1 }) => [text, x1 - x0])),
    };
  });
}

test('custom words: with fit they come as soon as the bar has room for them, and not before', () => {
  const looks = onTheWay((pen, s) =>
    pen.text('29 min', 100 + 500 * s.u, 500, { size: 104, align: 'center', fit: 1000 * s.u }),
  );
  const seen = looks.filter(({ seen }) => seen['29 min']);
  ok(seen.length > 20 && seen.length < looks.length - 20, `${seen.length} of ${looks.length}`);
  same(
    seen.filter(({ wide, widths }) => wide < widths['29 min'] + 20),
    [],
  );
  near(seen.at(-1).seen['29 min'], 1, 0.001);
  ok(
    seen.some(({ seen: { '29 min': alpha } }) => alpha > 0.1 && alpha < 0.9),
    'softly',
  );
  const all = looks.filter(({ wide, seen: words }) => wide > 500 && words['29 min'] !== 1);
  same(all, []);
});

test('custom words: fit goes with an alpha of its own, and with words in several colours', () => {
  const looks = onTheWay((pen) => {
    pen.text('pale', 960, 700, { fit: 400, alpha: 0.5 });
    pen.text('narrow', 960, 800, { fit: 40 });
    pen.text(
      [
        ['two', 'red.ink'],
        [' words', 'ink'],
      ],
      960,
      900,
      { fit: 900 },
    );
  });
  const { seen } = looks.at(-1);
  near(seen.pale, 0.5, 0.001);
  same(Object.keys(seen).sort(), [' words', 'pale', 'two']);
});

test('custom words: of two in one place the second comes when the first is gone, each with its own fit', () => {
  const looks = onTheWay((pen, s) => {
    pen.text(['there', 'left', s.u], 300, 300, { size: 72, align: 'left' });
    pen.text(['12', 'much too long for its place', s.u], 1200, 300, { size: 72, fit: 300 });
    pen.text(['', 'only then', s.u], 300, 800, { size: 72 });
  });
  same(Object.keys(looks[0].seen).sort(), ['12', 'there']);
  same(Object.keys(looks.at(-1).seen).sort(), ['left', 'only then']);
  same(
    looks.filter(({ seen }) => seen.there && seen.left),
    [],
  );
  ok(
    looks.some(({ seen }) => seen.there > 0.2 && seen.there < 0.8),
    'softly',
  );
});
