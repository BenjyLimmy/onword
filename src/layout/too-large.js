// What the author is told about a picture that is too large, or too low.

import { STAGE } from '../draw/index.js';
import { current, secondsShown } from './current.js';
import { gapBetween } from './lines.js';
import { BARE_LINE, FRAME, STAGE_HIGH, STEPS } from './measures.js';
import { natural } from './natural.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** Axis 0 is across, 1 down. */
const flowsAlong = (node, axis) =>
  node.def.name === (axis ? 'col' : 'row') || (axis && node.stacked);

/** What stands in a layout at t and was measured with this picture. */
const measuredKids = (node, t) =>
  node.members.target(t).filter((kid) => !kid.def.rect && kid.naturalSize?.id === current.id);

/** Says what can fill a frame that is mostly empty; only what helps here. */
export function reportTooLow(film, picture, root) {
  const parts = [];
  const leaves = (node) => {
    if (node.def.layout && !node.def.lanes) node.members.target(current.t1 - 0.01).forEach(leaves);
    else parts.push(node);
  };
  leaves(root);
  film.problem(
    `this picture uses ${Math.round((100 * picture.high) / STAGE_HIGH)} % of the frame's height for ${Math.round(secondsShown())} s, and is too wide to be shown larger`,
    fillerFor(root, parts),
    picture.site,
    'low',
  );
}

function fillerFor(root, parts) {
  const strip = parts.find(
    (node) => node.def.name === 'list' && node.tracks.across?.target() && node.kids.length > 5,
  );
  if (strip)
    return `wrap ${strip.title}: list([...], { across: true, columns: ${Math.ceil(strip.kids.length / 2)} }), or show below it what builds up`;
  return root.def.name === 'row' && parts.length > 2
    ? 'put some of the parts in a col, or show below them what builds up'
    : 'show below it what builds up, or what it means';
}

/**
 * What makes a picture this high (axis 1) or wide, from the outside in: 'col 1010 = box "a" 265 +
 * row "node 1" 589 + 156 for the line with "GET /" (96 without the word); row "node 1" 589 = …'. In
 * px at scale 1; `least`: of everything as small as it goes.
 */
function sizeChain(root, axis, t, least = false) {
  const px = (node) =>
    Math.round((least ? node.naturalSize?.min[axis] : node.naturalSize?.[axis ? 'h' : 'w']) ?? 0);
  const out = [];
  let node = root;
  while (node?.def.layout && !node.def.lanes && out.length < 3) {
    const kids = measuredKids(node, t);
    if (!kids.length) break;
    const most = kids.reduce((a, b) => (px(a) >= px(b) ? a : b));
    const link = sizeChainLink(node, kids, most, axis, px);
    if (link) out.push(link);
    node = most;
  }
  return out.join('; ');
}

const nameIn = (node) => (node.def.layout && !node.framed ? node.def.name : node.title);

/** One layout of that chain, or null when it adds nothing to its largest kid. */
function sizeChainLink(node, kids, most, axis, px) {
  const own = `${nameIn(node)} ${px(node)} = `;
  if (node.def.name === 'grid') {
    const n = node.now.columns;
    const lines = axis ? Math.ceil(kids.length / n) : Math.min(n, kids.length);
    return `${own}${lines} ${axis ? 'rows, the highest' : 'columns, the widest'} ${nameIn(most)} ${px(most)}`;
  }
  const flows = flowsAlong(node, axis);
  const counted = flows ? kids : [most];
  const gaps = flows ? lineGaps(node, kids, axis) : [];
  const rest = px(node) - sum(counted.map(px)) - sum(gaps.map((g) => g.px));
  if (rest <= 8 && (!flows || kids.length < 2)) return null;
  const terms = [...counted.map((k) => `${nameIn(k)} ${px(k)}`), ...gaps.map((g) => g.text)];
  if (rest > 8) terms.push(`${rest} ${node.framed ? 'for its frame and gaps' : 'for gaps'}`);
  return own + terms.join(' + ');
}

/** The gaps between these kids through which a line runs, in words. */
function lineGaps(node, kids, axis) {
  const bare = bareGap()[axis];
  return kids.slice(1).flatMap((k, i) => {
    const { least, by } = gapBetween(kids[i], k, !axis, node.now.gap);
    if (!by) return [];
    const px = Math.round(least);
    const word = least > bare + 0.5 && longestWord(by, !axis);
    const ends = by.ends.slice(0, 2).map((e) => e.title);
    const what = word
      ? `with "${word}" (${bare} without the word)`
      : `between ${ends.join(' and ')}`;
    return [{ px, text: `${px} for the line ${what}` }];
  });
}

function bareGap() {
  if (current.close) return BARE_LINE.close;
  return current.tight ? BARE_LINE.tight : BARE_LINE.normal;
}

/** What travels on a line, or its label, makes a gap as long as it is. */
function longestWord(link, across) {
  const wide = (s) => current.pen.measure(String(s), { size: 's', weight: 600 });
  const widest = (list) => list.filter(Boolean).sort((a, b) => wide(b) - wide(a))[0];
  const { label } = link.tracks;
  const words = label.values().filter((x) => typeof x === 'string');
  const longestLabel = across && widest(words);
  if (longestLabel && wide(longestLabel) + 48 > link.def.tag.call(link, current.pen, across) + 60)
    return longestLabel;
  const sent = [...link.ever].map((m) => m.text || m.load?.title.replace(/^\w+ "(.*)"$/, '$1'));
  return widest(sent) ?? longestLabel;
}

export function explainScale(list, sizes, k, picture) {
  const { frame } = current;
  const shares = sizes.map((s) => Math.max((s.w * STEPS[4]) / frame.w, (s.h * STEPS[4]) / frame.h));
  const i = shares.indexOf(Math.max(...shares));
  const s = sizes[i];
  const axis = s.h / frame.h > s.w / frame.w ? 1 : 0;
  const need = Math.round(axis ? s.h - frame.h : s.w - frame.w);
  const phase = list[i];
  current.phase = phase;
  natural(phase.root, phase.t);
  const decides = `this picture is drawn at ${Math.round(k * 100)} %, its ${axis ? 'height' : 'width'} decides`;
  const less = need > 0 ? `: ${need} px less and it is drawn at 100 %` : '';
  picture.small = {
    site: picture.site,
    t: picture.t,
    text: `${decides}${less}. ${sizeChain(phase.root, axis, phase.times.at(-1))}`,
  };
}

export function reportTooLarge(film, states, { site }) {
  const { frame } = current;
  const share = ({ size }) => Math.max(size.min[0] / frame.w, size.min[1] / frame.h);
  const worst = states.reduce((a, b) => (share(b) > share(a) ? b : a));
  const { size, root, t } = worst;
  const axis = size.min[0] / frame.w > size.min[1] / frame.h ? 0 : 1;
  const room = (axis ? frame.h : frame.w) / 0.9;
  current.phase = worst.phase;
  natural(root, worst.phase.t);
  const over = size.min[axis] - room;
  const came = lateComer(root, axis, over);
  const since = came ? `with ${came.title}, which comes at ${came.homes[0].t.toFixed(1)} s, ` : '';
  film.problem(
    `${since}this picture is ${axis ? 'taller' : 'wider'} than the frame by ${Math.ceil(over)} px, with all in it as small as it may be`,
    repairFor(root, axis, t, over, room),
    site,
  );
}

function repairFor(root, axis, t, over, room) {
  if (axis && root.def.lanes) return 'show a second sequence over the same parts for the rest';
  const drawing = onlyDrawing(root, t);
  if (drawing) {
    return `draw ${drawing.title} on ${FRAME.w} x ${FRAME.h} px or less, or on ${STAGE.w} x ${STAGE.h}: that is the whole picture, and what is drawn may run off it`;
  }
  const chain = sizeChain(root, axis, t, true);
  return `${takeOutAdvice(root, axis, t, over)}put some of it in a ${axis ? 'row' : 'col'}, or show it in two pictures; the least it needs, where the frame has ${Math.round(room)} px: ${chain}${linedUp(root, axis, t)}`;
}

/** The drawing of the film's own that is all there is in this picture. */
function onlyDrawing(node, t) {
  if (!node.def.layout) return node.def.name === 'custom' ? node : null;
  const kids = measuredKids(node, t);
  return kids.length === 1 ? onlyDrawing(kids[0], t) : null;
}

/** What came into a picture later, and without which it fits. */
function lateComer(node, axis, over) {
  if (node.def.layout && !node.def.lanes) {
    for (const kid of node.ever) {
      const found = lateComer(kid, axis, over);
      if (found) return found;
    }
    return null;
  }
  const since = node.homes[0]?.t;
  return node.naturalSize?.min[axis] >= over && since > current.t0 + 0.01 && since < current.t1
    ? node
    : null;
}

function takeOutAdvice(root, axis, t, over) {
  const { largest, out } = findRemovable(root, axis, t, over);
  if (!out.length) return '';
  const names = out.map((node) => node.title).join(' and ');
  const other = out.includes(largest)
    ? ''
    : ` (the largest is ${largest.title}, ${Math.round(largest.naturalSize.min[axis])} px)`;
  return `take out ${names}${other}, `;
}

/** What it costs that things are lined up as a grid. */
function linedUp(root, axis, t) {
  const find = (node) => {
    if (!node.def.layout) return null;
    if (node.lined?.axis === axis) return node.lined;
    for (const kid of node.members.target(t)) {
      const found = find(kid);
      if (found) return found;
    }
    return null;
  };
  const lined = find(root);
  if (!lined) return '';
  const names = lined.kids.slice(0, 2).map((node) => node.title);
  return `; ${names.join(' and ')} are lined up as a grid, which takes ${Math.round(lined.more)} px of it: remove lined: true to undo that`;
}

/**
 * What can be taken out of a picture that is so many px too large: the smallest part that is
 * enough, or as many of the largest as it takes; and the largest of all.
 */
function findRemovable(root, axis, t, over) {
  const px = (node) => node.naturalSize?.min[axis] ?? 0;
  const { all, flow } = stackedAlong(root, axis, t, over, px);
  const named = (node) => !node.def.layout || node.framed;
  const [largest] = all.filter(named).sort((a, b) => px(b) - px(a));
  const [one] = all.filter((n) => named(n) && px(n) >= over).sort((a, b) => px(a) - px(b));
  return { largest, out: one ? [one] : firstEnough(flow.filter(named), px, over) };
}

/**
 * All things whose px add up along this axis, and `flow`: those of the outermost layout that has
 * several of them.
 */
function stackedAlong(root, axis, t, over, px) {
  const all = [];
  let flow = [];
  const walk = (node, outermost) => {
    if (!node.def.layout || node.def.lanes) return;
    const kids = measuredKids(node, t).sort((a, b) => px(b) - px(a));
    if (!flowsAlong(node, axis)) {
      // beside each other in the other direction only the longest counts
      if (kids.length && leadOf(kids, px) >= over) walk(kids[0], outermost);
      return;
    }
    const several = kids.length > 1;
    if (several) all.push(...kids);
    if (several && outermost) flow = kids;
    for (const kid of kids) walk(kid, outermost && !several);
  };
  walk(root, true);
  return { all, flow };
}

/** How many px the first is longer than the second. */
const leadOf = ([first, second], px) => px(first) - (second ? px(second) : 0);

/** As many of the first of a list as are together so many px, or none when all are not enough. */
function firstEnough(list, px, over) {
  const out = [];
  for (const n of list) if (sum(out.map(px)) < over) out.push(n);
  return sum(out.map(px)) >= over ? out : [];
}
