// Keeps the mix under its ceiling.

const REACH = 480; // samples: 10 ms

/** For each value the smallest one at most `reach` places away. */
function smallestNearby(values, reach) {
  const out = new Float32Array(values.length);
  const rising = new Int32Array(values.length); // places, each of a larger value than the last
  let head = 0;
  let tail = 0;
  for (let i = 0; i < values.length + reach; i++) {
    if (i < values.length) {
      while (tail > head && values[rising[tail - 1]] >= values[i]) tail--;
      rising[tail] = i;
      tail++;
    }
    const middle = i - reach;
    if (middle < 0) continue;
    while (rising[head] < middle - reach) head++;
    out[middle] = values[rising[head]];
  }
  return out;
}

/** Turns the sound down before a peak and up again after it. In place. */
export function limit(samples, ceiling) {
  if (!samples.some((value) => Math.abs(value) > ceiling)) return;
  const wanted = samples.map((value) => Math.min(1, ceiling / Math.abs(value)));
  // the average of the smallest gains nearby is never above the gain that is wanted here
  const lowest = smallestNearby(wanted, REACH);
  const sums = new Float64Array(lowest.length + 1);
  for (let i = 0; i < lowest.length; i++) sums[i + 1] = sums[i] + lowest[i];
  for (let i = 0; i < samples.length; i++) {
    const from = Math.max(0, i - REACH);
    const to = Math.min(samples.length, i + REACH + 1);
    samples[i] *= (sums[to] - sums[from]) / (to - from);
  }
}
