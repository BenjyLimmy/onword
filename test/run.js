// node test/run.js [--group=node|make|voice|budget] [word]
// Runs the files whose path has the word in it, or else the tests whose name has it. ONWORD_WORKERS files run at a time, at most 4.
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
    'cli/make-',
    'cli/pictures',
    'cli/setup',
    'cli/waiting',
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
const [word] = positionals;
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

const all = readdirSync(import.meta.dirname, { recursive: true })
  .filter((file) => file.endsWith('.test.js'))
  .filter((file) => !values.group || groupOf(file) === values.group)
  .sort((a, b) => slownessOf(a) - slownessOf(b) || a.localeCompare(b));
const named = word ? all.filter((file) => file.includes(word)) : all;
const files = named.length ? named : all;
const pattern = named.length || !word ? undefined : word.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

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
