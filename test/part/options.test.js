// The options that every part takes, and what is said of one that no part knows.
import { test } from 'node:test';
import * as onword from 'onword';
import {
  add,
  axes,
  bars,
  box,
  brace,
  cells,
  code,
  custom,
  focus,
  formula,
  graph,
  histogram,
  icon,
  link,
  list,
  number,
  plane,
  row,
  ruler,
  say,
  sequence,
  show,
  table,
  terminal,
  text,
  value,
} from 'onword';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { placeAt, wordsAt } from '../support/probe.js';
import { toldBy } from '../support/told.js';

/** The body of a film that shows a part and then does something with it. */
const shown = (make, use) => () => {
  const thing = make();
  show(thing);
  use(thing);
};
const shownBox = (use) => shown(() => box('a'), use);
const shownSequence = (use) => shown(() => sequence(['a', 'b']), use);

/** One film for each place that takes options, each with an option that is not known there. */
const WITH_A_WRONG_OPTION = {
  box: () => show(box('a', { icn: 'key' })),
  row: () => show(row(box('a'), box('b'), { gab: 'near' })),
  custom: () => show(custom({ w: 10, h: 10, draw() {}, colour: 1 })),
  hold: shownBox((a) => a.hold(box('k'), { sde: 'top' })),
  mark: shownBox((a) => a.mark({ held: true })),
  focus: shownBox((a) => focus(a, { stay: true })),
  add: shownBox(() => add(box('b'), { form: 1 })),
  brace: shownBox((a) => add(brace(a, 'words', { at: 'top' }))),
  message: shownSequence((calls) => calls.message(1, 2, 'x', { lock: true })),
  note: shownSequence((calls) => calls.note(1, 'x', { aside: true })),
  send: () => {
    const [a, b] = [box('a'), box('b')];
    const line = link(a, b);
    show(row(a, b), line);
    line.send('x', { colour: 'good' });
  },
};

test('options: one that is not known is an error with the nearest name, wherever options are taken', () => {
  for (const [name, body] of Object.entries(WITH_A_WRONG_OPTION)) {
    const problems = build(body).problems.map(({ what, fix }) => `${what}: ${fix}`);
    ok(
      problems.length === 1 && /has no (option )?"/.test(problems[0]),
      `${name}: ${JSON.stringify(problems)}`,
    );
  }
});

test('options: every verb that takes options says which', () => {
  // read off the source of a verb: an argument that is called options, or a last one that is `{ ... } = {}`
  const takesOptions =
    /^\s*(?:async\s+)?(?:function\s*)?\w*\s*\([^)]*(?:\boptions\b|\}\s*=\s*\{\s*\}\s*,?\s*\))/;
  const verbs = Object.entries(onword)
    .filter(([, part]) => part?.def?.verbs)
    .flatMap(([name, { def }]) =>
      Object.entries(def.verbs).map(([verb, run]) => ({ name, def, verb, run })),
    );

  const withOptions = verbs.filter(({ run }) => takesOptions.test(String(run)));
  ok(withOptions.length > 0, 'no verb with options was found, so this test proves nothing');

  const saysWhich = ({ def, verb }) => def.options?.[verb] || def.inner?.includes(verb);
  const silent = withOptions
    .filter((one) => !saysWhich(one))
    .map(({ name, verb }) => `${name}.${verb}`);
  same(silent, []);
});

/** Every part, made with these options; the brace comes with what it is under. */
const PARTS = {
  text: (options) => text('words', options),
  number: (options) => number(12, options),
  box: (options) => box('a', options),
  icon: (options) => icon('key', options),
  list: (options) => list(['a', 'b'], options),
  cells: (options) => cells(4, options),
  table: (options) => table(['a'], [['b']], options),
  code: (options) => code('js', 'let a', options),
  terminal: (options) => terminal('a', options),
  graph: (options) => graph({ a: ['b'] }, options),
  bars: (options) => bars({ a: 1 }, options),
  axes: (options) => axes({ x: [0, 1], y: [0, 1], ...options }),
  plane: (options) => plane(5, options),
  formula: (options) => formula('a', options),
  ruler: (options) => ruler({ from: 0, to: 5, ...options }),
  row: (options) => row(box('a'), box('b'), options),
  sequence: (options) => sequence(['a', 'b'], options),
  custom: (options) => custom({ w: 9, h: 9, draw() {}, ...options }),
  brace: (options) => {
    const items = list(['a', 'b'], { across: true });
    return [items, brace(items, 'three of them', options)];
  },
};

test('size: every part obeys it or says that it has none', () => {
  const madeWith = (make, size) => {
    let thing;
    const film = build(() => {
      const made = [make({ size })].flat();
      thing = made.at(-1);
      show(...made);
    });
    const { w, h, k } = placeAt(film, thing, 0);
    return {
      w: w / k,
      h: h / k,
      saysNone: film.problems.some(({ what }) => /has no size/.test(what)),
    };
  };

  const deaf = [];
  for (const [name, make] of Object.entries(PARTS)) {
    const [small, large] = ['s', 'l'].map((size) => madeWith(make, size));
    const isLarger = large.w > small.w + 1 && large.h >= small.h;
    if (!large.saysNone && !isLarger)
      deaf.push(`${name} ${small.w}x${small.h} ${large.w}x${large.h}`);
  }
  same(deaf, []);
});

test('options: an argument too many is named, and what stands after it still holds', () => {
  const tooMany = {
    "box() does not take 'b'": () => show(box('a', 'b', { size: 'l' })),
    'list() does not take box "b"': () => show(list(['a'], box('b'))),
    'axes() does not take [0, 10]': () => show(axes([0, 10], [0, 10])),
    'histogram() does not take [1, 2]': () => show(histogram([1, 2])),
    "mark() does not take 'b'": () => {
      const word = text('a b');
      show(word);
      word.mark('a', 'b');
    },
  };
  for (const [what, body] of Object.entries(tooMany)) {
    const told = toldBy(build(body));
    ok(told.includes(what), `${what}: ${JSON.stringify(told)}`);
  }
});

test('label: the number 0 is shown like any other, also when a function comes down to it', () => {
  const labels = {
    bars: (label) => bars({ a: 1 }, { label }),
    cells: (label) => cells(3, { label }),
    icon: (label) => icon('cube', { label }),
    link: (label) => {
      const [from, to] = [box('from'), box('to')];
      return [row(from, to), link(from, to, { label })];
    },
    list: (label) => list(['a'], { label }),
    row: (label) => row(box('a'), box('b'), { label }),
  };
  for (const [name, make] of Object.entries(labels)) {
    const film = build(() => {
      show(...[make(0)].flat());
      say`One two three.`;
    });
    ok(wordsAt(film, 1).includes('0'), `${name}: ${wordsAt(film, 1)}`);
  }

  const film = build(() => {
    const left = value(3);
    show(cells(3, { label: () => left.now }));
    say`One ${() => left.to(0)}two three four.`;
  });
  same(wordsAt(film, 0), ['3']);
  same(wordsAt(film, film.duration), ['0']);
});
