// The functions that an author calls in the body of a film.

import { flat, isOptions, known, Node, rig } from '../part/index.js';
import { nothing, quote, site } from '../problems.js';
import { Value } from './value.js';

function running(verb) {
  if (rig.film) return rig.film;
  const error = new Error(`${verb} is outside the film: move it into the function given to film()`);
  throw Object.assign(error, { author: true });
}

/** The parts among what was given; the rest is told. */
const partsOf = (things) =>
  flat(things).filter((x) => {
    if (x === nothing || x?.isNothing) return false;
    if (x instanceof Node) return true;
    if (isOptions(x)) {
      known(x, [], 'this');
    } else {
      rig.film.problem(
        `${quote(x)} is not a part`,
        typeof x === 'string' ? `write text(${quote(x)})` : 'give parts',
      );
    }
    return false;
  });

/** The parts, and the options when the last argument holds some. */
const partsAndOptions = (things) =>
  isOptions(things.at(-1)) ? [partsOf(things.slice(0, -1)), things.at(-1)] : [partsOf(things), {}];

const voice = (name, who) => {
  const speak = (strings, ...values) => running(name).line(who, strings, values);
  // a series in which one change follows the other without a rest
  speak.quick = (strings, ...values) => running(name).line(who, strings, values, true);
  return speak;
};

export const say = voice('say', 'narrator');
export const ask = voice('ask', 'learner');
export const pause = (seconds) => {
  running('pause').pause(seconds, site());
};

/** Time for the viewer to find the answer: a sign shows how much of it is left. */
export const think = (seconds) => {
  running('think').think(seconds, site());
};
/** The picture stands still so long before anything changes, counted from when everything in it stands. */
export const rest = (seconds) => {
  running('rest').stand(seconds, site());
};

/** A new part of the film: a card with all of them, and a chapter in the mp4. `found`: what it comes to, for the next card. */
export const part = (title, options) => {
  running('part').beginPart(title, options);
};

/** A new picture. `again`: it was there before and comes back on purpose. */
export const show = (...things) => {
  const film = running('show');
  const [list, options] = partsAndOptions(things);
  const { again } = known(options, ['again'], 'show()');
  if (list.length) {
    film.show(list, { isAgain: !!again });
  } else if (!flat(things).length) {
    film.problem('show() with nothing in it', "give it what the picture holds: show(box('web'))");
  }
};

export const add = (...things) => {
  const film = running('add');
  const [list, options] = partsAndOptions(things);
  const how = known(options, ['from', 'copy', 'side'], 'add()');
  film.wave(list, (x) => film.add(x, how));
  return list[0];
};

export const remove = (...things) => {
  const film = running('remove');
  for (const x of partsOf(things)) film.remove(x);
  return things[0];
};

export const focus = (...things) => {
  const film = running('focus');
  const [list, options] = partsAndOptions(things);
  film.focus(list, known(options, ['hold'], 'focus()'));
};

export const zoom = (...given) => {
  const film = running('zoom');
  const options = isOptions(given.at(-1)) ? given.pop() : {};
  known(options, ['d', 'keep'], 'zoom()');
  const [x, times] = given;
  film.zoom(x, times, { ...options, keep: partsOf([options.keep ?? []].flat()) });
};

export const value = (first) => new Value(first);
