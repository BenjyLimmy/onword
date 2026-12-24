// Which kid of an ordered part becomes which of the values it is given.
import { Node } from '../../part/index.js';

/**
 * The kids that go on, each at the index of its value: first the parts an author hands in, then the
 * holes that stay empty, then whatever the tests of the def find alike, from strict to loose.
 */
export function matchKids(kids, values, tests) {
  const left = new Set(kids);
  const next = [];
  const take = (kid, i) => {
    next[i] = kid;
    left.delete(kid);
  };
  values.forEach((value, i) => {
    if (value instanceof Node && left.has(value)) take(value, i);
  });
  values.forEach((value, i) => {
    if (value === null && kids[i]?.hole && left.has(kids[i])) take(kids[i], i);
  });
  for (const isAlike of tests) {
    values.forEach((value, i) => {
      if (next[i] || value === null || value instanceof Node) return;
      const kid = [...left].find((x) => isAlike(x, value));
      if (kid) take(kid, i);
    });
  }
  return { next, left, take };
}
