// A drawing that starts again: .jump() of a custom().
import { test } from 'node:test';
import { box, custom, say, show } from 'onword';
import { keptByJumps } from '../../src/check/kept.js';
import { inspect } from '../../src/draw/index.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem } from '../support/build.js';
import { propAt } from '../support/probe.js';
import { expectAmong } from '../support/problems.js';

const WAY_PX = 1000;

/** A road on which a parcel goes from the left to the right, under a line that never changes. */
const road = (more = {}) =>
  custom({
    w: 1400,
    h: 400,
    name: 'the road',
    state: { sent: 0, crash: 0 },
    places: { parcel: (s) => [100 + s.sent * WAY_PX, 200], end: [1300, 200] },
    draw(pen, s) {
      pen.line(100, 200, 1300, 200, { stroke: 'line' });
      pen.text('storage', 1200, 80, { size: 52 });
      pen.group({ x: 100 + s.sent * WAY_PX, y: 200 }, () => {
        pen.rect(-50, -50, 100, 100, { fill: 'blue' });
        pen.text('42', 0, 0, { size: 52 });
      });
      if (s.crash > 0) pen.text('broken', 600, 320, { size: 52, alpha: s.crash });
    },
    ...more,
  });

/** A film in which the parcel is half way, and then `next` happens at once. */
function jumping(next) {
  let pic;
  const film = build(() => {
    pic = road();
    show(pic);
    say`It goes ${() => pic.to({ sent: 0.5, crash: 1 }, { d: 1 })}half of the way and there it stops for a while.`;
    say`Now the same ${() => next(pic)}again, and this time it comes to the other end of it.`;
  });
  return { film, pic, jump: pic.jumps[0] };
}

const wordAt = (film, t, text) => inspect(film.frame(t)).find((item) => item.text === text);

test('custom: a jump fades what differs away and in again, and nothing is seen between the two places', () => {
  const { film, jump } = jumping((pic) => pic.jump({ sent: 0, crash: 0 }));
  const { t, d } = jump;
  const before = wordAt(film, t - 0.05, '42');
  const after = wordAt(film, t + d + 0.05, '42');
  ok(before.x0 - after.x0 > 300, `it was at ${before.x0} and is at ${after.x0}`);
  const alphas = [];
  for (let u = 0; u <= 1; u += 0.05) {
    const now = wordAt(film, t + u * d, '42');
    if (!now) continue;
    const isAtOne = Math.min(Math.abs(now.x0 - before.x0), Math.abs(now.x0 - after.x0)) < 1;
    ok(isAtOne, `after ${u} of the time it is at ${now.x0}`);
    alphas.push(now.alpha);
  }
  ok(Math.min(...alphas) < 0.3 && alphas.some((a) => a > 0.3 && a < 0.9), alphas.join(' '));
  same(wordAt(film, t + d / 2, '42'), undefined);
  same(wordAt(film, t + d + 0.05, 'broken'), undefined);
});

test('custom: what is the same on both sides of a jump stays as it is', () => {
  const { film, jump } = jumping((pic) => pic.jump({ sent: 0, crash: 0 }));
  for (let u = 0; u <= 1; u += 0.1) {
    near(wordAt(film, jump.t + u * jump.d, 'storage').alpha, 1);
  }
});

test('custom: words on a shape that fades in a jump fade with it, although they are the same', () => {
  const draw = (pen, s) => {
    pen.rect(400, 100, 500, 200, { fill: s.crash ? 'red.soft' : 'surface', alpha: 1 });
    pen.text('save the row', 650, 200, { size: 52 });
    pen.text('the API', 200, 200, { size: 52 });
  };
  let pic;
  const film = build(() => {
    pic = road({ draw });
    show(pic);
    say`It stops ${() => pic.to({ crash: 1 }, { d: 1 })}here and there it stays for a while.`;
    say`Now the same ${() => pic.jump({ crash: 0 })}again, and this time nothing stops on the way.`;
  });
  const { t, d } = pic.jumps[0];
  for (const u of [0.45, 0.55]) {
    same(wordAt(film, t + u * d, 'save the row')?.alpha ?? 0, 0);
    near(wordAt(film, t + u * d, 'the API').alpha, 1);
  }
  near(wordAt(film, t + d + 0.05, 'save the row').alpha, 1);
});

test('custom: a .to() behind a jump begins when all is there, and a jump may have seconds of its own', () => {
  const { film, pic, jump } = jumping((road) =>
    road.jump({ sent: 0, crash: 0 }, { d: 0.6 }).to({ sent: 1 }, { d: 1 }),
  );
  near(jump.d, 0.6);
  near(propAt(film, pic, 'sent', jump.t + 0.6), 0);
  ok(propAt(film, pic, 'sent', jump.t + 1.1) > 0.3);
  near(propAt(film, pic, 'sent', jump.t + 1.65), 1);
});

test('custom: a jump is no movement that is too fast', () => {
  const problems = (next) => everyProblem(jumping(next).film).filter((what) => /px/.test(what));
  same(
    problems((pic) => pic.jump({ sent: 0, crash: 0 }, { d: 0.5 })),
    [],
  );
});

test('custom: before a drawing is shown a jump only sets it', () => {
  let pic;
  const film = build(() => {
    pic = road().jump({ sent: 1 });
    show(pic);
    say`It is at the end already.`;
  });
  near(propAt(film, pic, 'sent', 1), 1);
  same(pic.jumps, undefined);
});

test('custom: a real part at a place that a jump moves is told of, one at a place that stays is not', () => {
  const problemsAt = (place) =>
    everyProblem(
      build(() => {
        const pic = road();
        pic.at(place).put(box('a'));
        show(pic);
        say`It goes ${() => pic.to({ sent: 1 }, { d: 1 })}all of the way and there it stops.`;
        say`Now the same ${() => pic.jump({ sent: 0 })}again, from where it began.`;
      }),
    );
  expectAmong(
    problemsAt('parcel'),
    /stands at 'parcel' of custom "the road" would be somewhere else/,
  );
  ok(!problemsAt('end').some((what) => /somewhere else/.test(what)));
});

test('custom: a jump keeps what it does not name, or goes from the start; check tells what was kept until one says so', () => {
  const after = (next) => {
    const { film, pic } = jumping(next);
    const state = ['sent', 'crash'].map((name) => propAt(film, pic, name, film.duration));
    return { state, told: keptByJumps(film).map(({ text }) => text) };
  };
  const kept = after((pic) => pic.jump({ sent: 0 }));
  same(kept.state, [0, 1]);
  same(kept.told.length, 1);
  ok(/keeps crash: 1 \(at first 0\)/.test(kept.told[0]), kept.told[0]);
  same(
    after((pic) => pic.jump({ sent: 0 }, { from: 'here' })),
    { state: [0, 1], told: [] },
  );
  same(
    after((pic) => pic.jump({ sent: 1 }, { from: 'start' })),
    { state: [1, 0], told: [] },
  );
  same(
    after((pic) => pic.jump({}, { from: 'start', d: 0.5 })),
    { state: [0, 0], told: [] },
  );
});
