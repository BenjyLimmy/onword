// Values that are read as they are at another second.

import { clock } from '../time/index.js';

/** What `fn` finds when these values are as they were, or will be, at this second. */
export function seenAt(values, t, fn) {
  for (const value of values) value.asOf = t;
  try {
    return fn();
  } finally {
    for (const value of values) value.asOf = undefined;
  }
}

/** The values that `fn` reads. */
export function readBy(fn) {
  const { watch } = clock;
  const values = new Set();
  clock.watch = values;
  try {
    fn();
  } catch {
    // a function of the author's: told when it is drawn
  } finally {
    clock.watch = watch;
  }
  return values;
}
