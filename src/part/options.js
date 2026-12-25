// What an author gives to a part or to a verb.

import { near, quote } from '../problems.js';
import { problem, rig } from './rig.js';

export const isOptions = (v) =>
  !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/** A part by its title, all else as it is written. */
const nameOf = (x) => x.title ?? quote(x);

/**
 * The options that are among `names`; every other is told. Every verb that takes options asks this,
 * by itself or by `options` in its part. What the author wrote stays as it is: a film runs several
 * times, and one object may be given to several parts. `at`: the place of the call, when it is over.
 */
export function known(options, names, who, at) {
  if (options && !isOptions(options)) {
    const fix = names.length ? `it takes { ${names.join(', ')} }` : 'leave it out';
    problem(`${who} does not take ${nameOf(options)}`, fix, at);
    return {};
  }
  const right = {};
  for (const [name, value] of Object.entries(options ?? {})) {
    if (names.includes(name)) {
      right[name] = value;
      continue;
    }
    problem(
      `${who} has no option "${name}"`,
      names.length
        ? `the nearest is "${near(name, names)[0]}"; it takes ${names.join(', ')}`
        : 'it takes none',
      at,
    );
  }
  return right;
}

/**
 * Tells of a `d` that is no number of seconds. `call`: what the author wrote before the options.
 * @returns {boolean} whether it can be used, or was left out
 */
export function checkSeconds(d, call, example) {
  if (d === undefined || d === null || (Number.isFinite(d) && d >= 0)) return true;
  rig.film?.problem(
    `${call}, { d: ${quote(d)} }): d is how many seconds the change takes`,
    `write ${call.split('(')[0]}(${example}, { d: 0.3 })`,
  );
  return false;
}

export function readArgs(def, given) {
  if (typeof def.args === 'function') return def.args(...given);
  const props = {};
  const names = def.args ?? [];
  let i = 0;
  for (const name of names) {
    if (name.startsWith('...')) {
      const rest = given.slice(i);
      const options = rest.length && isOptions(rest.at(-1)) ? rest.pop() : {};
      return { [name.slice(3)]: rest, ...options };
    }
    if (i < given.length) props[name] = given[i];
    i++;
  }
  return { ...props, ...lastOptions(def, names, given.slice(i)) };
}

/** The options after the arguments that a part has names for; what else stands there is told. */
export function lastOptions(def, names, rest) {
  for (const extra of rest) {
    if (extra === undefined || extra === null || isOptions(extra)) continue;
    problem(
      `${def.name}() does not take ${nameOf(extra)}`,
      `write ${def.name}(${[...names, '{ ... }'].join(', ')})`,
    );
  }
  return rest.find(isOptions);
}
