// A call that is accepted does something. Every option, state and verb of every part is tried once:
// either the picture is another one then, in the light and in the dark theme, or the author is told.
import { test } from 'node:test';
import * as onword from 'onword';
import { resolve } from '../../src/draw/colour.js';
import { themes } from '../../src/draw/theme.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { DRAWING_VERBS } from '../support/calls/drawing-verbs.js';
import { MORE_PIECES } from '../support/calls/more-pieces.js';
import { MORE_VERBS } from '../support/calls/more-verbs.js';
import { PARTS } from '../support/calls/parts.js';
import { PIECES } from '../support/calls/pieces.js';
import { Untried, When } from '../support/calls/samples.js';
import { COMMON_VERBS, VERBS } from '../support/calls/verbs.js';

const { say } = onword;
const ALL_VERBS = { ...VERBS, ...MORE_VERBS, ...DRAWING_VERBS };

/** What may change nothing, and why that misleads nobody. */
const RIGHT_AS_IT_IS = {
  'custom: set ghost': 'its author draws it, from s.ghost',
  'custom: set as': 'its author draws it, from s.tone',
  'custom: make as': 'its author draws it, from s.tone',
  'custom.as()': 'its author draws it, from s.tone',
  'cell.as()': 'the colour is for when the place is filled',
  'graph.reset()': 'in the same function it takes back what was just done',
  'sequence.focus()': 'all that is in the picture belongs to it, so nothing goes pale',
  'sequence.focus({ hold })': 'all that is in the picture belongs to it',
  'board.focus()': 'all that is in the picture belongs to it',
  'board.focus({ hold })': 'all that is in the picture belongs to it',
  'timeline.focus()': 'all that is in the picture belongs to it',
  'timeline.focus({ hold })': 'all that is in the picture belongs to it',
  'system.focus()': 'all that is in the picture belongs to it',
  'system.focus({ hold })': 'all that is in the picture belongs to it',
};

/** Parts that have the verbs of another one, which are tried there. */
const SAME_VERBS = { col: 'row', grid: 'row', over: 'row', tree: 'graph' };
/** Verbs that every part has; some parts have their own way to do them. */
const FOR_ALL_PARTS = ['set', 'to', 'reset'];

const STATES = ['ghost', 'off', 'busy', 'ok', 'no'].map((state) => [state, { state }]);
const FOR_ALL = [
  ...STATES,
  ['as', { as: 'good' }],
  ['label', { label: 'a name' }],
  ['size', { size: 'xl' }],
];
/** Seconds: while it changes, when it stands, and in the next sentence. */
const LOOKS = [1.35, 1.5, 1.65, 1.8, 2.1, 2.6, 3.4, 3.9, 6.5];

/** Runs a film with one part in it, to which something happens at a word. */
function filmOf(make, change) {
  return build(() => {
    const made = make();
    say`one two three four ${() => change?.(made)}five six seven eight nine ten.`;
    say`Then it goes on for a while longer.`;
  });
}

const colours = Object.fromEntries(Object.keys(themes).map((theme) => [theme, new Map()]));
/** A colour as it is in a theme; what is no colour stays. */
function inTheme(theme, word) {
  const known = colours[theme];
  if (!known.has(word)) {
    let is = word;
    try {
      is = resolve(word, themes[theme].colours, 0);
    } catch {
      // a text
    }
    known.set(word, is);
  }
  return known.get(word);
}

const seen = new WeakMap();
/** What a film draws at these moments, as display lists; most of them are asked for again. */
function framesOf(film) {
  if (!seen.has(film))
    seen.set(
      film,
      LOOKS.map((t) => JSON.stringify(film.frame(t))),
    );
  return seen.get(film);
}

/** The same frame in the colours of a theme. */
const coloured = (frame, theme) =>
  JSON.stringify(JSON.parse(frame), (_, x) => (typeof x === 'string' ? inTheme(theme, x) : x));

/** 'seen', 'told', or what is wrong with the call that makes `film` out of `plain`. */
function judge(film, plain) {
  const news = film.problems.filter((p) => !plain.problems.some((q) => q.what === p.what));
  const crash = news.find((p) =>
    /Cannot read|not a function|undefined|NaN|not defined/.test(p.what),
  );
  if (film.broken || crash) return `stops the film: ${crash?.what}`;
  if (news.length) return 'told';
  const [now, before] = [framesOf(film), framesOf(plain)];
  const other = LOOKS.map((_, i) => i).filter((i) => now[i] !== before[i]);
  for (const theme of Object.keys(themes)) {
    if (!other.some((i) => coloured(now[i], theme) !== coloured(before[i], theme))) {
      return `changes nothing in ${theme}, and nobody is told`;
    }
  }
  return 'seen';
}

/** Collects the calls that are neither seen nor told. */
function trial() {
  const wrong = [];
  return {
    wrong,
    try(name, film, plain) {
      const verdict = judge(film, plain);
      if (['seen', 'told'].includes(verdict) || RIGHT_AS_IT_IS[name]) return;
      wrong.push(`${name} ${verdict}`);
    },
  };
}

for (const [name, [make, own]] of Object.entries({ ...PARTS, ...PIECES, ...MORE_PIECES })) {
  test(`silent calls: every option of ${name} is seen or told, when it is made and later`, () => {
    const { wrong, try: attempt } = trial();
    const plain = filmOf(() => make());
    same(plain.problems, []);
    const takesOptions = make.length > 0;
    for (const [what, options] of FOR_ALL) {
      attempt(
        `${name}: set ${what}`,
        filmOf(
          () => make(),
          (x) => x.set({ ...options }),
        ),
        plain,
      );
      if (takesOptions)
        attempt(
          `${name}: make ${what}`,
          filmOf(() => make({ ...options })),
          plain,
        );
    }
    attempt(
      `${name}: out()`,
      filmOf(
        () => make(),
        (x) => x.out(),
      ),
      plain,
    );
    for (const [option, sample] of Object.entries(own)) {
      if (sample instanceof Untried) continue;
      const {
        before = {},
        extra,
        make: other = make,
      } = sample instanceof When ? sample : { extra: { [option]: sample } };
      const without = filmOf(() => other({ ...before }));
      attempt(
        `${name}: make ${option}`,
        filmOf(() => other({ ...before, ...extra })),
        without,
      );
      attempt(
        `${name}: set ${option}`,
        filmOf(
          () => other({ ...before }),
          (x) => x.set({ ...extra }),
        ),
        without,
      );
    }
    same(wrong, []);
  });
}

/** The options of a sample, with the parts of this film in the place of their names. */
const forThis = (c, options) =>
  Object.fromEntries(
    Object.entries(options).map(([key, x]) => [key, ['a', 'z'].includes(x) && c[x] ? c[x] : x]),
  );

/** Verbs that are there only to say what to write instead. */
const REFUSED = ['number.run', 'number.flow'];

/** The same things, where a verb that gets no options gets nothing at all, as an author writes it. */
function asWritten(c, verb) {
  for (const x of Object.values(c)) {
    const run = x?.[verb];
    if (typeof run !== 'function' || Object.isFrozen(x)) continue;
    x[verb] = (...given) => {
      while (given.length && given.at(-1) === undefined) given.pop();
      return run.apply(x, given);
    };
  }
  return c;
}

/** `isOwn`: a verb of this very part, which it cannot refuse. */
function tryVerb({ part, verb, make, call, samples = {}, attempt, isOwn = false }) {
  const without = filmOf(make);
  const plain = filmOf(make, (c) => call(asWritten(c, verb)));
  attempt(`${part}.${verb}()`, plain, without);
  if (plain.problems.length > without.problems.length) {
    if (isOwn && !REFUSED.includes(`${part}.${verb}`))
      same(
        plain.problems.map(({ what }) => `${part}.${verb}(): ${what}`),
        [],
      );
    return; // the verb is not for this part
  }
  for (const [option, sample] of Object.entries(samples)) {
    if (sample instanceof Untried) continue;
    const { before = null, extra } =
      sample instanceof When ? sample : { extra: { [option]: sample } };
    const base = filmOf(make, (c) => (before ? call(c, forThis(c, before)) : call(c)));
    const film = filmOf(make, (c) => call(c, forThis(c, { ...before, ...extra })));
    attempt(`${part}.${verb}({ ${option} })`, film, base);
  }
}

for (const [part, [make, own]] of Object.entries(ALL_VERBS)) {
  test(`silent calls: every verb of ${part}, and every option of it, is seen or told`, () => {
    const { wrong, try: attempt } = trial();
    for (const [verb, [call, samples]] of Object.entries({ ...COMMON_VERBS, ...own })) {
      tryVerb({ part, verb, make, call, samples, attempt, isOwn: !!own?.[verb] });
    }
    same(wrong, []);
  });
}

/** Options that a part offers and the lists do not try. */
function untriedOptions(name, { offers = [], takes = [], args, main }) {
  if (!PARTS[name]) return [`the part ${name}`];
  // what a function reads are the arguments, which every sample gives
  const given = typeof args === 'function' ? [main, 'lang', 'src', ...takes] : takes;
  const known = [
    ...FOR_ALL.map(([what]) => what),
    'state',
    ...given,
    ...Object.keys(PARTS[name][1]),
  ];
  return offers.filter((option) => !known.includes(option)).map((option) => `${name}: ${option}`);
}

/** Verbs, and options of verbs, that the lists do not try. */
function untriedVerbs(name, { verbs = {}, options = {}, inner = [] }) {
  const [, tried = {}] = ALL_VERBS[SAME_VERBS[name] ?? name] ?? [];
  const without = Object.keys(verbs)
    .filter((verb) => !tried[verb] && !FOR_ALL_PARTS.includes(verb) && !inner.includes(verb))
    .map((verb) => `${name}.${verb}()`);
  const withOption = Object.entries(options).flatMap(([verb, names]) =>
    names
      .filter((option) => !Object.hasOwn(tried[verb]?.[1] ?? {}, option))
      .map((option) => `${name}.${verb}({ ${option} })`),
  );
  return [...without, ...withOption];
}

for (const [name, [make]] of Object.entries({ ...PIECES, ...MORE_PIECES })) {
  test(`silent calls: what every part can do is seen or told at a piece: ${name}`, () => {
    const { wrong, try: attempt } = trial();
    for (const [verb, [call]] of Object.entries(COMMON_VERBS)) {
      tryVerb({ part: name, verb, make: () => ({ x: make() }), call, attempt });
    }
    same(wrong, []);
  });
}

test('silent calls: no part, option or verb is missing in the lists above', () => {
  const missing = Object.entries(onword)
    .filter(([, x]) => x?.def?.doc)
    .flatMap(([name, { def }]) => [...untriedOptions(name, def), ...untriedVerbs(name, def)]);
  same(missing, []);
});
