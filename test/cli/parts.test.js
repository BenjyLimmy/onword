// What `onword parts` shows of each part: its document and an example that can be taken as it is.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import * as onword from 'onword';
import { declared } from '../../src/cli/commands/parts.js';
import { exampleFilm } from '../../src/cli/example-film.js';
import { HELP, MORE } from '../../src/cli/parts-help.js';
import { ok, same } from '../support/assert.js';
import { build, load, problemsOf } from '../support/build.js';
import { expectNothingTooEarly } from '../support/problems.js';
import { withTempFolder } from '../support/temp-folder.js';

/** What fits a terminal without scrolling. */
const LONGEST_DOC = 1500;

const parts = [
  ...Object.entries(onword)
    .filter(([, make]) => make.def?.doc)
    .map(([name, { def }]) => ({ ...def, name })),
  ...HELP,
];

for (const part of parts)
  test(`parts: the example of ${part.name} is a film without a problem, in which nothing comes too early`, () =>
    withTempFolder(async (folder) => {
      const file = path.join(folder, `${part.name}.js`);
      writeFileSync(file, exampleFilm(part, Object.keys(onword)));
      const film = (await load(file)).build();
      const problems = problemsOf(film);
      same(film.failed ? film.problems.map((problem) => problem.what) : problems, []);
      expectNothingTooEarly(film);
    }));

test('parts: the colours that an example needs are printed, as its film declares them', async () => {
  const { bars, box } = Object.fromEntries(parts.map((part) => [part.name, part]));
  ok(declared(bars).includes("film('...', { colours: { slow: 'red' } }, "), declared(bars));
  same(declared({ ...box, example: "box('web')" }), '');
  for (const part of parts) {
    const [, colours] = /colours: (\{.*?\}) \}, \(\)/.exec(declared(part)) ?? [];
    const film = exampleFilm(part, []);
    const given = JSON.parse(/colours: (\{.*?\}) \}, \(\)/.exec(film)[1]);
    same(colours ? Function(`return ${colours}`)() : {}, given, `${part.name}:`);
  }
});

test('parts: an example has at most twelve lines, and a document fits a terminal', () => {
  for (const { name, doc, example } of parts) {
    const lines = example.split('\n').length;
    ok(lines <= 12, `the example of ${name} has ${lines} lines`);
    ok(doc.length <= LONGEST_DOC, `the document of ${name} has ${doc.length} letters`);
  }
});

test('parts board: its first ten lines say what runs at once and what one after the other', () => {
  const lines = onword.board.def.doc.split('\n').slice(0, 10);
  const about = (verb) => lines.find((line) => line.startsWith(verb)) ?? '';
  ok(/one after the other/.test(about('.to(a, b)')), 'in turn');
  ok(/at once/.test(about('.to(a).to(b)')), 'at once');
});

test('parts icon: every name that is drawn stands there, the other words for it too', () => {
  const names = MORE.icon();
  ok(/^ {2}server \(.*backend.*\)$/m.test(names), names);
  ok(/\(.*container.*\)/.test(names), 'container');
});

test('parts custom: a colour, a style or a state that is refused elsewhere is not in it, and nothing is missing', () => {
  const help = MORE.custom();
  ok(!help.includes('undefined'), help);
  const [, listed] = /^colours: (.*?), each/m.exec(help);
  const [, tones] = /each also as (.*)$/m.exec(help);
  const forms = [...tones.matchAll(/\.(\w+) /g)].map(([, form]) => form);
  const names = listed.replace(', and', '').split(' ');
  const [hue] = names.slice(-1);
  const fills = [...names, ...forms.map((form) => `${hue}.${form}`)];
  same(
    drawingProblems((pen) => {
      for (const fill of fills) pen.rect(0, 0, 90, 90, { fill });
    }),
    [],
  );
  const { problems } = build(() => {
    onword.show(onword.custom({ w: 9, h: 9, state: { out: 1 }, draw() {} }));
    onword.say`One.`;
  });
  const [, taken] = /itself uses (.*)$/.exec(problems[0].fix);
  ok(help.includes(taken.replaceAll(', ', ' ')), taken);
  const moved = [...onword.custom.def.doc.matchAll(/\.to\(\{ ([^}]*) \}/g)]
    .flatMap(([, states]) => states.split(', '))
    .map((state) => state.split(':')[0]);
  ok(moved.length > 2, moved);
  same(
    moved.filter((name) => taken.split(', ').includes(name)),
    [],
  );
});

/** What is told of a film with this drawing in it. */
function drawingProblems(draw) {
  const film = build(() => {
    onword.show(onword.custom({ w: 900, h: 900, draw }));
    onword.say`One two three.`;
  });
  return problemsOf(film);
}

/** The options that a call takes, from the message about one that it does not have. */
function optionsOf(call) {
  const { problems } = build(() => {
    const place = onword.box('a');
    onword.show(place);
    onword.say`One ${() => call({ nothing: 1 }, place)}two three four five.`;
  });
  const told = problems.find(({ what }) => what.includes('"nothing"'));
  return /it takes (.*)$/.exec(told.fix)[1].split(', ');
}

const CALLS = {
  'value .to': (options) => onword.value(1).to(2, options),
  'value .run': (options) => onword.value(1).run(2, options),
  'value .flow': (options) => onword.value(1).flow(2, options),
  'zoom {': (options, place) => onword.zoom(place, options),
};

for (const [name, call] of Object.entries(CALLS))
  test(`parts ${name}: every option that it takes is in the help`, () => {
    const [part, verb] = name.split(' ');
    const { doc } = HELP.find((help) => help.name === part);
    const lines = doc.split('\n').filter((line) => line.startsWith(verb));
    for (const option of optionsOf(call))
      ok(new RegExp(`\\{ ${option}: `).test(lines.join('\n')), `${option} in\n${lines}`);
  });
