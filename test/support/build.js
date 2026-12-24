// Builds films in node, without a voice and without a browser.
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { film } from 'onword';
import { check } from '../../src/check/check.js';
import { examine, verdict } from '../../src/check/index.js';
import './browser.js';

const TITLE = 'test';
const COLOURS = { good: 'green', bad: 'red', word: ['yellow', 'ivy'] };
/** Problems of the story a film tells: the short films of these tests tell none. */
const OF_THE_STORY = /^(still|empty|unseen|late|twins|tight|unsayable)/;

// A film in a temporary folder finds the program too.
const PROGRAM = import.meta.resolve('onword');
registerHooks({
  resolve: (name, context, next) =>
    name === 'onword' ? { url: PROGRAM, shortCircuit: true } : next(name, context),
});

/** Every word takes 0.4 s, 0.1 s of it silence, so that times are easy to say. */
export function evenWords(_who, text) {
  const count = text.split(' ').length;
  return {
    words: Array.from({ length: count }, (_, i) => [i * 0.4, i * 0.4 + 0.3]),
    duration: count * 0.4,
  };
}

/** A film with this body, spoken in even words. */
export function build(body, { colours = COLOURS, times = evenWords } = {}) {
  return film(TITLE, { colours }, body).build(times);
}

/** All that `onword check` finds in a film. */
export function everyProblem(made) {
  check(made);
  return made.problems.map((problem) => problem.what);
}

/** What `onword check` finds, without the story when the film comes from build(). */
export function problemsOf(made) {
  check(made);
  return made.problems
    .filter((problem) => made.title !== TITLE || !OF_THE_STORY.test(problem.key))
    .map((problem) => problem.what);
}

/** What makes `onword check` refuse a film, its pace too. Without it, `check` ends with "no problems left". */
export function refusalsOf(made) {
  return verdict(examine(made)).problems.map(({ line, what }) => `line ${line}: ${what}`);
}

let loaded = 0;
/** The film that a file exports, read afresh each time. */
export async function load(file) {
  loaded += 1;
  return (await import(`${pathToFileURL(file).href}?${loaded}`)).default;
}
