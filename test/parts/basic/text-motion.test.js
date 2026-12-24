// Words that become others and numbers that count: the old go before the new come, the rest stands still.
import { test } from 'node:test';
import { box, custom, number, row, say, show, text, value } from 'onword';
import { letterOrigins } from '../../../src/parts/shared/text-diff.js';
import { near, ok, same } from '../../support/assert.js';
import { build, problemsOf } from '../../support/build.js';
import { pairsOf } from '../../support/pairs.js';
import { overlapPx, placeOf } from '../../support/places.js';
import { momentsBetween, placeAt, propAt, textsAt } from '../../support/probe.js';
import { middleOfTexts, textNamed } from '../../support/screen.js';

const STEP_S = 1 / 30;

/** Every second frame, up to the last. */
const wholeFilm = (film) => [...momentsBetween(0, film.duration, STEP_S), film.duration];

/** How well two different texts can be read at once in one place, at the worst moment of the first cue. */
const mostSeenTogether = (film) => {
  const start = film.cues[0].from;
  let most = 0;
  for (const t of momentsBetween(start, start + 1, 0.02))
    for (const [one, other] of pairsOf(textsAt(film, t)))
      if (one.text !== other.text && overlapPx(placeOf(one), placeOf(other)) > 4)
        most = Math.max(most, Math.min(one.alpha, other.alpha));
  return most;
};

test('number: the unit beside a number stands still from the first change to the last, and from the first frame where only a digit or two come', () => {
  const film = build(() => {
    const level = value(1);
    show(number(level, { unit: 'days' }));
    say`One ${() => level.to(12)}two three ${() => level.to(9)}four five ${() => level.to(140)}six seven eight nine.`;
  });
  same(problemsOf(film), []);
  const leftAt = (t) => textNamed(film, t, 'days').x0;
  for (const t of wholeFilm(film)) near(leftAt(t), leftAt(0), 0.01, `the unit at ${t.toFixed(2)}`);
});

test('number: one that grows by many digits glides once as it sets out and once when all is over', () => {
  let count;
  const film = build(() => {
    count = number(0, { unit: 'rows', size: 'xl' });
    show(count);
    say`One ${() => count.to(1000000)}two three four five ${() => count.to(3)}six seven eight nine ten.`;
  });

  const [up, down] = count.tracks.value.keys;
  const hasSetOut = up.t + 0.6;
  const isAlmostOver = down.t + down.d - 0.2;
  const leftAt = (t) => textNamed(film, t, 'rows').x0;
  for (const t of momentsBetween(hasSetOut, isAlmostOver, STEP_S))
    near(leftAt(t), leftAt(hasSetOut), 0.01, `the unit at ${t.toFixed(2)}`);
  for (const t of [0, film.duration]) near(middleOfTexts(film, t), 960, 14, `the middle at ${t}`);
});

test('words: those with a number in them do not shake and do not shift while it counts', () => {
  const film = build(() => {
    const level = value(1);
    show(text(() => `${Math.round(level.now)} of 20 seats`));
    say`One ${() => level.run(20)}two three four five six.`;
  });
  const seatsAt = (t) => textsAt(film, t).find((item) => item.text.includes('seats'));
  const widths = new Set();
  for (const t of wholeFilm(film)) {
    const { x0, x1 } = seatsAt(t);
    near(x0, seatsAt(0).x0, 0.01, 'the first letter');
    widths.add(Math.round(x1 - x0));
  }
  ok(widths.size === 2, `one width for one digit and one for two, not ${widths.size}`);
});

test('words: the words of a box that become others in the next picture stand still until they are gone', () => {
  let image;
  const film = build(() => {
    image = box('sha256:9c41 long name', { sub: 'digest', icon: 'package', size: 's' });
    show(row(image, box('other')));
    say`One ${() => {
      image.set({ label: 'old', sub: null });
      show(row(box('first'), image));
    }}two three four five.`;
  });

  const change = film.cues[0].from;
  const leftInBox = (t) => {
    const words = textsAt(film, t).find((item) => item.text.startsWith('sha256'));
    const place = placeAt(film, image, t);
    return (words.x0 - place.x) / place.k;
  };
  near(leftInBox(change + 0.01), leftInBox(change - 0.05), 3, 'the old words jump');
  const most = mostSeenTogether(film);
  ok(most < 0.1, `both are read at once: ${most}`);
  ok(textNamed(film, change + 1.5, 'old').alpha > 0.99, 'the new words are not there');
});

test('words: words of an own drawing that change places in one state never lie on each other', () => {
  let strip;
  const film = build(() => {
    strip = custom({
      w: 400,
      h: 400,
      name: 'the strip',
      state: { can: 0 },
      draw(pen, { can }) {
        pen.text('no alert', 200, 100, { align: 'center', alpha: 1 - can });
        pen.text('can fire', 200, 100, { align: 'center', alpha: can });
        pen.text('the same', 200, 300, { align: 'center', alpha: 1 - can });
        pen.text('the same', 200, 300, { align: 'center', alpha: can });
      },
    });
    show(strip);
    say`One ${() => strip.to({ can: 1 })}two three four five.`;
  });
  const most = mostSeenTogether(film);
  ok(most < 0.02, `both are read at once: ${most}`);

  const halfWay = film.cues[0].from + strip.tracks.can.keys[0].d / 2;
  const can = propAt(film, strip, 'can', halfWay);
  ok(can > 0.2 && can < 0.98, `can is ${can}`);
  const alphaOfSame = textsAt(film, halfWay)
    .filter((item) => item.text === 'the same')
    .reduce((sum, item) => sum + item.alpha, 0);
  near(alphaOfSame, 1, 0.02, 'what is the same in both blinks');
});

test('words: a quote stays with its word when what follows is taken out', () => {
  const before = '{app="shop", pod="web-2"} |= "error"';
  const after = '{app="shop"} |= "error"';
  const origins = letterOrigins(before, after);
  same(origins[after.indexOf('"}')], before.indexOf('", pod'));
  same(origins[after.indexOf('}')], before.indexOf('}'));
});
