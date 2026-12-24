// The Kaiser window, for the two filters that are made here.

function besselI0(x) {
  let sum = 1;
  let term = 1;
  for (let k = 1; k < 60; k++) {
    term *= (x / (2 * k)) ** 2;
    sum += term;
    if (term < 1e-12 * sum) break;
  }
  return sum;
}

/** @returns {(x: number) => number} the weight at x, which runs from -1 to 1 over the window */
export function kaiser(beta) {
  const middle = besselI0(beta);
  return (x) => besselI0(beta * Math.sqrt(Math.max(0, 1 - x ** 2))) / middle;
}
