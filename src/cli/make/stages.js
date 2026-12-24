// The stages of `make` as they are printed, and how long each took.

/** Each call gives the seconds since the last one. */
export function stopwatch() {
  let last = performance.now();
  return () => {
    const now = performance.now();
    const seconds = (now - last) / 1000;
    last = now;
    return seconds;
  };
}

export const printStage = (name, what, seconds) =>
  console.log(`${name.padEnd(9)}${what.padEnd(58)}${seconds.toFixed(1).padStart(6)} s`);

export const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Remembers the ms that each piece of work took, by its name. */
export function timer() {
  const took = {};
  const timed = async (name, work) => {
    const from = performance.now();
    try {
      return await work;
    } finally {
      took[name] = Math.round(performance.now() - from);
    }
  };
  return { took, timed };
}
