// How high the steps of a histogram ever are.
import { inOrder } from '../shared/order.js';

/** Every count a bin has in the film. */
const countsOf = ({ tracks: { n } }) => n.values();

export function highestCount(chart) {
  return Math.max(1, ...inOrder(chart).flatMap(countsOf));
}

/** The highest step between two numbers, as a share of the scale. */
export function highestBetween(chart, from, to) {
  const bins = chart.at([from, to]).nodes;
  const highest = bins?.map((node) => Math.max(...countsOf(node))) ?? [0];
  return Math.max(...highest) / highestCount(chart);
}
