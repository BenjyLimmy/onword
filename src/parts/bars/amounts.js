// What the bars of a chart have in common: the top of its scale and how its numbers are written.
import { decimalsOf } from './label.js';

/** Every number a bar is given in the film. */
const amountsOf = ({ tracks: { value } }) => value.values().filter((v) => typeof v === 'number');

/** The amount at the top of the scale: the same all through the film. */
export function highestAmount(chart) {
  const asked = chart.tracks.max.target();
  if (asked !== undefined && asked !== null) return asked;
  const amounts = [...chart.ever].flatMap((kid) => [...amountsOf(kid), kid.highestSeen ?? 0]);
  return Math.max(0, ...amounts) || 1;
}

export function numberStyle(chart) {
  const { unit, digits } = chart.tracks;
  const decimals = () => [...chart.ever].flatMap(amountsOf).map(decimalsOf);
  return {
    unit: unit.target() ?? '',
    places: digits.target() ?? Math.max(0, ...decimals()),
  };
}
