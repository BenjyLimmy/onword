// What enters when: after what travels and after what leaves, and never into an empty frame.
import { test } from 'node:test';
import { add, box, col, remove, row, say, show, table, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { overlap, overlapPx, placeOf } from '../support/places.js';
import { momentsBetween, placeAt, textsAt } from '../support/probe.js';

const FRAME_S = 1 / 60;

/** Below this a thing is not yet, or no longer, taken for being there. */
const HARDLY_SEEN = 0.12;

const presenceAt = (film, thing, t) => placeAt(film, thing, t).here;

/** The moments from the first change on. */
const momentsAfterTheCue = (film, seconds) =>
  momentsBetween(film.cues[0].t, film.cues[0].t + seconds, 1 / 30);

test('layout: what comes to the place of another waits until that one has gone', () => {
  let leaves;
  let comes;
  const film = build(() => {
    leaves = box('leaves');
    comes = box('comes');
    show(row(leaves, box('stays')));
    say`one ${() => {
      remove(leaves);
      add(comes);
    }}two three four five six`;
  });

  for (const t of momentsAfterTheCue(film, 1.22)) {
    const [old, fresh] = [placeAt(film, leaves, t), placeAt(film, comes, t)];
    ok(
      overlap(old, fresh).across <= 1 || Math.min(old.here, fresh.here) < HARDLY_SEEN,
      `both there at ${t}: ${old.here.toFixed(2)} and ${fresh.here.toFixed(2)}`,
    );
  }
  near(presenceAt(film, comes, film.duration), 1);
});

test('show: what enters waits until something that travels has passed its place, also when that stands in a frame nobody sees', () => {
  let travels;
  let comes;
  const film = build(() => {
    travels = box('a wide card');
    comes = box('comes here');
    const cards = col(travels, box('below'));
    show(row(cards, box('gone')));
    say`one two three`;
    say`four ${() => show(row(comes, cards))}five six seven eight nine`;
  });

  for (const t of momentsAfterTheCue(film, 1.62)) {
    const [passing, fresh] = [placeAt(film, travels, t), placeAt(film, comes, t)];
    ok(
      overlapPx(passing, fresh) < 2 || fresh.here < HARDLY_SEEN,
      `on each other at ${t}: ${fresh.here.toFixed(2)}`,
    );
  }
  near(presenceAt(film, comes, film.duration), 1);
});

test('show: the old picture is gone before the new one comes, no text over text', () => {
  let oldWords;
  let newWords;
  const film = build(() => {
    oldWords = text('some words that stand here');
    newWords = text('other words in this place');
    show(col(oldWords, text('and below')));
    say`one two`;
    say`three ${() => show(col(newWords, text('and more below')))}four five six`;
  });

  for (const t of momentsAfterTheCue(film, 1.02)) {
    const seen = [presenceAt(film, oldWords, t), presenceAt(film, newWords, t)];
    ok(Math.min(...seen) < HARDLY_SEEN, `at ${t}: ${seen.map((here) => here.toFixed(2))}`);
  }
});

test('show: between two that share nothing the frame is hardly ever nearly empty, and no words are read through others', () => {
  const oldWords = ['one', 'two', 'three'];
  const film = build(() => {
    show(row(...oldWords.map((name) => box(name, { size: 'l' }))));
    const pods = table(
      ['pod', 'node', 'team', 'state', 'cluster'],
      ['web-1', 'web-2', 'api-1'].map((pod) => [pod, 'node-3', 'shop', 'critical', 'west']),
    );
    say`One two three four ${() => show(pods)}five six seven eight nine ten.`;
  });
  const inkOf = (texts) =>
    texts.reduce((sum, item) => sum + item.alpha * placeOf(item).w * placeOf(item).h, 0);
  const isOld = (item) => oldWords.includes(item.text);

  const { t: changes } = film.pictures.at(-1);
  const full = Math.min(inkOf(textsAt(film, changes - 0.05)), inkOf(textsAt(film, changes + 2)));
  let nearlyEmptyS = 0;
  for (const t of momentsBetween(changes, changes + 1.3, FRAME_S)) {
    const texts = textsAt(film, t);
    if (inkOf(texts) < 0.4 * full) nearlyEmptyS += FRAME_S;

    const readable = texts.filter((item) => item.alpha > 0.1);
    for (const old of readable.filter(isOld))
      for (const fresh of readable.filter((item) => !isOld(item)))
        ok(
          overlapPx(placeOf(old), placeOf(fresh)) < 4,
          `${old.text} is read through ${fresh.text}`,
        );
  }
  ok(nearlyEmptyS < 0.18, `nearly empty for ${nearlyEmptyS.toFixed(2)} s`);
});

test('show: between two rows of boxes that share nothing the frame is never empty', () => {
  const film = build(() => {
    show(row(box('one'), box('two'), box('three')));
    say`One two ${() => show(row(box('four'), box('five'), box('six')))}three four five six seven.`;
  });

  const { t: changes } = film.pictures[1];
  for (const t of momentsBetween(changes, changes + 1.5, 1 / 30)) {
    const wordsThere = textsAt(film, t).reduce((sum, item) => sum + item.alpha, 0);
    ok(wordsThere > 0.35, `empty after ${(t - changes).toFixed(2)} s`);
  }
});

test('add: a new thing does not come before the state that is its cause; without one it is there at its word', () => {
  const filmWith = (cause) => {
    let second;
    const film = build(() => {
      const job = box('job');
      second = box('second');
      const cards = row(job);
      show(cards);
      say`One two three four five ${() => {
        if (cause) job.as('bad');
        cards.add(second);
      }}six seven eight nine.`;
    });
    const word = film.cues[0].at;
    const comes = momentsBetween(word - 1, word + 2, 0.01).find(
      (t) => presenceAt(film, second, t) >= 0.05,
    );
    return { film, secondsLate: comes - word };
  };

  const withCause = filmWith(true);
  ok(
    withCause.secondsLate > 0.28 && withCause.secondsLate < 0.6,
    `with a state ${withCause.secondsLate} s after the word`,
  );
  same(problemsOf(withCause.film), []);

  const { secondsLate } = filmWith(false);
  ok(secondsLate < 0.1, `without one ${secondsLate} s after the word`);
});

test('add: what is made of a thing still on its way is not seen before that has arrived', () => {
  let made;
  const film = build(() => {
    const source = row(box('a'), box('b'), { label: 'object' });
    made = box('made');
    show(row(source, box('c'), box('d')));
    say`One two three ${() => show(source)}four ${() => add(made, { from: source })}five six seven eight nine ten.`;
  });
  const [sourceTravels, isMade] = film.cues;
  const { t: setsOut } = film.flights[0];

  ok(setsOut > isMade.at + 0.1, `it is made at once: ${setsOut - isMade.at} s after its word`);
  const tooEarly = momentsBetween(sourceTravels.at, setsOut, 0.02).filter(
    (t) => presenceAt(film, made, t) > 0.01,
  );
  same(tooEarly, []);
  ok(presenceAt(film, made, setsOut + 1) > 0.99, 'it does not come');
});
