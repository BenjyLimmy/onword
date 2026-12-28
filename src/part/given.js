// How many things a verb takes, and what is said of one that it would drop.

import { quote } from '../problems.js';
import { isOptions } from './options.js';
import { problem } from './rig.js';

const OPENS = '([{';
const CLOSES = ')]}';
const QUOTES = '\'"`';

/** The names of a function's arguments as they are written, with their defaults: `(x, { as } = {})` has two. */
function writtenIn(fn) {
  const source = fn.toString();
  const given = [''];
  let depth = 0;
  let within = '';
  for (const [i, sign] of [...source.slice(source.indexOf('(') + 1)].entries()) {
    const isEscaped = source[source.indexOf('(') + i] === '\\';
    if (within) within = sign === within && !isEscaped ? '' : within;
    else if (QUOTES.includes(sign)) within = sign;
    else if (OPENS.includes(sign)) depth++;
    else if (CLOSES.includes(sign) && --depth < 0) break;
    if (sign === ',' && !depth && !within) given.push('');
    else given[given.length - 1] += sign;
  }
  return given.map((one) => one.trim()).filter(Boolean);
}

const counts = new WeakMap();
/** So many things a verb takes, its options among them; one with a rest, `...things`, takes any number. */
export function mostOf(fn) {
  if (!counts.has(fn)) {
    const names = writtenIn(fn);
    counts.set(fn, names.at(-1)?.startsWith('...') ? Infinity : names.length);
  }
  return counts.get(fn);
}

const nameOf = (x) => x?.title ?? quote(x);

/** Tells of what stands behind all that a verb takes. Nobody would hear of it: it would do nothing. */
export function tellDropped(who, verb, extras, takesSome) {
  for (const extra of extras) {
    if (extra === undefined) continue;
    problem(
      `${who}.${verb}() does not take ${nameOf(extra)}`,
      takesSome
        ? `it would do nothing there: leave it out, or write a second .${verb}() for it`
        : 'it takes nothing: leave it out',
    );
  }
}

/** The same verb, which tells what it is given and does not take. */
export function guarded(verb, fn) {
  const most = mostOf(fn);
  return function (...given) {
    if (given.length > most) tellDropped(this.def.name, verb, given.slice(most), most > 0);
    return fn.apply(this, given);
  };
}

/**
 * What a verb takes of all that it was given: options that stand behind too many things are still
 * its options. What is left over is told.
 */
export function fitting(who, verb, most, given, hasOptions) {
  if (given.length <= most) return given;
  const last = given.at(-1);
  if (hasOptions && isOptions(last)) {
    tellDropped(who, verb, given.slice(most - 1, -1), most > 1);
    return [...given.slice(0, most - 1), last];
  }
  tellDropped(who, verb, given.slice(most), most > 0);
  return given.slice(0, most);
}
