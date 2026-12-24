// Assertions on what `onword check` says about a film.
import { whatComes } from '../../src/check/what-comes.js';
import { ok, same } from './assert.js';
import { build, everyProblem, problemsOf } from './build.js';

/** One of these texts says it. */
export const expectAmong = (texts, what) =>
  ok(
    texts.some((text) => what.test(text)),
    `not found: ${what} in ${JSON.stringify(texts)}`,
  );

/** This text says it. */
export const expectText = (text, what) => ok(what.test(text), `not found: ${what} in ${text}`);

/** The check finds this in a film with this body. Returns all that it finds. */
export function expectProblem(body, what, options) {
  const problems = everyProblem(build(body, options));
  expectAmong(problems, what);
  return problems;
}

/** The check finds nothing, whatever it thinks of the story. */
export const expectNoProblem = (body, options) => same(problemsOf(build(body, options)), []);

/** The check finds nothing, in the story neither. */
export const expectNoProblemAtAll = (body, options) => same(everyProblem(build(body, options)), []);

/** No sentence brings too much, or something too early: "sentence: what comes with it". */
export const expectNothingTooEarly = (film) =>
  same(
    whatComes(film)
      .filter(({ isNoted }) => isNoted)
      .map(({ text, things }) => `${text}: ${things.map(({ name }) => name).join(', ')}`),
    [],
  );
