// A drawing that follows a value() starts again: the value fades with the rest, and never goes back in the open.
import { test } from 'node:test';
import { custom, say, show, value } from 'onword';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { momentsBetween, sameBackwards } from '../support/probe.js';
import { toldBy } from '../support/told.js';

/** A bar that is as long as the time that has gone, and a word for the case. */
const lease = (now, how = {}) =>
  custom({
    w: 1400,
    h: 300,
    name: 'the lease',
    state: { now, dies: 0 },
    draw(pen, s) {
      pen.line(0, 280, 1400, 280, { stroke: 'line' });
      pen.rect(0, 100, 10 + 100 * s.now, 90, { fill: 'blue' });
      pen.text(s.dies > 0.5 ? 'dies' : 'lives', 1200, 40, { size: 72 });
    },
    ...how,
  });

/** The time runs to 8, and then `again` starts the case again. */
function filmOf(again, make = lease) {
  let pic;
  let now;
  const film = build(() => {
    now = value(0);
    pic = make(now);
    show(pic);
    say`one two three four ${() => now.run(8, { d: 1 })}five six seven eight nine ten.`;
    say`one two three four ${() => again(pic, now)}five six seven eight nine ten.`;
    say`And it goes on for a while longer now.`;
  });
  return { film, pic, now, jump: pic.jumps[0] };
}

/** How long the bar is at t, and how much is seen of it. */
const barAt = (film, t) => {
  const bar = inspect(film.frame(t)).find(
    ({ kind, fill, y0 }) => kind === 'rect' && fill === 'blue' && y0 !== undefined,
  );
  return bar && { w: bar.x1 - bar.x0, alpha: bar.alpha ?? 1 };
};
const sayings = {
  'named in the jump': (pic) => pic.jump({ now: 1, dies: 1 }),
  'set behind it': (pic, now) => {
    pic.jump({ dies: 1 });
    now.set(1);
  },
  'set before it': (pic, now) => {
    now.set(1);
    pic.jump({ dies: 1 });
  },
};

for (const [name, again] of Object.entries(sayings))
  test(`custom jump: a value, ${name}, is never seen on its way back`, () => {
    const { film, now, jump } = filmOf(again);
    same(toldBy(film), []);
    const { t, d } = jump;
    const [long, short] = [barAt(film, t - 0.02), barAt(film, t + d + 0.02)];
    ok(long.w > short.w * 3, `${long.w} and ${short.w}`);
    for (const at of momentsBetween(t, t + d, 1 / 60)) {
      const bar = barAt(film, at);
      if (!bar || bar.alpha < 0.02) continue;
      const isBefore = at < t + d / 2;
      near(bar.w, (isBefore ? long : short).w, 1, `${(at - t).toFixed(2)} s after the jump began`);
    }
    ok(barAt(film, t + d * 0.25).alpha < 0.9, 'the old one fades');
    ok(barAt(film, t + d * 0.75).alpha < 0.98, 'and the new one comes');
    same(now.now, 1);
    sameBackwards(film);
  });

test('custom jump: a value goes on from the new case, when that is there', () => {
  const { film, now, jump } = filmOf((pic, v) => {
    pic.jump({ now: 0, dies: 1 });
    v.run(3, { d: 1 });
  });
  const { t, d } = jump;
  const { track } = now;
  near(track.at(t + d), 0);
  near(track.at(t + d + 1), 3);
  ok(barAt(film, film.duration - 0.1).w > 250);
});

test('custom jump: a drawing that reads the value in a function or while it draws fades as well', () => {
  const make = (now) =>
    lease(now, {
      state: { now: () => 2 * now.now, dies: 0 },
      draw(pen, s) {
        pen.rect(0, 100, 10 + 50 * s.now, 90, { fill: 'blue' });
        pen.text(`${Math.round(now.now)} min`, 1200, 40, { size: 72 });
      },
    });
  const { film, jump } = filmOf((pic, now) => {
    pic.jump({ dies: 1 });
    now.set(1);
  }, make);
  const { t, d } = jump;
  for (const at of momentsBetween(t, t + d, 1 / 60)) {
    const word = inspect(film.frame(at)).find(({ text }) => text?.endsWith(' min'));
    if (word && (word.alpha ?? 1) > 0.02) same(word.text, at < t + d / 2 ? '8 min' : '1 min');
  }
});

test('custom jump: a value that is set without a jump is there at once, as before', () => {
  const now = value(0);
  const film = build(() => {
    show(lease(now));
    say`one two three four ${() => now.set(6)}five six seven eight.`;
  });
  const { t } = film.cues[0];
  ok(barAt(film, t + 0.02).w > 600);
});

test('custom jump: off the stage a value that is named is set, and still followed', () => {
  const now = value(0);
  const film = build(() => {
    const pic = lease(now);
    pic.jump({ now: 4, dies: 1 });
    show(pic);
    say`one two three four ${() => now.to(8)}five six seven eight.`;
  });
  same(toldBy(film), []);
  ok(barAt(film, film.duration - 0.1).w > barAt(film, 0.5).w * 1.8);
});
