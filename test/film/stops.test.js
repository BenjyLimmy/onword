// Where a film stops on purpose: the card of a part, and time to think.
import { test } from 'node:test';
import { add, ask, box, custom, link, part, pause, row, say, show, text, think } from 'onword';
import { coveredSigns } from '../../src/check/covered-sign.js';
import { examine } from '../../src/check/index.js';
import { unseenFindings } from '../../src/check/notes.js';
import { lineOf } from '../../src/problems.js';
import { near, ok, same } from '../support/assert.js';
import { build, everyProblem, problemsOf } from '../support/build.js';
import { wordsAt } from '../support/probe.js';
import { expectAmong, expectText } from '../support/problems.js';
import { seenAt } from '../support/screen.js';

const remarksOn = (film) => examine(film).findings.map(({ kind }) => kind);

/** A film of three parts, which shows the same two boxes in each of them. */
const inParts = () =>
  build(() => {
    const pair = row(box('sender'), box('store'));
    part('What do we need?', { found: 'two of them' });
    show(pair);
    say`The sender gives it to the store and goes on.`;
    part('What does it cost?', { found: 'a look now and then' });
    show(pair);
    say`The store has to be looked at now and then.`;
    part('Where else?');
    show(pair);
    say`The sender can be anything that has to go on.`;
  });

test('part: its card lists all parts of the film, and what those before it found', () => {
  const film = inParts();
  const at = (i) => wordsAt(film, film.chapters[i].until - 0.05);
  const titles = ['What do we need?', 'What does it cost?', 'Where else?'];
  for (const i of [0, 1, 2])
    same(
      titles.filter((title) => !at(i).includes(title)),
      [],
      `card ${i + 1}`,
    );
  same(
    ['two of them', 'a look now and then'].map((found) => at(0).includes(found)),
    [false, false],
  );
  same(
    ['two of them', 'a look now and then'].map((found) => at(1).includes(found)),
    [true, false],
  );
  same(
    ['two of them', 'a look now and then'].map((found) => at(2).includes(found)),
    [true, true],
  );
});

test('part: nobody speaks while the card stands, and it is long enough to read', () => {
  const film = inParts();
  for (const { t, until } of film.chapters) {
    ok(until - t >= 1.2, `the card stands for ${until - t} s`);
    ok(!film.lines.some((line) => line.start < until && line.end > t), 'somebody speaks');
  }
});

test('part: a new picture before and after it, and the same things back, are no remark', () => {
  const film = inParts();
  same(problemsOf(film), []);
  same(
    remarksOn(film).filter((kind) => ['pictures', 'back', 'silence', 'early'].includes(kind)),
    [],
  );
});

test('part: a number of its own is not told twice', () => {
  const film = build(() => {
    part('1. What do we need?');
    show(box('store'));
    say`One two three.`;
  });
  same(film.chapters[0].title, 'What do we need?');
});

test('part: inside a sentence or without a title it is a problem', () => {
  const show3 = () => show(box('store'));
  const inside = build(() => {
    show3();
    say`One two ${() => part('What now?')}three.`;
  });
  expectAmong(problemsOf(inside), /part\(\) is inside a sentence/);
  const bare = build(() => {
    part();
    show3();
    say`One two three.`;
  });
  expectAmong(problemsOf(bare), /part\(\) has no title/);
});

test('part: what the last part found is told and refuses nothing, for the others may come yet', () => {
  const made = (...options) =>
    build(() => {
      for (const more of options) {
        part('What now?', { found: 'nothing', ...more });
        show(box('store'));
        say`One two three.`;
      }
    });
  const told = (...options) =>
    unseenFindings(made(...options)).map(({ text }) => text.match(/part \d found, '\w+'/)?.[0]);
  same(problemsOf(made({})), []);
  same(told({}), ["part 1 found, 'nothing'"]);
  same(told({}, { found: undefined }), []);
  same(told({}, { list: false, found: undefined }), []);
  same(told({}, { list: false }), ["part 2 found, 'nothing'"]);
});

test('part: with list: false the card first shows what the part before found, under the title of that part, and then its own title', () => {
  const inTwo = (options) =>
    build(() => {
      part('What do we need?', { ...options, found: 'two of them, and a day' });
      show(box('store'));
      say`The sender gives it to the store and goes on.`;
      part('What does it cost?', options);
      show(box('sender'));
      say`The store has to be looked at now and then.`;
    });
  const film = inTwo({ list: false });
  same(problemsOf(film), []);
  const { t, until } = film.chapters[1];
  const old = ['1', 'What do we need?', 'two of them, and a day'];
  same(wordsAt(film, t + 1).sort(), old);
  same(wordsAt(film, until - 0.05).sort(), ['2', 'What does it cost?']);
  const found = seenAt(film, t + 1).find(({ text }) => text === old[2]);
  ok(found.size >= 110, `${found.size} px`);
  near((found.x0 + found.x1) / 2, 960, 3);
  // never both at once, and the answer stands for as long as it takes to read
  const looks = Array.from({ length: 200 }, (_, i) => wordsAt(film, t + ((until - t) * i) / 200));
  same(
    looks.filter((words) => words.includes(old[2]) && words.includes('What does it cost?')),
    [],
  );
  const stood = (looks.filter((words) => words.includes(old[2])).length / 200) * (until - t);
  ok(stood > 2.5 && stood < 3.6, `${stood} s`);
  same(
    remarksOn(film).filter((kind) => ['pictures', 'back', 'silence', 'early'].includes(kind)),
    [],
  );
  const cardOf = ({ chapters: [, card] }) => card.until - card.t;
  ok(cardOf(film) < cardOf(inTwo({})) + 0.1, 'it is no longer than the card with the list');
  // without found it is as short as ever
  const bare = build(() => {
    part('What do we need?', { list: false });
    show(box('store'));
    say`The sender gives it to the store and goes on.`;
    part('What does it cost?', { list: false });
    show(box('sender'));
    say`The store has to be looked at now and then.`;
  });
  ok(bare.chapters[1].until - bare.chapters[1].t < until - t - 2);
  const long = build(() => {
    part('What do we need?', { list: false, found: 'one more of them '.repeat(9) });
    show(box('store'));
    say`One two three.`;
    part('What does it cost?', { list: false });
    show(box('sender'));
    say`One two three.`;
  });
  expectAmong(problemsOf(long), /what part 1 found is \d+ px too wide for the next card/);
});

test('part: with list: false its card has its number and title alone, and a film may have more than nine', () => {
  const inTwelve = (options) =>
    build(() => {
      for (let i = 1; i <= 12; i++) {
        part(`Question ${'abcdefghijkl'[i - 1]}`, options(i));
        show(box('store'));
        say`One two three.`;
      }
    });
  const film = inTwelve(() => ({ list: false }));
  same(problemsOf(film), []);
  same(film.chapters.length, 12);
  same(wordsAt(film, film.chapters[10].until - 0.05).sort(), ['11', 'Question k']);
  const listed = inTwelve((i) => ({ list: i > 1 ? false : undefined }));
  expectAmong(problemsOf(listed), /part 10 of the film, and the list on a card has room for 9/);
  const long = build(() => {
    part(`What ${'happens to all of the letters '.repeat(4)}now?`, { list: false });
    show(box('store'));
    say`One two three.`;
  });
  expectAmong(problemsOf(long), /the title of part 1 is \d+ px too wide for its card/);
});

test('part: words that have no room in their row are a problem', () => {
  const film = build(() => {
    part('What happens to all the letters that nobody has read?', {
      found: 'they stay where they are until somebody comes',
    });
    show(box('store'));
    say`One two three.`;
    part('And then?');
    show(box('post'));
    say`One two three.`;
  });
  expectAmong(problemsOf(film), /part 1 is \d+ px too wide for its row/);
});

/** A question and time to think, over this picture. */
const thinking = (picture, seconds = 8) =>
  build(() => {
    show(picture());
    say`One two three four five.`;
    ask`What happens now?`;
    think(seconds);
    say`Nothing at all.`;
  });

const restOf = (film) => film.rests.find((rest) => rest.isToThink);

/** What is drawn at this moment and not when nobody has begun to think. */
const signAt = (film, t) => seenAt(film, t).slice(seenAt(film, 2).length);

test('think: nobody speaks for so many seconds, and the picture stands', () => {
  const film = thinking(() => box('store'));
  const { from, until } = restOf(film);
  near(until - from, 8, 0.01);
  ok(!film.lines.some((line) => line.start < until - 0.01 && line.end > from + 0.01));
  same(problemsOf(film), []);
  same(remarksOn(film), []);
});

test('think: a sign is there from its beginning to its end, and changes as the time runs out', () => {
  const film = thinking(() => box('store'));
  const { from, until } = restOf(film);
  same(signAt(film, from - 0.1), []);
  same(signAt(film, until + 1), []);
  const early = signAt(film, from + 2);
  const late = signAt(film, until - 1);
  ok(early.length > 4, 'there is no sign');
  ok(JSON.stringify(early) !== JSON.stringify(late), 'the sign does not change');
});

test('think: the sign goes to a corner in which nothing lies', () => {
  const cornerOf = (film) => {
    const { from } = restOf(film);
    const [{ x0, y0 }] = signAt(film, from + 2);
    return [x0 > 960 ? 'right' : 'left', y0 > 540 ? 'bottom' : 'top'];
  };
  same(cornerOf(thinking(() => box('store'))), ['right', 'bottom']);
  const taken = () =>
    custom({
      w: 1920,
      h: 1080,
      name: 'the map',
      draw(pen) {
        pen.rect(0, 0, 1920, 1080, { fill: 'blue.soft' });
        pen.rect(1600, 800, 300, 250, { fill: 'green' });
      },
    });
  same(cornerOf(thinking(taken)), ['right', 'top']);
});

/** A film with these things in the way, each while the viewer thinks once. */
const thinkingBefore = (...draws) =>
  build(() => {
    for (const [i, draw] of draws.entries()) {
      show(custom({ w: 1920, h: 1080, name: `map ${i}`, draw }));
      say`One two three four five.`;
      think(6);
    }
    say`Nothing at all.`;
  });

const signCorners = (film) =>
  film.rests
    .filter((rest) => rest.isToThink)
    .map(({ from }) => {
      const sign = seenAt(film, from + 2).filter(({ kind }) => kind === 'circle');
      return [sign[0].x0 > 960 ? 'right' : 'left', sign[0].y0 > 540 ? 'bottom' : 'top'];
    });

const nothing = (pen) => pen.rect(300, 300, 200, 200, { fill: 'green' });
const atBottomRight = (pen) => pen.rect(1600, 800, 300, 250, { fill: 'green' });
const wordAt = (x, y) => (pen) => pen.text('forty', x, y, { size: 60 });

test('think: the sign stands in one corner for the whole film, the first that is free in every rest', () => {
  const film = thinkingBefore(nothing, atBottomRight, nothing);
  same(signCorners(film), Array(3).fill(['right', 'top']));
  same(coveredSigns(film), []);
});

test('think: where no corner is free in every rest it lies on things rather than on words, and a note tells where', () => {
  const words = [wordAt(1760, 110), wordAt(60, 110), wordAt(60, 970)];
  const film = thinkingBefore(...words, atBottomRight);
  same(signCorners(film), Array(4).fill(['right', 'bottom']));
  const [{ line, text }, ...more] = coveredSigns(film);
  same(more, []);
  same(line, lineOf(film.rests.at(-1).site));
  expectText(
    text,
    /^the sign of think\(\) lies on something at \d+\.\d s \(line \d+\)\. .*the bottom right:/,
  );
});

test('think: the note tells the word under the sign', () => {
  const words = [wordAt(1760, 970), wordAt(1760, 110), wordAt(60, 110), wordAt(60, 970)];
  const [{ text }] = coveredSigns(thinkingBefore(...words));
  expectText(text, /lies on "forty" at/);
});

test('think: it is no part of the time for which a picture stands still under the voice', () => {
  const film = build(() => {
    show(box('store'));
    say`One two three four five six seven eight nine ten.`;
    think(8);
    say`One two three four five six ${() => add(box('post'))}seven eight nine ten.`;
  });
  same(everyProblem(film), []);
});

test('think: too short, or inside a sentence, it is a problem', () => {
  expectAmong(problemsOf(thinking(() => box('store'), 2)), /think\(\) takes 3 s or more, not 2/);
  const inside = build(() => {
    show(box('store'));
    say`One two ${() => think(5)}three.`;
  });
  expectAmong(problemsOf(inside), /think\(\) is inside a sentence/);
});

/** A picture goes, something is asked, and it comes back after this. */
const recall = (stop) =>
  build(() => {
    const [a, b] = [box('sender'), box('store')];
    show(row(a, b), link(a, b));
    say`One two three four five six.`;
    show(text('Now say it'));
    say`One two three.`;
    stop();
    show(row(a, b));
    say`One two three four.`;
  });

test('think: what comes back after a rest of 3 s and more is no remark, after a shorter one it is', () => {
  const isBack = (stop) => remarksOn(recall(stop)).includes('back');
  same(
    isBack(() => {}),
    true,
  );
  same(
    isBack(() => pause(1)),
    true,
  );
  same(
    isBack(() => pause(3)),
    false,
  );
  same(
    isBack(() => think(5)),
    false,
  );
});

/** Something comes at a word after five seconds to think. */
const afterThinking = (comes) =>
  build(() => {
    const [a, b] = [box('sender'), box('store')];
    const way = link(a, b);
    show(row(a, b), way);
    say`One two three four five six.`;
    ask`What happens now?`;
    think(5);
    comes({ a, b, way });
  });

/** The first moment in or after the rest at which anything but the sign is drawn otherwise than at its beginning. */
function firstChange(film) {
  const { from } = restOf(film);
  const pictureAt = (t) => JSON.stringify(film.drawn(t).map(({ op }) => op));
  const before = pictureAt(from + 0.05);
  for (let t = from + 0.05; t < film.duration; t += 1 / 30) if (pictureAt(t) !== before) return t;
  return null;
}

test('think: the picture stands until the time is over, whatever comes with the first words after it', () => {
  const ways = {
    'a new picture': () => say`${() => show(box('answer'))}Nothing at all happens now.`,
    'a new picture at the third word': () => say`Nothing at ${() => show(box('answer'))}all now.`,
    'a new thing': () => say`${() => add(box('answer'))}Nothing at all happens now.`,
    'a letter that lands at its word': ({ way }) =>
      say`Now ${() => way.send('letter', { lands: true })}it is there at last.`,
    'a thing that needs room': () =>
      say`Now ${() => add(box('a long answer to this'))}it is there.`,
    'a picture between the lines': () => {
      show(box('answer'));
      say`Nothing at all.`;
    },
  };
  for (const [name, comes] of Object.entries(ways)) {
    const film = afterThinking(comes);
    const { until } = restOf(film);
    const t = firstChange(film);
    ok(t !== null, `${name}: nothing changes, so this shows nothing`);
    ok(t > until - 0.05, `${name}: comes ${(until - t).toFixed(2)} s before the time is over`);
    ok(t < until + 2, `${name}: comes ${(t - until).toFixed(2)} s after the time is over`);
    same(
      remarksOn(film).filter((kind) => ['silence', 'late'].includes(kind)),
      [],
      name,
    );
  }
});

test('part: { number: false } leaves out the number, in the list and alone', () => {
  const wordsOn = (options) => {
    const film = build(() => {
      const pair = row(box('sender'), box('store'));
      part('What do we need?', options);
      show(pair);
      say`The sender gives it to the store and goes on.`;
      part('What does it cost?', options);
      show(pair);
      say`The store has to be looked at now and then.`;
    });
    same(problemsOf(film), []);
    const t = film.chapters[1].until - 0.05;
    const title = seenAt(film, t).find(({ text }) => text === 'What does it cost?');
    const circles = seenAt(film, t).filter(({ kind }) => kind === 'circle');
    const digits = wordsAt(film, t).filter((word) => /^\d$/.test(word));
    return { digits, circles: circles.length, left: title.x0, right: title.x1 };
  };
  const list = wordsOn({});
  same([list.digits, list.circles], [['1', '2'], 2]);
  const bare = wordsOn({ number: false });
  same([bare.digits, bare.circles], [[], 0]);
  ok(bare.left < list.left - 60, 'the title begins where the number stood');
  same(wordsOn({ list: false }).digits, ['2']);
  const alone = wordsOn({ list: false, number: false });
  same([alone.digits, alone.circles], [[], 0]);
  near((alone.left + alone.right) / 2, 960, 3);
});
