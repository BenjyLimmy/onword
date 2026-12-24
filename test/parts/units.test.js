// A number with a unit is written the same way in every part that has one.
import { test } from 'node:test';
import { add, axes, bars, histogram, lanes, number, ruler, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { textsAt } from '../support/probe.js';

const PARTS = {
  number: (unit) => show(number(3000, { unit })),
  bars: (unit) => show(bars({ debt: 3000 }, { unit })),
  axes(unit) {
    const plot = axes({ x: [0, 1], y: [0, 4000], yUnit: unit, ticks: false });
    show(plot);
    add(plot.line([0, 3000], [1, 3000]), plot.dot(1, { y: 3000, show: 'y' }));
  },
  lanes: (unit) => show(lanes([['web', [0, 3000, 'runs']]], { to: 3000, unit })),
  ruler: (unit) => show(ruler({ from: 0, to: 3000, unit })),
  histogram: (unit) => show(histogram({ from: 0, to: 3000, step: 1000, data: [1, 2, 3], unit })),
};

/** All words of the picture in one line, without the signs between thousands and the spaces. */
function wordsWith(name, unit) {
  const film = build(() => {
    PARTS[name](unit);
    say`One two three four.`;
  });
  same(problemsOf(film), [], name);
  return textsAt(film, film.duration - 0.1)
    .map((item) => item.text.replace(',', ''))
    .join(' ')
    .replace(/ +/g, ' ');
}

for (const name of Object.keys(PARTS)) {
  test(`units: ${name} writes €3000, 3000%, 3000 ms, and one of two forms`, () => {
    for (const [unit, looks] of [
      ['€', /€3000(?! ?€)/],
      ['%', /3000 ?%/],
      ['ms', /3000 ?ms/],
      ['cup|cups', /3000 ?cups/],
    ]) {
      const words = wordsWith(name, unit);
      ok(looks.test(words), `${unit}: ${words}`);
      ok(!words.includes('|'), `${unit}: ${words}`);
    }
  });
}
