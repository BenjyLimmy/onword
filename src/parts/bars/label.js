// What bars and histogram have in common: the label under the line, and how their numbers look.
import { captionScale } from '../../layout/index.js';
import { amount } from '../../part/index.js';
import { decimalsUpTo, digits } from '../shared/numbers.js';
import { tint } from '../shared/tint.js';

const LABEL_PX = 60;

export const VALUE_STYLE = { size: 'm', weight: 700, digits: 'even' };
export const solidFill = (as) => tint(as, (hue) => hue ?? 'faint');
export const valueInk = (as) => tint(as, (hue) => (hue ? `${hue}.ink` : 'ink'));

/**
 * The label stands under the line: close to low bars and to
 * high ones, always in one place, and no number comes there.
 */
export const labelRoom = (node, s) => amount(s.label) * LABEL_PX * captionScale(node);

const labelStyle = (node) => ({ weight: 500, size: 40 * captionScale(node) });
export const labelWidth = (node, pen, s) => (s.label ? pen.measure(s.label, labelStyle(node)) : 0);
export const writeLabel = (node, pen, s, y) =>
  pen.text(s.label, s.w / 2, y, { ...labelStyle(node), align: 'center', fill: 'muted' });

/** Whether a unit is written right behind its number: 5%, but 5 ms. */
export const isTight = (unit) => !unit || /^[%°]/.test(unit);
export const withUnit = (value, { unit, places }) =>
  digits(value, places) + (isTight(unit) ? unit : ` ${unit}`);

/** What the numbers of a chart need, three at most. */
export const decimalsOf = (value) => decimalsUpTo(3, value);
