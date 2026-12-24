// Things in a layout that stand level: cards of one height, and frames side by side whose contents line up.

import { clock } from '../../time/index.js';
import { foldedSize, framePad } from '../shared/frame-titles.js';
import { total } from './gaps.js';

/** Px by which nobody sees that something is longer. */
export const UNSEEN_PX = 8;

const isFolded = (node) => node.tracks.folded.target(clock.t) > 0.5;

/** Where the middle of a part's body is across the flow: a label above does not push it off the line. */
export function middleAcross(kid, axis, size) {
  const { pad } = kid.node.naturalSize;
  return axis ? (pad.top + size - pad.bottom) / 2 : (pad.left + size - pad.right) / 2;
}

/** Keeps the shape of a part that has one, in the box it was given. The shape is that of its body: a label or a brace beside it takes the same room at any size. */
export function keepShape(kid, w, h) {
  if (!kid.ratio) return [w, h];
  const { pad } = kid.node.naturalSize;
  const besideW = pad.left + pad.right;
  const besideH = pad.top + pad.bottom;
  const bodyW = kid.w - besideW;
  const bodyH = kid.h - besideH;
  const k = Math.max(0.05, Math.min((w - besideW) / bodyW, (h - besideH) / bodyH));
  return [bodyW * k + besideW, bodyH * k + besideH];
}

/** Boxes of one size that stand in a row are cards, and so is a frame that is folded: all as high as the highest. */
export function asCards(kids) {
  return kids.map((kid) => {
    const size = cardSize(kid);
    if (size === null) return kid;
    return asHighAs(
      kids.filter((k) => cardSize(k) === size),
      kid,
    );
  });
}

/**
 * Lists beside each other begin at one height, or as stacks end at one: each gets the room of the
 * longest, also that for what is still to come.
 */
export function levelLists(kids) {
  const kindOf = ({ all, node: { def, tracks } }) =>
    all || def.name !== 'list' || tracks.across.target()
      ? null
      : `${tracks.size.target()} ${tracks.up.target()}`;
  return kids.map((kid) => {
    const kind = kindOf(kid);
    const alike = kind ? kids.filter((k) => kindOf(k) === kind) : [];
    return alike.length > 1 ? asHighAs(alike, kid) : kid;
  });
}

const bodyHeight = (kid) => {
  const { pad } = kid.node.naturalSize;
  return kid.h - pad.top - pad.bottom;
};

/** A kid with the height of the highest of these, not counting labels. */
function asHighAs(kids, kid) {
  const { pad } = kid.node.naturalSize;
  const h = Math.max(...kids.map(bodyHeight)) + pad.top + pad.bottom;
  return h === kid.h ? kid : { ...kid, h, min: [kid.min[0], h], max: [kid.max[0], h] };
}

/** The size by which a thing is a card, or null. */
function cardSize({ all, node }) {
  if (all) return null;
  if (node.def.name === 'box') return node.tracks.size.target();
  return node.framed && isFolded(node) ? foldedSize(node) : null;
}

/** What stands round the content of a flow along `axis`: what it holds, its label, its frame. */
export function bodyMargins({ node }, axis) {
  const { pad } = node.naturalSize;
  const frame = framePad(node);
  return axis
    ? [pad.top + frame.top, pad.bottom + frame.bottom]
    : [pad.left + frame.side, pad.right + frame.side];
}

/**
 * Rows in a column, and columns in a row, with equally many things in them can be a grid: the things stand under each other and level. They are one by themselves where that makes
 * the longest of them no longer, and with `lined: true` in any case; `lined: false` never.
 * Returns the kids with the room this takes, and in `shared` what each of them needs to know when it places its own.
 */
export function alignedGrid(kids, axis, lined) {
  const inner = 1 - axis; // the direction in which those kids place theirs
  const long = inner ? 'h' : 'w';
  const lines = kids.filter((kid) => isLineOfGrid(kid, axis ? 'row' : 'col'));
  const notAligned = { kids, shared: null, isMember: () => false };
  if (lined === false || !haveEquallyMany(lines)) return notAligned;

  const shared = sharedPlaces(
    lines.map((kid) => kid.node.inside),
    inner,
    long,
  );
  const lengthOf = (size, room) =>
    total(shared.items.map(size)) + total(shared.between.map((g) => g[room]));
  const content = lengthOf((item) => item.w, 'least');
  const least = lengthOf((item) => item.min[0], 'least');
  const most = lengthOf((item) => item.max[0], 'wish');
  const longest = Math.max(...lines.map((kid) => content + total(bodyMargins(kid, inner))));
  const more = longest - Math.max(...lines.map((kid) => kid[long]));
  if (more > UNSEEN_PX && !lined) return notAligned;

  const withRoom = (kid) => {
    if (!lines.includes(kid)) return kid;
    const [before, after] = bodyMargins(kid, inner);
    const size = Math.max(kid[long], content + before + after);
    const min = [...kid.min];
    const max = [...kid.max];
    min[inner] = Math.max(min[inner], least + before + after);
    max[inner] = Math.max(max[inner], most + before + after, size);
    return { ...kid, [long]: size, min, max };
  };
  return {
    shared,
    more,
    lines,
    isMember: (i) => lines.includes(kids[i]),
    kids: kids.map(withRoom),
  };
}

const isLineOfGrid = ({ all, node }, kind) =>
  !all && node.def.name === kind && node.inside?.kids.length > 1 && !isFolded(node);

const haveEquallyMany = (lines) =>
  lines.length > 1 &&
  lines.every(({ node }) => node.inside.kids.length === lines[0].node.inside.kids.length);

/** The places that lines of a grid have in common: { items, between }. The bodies in one place are level: what one of them holds beside it, or will hold, moves none of them off the line. */
function sharedPlaces(lines, axis, long) {
  const most = (f) => Math.max(...lines.map(f));
  const items = lines[0].kids.map((_, i) => {
    const roomFor = (size) => {
      const middle = ({ kids }) => middleAcross(kids[i], axis, size(kids[i]));
      return most(middle) + most((line) => size(line.kids[i]) - middle(line));
    };
    const least = roomFor((kid) => kid.min[axis]);
    const span = Math.max(
      least,
      roomFor((kid) => kid[long]),
    );
    const widest = Math.max(
      roomFor((kid) => kid.max[axis]),
      span,
    );
    return {
      w: span,
      h: span,
      min: [least, least],
      max: [widest, widest],
      over: lines.map((line) => line.kids[i]),
    };
  });
  const between = lines[0].between.map((_, i) => ({
    least: most((line) => line.between[i].least),
    wish: most((line) => line.between[i].wish),
  }));
  return { items, between };
}
