// Labels that go over other labels in a drawing that moves.
import { test } from 'node:test';
import { custom, list, row, say, show, value } from 'onword';
import { commonOf, itemsOf } from '../../src/check/drawn-items.js';
import { labelsThatTouch } from '../../src/check/labels-touch.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const SIZE = { size: 50, align: 'left' };

/** "far" stands still, and the seconds go past it with the line, `below` it by so many px. */
function clockPast({ below = 0, d = 4, plate = false, still = 'far' }) {
  return build(() => {
    const seconds = value(0);
    const clock = custom({
      w: 1600,
      h: 800,
      name: 'the evening',
      state: { seconds },
      draw(pen, s) {
        pen.text(still, 700, 300, SIZE);
        if (plate) pen.rect(100 + s.seconds * 10, 240, 160, 80, { fill: 'panel' });
        pen.text(`${Math.round(s.seconds)} s`, 110 + s.seconds * 10, 300 + below, SIZE);
      },
    });
    show(clock);
    say`One ${() => seconds.to(120, { d, even: true })}two three four five six seven eight nine ten.`;
  });
}

const remarksOn = (film) => labelsThatTouch(film).map(({ text }) => text);

test('check: a label that goes over another one is told of once, with both words, though the number in it runs', () => {
  const [found, ...more] = remarksOn(clockPast({}));
  expectText(found, /^"far" and "\d+ s" in custom "the evening" lie on each other for \d\.\d s/);
  same(more, []);
});

test('check: a label that passes below, quickly, or on a plate of its own is not told of', () => {
  same(remarksOn(clockPast({ below: 50 })), []);
  same(remarksOn(clockPast({ d: 0.6 })), []);
  same(remarksOn(clockPast({ plate: true })), []);
});

test('check: at the second that is told the two lie on each other', () => {
  const film = clockPast({});
  const [{ t }] = labelsThatTouch(film);
  const [one, other] = film
    .seen(t)
    .flatMap(itemsOf)
    .filter(({ kind }) => kind === 'text');
  ok(Math.min(...commonOf(one, other)) > 20, `${one.text} and ${other.text} at ${t}`);
});

test('check: items that change places in a list go past each other as the list means it', () => {
  const film = build(() => {
    const names = list(['one', 'two', 'three']);
    show(row(names));
    say`One ${() => names.swap(1, 3)}two three four five six.`;
  });
  same(remarksOn(film), []);
});
