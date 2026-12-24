// The part `formula`: how it is written, its terms with their colours and pieces, and mistakes.
import { test } from 'node:test';
import {
  add,
  axes,
  box,
  brace,
  col,
  focus,
  formula,
  link,
  remove,
  row,
  say,
  show,
  text,
  value,
} from 'onword';
import { inspect } from '../../src/draw/index.js';
import { typeset } from '../../src/parts/shared/tex/typeset.js';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { formulaAt } from '../support/formula.js';
import { SQUARE_WINDOW, square } from '../support/plot.js';
import {
  middle,
  momentsBetween,
  placeAt,
  propAt,
  right,
  textsAt,
  wordStart,
} from '../support/probe.js';
import { toldBy } from '../support/told.js';

const tex = String.raw;

test('formula: plain input is understood as mathematics, and measured without a browser', () => {
  const termsOf = (source, kind) => typeset(source).terms.filter((term) => term.kind === kind);
  const glyphsOf = (source) =>
    termsOf(source, 'glyph')
      .map((term) => term.text)
      .join(' ');

  same(glyphsOf('(25 - 9) / (5 - 3) = 8'), '25 − 9 5 − 3 = 8');
  same(glyphsOf('x^10 + sqrt(y)'), 'x 10 + y');
  same(glyphsOf('2 * a <= pi'), '2 × a ≤ π');
  same(termsOf('(25 - 9) / (5 - 3)', 'bar').length, 1, 'one bar');
  near(typeset('10').w, 1, 1e-9, 'two digits of half an em');
});

test('formula: a question mark stands as far from the sign before it as a number does', () => {
  const SLACK_PX = 6;
  const gapBeforeLast = (source) => {
    let equation;
    const film = build(() => {
      equation = formula(source);
      show(equation);
      say`one`;
    });
    const [sign, last] = equation.kids.slice(-2).map((term) => placeAt(film, term, 0.3));
    return (last.x - right(sign)) / sign.k;
  };

  near(gapBeforeLast('1 = ?'), gapBeforeLast('1 = 7'), SLACK_PX);
});

test('formula: mod, a % between two numbers and a word have the room beside them that was written', () => {
  const plain = (source) => typeset(source).w;
  const roomsIn = (source) => Math.round((plain(source) - plain(source.replace(/ /g, ''))) / 0.27);
  same(roomsIn('417 mod 10'), 2);
  same(roomsIn('417 % 10'), 2);
  same(roomsIn('h(x) mod n'), 2);
  same(roomsIn('3 apples'), 1);
  same(roomsIn('20 % of 50'), 2, 'a share of something');
  same(roomsIn('20 %'), 0);
  same(roomsIn('a + b'), 0, 'a sign has its own room');
});

test('formula: a red r never becomes the green one', () => {
  let equation;
  const film = build(() => {
    equation = formula(tex`\bad{r} + \good{r}`);
    show(equation);
    say`One ${() => equation.to(tex`\good{r} \cdot 2`)}two three four.`;
  });

  same(problemsOf(film), []);
  const [red, , green] = [...equation.ever];
  ok(
    equation.kids.includes(green) && !equation.kids.includes(red),
    'the green r does not stay, or the red one does',
  );
});

test('formula: a term takes the colour of the new source, and loses it when that has none', () => {
  let sum;
  const film = build(() => {
    sum = formula('1 + 3');
    show(sum);
    say`one ${() => sum.to(tex`\good{1} + 3`)}two three ${() => sum.to('1 + 3')}four ${() => sum.to(tex`1 + \bad{3}`)}five six ${() => sum.to('1 + 3 + 5')}seven.`;
  });

  same(problemsOf(film), []);
  for (const term of sum.kids) {
    const colour = propAt(film, term, 'as', film.duration);
    ok(!colour, `${term.text} is ${colour}`);
  }
});

test('formula: a term keeps its colour, its link and its brace while the form changes, and when it is shown again', () => {
  let equation;
  let eight;
  const film = build(() => {
    const ax = axes(SQUARE_WINDOW);
    const curve = ax.curve(square);
    const dot = ax.dot(3);
    equation = formula('(25 - 9) / (5 - 3) = 8');
    eight = equation.at('8');
    show(row(ax, equation));
    add(curve, dot);

    const line = link(eight, dot);
    say`This ${() => eight.as('good')}is eight, and ${() => add(line)}it is this line here.`;
    const turnRound = () => {
      remove(line);
      equation.to('8 = (25 - 9) / (5 - 3)');
    };
    const addBrace = () => add(brace(equation.at('25 - 9'), 'metres'));
    say`Turn ${turnRound}it round now, and the four numbers ${addBrace}above are the way.`;
    say`Something ${() => show(text('else'))}else for a while. And then ${() => show(equation)}here it is again as it was left.`;
  });

  same(problemsOf(film), []);
  same(equation.at('8') === eight, true, 'the same term');
  for (const t of [wordStart(film, 0, 'line'), film.lines[1].end, film.duration - 0.1]) {
    ok(placeAt(film, eight, t).here > 0.9, `not there at ${t}`);
    same(propAt(film, eight, 'as', t), film.colours.good, 'its colour');
  }
  const whole = formulaAt(film, equation, film.duration - 0.1);
  same(whole.replace(/[^\d=]/g, '').length, 7, whole);
});

test('formula: new terms come out of the picture, and only where the same number stands', () => {
  const SLACK_PX = 12;
  let source;
  let equation;
  const film = build(() => {
    source = box('5 s, 25 m');
    const other = box('3 s, 9 m');
    show(col(source, other));
    equation = formula('(25 - 9) / (5 - 3)');
    say`Divide ${() => add(equation, { from: [source, other], copy: true })}these four numbers for me please.`;
  });

  same(problemsOf(film), []);
  const term = equation.at('25');
  const setsOut = term.homes.at(-1).t;
  const [x, y] = middle(placeAt(film, term, setsOut + 0.02));
  const { x0, x1, y0, y1 } = textsAt(film, setsOut).find((item) => item.text === '5 s, 25 m');
  ok(
    x > x0 && x < x1 && Math.abs(y - (y0 + y1) / 2) < SLACK_PX,
    `it starts at ${[x, y]}, the words are at ${[x0, x1, y0]}`,
  );
  ok(placeAt(film, source, film.duration - 0.1).here > 0.99, 'the box does not stay');
});

test('formula: a term that came out of another part does not go out again, however many come before it', () => {
  let equation;
  const film = build(() => {
    const [a, b] = [text('a^2'), text('b^2')];
    equation = formula('c^2');
    show(row(a, b, equation));
    say`one ${() => equation.to('a^2 + b^2 = c^2', { from: [a, b] })}two three four five six seven.`;
  });

  same(problemsOf(film), []);
  for (const term of equation.kids) {
    let most = 0;
    for (const t of momentsBetween(0, film.duration)) {
      const now = film.at(t, () => film.presence(term));
      ok(now >= most - 1e-6, `"${term.text}" goes out at ${t.toFixed(2)} s`);
      most = Math.max(most, now);
    }
  }
});

test('formula: .at() takes the text as it was written, dots too', () => {
  const film = build(() => {
    const sum = formula('1 + 3 + ... = n^2');
    show(sum);
    say`one ${() => sum.at('1 + 3 + ...').mark()}two ${() => sum.at('...').mark()}three`;
  });

  same(toldBy(film), []);
});

test('formula: it may be changed, marked and reset in any order, also before it is shown', () => {
  let sum;
  const film = build(() => {
    const k = value(2);
    sum = formula('a + b');
    sum.to('a + b + c');
    show(sum);

    const changeTwice = () => {
      sum.to('a + c');
      sum.to(tex`\frac{a}{c}`);
      sum.at('a').mark();
    };
    const colourAndChange = () => {
      sum.at('a').as('good');
      sum.to('a c');
    };
    const cancelAndFocus = () => {
      sum.cancel('b');
      focus(sum.at('a'));
    };
    say`One ${changeTwice}two ${colourAndChange}three ${() => sum.to('a k', { k })}four ${() => k.to(9)}five ${() => sum.reset()}six ${cancelAndFocus}seven eight nine.`;
  });

  same(problemsOf(film), []);
  same(formulaAt(film, sum, 0), 'a+b+c');
  same(formulaAt(film, sum, film.duration - 0.05), 'a+b+c', 'reset');
});

test('formula: mistakes in it are told, and the film still draws', () => {
  const film = build(() => {
    const unfinished = formula(tex`\frac{1}{`);
    const unknownColour = formula(tex`\spede{8}`);
    show(row(unfinished, unknownColour));
    const mistakes = () => {
      unfinished.to((t) => t);
      unknownColour.to('x + 1', { z: 3 });
      unknownColour.at('y');
    };
    say`Now ${mistakes}wait.`;
  });

  const told = toldBy(film).join(' | ');
  for (const said of [
    'cannot be read',
    'the text of a formula cannot be a function',
    'z is given to a formula that does not name it',
    "has no piece 'y'",
  ])
    ok(told.includes(said), `${said}: ${told}`);
  ok(film.frame(1).length && !film.broken, 'the film does not draw');
});

test('formula: a term holds nothing, and a brace is what to write instead', () => {
  const film = build(() => {
    const sum = formula('a + b');
    show(sum);
    say`Now ${() => sum.at('b').hold(text('note'))}wait for it.`;
  });

  same(film.problems.map(({ what, fix }) => [what, fix]).slice(0, 1), [
    [
      'term "b" cannot hold text "note": there is no room beside it',
      "for words beside it write add(brace(piece, 'note')), for a part show it and add(link(piece, part)); or let the whole formula hold it",
    ],
  ]);
});

/** How high the outline of a root is drawn, as a share of the room it has. */
function heightOfRoot(film, work) {
  const { node, op } = film
    .drawn(1)
    .find(({ node }) => node.within(work) && node.tracks.token?.target().kind === 'path');
  const [first] = inspect([op]).filter(({ kind }) => kind === 'path');
  return film.at(1, () => {
    const { h, k } = film.place(node);
    return (first.y1 - first.y0) / (h * k);
  });
}

test('formula: a root is drawn, and in an exponent it fills its room as on the line', () => {
  let small;
  let large;
  const film = build(() => {
    small = formula('x^(sqrt(2))');
    large = formula('sqrt(2)');
    show(row(small, large));
    say`One two three.`;
  });
  near(heightOfRoot(film, small), heightOfRoot(film, large), 0.02);
});

test('formula: a word that every object of JavaScript knows is a word like any other', () => {
  const work = formula('constructor');
  same(work.kids.length, formula('contractor').kids.length);
});
