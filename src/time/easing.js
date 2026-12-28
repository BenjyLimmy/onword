// How a value goes from one to another, as a share of the way for a share of the time.
// Each begins at 0 and ends at 1, and is never past either: a way that is counted in whole legs has no leg after its last.

export function clamp(x, least = 0, most = 1) {
  if (x < least) return least;
  return x > most ? most : x;
}

export const mix = (a, b, share) => a + (b - a) * share;
/** Starts and ends gently. Its sum, rounded, would come out a hair above 1 shortly before the end. */
export const smooth = (p) => Math.min(1, p * p * p * (10 + p * (6 * p - 15)));
/** Starts at once and ends gently. */
export const out = (p) => 1 - (1 - p) ** 3;
export const linear = (p) => p;
/** The share of the time in which a thing gathers pace, and in which it comes to rest again. */
export const RAMP = 0.35;
/**
 * How far along a thing is that goes from one place to another: with an even pace in between it
 * never goes much faster than it has to.
 */
export const travel = (p) => {
  const secondHalf = p > 0.5;
  const u = secondHalf ? 1 - p : p;
  const gone =
    u < RAMP ? u / 2 - (RAMP / (2 * Math.PI)) * Math.sin((Math.PI * u) / RAMP) : u - RAMP / 2;
  // the first hair of a way, rounded, would lead backwards
  const way = Math.max(0, gone) / (1 - RAMP);
  return secondHalf ? 1 - way : way;
};
