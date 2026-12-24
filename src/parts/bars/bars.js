// The part `bars`: a few amounts beside each other.

import { isLive, isOptions, Node, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { ADD_OPTIONS, followMembers, inOrder } from '../shared/order.js';
import { ordered } from '../shared/ordered-verbs.js';
import { bar, NAME_ROOM_PX } from './bar.js';
import { labelRoom, labelWidth, writeLabel } from './label.js';
import { amountNow, share } from './share.js';

const WIDEST_BAR_PX = 420;

/** [[name, amount], ...] for what an author hands in, null when it is nothing of the kind. */
function pairsOf(given) {
  if (typeof given === 'number') return [['', given]];
  if (Array.isArray(given)) {
    return typeof given[0] === 'string' ? [given] : given.map((v) => ['', v]);
  }
  return given && typeof given === 'object' ? Object.entries(given) : null;
}

/** A bar of one amount, or of several that lie on each other in it: { interest: 3, repaid: 5 }. */
function barOf(name, value) {
  if (!isOptions(value)) return bar(name, value);
  const shares = Object.entries(value).map(([what, amount]) => share(what, amount));
  const node = bar(name, () => shares.reduce((sum, kid) => sum + amountNow(kid), 0));
  for (const kid of shares) kid.bar = node;
  node.setKids(shares);
  return node;
}

function wrapBars(given) {
  if (given instanceof Node) {
    given.chart = this;
    return [given];
  }
  const pairs = pairsOf(given);
  if (!pairs) {
    problem(`${quote(given)} is not a bar`, 'write { name: 3 }, or a number');
    return [];
  }
  return pairs.map(([name, value]) => {
    if (value < 0) {
      problem(
        `the bar ${quote(name || value)} is below zero`,
        'bars start at zero: show the amounts, and say which way in the name',
      );
    }
    const node = barOf(name, value);
    node.chart = this;
    return node;
  });
}

export const bars = part('bars', {
  doc: `bars({ name: 3, other: 5 }, { unit, max, digits, label, as }) or bars([5, 2, 8]): amounts beside each other on one scale, which is the largest amount of the film, or max. The label stands under them.
An amount may be made of several: bars({ rate: { interest: 3, repaid: 5 } }), and .at('rate', 'interest') is one of them.
0 is an amount and has its number; null is none yet: the name stands alone until .to(9).
.at('name').to(9) grows while the words about it are said; an amount may be a function. .at(2) is the second bar: .as() .mark().
.to({ name: 4, other: 1 }) gives all of them, in this order. .push({ third: 2 }) .insert(1, {...}) .pop() .shift().
.swap(i, j): both are picked up and change places. .keep([2, 3]) or .keep('network'): only these stay. .sort() by size. .walk(i, j, (n) => ...).`,
  example: `const wait = bars({ disk: 12, network: 30, waiting: null }, { unit: 'ms', label: 'where the time goes' });
show(wait);
say\`The disk is quick, and \${() => wait.at('network').mark()}so is the network.\`;
say\`But \${() => { wait.at('waiting').as('slow'); wait.at('waiting').to(190); }}most of the time is spent waiting in line.\`;
say\`Largest first, \${() => wait.sort((a, b) => b - a)}it is plain where to begin.\`;`,
  colours: { slow: 'red' },
  args: ['values'],
  props: { unit: ['fixed', ''], max: 'fixed', digits: 'fixed' },
  options: ADD_OPTIONS,
  objects: { push: 1, insert: 2, to: 1 },
  inner: ['setKids'],
  ownLabel: true,
  make({ values = {} }) {
    this.setKids(wrapBars.call(this, values));
  },
  size(pen, s) {
    const n = Math.max(1, s.kids.length);
    const widest = (widthOf) => Math.max(120, ...s.kids.map(widthOf));
    const high = { s: 340, m: 480, l: 640, xl: 760 }[s.size] ?? 480;
    const stretch = { s: 0.8, l: 1.3, xl: 1.6 }[s.size] ?? 1;
    const foot = labelRoom(this, s);
    const least = Math.max(n * widest((kid) => kid.min[0]), labelWidth(this, pen, s));
    return {
      w: Math.max(least, n * widest((kid) => kid.w) * stretch),
      h: high + foot,
      min: [least, Math.min(260, high) + foot],
      max: [Math.max(least, n * widest((kid) => kid.max[0])), (s.size === 's' ? high : 760) + foot],
    };
  },
  arrange(_pen, s) {
    const { one, left } = rowOfBars(s.w, s.kids.length);
    const h = s.h - labelRoom(this, s);
    return s.kids.map((_, i) => ({ x: left + i * one, y: 0, w: one, h }));
  },
  draw(pen, s) {
    const left = followMembers(this, s.t, (kids) => rowOfBars(s.w, kids.length).left);
    const foot = labelRoom(this, s);
    const base = s.h - foot - NAME_ROOM_PX;
    pen.line(left, base + 2, s.w - left, base + 2, { stroke: 'faint', width: 4 });
    if (!s.label) return;
    const hasNames = this.pieces.some((kid) => kid.now.name);
    writeLabel(this, pen, s, hasNames ? s.h - foot / 2 : base + 14 + foot / 2);
  },
  wrap: wrapBars,
  same: [(kid, v) => (v.length ? kid.now.name === v[0] : kid.text === String(v))],
  values(given) {
    const isNamed = given && typeof given === 'object' && !Array.isArray(given);
    return isNamed ? Object.entries(given) : given;
  },
  becomes(kid, v) {
    const to = Array.isArray(v) ? v[1] : v;
    if (isOptions(to) || kid.text !== String(to)) kid.to(to);
  },
  key(kid) {
    const value = kid.tracks.value.target();
    return isLive(value) ? value() : value;
  },
  find(key, share) {
    const row = inOrder(this);
    const found =
      typeof key === 'number' ? row[key - 1] : row.find((kid) => kid.now.name === String(key));
    return share === undefined || !found ? found : found.at(share);
  },
  keys() {
    return inOrder(this).map((kid, i) => kid.now.name || i + 1);
  },
  verbs: {
    ...ordered,
  },
});

/**
 * The place of each, when there are n of them: beside each
 * other in the middle, not at the two ends of the room.
 */
function rowOfBars(w, n) {
  const count = Math.max(1, n);
  const one = Math.min(w / count, WIDEST_BAR_PX);
  return { one, left: (w - one * count) / 2 };
}
