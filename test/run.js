// node test/run.js [--group=node|make|voice|budget] [word ...]
// Runs the files whose path has the word in it, or else the tests whose name has it. ONWORD_WORKERS files run at a time, at most 4.
// A word that is a path, or ends in .test.js, means a file, and so does each of several words: if none fits one of them, nothing runs.
// It imports nothing of the program, and where there is no test yet it ends with 0.
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from 'node:test';
import { parseArgs } from 'node:util';

/** What needs more than node, by the beginning of its path. */
const GROUPS = {
  // the browser and ffmpeg
  make: [
    'cli/again',
    'cli/check',
    'cli/exit-codes',
    'cli/look',
    'cli/made',
    'cli/make-',
    'cli/pictures',
    'cli/setup',
    'cli/waiting',
    'render/join',
    'render/mp4',
    'render/pixels',
    'sound/mix',
    'sound/track',
  ],
  // uv, and the Python packages of the built-in voice
  voice: ['voice/qwen/'],
  // a computer that does nothing else
  budget: ['film/budget', 'sound/budget'],
};
/** These take longest, so they begin first. */
const SLOW = ['cli/make-', 'examples/', 'voice/qwen/', 'cli/'];

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { group: { type: 'string' } },
});
/** As it is typed beside test/, or in it. */
const bareWord = (given) => given.replace(/^(\.\/)?(test\/)?/, '');
if (values.group && values.group !== 'node' && !Object.hasOwn(GROUPS, values.group)) {
  throw new Error(
    `there is no group "${values.group}"; there is node, ${Object.keys(GROUPS).join(', ')}`,
  );
}

const beginsWithOneOf = (file, beginnings) => beginnings.some((begin) => file.startsWith(begin));
const groupOf = (file) =>
  Object.keys(GROUPS).find((name) => beginsWithOneOf(file, GROUPS[name])) ?? 'node';
const slownessOf = (file) => {
  const place = SLOW.findIndex((begin) => file.startsWith(begin));
  return place < 0 ? SLOW.length : place;
};

const found = readdirSync(import.meta.dirname, { recursive: true }).filter((file) =>
  file.endsWith('.test.js'),
);
const all = found
  .filter((file) => !values.group || groupOf(file) === values.group)
  .sort((a, b) => slownessOf(a) - slownessOf(b) || a.localeCompare(b));
const fits = (file, given) => file.includes(bareWord(given));
const named = all.filter((file) => positionals.some((given) => fits(file, given)));

/** How many letters have to be put in, left out or changed to make one word of the other. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const changed = row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, changed));
    }
    row = next;
  }
  return row[b.length];
}

/** Why no file fits a word that means one: it is in another group, or these are the nearest. */
function noFile(given) {
  const file = found.find((one) => fits(one, given));
  if (file) {
    return `${file} is in the group ${groupOf(file)}: node test/run.js ${given}`;
  }
  const bare = (name) => name.replace(/\.test\.js$/, '');
  const far = (file) =>
    Math.min(
      ...[file, path.basename(file)].map((name) => distance(bare(bareWord(given)), bare(name))),
    );
  const nearest = all.toSorted((a, b) => far(a) - far(b)).slice(0, 3);
  return `no test file fits "${given}"; the nearest: ${nearest.join(', ')}`;
}

const meansFile = (given) =>
  positionals.length > 1 || /^\S+\/\S*$|\.test\.js$/.test(bareWord(given));
const wrong = positionals.filter(
  (given) => meansFile(given) && !all.some((file) => fits(file, given)),
);
if (wrong.length) {
  console.log(wrong.map(noFile).join('\n'));
  process.exit(1);
}
const [word] = positionals;
const files = named.length ? named : all;
const pattern =
  named.length || !word ? undefined : bareWord(word).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

let passed = 0;
let failed = 0;

function reportFailure({ name, file, line, details }) {
  const cause = details.error.cause ?? details.error;
  const place = path.relative(process.cwd(), file ?? name);
  console.log(`FAILED  ${name}\n        ${place}${line ? `:${line}` : ''}`);
  console.log(String(cause?.stack ?? cause).replace(/^/gm, '        '));
}

/** Runs these files. A file that ends without an error of a test, but with an error, counts as a test that failed. */
async function runFiles(some, concurrency) {
  if (!some.length) return;
  const events = run({
    files: some.map((file) => path.join(import.meta.dirname, file)),
    concurrency,
    testNamePatterns: pattern,
  });
  for await (const { type, data } of events) {
    if (type === 'test:stderr') process.stderr.write(data.message);
    if (type === 'test:stdout') process.stdout.write(data.message);
    const isFile = path.isAbsolute(data.name ?? '');
    if (type === 'test:pass' && !isFile) passed += 1;
    if (type !== 'test:fail' || data.details.error.failureType === 'subtestsFailed') continue;
    failed += 1;
    reportFailure(data);
  }
}

// whatever a test forgets to say, nothing lands in the cache of who runs it
const cache = mkdtempSync(path.join(os.tmpdir(), 'onword tests '));
process.on('exit', () => rmSync(cache, { recursive: true, force: true }));
process.env.ONWORD_HOME = cache;

const began = performance.now();
const isBudget = (file) => groupOf(file) === 'budget';
await runFiles(
  files.filter((file) => !isBudget(file)),
  Math.min(4, Number(process.env.ONWORD_WORKERS) || os.availableParallelism()),
);
await runFiles(files.filter(isBudget), 1);

const seconds = ((performance.now() - began) / 1000).toFixed(1);
console.log(`${passed} of ${passed + failed} passed in ${seconds} s`);
if (failed || (!passed && (files.length || word))) process.exitCode = 1;
