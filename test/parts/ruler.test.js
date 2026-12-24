// The part `ruler`: its numbers and its window, and parts that stand on it or ride on a value.
import { test } from 'node:test';
import { box, col, icon, list, number, ruler, say, show, text, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  bottom,
  middleX,
  momentsBetween,
  placeAt,
  propAt,
  right,
  sameBackwards,
  wordsAt,
} from '../support/probe.js';
import { xOnRuler } from '../support/ruler.js';
import { toldBy } from '../support/told.js';

/** A ruler of clock times counts in minutes. */
const clock = (hours, minutes = 0) => hours * 60 + minutes;

test('ruler: round numbers under the line, the unit after the last', () => {
  const film = build(() => {
    show(ruler({ from: 0, to: 36, unit: 'm' }));
    say`one two three`;
  });

  same(wordsAt(film, 1), ['0', '10', '20', '30', ' m']);
  same(problemsOf(film), []);
});

test('ruler: from one time of the day to another it has round times', () => {
  const film = build(() => {
    show(ruler({ from: '09:00', to: '12:00' }));
    say`one two three`;
  });

  same(wordsAt(film, 1), ['9:00', '9:30', '10:00', '10:30', '11:00', '11:30', '12:00']);
});

test('ruler: words may stand in place of the numbers', () => {
  const film = build(() => {
    show(ruler({ from: 0, to: 4, ticks: { 0: 'start', 4: 'end' } }));
    say`one two`;
  });

  same(wordsAt(film, 0.5), ['start', 'end']);
});

test('ruler: one with numbers and one without have their line over the same places', () => {
  let numbered;
  let plain;
  const film = build(() => {
    numbered = ruler({ from: 0, to: 20, unit: 'seconds' });
    plain = ruler({ from: 0, to: 20, unit: 'seconds', ticks: false });
    show(col(numbered, plain));
    say`one`;
  });

  near(xOnRuler(film, numbered, 0, 0.3), xOnRuler(film, plain, 0, 0.3));
  near(xOnRuler(film, numbered, 20, 0.3), xOnRuler(film, plain, 20, 0.3));
  ok(placeAt(film, plain, 0.3).h < placeAt(film, numbered, 0.3).h, 'the one without is not lower');
});

test('ruler: a part stands on its place and rides a value', () => {
  let scale;
  let car;
  let seconds;
  const film = build(() => {
    scale = ruler({ from: 0, to: 36 });
    seconds = number(0);
    car = icon('car');
    scale.put(car, () => seconds.now.value ** 2);
    show(col(seconds, scale));
    say`one ${() => seconds.to(6)}two three four five six seven eight`;
  });

  const carAt = (t) => middleX(placeAt(film, car, t));
  near(carAt(0.1), xOnRuler(film, scale, 0, 0.1), 1);
  near(carAt(film.duration), xOnRuler(film, scale, 36, film.duration), 1);
  for (const t of momentsBetween(0, film.duration, 0.1)) {
    const metres = Math.min(36, propAt(film, seconds, 'value', t) ** 2);
    near(carAt(t), xOnRuler(film, scale, metres, t), 1.5, `at ${t}:`);
  }
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('ruler: a list that grows while it rides stays over its place', () => {
  let items;
  const film = build(() => {
    const scale = ruler({ from: 0, to: 10 });
    const level = value(2);
    items = list(['one'], { across: true });
    show(scale);
    scale.put(items, () => level.now);
    say`one ${() => items.push('two')}two three ${() => items.push('three')}four five.`;
  });

  const middleAt = (t) => {
    const { x, w, k } = film.at(t, () => film.extent(items));
    return x + (w * k) / 2;
  };
  for (const t of [0.2, film.cues[0].t + 0.4, film.duration])
    near(middleAt(t), middleAt(0.2), 1, `at ${t}`);
});

test('ruler: a second put drives the part there, and nothing else moves', () => {
  let scale;
  let here;
  let other;
  const film = build(() => {
    scale = ruler({ from: 0, to: 10 });
    here = scale.put(text('here'), 2);
    other = scale.put(box('b'), 8);
    show(scale);
    say`one ${() => scale.put(here, 5)}two three four five`;
  });

  const [before, after] = [0.1, film.duration].map((t) => placeAt(film, here, t));
  near(middleX(before), xOnRuler(film, scale, 2, 0.1), 1);
  near(middleX(after), xOnRuler(film, scale, 5, film.duration), 1);
  near(placeAt(film, other, 0.1).x, placeAt(film, other, film.duration).x);
  near(before.y, after.y);
  same(problemsOf(film), []);
});

test('ruler: a part that is put on it later comes from where it was', () => {
  const JUMP_PX = 45;
  let scale;
  let part;
  const film = build(() => {
    scale = ruler({ from: 0, to: 10 });
    part = box('x');
    show(col(part, scale));
    say`one ${() => scale.put(part, 5)}two three four five six`;
  });

  const goal = placeAt(film, part, film.duration);
  near(middleX(goal), xOnRuler(film, scale, 5, film.duration), 1.5);
  near(goal.here, 1);
  ok(bottom(goal) <= bottom(placeAt(film, scale, film.duration)), 'it is not on the line');

  let before = placeAt(film, part, 0.2);
  for (const t of momentsBetween(0.2, film.duration)) {
    const now = placeAt(film, part, t);
    ok(Math.hypot(now.x - before.x, now.y - before.y) < JUMP_PX, `jumps at ${t}`);
    before = now;
  }
  same(problemsOf(film), []);
});

/** A ruler from 9 to 12 with an alarm at 10:10: `now` goes to 10:30, then half an hour fills the window. */
function morningWithAlarm() {
  let scale;
  let alarm;
  const film = build(() => {
    scale = ruler({ from: '09:00', to: '12:00', now: '09:00' });
    alarm = scale.event('10:10', 'alarm');
    show(scale);
    say`one ${() => scale.to('10:30')}two three four five six`;
    say`one ${() => scale.set({ from: '10:00', to: '10:30' })}two three four`;
  });
  return { film, scale, alarm, zooms: film.cues[1].t };
}

test('ruler: now moves while the words are said', () => {
  const { film, scale, zooms } = morningWithAlarm();

  near(propAt(film, scale, 'now', 0.1), clock(9));
  near(propAt(film, scale, 'now', zooms - 0.05), clock(10, 30));
});

test('ruler: another window keeps things over their places, and has new numbers', () => {
  const SLACK_PX = 6;
  const { film, scale, alarm, zooms } = morningWithAlarm();

  for (const t of [0.1, zooms + 0.4, film.duration]) {
    const x = xOnRuler(film, scale, clock(10, 10), t);
    const words = placeAt(film, alarm, t);
    ok(x > words.x - SLACK_PX && x < right(words) + SLACK_PX, `not over its place at ${t}`);
  }
  const numbers = wordsAt(film, film.duration);
  ok(numbers.includes('10:05') && !numbers.includes('9:30'), `no new numbers: ${numbers}`);
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('ruler: places that are not on it are told', () => {
  const film = build(() => {
    const scale = ruler({ from: 0, to: 10 });
    show(scale);
    const mistakes = () => {
      scale.event(12, 'late');
      scale.event('soon', 'x');
      scale.span(5, 3, 'back');
      scale.at('nothing');
    };
    say`one ${mistakes}two three`;
  });

  const told = toldBy(film);
  const said = [
    /12 is not on ruler/,
    /'soon' is not a place/,
    /a span from 5 to 3/,
    /no piece 'nothing'/,
  ];
  ok(
    said.every((words, i) => words.test(told[i])),
    JSON.stringify(told),
  );
});
