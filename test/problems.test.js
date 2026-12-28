// What an author is told of mistakes in the film file: the line, what is wrong, and a repair.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import * as onword from 'onword';
import { cells, custom, number, over, pause, say, show } from 'onword';
import { guessedNames, insteadOf } from '../src/guessed-names.js';
import { beginFile, explain, lineIn, lineText, placesTold } from '../src/problems.js';
import { ok, same } from './support/assert.js';
import { build, load, problemsOf } from './support/build.js';
import { expectText } from './support/problems.js';
import { withTempFolder } from './support/temp-folder.js';

/** All that is told of a film file, as { line, what, fix }[]. */
async function problemsInFile(file) {
  const film = (await load(file)).build();
  problemsOf(film);
  return film.problems;
}

/** All that is told of a film with these statements; the first of them is on line 3 of its file. */
const problemsIn = (statements, options = "{ colours: { good: 'green' } }") =>
  withTempFolder(async (folder) => {
    const file = path.join(folder, 'film.js');
    await writeFile(
      file,
      `import { film, say, ask, show, add, remove, focus, row, col, box, cells, text, link, number } from 'onword';
export default film('t', ${options}, () => {
${statements}
});
`,
    );
    return problemsInFile(file);
  });

function expectProblemAt(line, problems, what, fix) {
  const told = problems.map((problem) => [problem.line, problem.what, problem.fix]);
  ok(
    problems.some(
      (problem) => problem.line === line && what.test(problem.what) && fix.test(problem.fix),
    ),
    `not found: line ${line} ${what} ${fix}\n        in ${JSON.stringify(told, null, 1)}`,
  );
}

test('problems: several mistakes in one run, each with its line and a repair', async () => {
  const problems = await problemsIn(`  const a = box('a', { colour: 'red' }), c = cells(3);
  show(row(a, c));
  say\`One \${() => c.at(4).empty()}two \${() => a.as('goood')}three four.\`;
  say\`Five \${() => a.fil()}six \${() => b.fill()}seven.\`;
  const never = text('x');
  a.set({ icon: 'servr' });
  a.set({ state: 'done' });`);

  expectProblemAt(3, problems, /box\(\) has no option "colour"/, /label/);
  expectProblemAt(5, problems, /cells has no piece 4/, /1, 2, 3/);
  expectProblemAt(5, problems, /"goood" is not a colour/, /good/);
  expectProblemAt(6, problems, /a\.fil\(\) does not exist/, /onword parts/);
  expectProblemAt(6, problems, /"b" is not defined/, /before this line/);
  expectProblemAt(7, problems, /text "x" is made and never shown/, /delete/);
  expectProblemAt(8, problems, /no icon "servr"/, /server/);
  expectProblemAt(9, problems, /"done" is not a state/, /ok/);
  same(problems.length, 8);
});

test('problems: things that are not there, twice there, or not parts', async () => {
  const problems = await problemsIn(`  const a = box('a'), b = box('b'), line = link(a, b);
  show(row(a, a));
  show(row(a, 'b'));
  say\`One \${() => line.send('x')}two \${() => focus(b)}three \${() => add(a)}four five.\`;`);

  expectProblemAt(4, problems, /box "a" is in this picture twice/, /once/);
  expectProblemAt(5, problems, /'b' in row\(\) is not a part/, /text\('b'\)/);
  expectProblemAt(
    6,
    problems,
    /link from "a" to "b" is shown while box "b" is not in the picture/,
    /show box "b" first/,
  );
  expectProblemAt(6, problems, /box "b" is not in the picture here/, /show it first/);
  expectProblemAt(6, problems, /box "a" is already in the picture/, /remove/);
});

test('problems: a sentence of more than twenty words is told', async () => {
  const problems = await problemsIn(`  show(box('a'));
  say\`One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty more words here.\`;`);

  expectProblemAt(4, problems, /a sentence of 23 words/, /two sentences/);
});

test('problems: a mistake in a function given to a part is told at the line of that part, and the rest builds', async () => {
  const problems = await problemsIn(`  const count = number(() => gone.now * 2), a = box('a');
  show(row(count, a));
  say\`One \${() => a.as('good')}two.\`;`);

  expectProblemAt(3, problems, /value of number: "gone" is not defined/, /before this line/);
  same(problems.length, 1);
});

test('problems: a mistake while drawing names the part, once', () => {
  const film = build(() => {
    const broken = custom({
      w: 10,
      h: 10,
      draw() {
        throw new Error('no such thing');
      },
    });
    show(broken);
    say`One.`;
  });
  const [found, ...more] = problemsOf(film);

  expectText(found, /no such thing/);
  same(more, []);
});

test('problems: a wrong colour is told at the line of film(), a link that cannot be shown is told once', async () => {
  const problems = await problemsIn(
    `  const a = box('a'), b = box('b'); show(a);
  say\`One \${() => add(link(a, b))}two.\`; say\`One \${() => add(b)}two.\`;`,
    "{ colours: { good: 'gren' } }",
  );

  expectProblemAt(2, problems, /the colour good is "gren"/, /green/);
  expectProblemAt(4, problems, /link from "a" to "b" is shown while box "b" is not/, /first/);
  same(problems.length, 2);
});

test('problems: a part made outside the film is refused from the first check on, at its line, and is not called "never shown"', async () => {
  const SOURCE = `import { film, say, show, row, box, value, number } from 'onword';
const shop = box('shop');
const level = value(3);
const card = (name) => box(name);
export default film('t', {}, () => {
  const bank = card('bank');
  show(row(shop, bank, number(level)));
  say\`One \${() => { shop.set({ sub: 'x' }); level.to(5); }}two three.\`;
});
const late = box('late');
`;
  await withTempFolder(async (folder) => {
    const file = path.join(folder, 'film.js');
    await writeFile(file, SOURCE);
    // the page reads the file twice: before there is speech, and with it
    for (const time of ['first', 'second']) {
      const problems = await problemsInFile(file);
      expectProblemAt(
        2,
        problems,
        /^box "shop" is made outside the film$/,
        /inside the function given to film\(\)/,
      );
      expectProblemAt(10, problems, /^box "late" is made outside the film$/, /inside/);
      same(problems.length, 2, `the ${time} time:`);
    }
  });
});

test('problems: a correct film has none', () => {
  const film = build(() => {
    const count = number(0);
    show(over(cells(9), count));
    say`One ${() => count.to(4)}two three.`;
    pause(1);
    say`Four.`;
  });

  same(problemsOf(film), []);
});

test('problems: a name that people guess leads to the part that does it, imported or only used', () => {
  const [what, fix] = explain(
    new SyntaxError("The requested module 'onword' does not provide an export named 'area'"),
  );
  same(what, 'onword has no "area"');
  expectText(fix, /^write ax\.area\(.*axes\(.*onword parts axes/);
  expectText(
    explain(new ReferenceError('rect is not defined'))[1],
    /pen\.rect.*onword parts custom/,
  );
  expectText(explain(new ReferenceError('shelf is not defined'))[1], /make it before this line/);
});

test('problems: what is told for a guessed name exists, and no name of onword is among them', () => {
  same(
    guessedNames.filter((name) => name in onword),
    [],
  );
  const parts = [...new Set(guessedNames.map((name) => insteadOf(name).part).filter(Boolean))];
  same(
    parts.filter((part) => !(part in onword)),
    [],
  );
  const { verbs } = onword.axes.def;
  same(
    guessedNames.filter((name) => insteadOf(name).write.startsWith('ax.') && !(name in verbs)),
    [],
  );
});

test('problems: a line in a file beside the film is told with the file, and is no line of the film', () => {
  beginFile('http://127.0.0.1:1/key/film/work/film.js');
  try {
    const at = (file, line) => lineIn(`http://127.0.0.1:1/key/film/work/${file}`, line);
    const lines = [
      at('film.js', 6),
      at('shapes/road.js', 6),
      at('../name.js', 1),
      at('shapes/road.js', 7),
    ];
    same(
      lines.map((line) => lineText(line)),
      ['6', '6 of shapes/road.js', '1 of ../name.js', '7 of shapes/road.js'],
    );
    same(lineText(lines[1], { short: true }), 'road.js:6');
    same(placesTold().beside, ['shapes/road.js', '../name.js']);
    same(new Set(lines).size, 4);
    same(lineText(0), '?');
  } finally {
    beginFile('');
  }
});

test('problems: a name that a file beside the film does not have is told of with that file', () => {
  const [what, fix] = explain(
    new SyntaxError("The requested module '../name.js' does not provide an export named 'NAME'"),
  );
  same([what, fix], ['../name.js has no "NAME"', 'write export before it in ../name.js']);
});

/** A film in two files, that takes its pictures and one change from a third one. */
const IN_PARTS = {
  'film.js': `import { film } from 'onword';
import { first } from './parts/first.js';
export default film('t', { colours: { good: 'green' } }, () => {
  first();
});
`,
  'parts/first.js': `import { say } from 'onword';
import { drawing, next, paint } from '../kit.js';
const own = (name) => drawing(name, 'nobody says this');
export function first() {
  const a = drawing('a'), b = own('b');
  say\`One \${next(null, a)}two three.\`;
  say\`Four
    \${() => {
      paint(b);
    }}five \${next(a, b)}six.\`;
}
`,
  'kit.js': `import { custom, show } from 'onword';
export const drawing = (name, words = '') => custom({ w: 1920, h: 1080, name, state: { n: 0 }, draw: (pen, s) => sign(pen, words, s) });
export const next = (old, pic) => () => { show(pic); pic.to({ m: 1 }); };
export const paint = (pic) => pic.as('goood');
const sign = (pen, words, s) => pen.icon(s.n ? 'servr' : words && 'servr' || 'server', 90, 90, 80);
`,
};

test('problems: what a function in a shared file does is told at the line of the film that called it, with the way there', async () => {
  await withTempFolder(async (folder) => {
    await mkdir(path.join(folder, 'parts'));
    for (const [name, text] of Object.entries(IN_PARTS)) {
      await writeFile(path.join(folder, name), text);
    }
    const file = path.join(folder, 'film.js');
    beginFile(pathToFileURL(file).href);
    try {
      const told = (await problemsInFile(file)).map(
        ({ line, what }) => `${lineText(line, { way: true })}: ${what}`,
      );
      const isTold = (pattern) =>
        ok(
          told.some((text) => pattern.test(text)),
          told.join('\n'),
        );
      // each use of the function is told of, at its own sentence
      isTold(/^6 of parts\/first\.js \(through kit\.js:3\): .*"m"/);
      isTold(/^7 of parts\/first\.js \(through kit\.js:3\): .*"m"/);
      // a line of a longer cue is told, and not the one where its sentence begins
      isTold(/^9 of parts\/first\.js \(through kit\.js:4\): .*"goood"/);
      // a fault inside a drawing leads to the line that made it, also through a function of the same file
      isTold(/^5 of parts\/first\.js \(through first\.js:3, kit\.js:2, kit\.js:5\): .*'servr'/);
      same(lineText(lineIn(pathToFileURL(file).href, 4)), '4');
    } finally {
      beginFile('');
    }
  });
});
