// Several messages over one link, and only then what the function makes of them.
import { test } from 'node:test';
import { box, col, link, list, row, say, show } from 'onword';
import { near, ok, same } from '../../support/assert.js';
import { build, everyProblem } from '../../support/build.js';
import { journeyOf, placeAt, propAt, textsAt } from '../../support/probe.js';

const WORDS = ['red', 'blue', 'gold'];

/** A film in which all the words are sent, and then `bring` makes something of them in `box`. */
function filmOf(makeBox, bring, lines = 1) {
  const made = {};
  made.film = build(() => {
    made.from = box('client');
    made.box = makeBox();
    const lanes = Array.from({ length: lines }, () => link(made.from, made.box));
    show(row(made.from, made.box), lanes);
    say`One two ${() => {
      made.sent = WORDS.map((word, i) => lanes[i % lines].send(word));
      made.kids = WORDS.map((word) => bring(made.box, word));
    }}three four five six seven eight nine ten eleven twelve thirteen fourteen.`;
  });
  return made;
}

const BOXES = {
  list: [() => list([], { capacity: 4 }), (list, word) => list.push(word)],
  'places in a list': [
    () => list([], { capacity: 4 }),
    (list, word) => list.put(word, { at: WORDS.indexOf(word) + 1 }),
  ],
  'a column of boxes': [
    () => col({ label: 'pods' }),
    (pods, word) => {
      const pod = box(word);
      pods.add(pod);
      return pod;
    },
  ],
};

test('several: each message over one link becomes its own thing as soon as it is there', () => {
  for (const [name, [makeBox, bring]] of Object.entries(BOXES)) {
    const { film, sent, kids } = filmOf(makeBox, bring);
    const wrong = everyProblem(film).filter((what) =>
      /not in the picture|one after the other|parts move/.test(what),
    );
    same(wrong, [], name);
    sent.forEach((message, i) => {
      const [, lands] = journeyOf(message);
      near(message.handed, lands, 0.02, `${name}: ${WORDS[i]} is not taken over`);
      const isThere = (t) => placeAt(film, kids[i], t).here;
      same(isThere(lands), 0, `${name}: ${WORDS[i]} is there before its message`);
      ok(isThere(lands + 1.2) > 0.9, `${name}: ${WORDS[i]} waits for the others`);
      const flights = film.flights.filter(({ from }) => from === message);
      same(
        flights.map(({ to }) => kids.indexOf(to)),
        [i],
        name,
      );
    });
  }
});

test('several: what is brought without having been sent comes at the end, and so does what follows it', () => {
  const { film, sent, box } = filmOf(BOXES.list[0], (list, word) =>
    list.push(word === 'red' ? 'black' : word),
  );
  const [, last] = journeyOf(sent.at(-1));
  ok(!textsAt(film, last).some((said) => said.text === 'black' || said === 'black'));
  same(
    box.kids.map(({ text }) => text),
    ['black', 'blue', 'gold'],
  );
  const isEarly = ({ from, t }) => from === sent[1] && t < last - 0.05;
  ok(!film.flights.some(isEarly), 'it comes before the one that was written before it');
});

test('several: a change of the same thing in between is not overtaken', () => {
  const { film, sent, box } = filmOf(
    () => list(['old'], { capacity: 4 }),
    (list, word) => {
      if (word === 'red') list.shift();
      return list.push(word);
    },
  );
  same(
    box.kids.map(({ text }) => text),
    WORDS,
  );
  const [, last] = journeyOf(sent.at(-1));
  const [old] = box.ever;
  ok(placeAt(film, old, last - 0.1).here > 0.9, 'what was taken out first is gone too early');
});

/** Two are ended by a message each, sent in one function; so many boxes stand before the second one. */
function filmOfTwoKills(between) {
  const made = {};
  made.film = build(() => {
    const from = box('kubelet');
    made.goals = [box('web-1', { as: 'good' }), box('web-2', { as: 'good' })];
    const lines = made.goals.map((goal) => link(from, goal));
    const [near, far] = made.goals;
    show(row(near, from, ...Array.from({ length: between }, (_, i) => box(`${i}`)), far), lines);
    say`One two ${() => {
      made.sent = lines.map((line) => line.send('kill', { as: 'bad' }));
      for (const goal of made.goals) goal.set({ state: 'ghost' });
    }}three four five six seven eight nine ten eleven.`;
  });
  made.lands = made.sent.map((message) => journeyOf(message)[1]);
  return made;
}

test('several: of messages on their way together each strikes, and when it arrives', () => {
  for (const between of [0, 3]) {
    const { film, sent, goals, lands } = filmOfTwoKills(between);
    same(Math.abs(lands[0] - lands[1]) > 0.1, between > 0, 'when they arrive');
    sent.forEach((message, i) => {
      same(message.meets.how, 'strikes');
      const looks = [-0.03, 0.03, 0.45].map((u) => propAt(film, goals[i], 'as', lands[i] + u));
      same(looks, ['green', 'red', 'red']);
      same(propAt(film, goals[i], 'state', lands[i] + 0.9), 'ghost');
    });
  }
});
