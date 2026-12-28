// A movement of a value is heard with the sound that it is given.
import { test } from 'node:test';
import { box, custom, film as filmOf, link, number, row, say, show, value } from 'onword';
import { SOUNDS } from '../../src/part/index.js';
import { schedule, tooMany } from '../../src/sound/index.js';
import { ok, same } from '../support/assert.js';
import { build, evenWords } from '../support/build.js';

const round = (x) => Math.round(x * 100) / 100;

/** A film with a number that `at` moves at its words, and what is heard in it: [the sound, seconds after the word][]. */
function heardIn(at, first = 0) {
  const film = build(() => {
    const much = value(first);
    show(row(box('a'), number(much, { digits: 2 })));
    at(much);
  });
  const [{ t: begin }] = film.cues;
  const heard = film.sounds.filter(({ t }) => t >= begin);
  return { film, heard: heard.map(({ kind, t }) => [kind, round(t - begin)]) };
}

/** The same with one movement, in a sentence that is long enough for it. */
const heardOf = (move, first) =>
  heardIn((much) => {
    say`One ${() => move(much)}two three four five six seven eight nine ten.`;
  }, first);

test('heard: a value that moves is silent until it is given a sound, and then it has the times of a drawing', () => {
  same(heardOf((much) => much.to(5, { d: 1 })).heard, []);
  same(heardOf((much) => much.to(5, { d: 1, sound: 'arrive' })).heard, [['arrive', 1]]);
  same(heardOf((much) => much.run(5, { d: 1, sound: 'send' })).heard, [['send', 0]]);
  same(heardOf((much) => much.run(5, { d: 0.5, sound: 'write' })).heard, [
    ['write', 0],
    ['write', 0.2],
    ['write', 0.4],
  ]);
  const { film, heard } = heardOf((much) => much.run(5, { sound: 'ok' }));
  const spoken = film.lines[0].words.at(-1).end - film.cues[0].t;
  same(heard, [['ok', round(spoken)]], 'at the end of the sentence:');
});

test('heard: a sound changes no second and no picture', () => {
  const [silent, loud] = [undefined, { tick: [1, 2, 3] }].map(
    (sound) => heardOf((much) => much.run(4, { d: 3, sound })).film,
  );
  same([silent.sounds.length, loud.sounds.length], [0, 3]);
  same(loud.lines, silent.lines);
  same(loud.duration, silent.duration);
  for (let t = 0; t < loud.duration; t += 0.5) same(loud.frame(t), silent.frame(t));
});

test('heard: on the way each sound is there when the value is where it is given', () => {
  const crashes = { no: [10, 30], ok: 60 };
  same(heardOf((much) => much.run(60, { d: 3, sound: crashes })).heard, [
    ['no', 0.5],
    ['no', 1.5],
    ['ok', 3],
  ]);
  same(heardOf((much) => much.run(0, { d: 3, sound: { tick: [60, 40, 0] } }), 60).heard, [
    ['tick', 0],
    ['tick', 1],
    ['tick', 3],
  ]);
  const { film, heard } = heardOf((much) => much.to(8, { d: 2, sound: { tick: [1, 4] } }));
  same(heard[1], ['tick', 1], 'half of a soft way in half of its time:');
  ok(heard[0][1] > 0.5 && heard[0][1] < 0.6, `an eighth of a soft way after ${heard[0][1]} s`);
  same(film.problems, []);
});

test('heard: what goes on by itself is heard at the word at which it lands, and on its way there', () => {
  const landing = (sound) =>
    heardIn((much) => {
      say`One ${() => much.flow(1)}two three four five ${() => much.run(20, { lands: true, sound })}six seven.`;
    });
  const { film, heard } = landing('arrive');
  const [begins, lands] = film.cues.map((cue) => cue.t);
  same(heard, [['arrive', round(lands - begins)]]);
  const [[, half], [, whole]] = landing({ tick: [10, 20] }).heard;
  same(whole, round(lands - begins));
  ok(half > whole / 2 && half < whole, `it is half way after ${half} of ${whole} s`);
});

test('heard: a movement that another one takes over is not heard where it never comes', () => {
  const { film, heard } = heardIn((much) => {
    say`One ${() => much.run(100, { d: 5, sound: { tick: [10, 90] } })}two three four five ${() => much.to(0, { d: 1, sound: 'leave' })}six seven eight nine ten.`;
  });
  const [begins, taken] = film.cues.map((cue) => cue.t);
  same(heard, [
    ['tick', 0.5],
    ['leave', round(taken - begins)],
  ]);
});

/** What goes on is heard at the seconds after the first word at which it is at a value, whatever its rate. */
const flowing = (first, then) =>
  heardIn((much) => {
    say`One ${() => first(much)}two three four five ${() => then?.(much)}six seven eight nine ten.`;
  });
/** The seconds between the two words of such a film. */
const between = ({ cues: [first, then] }) => then.t - first.t;

test('heard: what goes on is heard at the values that it is given, through the rests to the end of the film', () => {
  const { film, heard } = heardIn((much) => {
    say`One ${() => much.flow(10, { d: 0, sound: { no: [10, 30], ok: 60 } })}two three.`;
    say`Four five six seven eight nine ten eleven twelve.`;
  });
  same(film.problems, []);
  same(heard, [
    ['no', 1],
    ['no', 3],
    ['ok', 6],
  ]);
});

test('heard: a new rate keeps the sounds that are still to come, at their new seconds, and a new sound replaces them', () => {
  const start = (much) => much.flow(10, { d: 0, sound: { no: [10, 30] } });
  const slower = flowing(start, (much) => much.flow(5, { d: 0 }));
  const there = 10 * between(slower.film);
  same(slower.film.problems, []);
  same(slower.heard, [
    ['no', 1],
    ['no', round(between(slower.film) + (30 - there) / 5)],
  ]);
  const held = flowing(start, (much) => much.flow(0, { d: 1 }));
  same(held.heard, [['no', 1]]);
  const other = flowing(start, (much) => much.flow(10, { d: 0, sound: { ok: 25 } }));
  same(other.film.problems, [], 'it comes past 30, only without a sound:');
  same(other.heard, [
    ['no', 1],
    ['ok', 2.5],
  ]);
});

test('heard: while it comes to rest it still comes past a value', () => {
  const { film, heard } = flowing(
    (much) => much.flow(10, { d: 0, sound: { tick: 18 } }),
    (much) => much.flow(0, { d: 1 }),
  );
  ok(10 * between(film) < 18, 'it is past the value before it slows down');
  same([heard.length, film.problems], [1, []]);
  ok(
    heard[0][1] > between(film) && heard[0][1] < between(film) + 1,
    `heard after ${heard[0][1]} s`,
  );
});

test('heard: what another movement ends waits for a later flow, each value once', () => {
  const { film, heard } = flowing(
    (much) => much.flow(10, { d: 0, sound: { tick: [5, 40] } }),
    (much) => {
      much.set(0);
      much.flow(20, { d: 0 });
    },
  );
  same(film.problems, []);
  same(heard, [
    ['tick', 0.5],
    ['tick', round(between(film) + 2)],
  ]);
});

test('heard: a value that no flow ever comes to is told once, with how far it went, also when its sound was replaced', () => {
  const start = (much) => much.flow(10, { d: 0, sound: { tick: [5, 900] } });
  const ends = [
    (much) => much.to(0),
    (much) => much.run(40),
    (much) => much.run(20, { lands: true }),
    (much) => much.flow(5),
    (much) => much.flow(5, { sound: { ok: 21 } }),
  ];
  for (const end of ends) {
    const { film, heard } = flowing(start, end);
    const [{ what, line }, ...others] = film.problems;
    ok(/^a sound at 900 is not heard: what goes on here is between 0 and \d/.test(what), what);
    ok(line > 0 && !others.length, others);
    same(heard[0][0], 'tick');
  }
  const { film } = heardIn((much) => {
    say`One ${() => start(much)}two.`;
  });
  same(film.problems.length, 1, 'at the end of the film:');
});

test('heard: what lands is heard where it lands, and goes on without a second sound', () => {
  const { film, heard } = flowing(
    (much) => much.flow(1, { sound: { tick: 20 } }),
    (much) => {
      much.run(20, { lands: true });
      much.flow(3);
    },
  );
  same([heard, film.problems], [[['tick', round(between(film))]], []]);
});

test('heard: a flow takes no name alone, as it has no end, and says how to write it', () => {
  const { film } = flowing((much) => much.flow(5, { sound: 'arrive' }));
  const [{ what, fix }, ...others] = film.problems;
  same(what, ".flow(5, { sound: 'arrive' }): what goes on has no end at which it could be heard");
  same(fix, 'write the values at which it is heard: .flow(5, { sound: { arrive: [10, 30] } })');
  same([others, film.sounds], [[], []]);
  const [unknown] = flowing((much) => much.flow(5, { sound: 'bang' })).film.problems;
  same(unknown.what, "there is no sound 'bang'");
});

test('heard: before the first line a value is only set, without a sound', () => {
  const { film } = heardIn((much) => {
    much.run(5, { sound: { tick: [1, 2] } });
    much.flow(1, { sound: { tick: [6, 900] } });
    say`One ${() => much.to(6)}two three.`;
  });
  same([film.sounds, film.problems], [[], []]);
});

test('heard: a sound that there is not is told with the list, and a place that the value does not pass with its way', () => {
  const told = (sound) => heardOf((much) => much.run(60, { d: 3, sound })).film.problems;
  for (const sound of ['bang', { bang: [10] }]) {
    const [{ what, fix }, ...others] = told(sound);
    same([what, others], ["there is no sound 'bang'", []]);
    for (const name of SOUNDS) ok(fix.includes(name), `${name} is not named: ${fix}`);
  }
  const [{ what }, ...others] = told({ tick: [10, 70] });
  same([what, others], ['a sound at 70 is not heard: this movement goes from 0 to 60', []]);
});

test('heard: a film with many pictures keeps the sounds that its author gave, and its pictures come silently', () => {
  const heardOf = (count) => {
    const film = build(() => {
      const much = value(0);
      show(row(box('a'), number(much, { digits: 2 })));
      for (let i = 1; i <= count; i++) {
        say`One ${() => much.to(i, { d: 0.5, sound: 'ok' })}two three four five.`;
        show(box(`b${i}`, { sub: much }));
      }
      say`One two three.`;
    });
    const heard = schedule(film.sounds, film.duration);
    return ['ok', 'arrive'].map((kind) => heard.filter((sound) => sound.kind === kind).length);
  };
  same(heardOf(5), [5, 5]);
  same(heardOf(6), [6, 0]);
});

test("heard: with sounds: 'named' only what has a sound in its cue is, and what fails", () => {
  const told = (options) => {
    const made = filmOf('t', options, () => {
      const [web, db] = [box('web'), box('db')];
      const way = link(web, db);
      const dot = custom({
        w: 80,
        h: 80,
        state: { x: 0 },
        draw: (pen, s) => pen.circle(40 + s.x, 40, 10, { fill: 'ink' }),
      });
      show(row(web, db, dot), way);
      say`One ${() => way.send('a')}two three four five.`;
      say`Then ${() => web.set({ state: 'ok' })}one two three four.`;
      say`Then ${() => dot.to({ x: 20 }, { sound: 'count' })}one two three four.`;
      say`Then ${() => db.set({ state: 'no' })}one two three four.`;
    }).build(evenWords);
    return { kinds: made.sounds.map(({ kind }) => kind), problems: made.problems, made };
  };
  const [all, named] = [told({}), told({ sounds: 'named' })];
  same(named.kinds, ['count', 'no']);
  ok(all.kinds.includes('send') && all.kinds.includes('ok'), all.kinds.join());
  same(all.made.duration, named.made.duration);
  same(
    told({ sounds: 'none' }).problems.map(({ what }) => what),
    ["sounds is 'none'"],
  );
});

test('heard: more than five a minute are too many, and so are two of different words within a second', () => {
  const at = (...times) => times.map(([t, cue]) => ({ kind: 'tick', t, cue }));
  const spread = at([1, 1], [12, 2], [24, 3], [36, 4], [48, 5], [59, 6]);
  same(tooMany(spread, 60), { aMinute: 6, close: [], twice: [] });
  same(tooMany(spread.slice(1), 60), { aMinute: null, close: [], twice: [] });
  same(tooMany(at([1, 1], [2, 2]), 10).aMinute, null, 'a short film:');
  same(tooMany(at([1, 1], [1.4, 1], [2.1, 2], [4, undefined], [4.5, undefined]), 60).close, [
    [1.4, 2.1],
    [4, 4.5],
  ]);
});

test('heard: one event with the same sound twice is told with both lines, and a series or a list is not', () => {
  const twiceIn = (move) => {
    const film = build(() => {
      const [phone, server] = [box('phone'), box('server')];
      const pic = custom({
        w: 80,
        h: 80,
        state: { x: 0 },
        draw: (pen, s) => pen.circle(40 + s.x, 40, 10, { fill: 'ink' }),
      });
      const much = value(0);
      show(row(phone, server, pic, number(much)));
      say`One ${() => move({ phone, pic, much })}two three four five six seven eight nine ten.`;
    });
    const { twice, close } = tooMany(schedule(film.sounds, film.duration), film.duration);
    same(close, []);
    return twice.map((pair) => pair.map(({ kind, line }) => [kind, line]));
  };
  const [[[kind, first], [again, second]], ...more] = twiceIn(({ phone, pic }) => {
    phone.set({ state: 'no' });
    pic.to({ x: 20 }, { d: 0.5, sound: 'no' });
  });
  same([kind, again, second - first, more], ['no', 'no', 1, []]);
  same(
    twiceIn(({ pic }) => pic.to({ x: 10 }, { x: 20 }, { d: 1.6, sound: 'no' })).length,
    1,
    'after each of two steps:',
  );
  const meant = {
    'one step': ({ pic }) => pic.to({ x: 10 }, { d: 0.8, sound: 'no' }),
    'two steps with the sound at the end': ({ pic }) =>
      pic.to({ x: 10 }, { x: 20 }, { d: 1.6 }).to({}, { d: 1.6, sound: 'no' }),
    'a series': ({ pic }) => pic.to({ x: 10 }, { x: 20 }, { x: 30 }, { d: 2.4, sound: 'no' }),
    'a list of values': ({ much }) => much.run(60, { d: 2, sound: { no: [10, 30] } }),
    'two that are far from each other': ({ pic }) =>
      pic.to({ x: 10 }, { x: 20 }, { d: 3, sound: 'no' }),
    'two different ones': ({ phone, pic }) => {
      phone.set({ state: 'no' });
      pic.to({ x: 20 }, { d: 0.5, sound: 'arrive' });
    },
  };
  for (const [name, move] of Object.entries(meant)) same(twiceIn(move), [], name);
});
