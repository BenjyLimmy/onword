// What the bars of a chart have in common: the top of its scale, how its numbers are written, and which of them has one.
import { amount, isLive, LAST } from '../../part/index.js';
import { Track } from '../../time/index.js';
import { decimalsOf } from './label.js';

/** Every number a bar is given in the film. */
const amountsOf = ({ tracks: { value } }) => value.values().filter((v) => typeof v === 'number');

/** The amount at the top of the scale: the same all through the film. */
export function highestAmount(chart) {
  const asked = chart.tracks.max.target();
  if (asked !== undefined && asked !== null) return asked;
  const amounts = chart.pieces.flatMap((kid) => [...amountsOf(kid), kid.highestSeen ?? 0]);
  return Math.max(0, ...amounts) || 1;
}

const hasAmount = (value) => (isLive(value) ? () => amount(value()) : amount(value));

/**
 * How much is seen of the number over a bar, 0 to 1. An amount of 0 has its number like any other;
 * null stands for no amount yet, and has none.
 */
export function numberShare({ tracks: { value } }) {
  const share = new Track(hasAmount(value.first));
  share.keys = value.keys.map((key) => ({
    ...key,
    d: Math.min(key.d, LAST.state),
    to: hasAmount(key.to),
  }));
  return share.read();
}

export function numberStyle(chart) {
  const { unit, digits } = chart.tracks;
  const decimals = () => chart.pieces.flatMap(amountsOf).map(decimalsOf);
  return {
    unit: unit.target() ?? '',
    places: digits.target() ?? Math.max(0, ...decimals()),
  };
}
