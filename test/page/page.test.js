// The page builds a film for the commands. A file it cannot build is told as a problem, not as a crash.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ok, same } from '../support/assert.js';
import { evenWords } from '../support/build.js';
import { withTempFolder } from '../support/temp-folder.js';

let page;
before(async () => {
  globalThis.window = {};
  await import('../../src/page/page.js');
  page = window.rig;
});

/** Opens a film file with this text. */
const open = (text, voice) =>
  withTempFolder((folder) => {
    const file = path.join(folder, 'film.js');
    writeFileSync(file, text);
    return page.open(pathToFileURL(file).href, voice);
  });

test('page: a film has the theme it gives itself, and one that is not there is told', async () => {
  const themed = (theme) => open(SMALL.replace('{ terms', `{ theme: '${theme}', terms`));
  same((await open(SMALL)).theme, 'paper');
  same((await themed('night')).theme, 'night');
  const { theme, problems } = await themed('dark');
  same(theme, 'paper');
  same(problems, [
    {
      line: 2,
      what: 'the theme "dark" is not there',
      fix: "write theme: 'paper' or theme: 'night'",
    },
  ]);
});

const SMALL = `import { box, film, say, show } from 'onword';
export default film('Small', { terms: { web: 'webb' } }, () => {
  show(box('web'));
  say\`This is web.\`;
});`;

test('page: a film comes back as plain data, with its lines, its terms and its cues', async () => {
  const about = await open(SMALL);
  same(structuredClone(about), about, 'it cannot leave the page:');
  same([about.title, about.terms, about.problems], ['Small', { web: 'webb' }, []]);
  same(
    about.lines.map(({ who, text, line }) => [who, text, line]),
    [['narrator', 'This is web.', 4]],
  );
});

test('page: the times of a voice are taken by who speaks and what', async () => {
  const { words, duration } = evenWords('narrator', 'This is web.');
  const spoken = { who: 'narrator', text: 'This is web.', words, duration };
  const { lines } = await open(SMALL, [spoken]);
  const [first, second] = lines[0].words;
  same(Math.round((second.start - first.start) * 1000), 400);
  const ofAnother = await open(SMALL, [{ ...spoken, who: 'learner' }]);
  ok(ofAnother.lines[0].end !== lines[0].end, 'the times of another speaker were taken');
});

test('page: a file that exports no film is told with what to write', async () => {
  const { failed, problems } = await open('export const a = 1;');
  same(failed, true);
  same(problems, [
    {
      line: 0,
      what: 'the file does not export a film',
      fix: 'write: export default film(title, () => { ... })',
    },
  ]);
});

test('page: a file that is not there fails, and the next one opens', async () => {
  const { failed, problems } = await page.open('file:///nowhere/film.js');
  same([failed, problems.length], [true, 1]);
  same((await open(SMALL)).title, 'Small');
});

test('page: a name that onword does not have is told with the one that is meant', async () => {
  const { failed, problems } = await open("import { boxx } from 'onword';\nexport default boxx;");
  same(failed, true);
  ok(/boxx/.test(problems[0].what), problems[0].what);
});
