// How many things run side by side.
import { availableParallelism } from 'node:os';
import { Stop } from './stop.js';

/** At most `most`, and no more than this computer has cores or than ONWORD_WORKERS allows. */
export function sideBySide(most) {
  const { ONWORD_WORKERS: allowed } = process.env;
  if (allowed && !/^[1-9]\d*$/.test(allowed)) {
    throw new Stop(`ONWORD_WORKERS is "${allowed}": give a number from 1 on`);
  }
  return Math.min(most, Number(allowed) || availableParallelism());
}
