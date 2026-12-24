// The repair for a line that has to go round something: an arrangement in which it is straight.

import { chainOf, holderAt, standsIn } from '../part/index.js';
import { bare } from '../problems.js';
import { clock } from '../time/index.js';

/** An arrangement with more names is no help. */
const MOST_NAMES = 6;

const isFlow = ({ def }) => def.name === 'row' || def.name === 'col';
/** A row or column that is only there to arrange: without a frame. */
const isPlainFlow = (node) => isFlow(node) && !node.framed;
const isRow = (node) => node.def.name === 'row' && !node.stacked;
const kidsNow = (node) => node.members.target(clock.t);

/**
 * How to put two things that are joined by a line in one row, or one column, and what stands
 * between them beside it, in the names that are to be seen; null where there is no simple way.
 * `inTheWay`: what the line cannot pass, if that is known: where it does not stand between the two,
 * another arrangement of them is no help.
 */
export function inOneRow(film, one, other, inTheWay) {
  const [up, down] = [one, other].map((end) => chainOf(end, holderAt));
  const common = up.find((node) => down.includes(node));
  if (!common || !isFlow(common)) return null;
  const kids = kidsNow(common);
  const places = [up, down].map((chain) => kids.indexOf(chain[chain.indexOf(common) - 1]));
  const [from, to] = [Math.min(...places), Math.max(...places)];
  if (from < 0 || from === to) return null;

  const ends = [up, down].map((chain) => endIn(chain, common));
  if (!ends.every(Boolean)) return null;
  const [first, last] = places[0] === from ? ends : ends.toReversed();
  const between = kids.slice(from + 1, to);
  const before = [...first.before, ...last.before];
  const after = [...first.after, ...last.after];
  const others = [...before, ...between, ...after];
  if (!others.some((node) => !inTheWay || standsIn(inTheWay, node))) return null;
  if (!before.length && after.length) after.splice(first.after.length, 0, ...between);
  else before.splice(first.before.length, 0, ...between);

  const two = [...kids.slice(0, from), first.node, last.node, ...kids.slice(to + 1)];
  if ([...two, ...others].flatMap(namedIn).length > MOST_NAMES) return null;
  const across = isRow(common);
  const [along, beside, where] = across
    ? ['row', 'col', ['above', 'below']]
    : ['col', 'row', ['left of', 'right of']];
  const lines = [before, two, after].filter((list) => list.length);
  const written = lines.map((list) => writeFlow(film, along, list)).join(', ');
  const sides = where.filter((_, i) => [before, after][i].length).join(' and ');
  return `put the two in one ${across ? 'row' : 'column'}, and what stands between them ${sides} it: ${beside}(${written})`;
}

/** The things that are named when this one is written down. */
const namedIn = (node) => (isPlainFlow(node) ? kidsNow(node).flatMap(namedIn) : [node]);

/** The thing in which an end stands, and what stands before and after it in its own column of a row, or row of a column. Null where that is not all there is. */
function endIn(chain, common) {
  const inner = chain.slice(0, chain.indexOf(common));
  const holder = inner.findLast((node) => !isWrapper(node));
  if (!holder) return null;
  if (!isPlainFlow(holder)) {
    const isOtherLayout = holder.def.layout && !holder.framed;
    return isOtherLayout ? null : { node: holder, before: [], after: [] };
  }
  const kids = kidsNow(holder);
  const node = inner[inner.indexOf(holder) - 1];
  const i = kids.indexOf(node);
  if (i < 0 || isRow(holder) === isRow(common) || isPlainFlow(node)) return null;
  return { node, before: kids.slice(0, i), after: kids.slice(i + 1) };
}

/** A layout round one thing that changes nothing. */
const isWrapper = (node) => isPlainFlow(node) && kidsNow(node).length === 1;

function writeFlow(film, name, list) {
  const things = list.map((node) => write(film, node));
  return things.length > 1 ? `${name}(${things.join(', ')})` : things[0];
}

function write(film, node) {
  if (!isPlainFlow(node)) return bare(node, film, clock.t);
  return writeFlow(film, node.def.name, kidsNow(node));
}
