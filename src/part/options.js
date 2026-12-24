// What an author gives to a part or to a verb.

import { near, quote } from '../problems.js';
import { problem } from './rig.js';

export const isOptions = (v) =>
  !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

/** A part by its title, all else as it is written. */
const nameOf = (x) => x.title ?? quote(x);

/**
 * Reports and takes out every option that is not one of `names`; true when there is none. Every
 * verb that takes options asks this, by itself or by `options` in its part.
 */
export function known(options, names, who) {
  if (options && !isOptions(options)) {
    const fix = names.length ? `it takes { ${names.join(', ')} }` : 'leave it out';
    problem(`${who} does not take ${nameOf(options)}`, fix);
    return false;
  }
  const wrong = Object.keys(options ?? {}).filter((name) => !names.includes(name));
  for (const name of wrong) {
    delete options[name];
    problem(
      `${who} has no option "${name}"`,
      names.length
        ? `the nearest is "${near(name, names)[0]}"; it takes ${names.join(', ')}`
        : 'it takes none',
    );
  }
  return !wrong.length;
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
