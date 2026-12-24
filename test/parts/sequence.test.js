// sequence: lanes, messages, answers, and messages that are lost.
import { test } from 'node:test';
import { box, col, icon, link, row, say, sequence, show, text } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectInsideFrames } from '../support/movement.js';
import {
  bottom,
  cueAt,
  journeyOf,
  middleX,
  momentsBetween,
  pictureSetsOut,
  placeAt,
  propAt,
  textsAt,
} from '../support/probe.js';
import { seenAt, sentenceAt, textNamed } from '../support/screen.js';
import { toldBy } from '../support/told.js';

/** A film that begins with a map of three people and the link between them; `body` is given all of these. */
const filmOfThree = (body) => {
  let parts;
  const film = build(() => {
    const [ann, bob, cat] = ['ann', 'bob', 'cat'].map((name) => box(name, { icon: 'person' }));
    parts = { ann, bob, cat, map: row(ann, bob, cat), wire: link(ann, bob, cat) };
    show(parts.map, parts.wire);
    body(parts);
  });
  return { film, ...parts };
};

/** A film in which one machine sends one message to another. */
const filmOfTwo = () => {
  let pod;
  let dns;
  let calls;
  let message;
  const film = build(() => {
    pod = box('pod');
    dns = box('dns');
    calls = sequence([pod, dns]);
    show(calls);
    say`One ${() => {
      message = calls.message(pod, dns, 'web.blog');
    }}two three four five six seven.`;
  });
  return { film, pod, dns, calls, message };
};

test('sequence: the machines themselves rise into the heads, stay solid on the way, their link hides and comes back with the map', () => {
  const { film, ann, bob, cat, wire } = filmOfThree((people) => {
    const calls = sequence([people.ann, people.bob, people.cat]);
    say`Now ${() => show(calls)}they rise up. ${() => show(people.map)}And they are back where they were, all of them.`;
  });

  const start = pictureSetsOut(film, 0, 'they');
  for (const person of [ann, bob, cat]) {
    for (const t of momentsBetween(start, start + 1, 0.05))
      near(placeAt(film, person, t).here, 1, 0.001, 'presence');
    const [onMap, inHead] = [start, start + 1].map((t) => placeAt(film, person, t));
    ok(inHead.y < onMap.y - 100, 'it does not rise');
    near(placeAt(film, person, film.duration).x, onMap.x, 0.5);
  }
  near(placeAt(film, ann, start + 1).y, placeAt(film, cat, start + 1).y);
  near(placeAt(film, wire, start + 1).here, 0);
  near(placeAt(film, wire, cueAt(film, 0, 'And') + 2).here, 1);
});

test('sequence: messages wait for the lanes and for each other, keep their place, the newest is bright', () => {
  let hello;
  let hi;
  let yes;
  const { film } = filmOfThree(({ ann, bob, cat }) => {
    const calls = sequence([ann, bob, cat]);
    say`Now ${() => {
      show(calls);
      hello = calls.message(ann, bob, 'hello');
    }}they talk to each other a while. ${() => {
      hi = calls.message(bob, cat, 'hi');
      yes = calls.reply('yes');
    }}And on and on it goes, ${() => calls.message(ann, cat, 'you')}without an end.`;
  });

  const [helloStart] = journeyOf(hello);
  const [hiStart, hiArrival] = journeyOf(hi);
  const [yesStart] = journeyOf(yes);
  ok(helloStart > cueAt(film, 0, 'they') + 0.9, 'it does not wait for the lanes');
  near(yesStart, hiArrival + 0.4, 0.05);

  const heightAt = (message, t) => placeAt(film, message, t).y;
  near(heightAt(hello, film.duration), heightAt(hello, helloStart + 1));
  const [first, second, third] = [hello, hi, yes].map((each) => heightAt(each, film.duration));
  ok(second > first + 70 && third > second + 70, 'they do not run down');

  const quietAt = (t, words) => textNamed(film, t, words).quiet;
  near(quietAt(yesStart + 0.1, 'hi'), 0);
  ok(
    quietAt(hiStart + 0.6, 'hello') > 0.35 &&
      quietAt(film.duration, 'hi') > 0.35 &&
      quietAt(film.duration, 'yes') > 0.35,
    'old ones are loud',
  );
  near(quietAt(film.duration, 'you'), 0);
  same(propAt(film, yes, 'back', 5), true);
});

test('sequence: a word never lies on a lane; a dot where a message passes one; a lost one ends between two', () => {
  const { film, bob } = filmOfThree(({ ann, bob, cat }) => {
    const calls = sequence([ann, bob, cat]);
    show(calls);
    say`Now ${() => calls.message(ann, cat, 'a rather long message')}one passes by. ${() => calls.message(cat, ann, 'page', { lost: true })}Another is lost on its way to the other end.`;
  });

  const lane = middleX(placeAt(film, bob, film.duration));
  const shapes = seenAt(film, film.duration);
  const dots = shapes.filter(
    (shape) => shape.kind === 'circle' && Math.abs((shape.x0 + shape.x1) / 2 - lane) < 1,
  );
  ok(dots.length >= 2, 'no dot');
  for (const words of ['a rather long message', 'page']) {
    const { x0, x1 } = textNamed(film, film.duration, words);
    ok(x1 < lane - 10 || x0 > lane + 10, `"${words}" lies on the lane`);
  }
  const longLines = shapes.filter((shape) => shape.kind === 'path' && shape.x1 - shape.x0 > 200);
  same(longLines.length, 2, 'lines of messages:');
});

test('sequence: a second one over the same machines keeps lanes and heads where they are, and solid', () => {
  const { film, ann, bob } = filmOfThree(({ ann, bob, cat }) => {
    const first = sequence([ann, bob, cat]);
    const second = sequence([ann, bob, cat]);
    show(first);
    say`Now ${() => {
      for (let i = 0; i < 6; i++) first.message(ann, bob, `m${i}`);
    }}they talk and talk and talk, on and on and on and on. ${() => {
      show(second);
      second.message(ann, bob, 'new');
    }}Then it starts afresh with nothing said.`;
  });

  const change = cueAt(film, 0, 'Then');
  for (const t of momentsBetween(change - 0.1, change + 1.6, 0.1)) {
    near(placeAt(film, ann, t).y, placeAt(film, ann, 0.1).y);
    near(placeAt(film, bob, t).x, placeAt(film, bob, 0.1).x);
    near(placeAt(film, ann.lane, t).here, 1, 0.001, 'the lane:');
  }
  ok(!sentenceAt(film, change + 1).includes('m1'), 'the old messages stay');
});

test('sequence: a part travels as the message and opens from there', () => {
  let card;
  let message;
  const { film } = filmOfThree(({ ann, bob }) => {
    const calls = sequence([ann, bob]);
    card = col(text('name'), text('key'), { label: 'card' });
    say`Now ${() => {
      show(calls);
      message = calls.message(bob, ann, card);
    }}they send a card over. ${() => show(row(card, ann))}Here it is, large.`;
  });
  same(toldBy(film), []);
  ok(message === card, 'the message is not the card');

  const opens = cueAt(film, 0, 'Here');
  const small = placeAt(film, card, film.pictures.at(-1).t - 0.05);
  const large = placeAt(film, card, opens + 1.2);
  ok(small.w < 260 && large.w > 1.5 * small.w, `${small.w} to ${large.w}`);
  for (const t of momentsBetween(opens, opens + 1.05, 0.1))
    near(placeAt(film, card, t).here, 1, 0.01, 'the card:');
});

test('sequence: words are heads; a message to nobody, to itself, or in an unknown option is told', () => {
  const film = build(() => {
    const calls = sequence(['x', 'y']);
    say`Then ${() => {
      show(calls);
      calls.message('x', 'y', 'hello');
      calls.message('x', 'z', 'no');
      calls.message('x', 'x', 'no');
      calls.message('x', 'y', 'no', { colour: 'red' });
    }}words.`;
  });
  same(film.problems.length, 3, JSON.stringify(toldBy(film)));
});

test('sequence: ten messages fit the frame, and what is said before it is shown is there', () => {
  const { film, ann } = filmOfThree(({ ann, bob, cat }) => {
    const calls = sequence([ann, bob, cat]);
    for (let i = 0; i < 10; i++) calls.message(ann, bob, `m${i}`);
    say`Now ${() => show(calls)}look at all of them.`;
  });
  same(problemsOf(film), []);
  const messages = textsAt(film, film.duration).filter((item) => /^m\d$/.test(item.text));
  same(messages.length, 10);
  ok(placeAt(film, ann, film.duration).y > 24, 'it leaves the frame');
});

test('sequence: more messages than fit are told with a way out, and the film is still built', () => {
  const { film } = filmOfThree(({ ann, bob, cat }) => {
    const calls = sequence([ann, bob, cat]);
    show(calls);
    for (let i = 0; i < 11; i++) calls.message(ann, bob, `m${i}`);
    say`Look at all of them here.`;
  });
  const [{ what, fix }] = film.problems;
  ok(
    what.includes('taller than the frame') && fix.includes('a second sequence'),
    JSON.stringify([what, fix]),
  );
  ok(sentenceAt(film, 1).includes('m10'), 'nothing is drawn');
});

test('sequence: answers find their way back through several machines; a lost message gets none', () => {
  let answers;
  filmOfThree(({ ann, bob, cat }) => {
    const calls = sequence([ann, bob, cat]);
    show(calls);
    say`Now ${() => {
      calls.message(ann, bob, 'one');
      calls.message(bob, cat, 'two');
      calls.message(ann, cat, 'gone', { lost: true });
      answers = ['to two', 'to one', 'again'].map((words) => calls.reply(words));
    }}they talk.`;
  });
  same(
    answers.map((answer) => answer.ends.map((end) => end.text).join()),
    ['cat,bob', 'bob,ann', 'ann,bob'],
  );
});

test('sequence: two lanes use the width', () => {
  const { film, pod, dns } = filmOfTwo();
  const [left, right] = [pod, dns].map((machine) => middleX(placeAt(film, machine, 1)));
  ok(right - left > 1000, `they stand ${right - left} px apart`);
});

test('sequence: the lanes end under the last row', () => {
  const { film, calls, message } = filmOfTwo();
  const lane = calls.kids.find((kid) => kid.def.name === 'lifeline');
  const [end, lastRow] = [lane, message].map((part) => bottom(placeAt(film, part, film.duration)));
  ok(end < 1000 && end > lastRow, `they end at ${end}, the last row at ${lastRow}`);
});

test('sequence: the words of a message stand still while its line is drawn', () => {
  const { film, message } = filmOfTwo();
  const [start, arrival] = journeyOf(message);
  for (const t of momentsBetween(start + 0.05, arrival, 1 / 30))
    near(placeAt(film, message, t).x, placeAt(film, message, arrival).x, 0.5, 'its words move:');
});

test('sequence: what a low head holds over it stands below the upper edge', () => {
  let key;
  let talk;
  const film = build(() => {
    const [low, high] = [box('low'), box('high', { sub: 'second line' })];
    key = icon('key');
    low.hold(key, { side: 'top' });
    talk = sequence([low, high]);
    show(talk);
    say`One two three four.`;
  });
  ok(placeAt(film, key, 1).y >= placeAt(film, talk, 1).y, 'the key stands above the sequence');
});

test('sequence: two in a column stand closer in their rows before they leave the picture', () => {
  const film = build(() => {
    show(col(sequence([box('a'), box('b')]), sequence([box('c'), box('d')])));
    say`One two three four five six seven eight.`;
  });

  expectInsideFrames(film);
  same(problemsOf(film), []);
});
