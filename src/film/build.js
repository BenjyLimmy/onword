// Builds a film: its body runs until what one run tells the next one no longer changes.

import { known, madeOutsideFilm, Node, rig } from '../part/index.js';
import { forgetSentences, site } from '../problems.js';
import { setClock } from '../time/index.js';
import { Film } from './film.js';

/** Enough that the author's line is in the stack of a problem. */
const STACK_LINES = 30;
const MOST_CORRECTIONS = 3;
/** Seconds that two runs may differ and still agree. */
const SAME_S = 0.05;
/** What film() takes: every option that Film reads has its name here. */
const OPTIONS = ['colours', 'terms', 'theme', 'sounds', 'rest'];

/** @returns a film: `build(times?)` gives `{ duration, lines, sounds, problems, frame(t) }` */
export function film(title, given, body) {
  const isWithoutOptions = typeof given === 'function';
  const made = {
    title,
    options: isWithoutOptions ? {} : given,
    body: isWithoutOptions ? given : body,
    from: site(),
    outside: [], // parts made in the file of this film, before film() or after it
  };
  takeStrays(made.outside);
  return {
    title,
    options: made.options,
    build(times) {
      Error.stackTraceLimit = STACK_LINES;
      takeStrays(made.outside);
      return build(made, times);
    },
  };
}

function takeStrays(outside) {
  for (const x of madeOutsideFilm) {
    if (!(x instanceof Node)) continue;
    madeOutsideFilm.delete(x);
    outside.push(x);
  }
}

function build(made, times) {
  forgetSentences();
  const run = (lastRun) => runBody(made, times, lastRun);
  let film = run(null);
  if (film.broken) return film;
  const first = film.forNextRun();
  const { long, quiet, steps, apart, detours, unseen } = first;
  if ([long, quiet, steps, apart, detours, unseen].some((found) => found.size)) film = run(first);
  if (film.broken) return film;
  // when a place is free is known only now: what came late sets out earlier from here on
  const fixed = { headStarts: film.headStarts(), landings: film.landings() };
  let lastRun = { ...film.forNextRun(), ...fixed };
  // how long a step lasts depends on when it begins, and the next one on that
  for (let n = 0; n < MOST_CORRECTIONS; n++) {
    film = run(lastRun);
    if (film.broken) return film;
    const found = film.forNextRun(lastRun);
    if (agree(found, lastRun)) break;
    lastRun = { ...found, ...fixed };
  }
  return film;
}

function runBody({ title, options, body, from, outside }, times, lastRun) {
  const film = new Film(title, options, times, from, lastRun);
  setClock(Infinity, true);
  for (const x of [...madeOutsideFilm, ...outside]) x.renew();
  for (const x of outside) {
    x.stray = true;
    film.register(x);
  }
  rig.film = film;
  rig.running = true;
  const strays = outside.filter((x) => !x.maker);
  for (const x of strays) {
    film.problem(
      `${x.title} is made outside the film`,
      'make it inside the function given to film(): move this line there',
      x.site,
      'outside',
    );
  }
  if (strays.length) return stopped(film); // it knows no colour of the film, and no time
  known(options, OPTIONS, 'film()', from);
  try {
    if (typeof body !== 'function') throw new TypeError('film() has no function');
    body();
  } catch (error) {
    film.crash(error);
  }
  try {
    return film.finish();
  } catch (error) {
    film.crash(error);
    return stopped(film);
  } finally {
    rig.running = false;
  }
}

/** Nothing of it can be drawn, or judged. */
function stopped(film) {
  rig.running = false;
  return Object.assign(film, { frame: () => [], drawn: () => [], broken: true });
}

function agree(now, before) {
  const isSame = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) < SAME_S;
  return (
    [...now.steps].every(([i, step]) => isSame(step.long, before.steps.get(i)?.long)) &&
    [...now.apart].every(([key, d]) => isSame(d, before.apart.get(key))) &&
    now.quiet.size === before.quiet.size &&
    now.long.size === before.long.size &&
    now.apart.size === before.apart.size &&
    now.unseen.size === before.unseen.size &&
    now.detours.size === before.detours.size
  );
}
