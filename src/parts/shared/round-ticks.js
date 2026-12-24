// Round numbers along a scale.

const ROUND = [1, 2, 2.5, 5, 10];

/** Three to five round steps from a to b. */
export function roundTicks(a, b) {
  const power = 10 ** Math.floor(Math.log10((b - a) / 4));
  const step = ROUND.map((k) => k * power).find((k) => (b - a) / k <= 5);
  const ticks = [];
  for (let v = Math.ceil(a / step - 1e-9) * step; v <= b + step * 1e-6; v += step) {
    ticks.push(+v.toFixed(10));
  }
  return ticks;
}
