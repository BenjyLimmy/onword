// Several parts that do the same at the same word.

import { nothing, quote } from '../problems.js';
import { Node } from './node.js';
import { problem, rig } from './rig.js';

/** Every part in these arguments; one of them may be several: all(a, b), a list of parts. */
export const flat = (things) =>
  things.flatMap((x) => {
    if (x?.isMany) return x.list;
    return Array.isArray(x) ? flat(x) : [x];
  });

/**
 * all(a, b, c): a verb said to it is said to each of them, at the same word.
 * What the verbs return is several again, so `all(left,
 * right).at(1).as('done')` goes on. It stands wherever several parts may stand.
 */
export function all(...things) {
  const list = flat(things).filter((x) => x !== nothing && !x?.isNothing);
  const wrong = list.find((x) => !(x instanceof Node));
  if (wrong !== undefined) {
    problem(`all() takes parts, and got ${quote(wrong)}`, "write all(a, b).as('x')");
    return nothing;
  }
  if (!list.length) return nothing;
  return many(list);
}

class Many {
  constructor(list) {
    Object.assign(this, {
      isMany: true,
      list,
      length: list.length,
      map: (fn) => list.map(fn),
      forEach: (fn) => list.forEach(fn),
      title: list.map((x) => x.title).join(', '),
    });
  }
  [Symbol.iterator]() {
    return this.list[Symbol.iterator]();
  }
}

function many(list) {
  const own = new Many(list);
  const self = new Proxy(own, {
    get(_, name) {
      if (name in own || typeof name === 'symbol') {
        const v = own[name];
        return name === Symbol.iterator ? v.bind(own) : v;
      }
      const without = list.find((x) => typeof x[name] !== 'function');
      if (!without) return (...given) => together(list, name, given, self);
      if (list.every((x) => name in x)) return list.map((x) => x[name]);
      if (name === 'then') return undefined;
      problem(
        `${without.title} has no verb "${String(name)}"`,
        'say to all() only what each of the parts can do',
      );
      return () => self;
    },
  });
  return self;
}

function fromOneMoment(list, name, given) {
  const { film } = rig;
  const start = film.t;
  let end = start;
  const made = list.map((x) => {
    film.t = start;
    const result = x[name](...given);
    end = Math.max(end, film.t);
    return result;
  });
  film.t = end;
  return made;
}

/** Each does it from the same word on; what comes next waits for the last of them. */
export function together(list, name, given, self) {
  const made = rig.film ? fromOneMoment(list, name, given) : list.map((x) => x[name](...given));
  if (made.every((x, i) => x === list[i])) return self;
  const parts = made.filter((x) => x instanceof Node);
  if (parts.length) return many(parts);
  return made.every((x) => x?.isNothing) ? nothing : made;
}
