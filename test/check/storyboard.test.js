// The storyboard, which tells in words what each sentence changes, and the moments of the contact sheet.
import { test } from 'node:test';
import { box, col, custom, link, number, pause, row, say, sequence, show, value } from 'onword';
import { story } from '../../src/check/index.js';
import { moments, sheetFrames } from '../../src/check/moments.js';
import { reportStory } from '../../src/cli/report.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem } from '../support/build.js';
import { expectText } from '../support/problems.js';

const NINE_WORDS = 'one two three four five six seven eight nine.'; // 3.6 s

/** What the storyboard tells of each sentence. */
const toldOf = (body) => story(build(body)).map((sentence) => sentence.told);

test('storyboard: a message and a change of its receiver, in the order in which they are written', () => {
  const messageFirst = toldOf(() => {
    const shop = box('shop');
    const bank = box('bank');
    const line = link(shop, bank);
    show(row(shop, bank), line);
    say`Now ${() => {
      line.send('paid?');
      bank.as('good');
    }}it is asked here, ${() => shop.set({ sub: 'x' })}and there it is.`;
  });
  const changeFirst = toldOf(() => {
    const shop = box('shop');
    const bank = box('bank');
    const line = link(shop, bank);
    show(row(shop, bank), line);
    say`Now ${() => {
      bank.as('good');
      line.send('paid?');
    }}it is asked here, and there it is.`;
  });

  same(
    messageFirst,
    ['"paid?" goes from "shop" to "bank"; "bank" turns good; then "shop" has sub "x"'],
    'the message lands before its receiver changes:',
  );
  same(
    changeFirst,
    ['"bank" turns good; then "paid?" goes from "shop" to "bank"'],
    'an effect before its cause can be seen:',
  );
});

test('storyboard: equal changes one after the other are told as one, different ones in the order of time', () => {
  const equal = toldOf(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    show(row(a, b, c));
    say`One ${() => a.as('good')}two three ${() => b.as('good')}four five ${() => c.as('good')}six.`;
  });
  const different = toldOf(() => {
    const a = box('a');
    const b = box('b');
    show(row(a, b));
    say`One ${() => a.as('good')}two three ${() => b.as('bad')}four five ${() => a.as(null)}six.`;
  });

  same(equal, ['"a", "b", "c" turn good one by one']);
  same(different, ['"a" turns good; then "b" turns bad; then "a" is neutral again']);
});

test('storyboard: of a new picture what it no longer has, the frame and not what stood in it', () => {
  const told = toldOf(() => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((name) => box(name));
    show(row(a, col(b, c, { label: 'pod' })));
    say`One two ${() => show(row(a, d))}three four five.`;
  });

  same(told, ['new picture: "a", "d" (gone: "pod")']);
});

test('storyboard: whole sentences, what a custom is told, a message in a sequence, and the rule in the words of the problem', () => {
  const film = build(() => {
    const drawing = custom({
      w: 300,
      h: 300,
      state: { turn: 0 },
      draw(pen) {
        pen.rect(0, 0, 300, 300, { fill: 'blue' });
      },
    });
    const shop = box('shop');
    const bank = box('bank');
    const talk = sequence([shop, bank]);
    show(drawing);
    say`Now ${() => drawing.to({ turn: 3 })}this sentence has a good many words, so that it needs more than one line on the storyboard.`;
    say`${() => show(talk)}Then the ${() => talk.message(shop, bank, 'paid?')}shop asks whether it was paid.`;
    say`one two three four five six seven eight nine, and ${NINE_WORDS} ${NINE_WORDS}`;
  });
  everyProblem(film);
  const sentences = story(film);
  const still = sentences.still.map((stretch) => ({
    ...stretch,
    n: stretch.rows.map((sentence) => sentence.n),
  }));
  const lines = [];
  reportStory({ story: sentences, still, share: 0.5 }, (line) => lines.push(line));
  const printed = lines.join('\n');

  expectText(printed, /custom turn 0 → 3/);
  ok(!/\.\.\./.test(printed), `a sentence is cut short: ${printed}`);
  expectText(printed, /more than one line on the storyboard\./);
  expectText(printed, /\[still for [\d.]+ s of speech, since \d, 8 is the most\]/);
  expectText(printed.replace(/\s+/g, ' '), /"bank" \(gone: custom\); then "paid\?" goes/);
});

test('sheet: a frame in the middle of a long change and of a long still stretch', () => {
  const film = build(() => {
    const level = value(0);
    show(number(level));
    say`${() => level.run(10)}One two three four five six seven eight nine ten. ${NINE_WORDS}`;
  });
  const found = moments(film);

  ok(
    found.some(({ during, t }) => during && t > 1.5 && t < 3.5),
    `none in the change: ${JSON.stringify(found)}`,
  );
  ok(
    found.some(({ still }) => still?.length > 3),
    `none in the still stretch: ${JSON.stringify(found)}`,
  );
});

test('sheet: no two frames alike, two messages sent together are one, a long run has three', () => {
  const film = build(() => {
    const [one, two, six, ten] = ['one', 'two', 'six', 'ten'].map((name) => box(name));
    const upper = link(one, two);
    const lower = link(six, ten);
    const level = value(0);
    show(row(col(one, six), col(two, ten), number(level)));
    say`One ${() => {
      upper.send('x');
      lower.send('y');
    }}two three four five. ${() => level.run(50)}${NINE_WORDS}`;
  });
  const RUN_BEGINS_S = 2.5;
  const frames = sheetFrames(film);
  const pictures = frames.map(({ t }) => JSON.stringify(film.frame(t)));
  const during = frames.filter((frame) => frame.during);

  ok(
    pictures.every((picture, i) => picture !== pictures[i - 1]),
    'two alike',
  );
  same(during.filter(({ t }) => t < RUN_BEGINS_S).length, 1, 'sent together:');
  same(during.filter(({ t }) => t > RUN_BEGINS_S).length, 3, 'the run:');
  ok(frames.at(-1).end, 'the last frame is not the end of the film');
});

test('sheet: while something goes on by itself each sentence has a frame, and a long rest has one', () => {
  const film = build(() => {
    const gone = value(0);
    show(number(gone));
    say`One ${() => gone.flow(1)}two three four five six.`;
    say`One two three four five six.`;
    say`One two three four five six.`;
    pause(5);
    say`One two ${() => gone.flow(0)}three.`;
    say`One two three four five six.`;
  });
  const notes = sheetFrames(film).map(({ note }) => note);

  same(
    notes.filter(Boolean),
    ['the end of sentence 2', 'the end of sentence 3', 'nobody speaks'],
    'when it stands still again, equal pictures are one:',
  );
});

test('sheet: every change of the picture has a frame half way, the first picture none', () => {
  const film = build(() => {
    const a = box('a');
    show(a);
    say`One two three. ${() => show(row(box('b'), a))}Four five six. ${() => show(box('c'))}Seven eight nine.`;
  });
  const turning = sheetFrames(film).filter((frame) => frame.turns);
  same(turning.length, 2);
  const { t, d } = film.pictures[1];
  near(turning[0].t, t + d / 2, 0.01);
});

test('contact sheet: a message that does not arrive is shown while it falls', () => {
  const framesOf = (options) => {
    const film = build(() => {
      const [a, b] = [box('a'), box('b')];
      const asks = link(a, b);
      show(row(a, b), asks);
      say`One ${() => asks.send('x', options)}two three four five six seven.`;
    });
    const { t, d } = film.events.find((event) => event.kind === 'journey');
    return sheetFrames(film).filter((frame) => frame.during && frame.t > t + d);
  };
  same(
    [{}, { refused: true }, { lost: true }].map((options) => framesOf(options).length),
    [0, 1, 1],
  );
});
