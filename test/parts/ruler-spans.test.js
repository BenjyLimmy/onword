// The part `ruler`: spans and events, their words and the rows in which they stand.
import { test } from 'node:test';
import { box, col, link, ruler, say, show, value } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { pairsOf } from '../support/pairs.js';
import { placeAt, propAt, right, sameBackwards, textsAt } from '../support/probe.js';
import { xOnRuler } from '../support/ruler.js';

test('ruler: spans that share time stand in rows', () => {
  let scale;
  let spans;
  const film = build(() => {
    scale = ruler({ from: 0, to: 10 });
    spans = [scale.span(0, 5, 'long'), scale.span(3, 8, 'other'), scale.span(8, 10, 'third')];
    show(scale);
    say`one two`;
  });

  const [long, other, third] = spans.map((span) => placeAt(film, span, 0.5));
  ok(Math.abs(long.y - other.y) > 50, 'they stand in one row');
  near(long.y, third.y);
  near(long.x, xOnRuler(film, scale, 0, 0.5), 1);
  near(right(other), xOnRuler(film, scale, 8, 0.5), 1);
  same(problemsOf(film), []);
});

test('ruler: spans that touch share a row though their words are wider than they are, and no words meet', () => {
  const BETWEEN_WORDS_PX = 4;
  let spans;
  const film = build(() => {
    const scale = ruler({ from: 0, to: 14 });
    const lower = ruler({ from: 0, to: 14 });
    show(col(scale, lower));
    const addSpans = () => {
      spans = [
        scale.span(0, 2, 'two minutes'),
        scale.span(2, 4, 'two minutes'),
        scale.span(4, 5.5, 'one minute'),
      ];
      lower.span(0, 8, 'eight');
    };
    say`one ${addSpans}two three four.`;
  });

  same(problemsOf(film), []);
  const rows = spans.map((span) => Math.round(placeAt(film, span, film.duration).y));
  same(new Set(rows).size, 1, 'one row');
  const words = textsAt(film, film.duration)
    .filter((item) => /minute/.test(item.text))
    .sort((a, b) => a.x0 - b.x0);
  same(words.length, 3);
  const [first, second, third] = words;
  ok(second.x0 > first.x1 + BETWEEN_WORDS_PX, 'words meet');
  ok(third.x0 > second.x1 + BETWEEN_WORDS_PX, 'words meet');
});

test('ruler: the words of a span may count its length, and keep their row while they do', () => {
  let span;
  const film = build(() => {
    const now = value(0);
    const scale = ruler({ from: 0, to: 30, unit: 's', now });
    show(scale);
    const addSpan = () => {
      span = scale.span(now, 30, (n) => `${n} s left`);
    };
    say`One ${addSpan}two three four.`;
    say`Then ${() => now.to(12)}twelve seconds pass here and it stops.`;
    say`And ${() => span.to('nothing')}no number. ${() => span.to((n) => `${n} s to go`)}Again there.`;
  });

  const wordsOfSpan = (t) =>
    textsAt(film, t)
      .filter((item) => /left|nothing|go/.test(item.text) && item.alpha > 0.9)
      .map((item) => item.text);
  const [, passes, nothing, again] = film.cues;
  same(wordsOfSpan(passes.from - 0.1), ['30 s left']);
  same(wordsOfSpan(nothing.from - 0.1), ['18 s left']);
  same(wordsOfSpan(again.from - 0.05), ['nothing']);
  same(wordsOfSpan(film.duration - 0.05), ['18 s to go']);
  same(problemsOf(film), []);

  const rows = [passes.from - 0.1, nothing.from - 0.1, film.duration - 0.05].map((t) =>
    Math.round(placeAt(film, span, t).y),
  );
  same(new Set(rows).size, 1, `its rows ${rows}`);
});

/** Four spans, each twice as long as the one before, and an event at their end: all move with one value. */
function movingSpans() {
  let scale;
  let spans;
  let event;
  const film = build(() => {
    const before = [0, 1, 3, 7, 15];
    const after = [0, 0.6, 2.4, 5, 11];
    const share = value(0);
    const place = (i) => () => before[i] + share.now * (after[i] - before[i]);
    scale = ruler({ from: 0, to: 20, unit: 's' });
    spans = [1, 2, 4, 8].map((seconds, i) => scale.span(place(i), place(i + 1), `${seconds}`));
    event = scale.event(place(4), 'the last');
    show(scale);
    say`one ${() => share.run(1)}two three four five.`;
  });
  return { film, scale, spans, event };
}

test('ruler: spans that move along with a function share a row while they never meet', () => {
  const { film, spans } = movingSpans();

  same(problemsOf(film), []);
  const rows = spans.map((span) => placeAt(film, span, 0.2).y);
  for (const y of rows) near(y, rows[0]);
});

test('ruler: an event moves along with a function', () => {
  const { film, event } = movingSpans();

  const [before, after] = [0.1, film.duration].map((t) => placeAt(film, event, t).x);
  for (const x of [before, after]) ok(Number.isFinite(x) && x > 0, 'the event stands nowhere');
  ok(after < before - 100, 'it does not move');
});

test('ruler: the unit stays inside, also where the last number stands at the end of the line', () => {
  const { film, scale } = movingSpans();

  const unit = textsAt(film, 0.2).find((item) => item.text.trim() === 's');
  ok(unit.x1 <= right(placeAt(film, scale, 0.2)) + 1, 'the unit stands beyond the ruler');
});

test('ruler: the words of events never lie on each other, however close they are', () => {
  const ROW_PX = 40;
  const SLACK_PX = 6;
  const FRAME_W = 1920;
  let scale;
  let events;
  const film = build(() => {
    scale = ruler({ from: 0, to: 100 });
    events = [
      scale.event(40, 'the first'),
      scale.event(42, 'a second one'),
      scale.event(45, 'then a third'),
      scale.event(47, 'four'),
      scale.event(90, 'much later'),
      scale.event(99, 'at the very end'),
      scale.event(1, 'at the start of it all'),
    ];
    show(scale);
    say`one two three`;
  });

  const placed = events.map((event) => ({ event, place: placeAt(film, event, 1) }));
  for (const [a, b] of pairsOf(placed))
    ok(
      right(a.place) < b.place.x ||
        right(b.place) < a.place.x ||
        Math.abs(a.place.y - b.place.y) > ROW_PX,
      `${a.event.text} lies on ${b.event.text}`,
    );
  for (const { event, place } of placed) {
    const x = xOnRuler(film, scale, propAt(film, event, 'place', 1), 1);
    ok(
      x > place.x - SLACK_PX && x < right(place) + SLACK_PX,
      `${event.text} is not over its place`,
    );
    ok(place.x > 0 && right(place) < FRAME_W, `${event.text} is not in the frame`);
  }
  same(problemsOf(film), []);
});

test('ruler: an event that comes later moves nothing', () => {
  let scale;
  let first;
  let later;
  const film = build(() => {
    scale = ruler({ from: 0, to: 100 });
    first = scale.event(40, 'one thing');
    show(scale);
    const addLater = () => {
      later = scale.event(42, 'another thing');
    };
    say`one ${addLater}two three four ${() => scale.span(40, 60, 'both')}five six`;
  });

  same(placeAt(film, first, 0.1), placeAt(film, first, film.duration));
  same(placeAt(film, scale, 0.1), placeAt(film, scale, film.duration));
  near(placeAt(film, later, 0.2).here, 0);
  near(placeAt(film, later, film.duration).here, 1);
  same(problemsOf(film), []);
  sameBackwards(film);
});

test('ruler: an event can be changed before it is shown, marked, and reached by a link', () => {
  let event;
  let line;
  const film = build(() => {
    const scale = ruler({ from: 0, to: 10 });
    event = scale.event(5, 'middle');
    event.as('bad');
    scale.at('middle').set({ place: 6 });
    const other = box('o');
    line = link(other, event);
    say`one ${() => show(col(other, scale), line)}two ${() => scale.at('middle').mark()}three four five`;
  });

  near(propAt(film, event, 'place', film.duration), 6);
  same(problemsOf(film), []);
  near(placeAt(film, line, film.duration).here, 1);
});

test('ruler: the words of a span that runs past the window keep clear of the events in it', () => {
  const BESIDE_THE_STEM_PX = 4;
  let day;
  const film = build(() => {
    day = ruler({ from: '10:00', to: '12:00', ticks: 6 });
    show(day);
    day.span('10:10', '11:20', 'one page in ten fails', { as: 'bad' });
    day.event('10:10', 'first alarm', { as: 'bad' });
    day.event('10:20', 'second alarm', { as: 'bad' });
    say`now ${() => day.set({ from: '10:00', to: '10:30' })}closer to the first half an hour of it.`;
  });

  same(problemsOf(film), []);
  const { x0, x1 } = textsAt(film, film.duration).find(
    (item) => item.text === 'one page in ten fails',
  );
  const secondAlarm = 10 * 60 + 20;
  const stem = xOnRuler(film, day, secondAlarm, film.duration);
  ok(
    x1 < stem - BESIDE_THE_STEM_PX || x0 > stem + BESIDE_THE_STEM_PX,
    `${x0.toFixed()} to ${x1.toFixed()}, the stem at ${stem.toFixed()}`,
  );
});
