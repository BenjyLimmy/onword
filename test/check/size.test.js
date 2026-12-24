// What check says about size: pictures that do not fit, and why, parts past the edge, words that are too small to read.
import { test } from 'node:test';
import { box, cells, code, col, custom, link, row, say, show, text } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAmong, expectNoProblem, expectProblem, expectText } from '../support/problems.js';

const tooLarge = (film) => film.problems.find(({ what }) => /than the frame/.test(what));

/** Four boxes side by side with three lines, one with a label and one with a message, and perhaps a text beside them. */
const chainWith = ({ label, message, beside }) =>
  build(() => {
    const [laptop, cloudflare, connector, program] = [
      'laptop',
      'Cloudflare',
      'connector',
      'program',
    ].map((name) => box(name, { icon: 'server' }));
    const tunnel = link(laptop, cloudflare, { label });
    const request = link(cloudflare, connector);
    const plain = link(connector, program);
    const more = beside ? [text(beside)] : [];
    show(row(laptop, cloudflare, connector, program, ...more), tunnel, request, plain);
    say`One ${() => request.send(message)}two three.`;
  });

/** The px of a term such as '310 for the line with "x"' or 'box "a" 212'. */
const pxOf = (term) => Number((/^(\d+) for/.exec(term) ?? /(\d+)$/.exec(term))[1]);

/** The px that are told of a picture that is too wide; nothing where it fits. */
function toldWidth(film) {
  const problem = tooLarge(film);
  if (!problem) return undefined;
  const { what, fix } = problem;
  const [, sum, terms] = /row (\d+) = ([^;]*)/.exec(fix);
  return {
    fix,
    missing: Number(/by (\d+) px/.exec(what)[1]),
    frame: Number(/the frame has (\d+) px/.exec(fix)[1]),
    sum: Number(sum),
    terms: terms.split(' + ').map(pxOf),
  };
}

test('problems: a picture that cannot fit says what to split', () => {
  const film = build(() => {
    show(row(...[...'abcdefghij'].map((letter) => box(`a long name ${letter}`))));
    say`One.`;
  });
  const { what, fix } = film.problems[0];

  expectText(what, /wider than the frame by \d+ px/);
  expectText(fix, /box "a long name/);
});

test('problems: of a picture that is too large the sum is told, each line with the word that makes it long, and how many px are missing', () => {
  const told = toldWidth(
    chainWith({ label: 'opened from inside', message: 'a connection request' }),
  );
  const { fix, missing, frame, sum } = told;
  const added = told.terms.reduce((total, px) => total + px, 0);

  expectText(fix, / for the line with "opened from inside" \(104 without the word\)/);
  expectText(fix, / for the line with "a connection request" \(104 without the word\)/);
  expectText(fix, / 104 for the line between box "connector" and box "program"/);
  ok(
    Math.abs(sum - frame - missing) <= 1,
    `the sum is not what is missing: ${sum} - ${frame}, ${missing}`,
  );
  ok(Math.abs(added - sum) <= 4, `the terms do not add up: ${added} ${sum}`);
});

test('problems: shorter words on the lines make a picture narrower, until it fits', () => {
  const label = 'opened from inside';
  const long = toldWidth(chainWith({ label, message: 'a connection request' }));
  const shorter = toldWidth(chainWith({ label, message: 'a request, now' }));
  const saved = long.sum - shorter.sum;

  ok(saved > 100, `a shorter word saves ${saved}`);
  same(
    toldWidth(chainWith({ label: 'open', message: 'ask' })),
    undefined,
    'with short words it fits:',
  );
});

test('problems: a picture is never too large by 0 px', () => {
  let told;
  for (let letters = 1; letters < 40 && !told; letters++)
    told = toldWidth(chainWith({ label: 'open', message: 'ask', beside: 'x'.repeat(letters) }));

  ok(told, 'nothing is ever too wide');
  ok(told.missing >= 1, `missing ${told.missing} px`);
});

test('check: a picture that is too high because of a grid says so', () => {
  const film = build(() => {
    const threeHigh = col(...[1, 2, 3].map(() => code('a\nb\nc')));
    const fiveSmall = col(...[...'abcde'].map((name) => box(name, { size: 's' })));
    show(row(threeHigh, col(box('b'), fiveSmall, box('b')), { lined: true }));
    say`One two three.`;
  });
  const problem = tooLarge(film);

  expectText(problem?.what, /taller than the frame/);
  expectText(problem?.fix, /lined up as a grid, which takes \d+ px of it: remove lined: true/);
});

test('check: says when a named size of cells could not be kept, and what takes the room', () => {
  const film = build(() => {
    show(
      col(
        cells(12, { columns: 3, size: 'l', label: 'heap' }),
        box('server', { icon: 'server', size: 'l' }),
        box('disk', { icon: 'disk', size: 'l' }),
      ),
    );
    say`One two three.`;
  });
  const [found, ...more] = problemsOf(film);
  const { fix } = film.problems.find(({ what }) => what === found);

  expectText(found, /"heap" asks for size 'l', which is \d+ px a cell, and gets \d+ px/);
  same(more, []);
  expectText(fix, /height is taken by .*server.*px/);
});

test('check: a drawing that goes past the edge of the frame is named', () => {
  const film = build(() => {
    const higherThanItSays = custom({
      w: 200,
      h: 200,
      draw(pen) {
        pen.rect(0, 0, 200, 900, { fill: 'blue' });
      },
    });
    show(higherThanItSays);
    say`One.`;
  });

  expectAmong(problemsOf(film), /past the edge/);
});

test('check: words that are too small to read are named', () => {
  const film = build(() => {
    const drawing = custom({
      w: 200,
      h: 200,
      draw(pen) {
        pen.text('tiny', 0, 0, { size: 20, align: 'left' });
      },
    });
    show(drawing);
    say`One.`;
  });

  expectAmong(problemsOf(film), /"tiny" in custom is 30 px high/);
});

test('check: many words of one drawing that are too small are one message', () => {
  const problems = expectProblem(() => {
    const eightTexts = custom({
      w: 400,
      h: 300,
      draw(pen) {
        for (let i = 0; i < 8; i++) pen.text(`t${i}`, 0, i * 36, { size: 20, align: 'left' });
      },
    });
    show(eightTexts);
    say`One.`;
  }, /custom: 8 words, "t0" among them, are \d+ px high .* below 36/);

  same(problems.length, 1);
});

test('check: a message that is just growing is not too small', () => {
  // the check looks 1.6 s after the picture began: with one of these silences that is in the first moments of the journey
  for (let silence = 0.8; silence < 1.2; silence += 0.01) {
    const times = (_who, line) => {
      const starts = line.split(' ').map((_, i) => (i ? silence + i * 0.4 : 0));
      return { duration: 6, words: starts.map((start) => [start, start + 0.3]) };
    };
    expectNoProblem(
      () => {
        const shop = box('shop');
        const bank = box('bank');
        const line = link(shop, bank);
        show(row(shop, bank, box('one'), box('two'), box('six')), line);
        say`One ${() => line.send('tiger')}two three four.`;
      },
      { times },
    );
  }
});

test('check: words that stick out of their shape are named, also when their middle is outside too', () => {
  const WORDS = 'own repository';
  const widthOver = (draw) => {
    const film = build(() => {
      show(custom({ w: 900, h: 200, draw }));
      say`One.`;
    });
    const told = problemsOf(film).find((what) => /than the shape/.test(what));
    return told && Number(/is (\d+) px wider/.exec(told)[1]);
  };
  /** A shape from 400 to 510 with words that begin, end or have their middle at x. */
  const wordsAt =
    (x, align, style = { fill: 'blue.soft' }) =>
    (pen) => {
      pen.rect(400, 50, 110, 100, style);
      pen.text(WORDS, x, 100, { size: 44, align });
    };

  const [middle, begin, end] = [
    wordsAt(455, 'center'),
    wordsAt(440, 'left'),
    wordsAt(470, 'right'),
  ].map(widthOver);
  ok(middle > 100, `on the middle: ${middle}`);
  ok(begin > middle && end > middle, `begin: ${begin}, end: ${end}, middle: ${middle}`);

  const beside = [wordsAt(530, 'left'), wordsAt(505, 'left'), wordsAt(380, 'right')];
  for (const draw of beside) same(widthOver(draw), undefined, 'words beside a shape:');

  const outline = { stroke: 'blue' };
  same(widthOver(wordsAt(455, 'center', outline)), middle, 'an outline:');
  same(widthOver(wordsAt(440, 'left', outline)), begin, 'an outline where they begin:');
  const ringInCard = (pen) => {
    pen.rect(100, 20, 700, 160, { fill: 'grey.soft' });
    wordsAt(455, 'center', outline)(pen);
  };
  same(widthOver(ringInCard), undefined, 'a ring round one word on a card:');
});
