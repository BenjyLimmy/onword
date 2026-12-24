import { inspect } from '../../src/draw/index.js';

const ROW_PX = 30;

/** What a formula reads like at second t: its terms from left to right, a row of a fraction after the other. */
export function formulaAt(film, formula, t) {
  const terms = film
    .drawn(t)
    .filter(({ node }) => node.def.name === 'term' && node.within(formula));
  return inspect(terms.map((term) => term.op))
    .filter((item) => item.kind === 'text' && item.alpha > 0.5)
    .sort((a, b) => Math.round((a.y0 - b.y0) / ROW_PX) || a.x0 - b.x0)
    .map((item) => item.text)
    .join('');
}
