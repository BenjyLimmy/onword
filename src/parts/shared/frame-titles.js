// The title of a frame: its size, the strip it stands in, its box, and one size for frames that are seen together.

import { framedHere } from '../../layout/index.js';
import { PX, parentAt, rig } from '../../part/index.js';
import { boxesOverlap } from './box-overlap.js';
import { widestWords } from './word-widths.js';

/** Px round the things in a frame; the close ones in a picture that is too large otherwise. */
const ROOMY_PAD = { side: 40, bottom: 40, strip: 88, over: 48 };
const CLOSE_PAD = { side: 24, bottom: 24, strip: 72, over: 32 };
/** Px of a title: the first of these for which the frame has room as it is. */
const LARGER_TITLES_PX = [52, 46, PX.s];
const TITLE_WEIGHT = 600;

export const padOf = (node) => (node.close ? CLOSE_PAD : ROOMY_PAD);
export const isFolded = (s) => s.folded > 0.5;

/** Px of a title for which the frame has made room: what `size` says, or the least. */
export const titleSize = (node) => PX[node.tracks.size.target()] ?? PX.s;

/** The strip over the things in a frame, for a title of so many px. The larger titles stand in that of the least one. */
const titleStrip = (node, px = titleSize(node)) =>
  Math.max(padOf(node).strip, px + padOf(node).over);

export function framePad(node) {
  if (!framedHere(node)) return { side: 0, top: 0, bottom: 0 };
  const { side, bottom } = padOf(node);
  return { side, top: titleStrip(node), bottom };
}

/** The middle of the title, under the edge of the frame. */
export const titleMiddle = (node, px) =>
  titleStrip(node) / 2 + 2 - Math.max(0, px - titleSize(node)) / 4;

/** Where the title of this frame stands, which has the box `{ x, y }`. `most`: how wide it gets in this picture; what goes past it keeps clear of that, and need not move when the title does get longer. */
export function titleBox(pen, node, { x, y }, px = titlePx(node)) {
  const style = { size: px, weight: TITLE_WEIGHT };
  const w = pen.measure(String(node.now.label), style);
  return {
    x: x + padOf(node).side,
    y: y + titleMiddle(node, px) - px * 0.55,
    w,
    h: px * 1.1,
    most: Math.max(w, widestWords(pen, node, 'label', style)),
  };
}

/** Px of a title. Without a size of its own it is as large as its frame lets it be at every moment of the film, equal to those of all frames that are ever seen with it and stand as deep as it does, and no larger than that of a frame round it. */
export function titlePx(node) {
  if (PX[node.tracks.size.target()]) return titleSize(node);
  rig.film.titles ??= evenTitles(rig.film);
  return rig.film.titles.px.get(node) ?? PX.s;
}

/** Whether the title of this frame was made larger than it need be, and a thing with this box passes over it only for that. */
export const isUnderLargerTitle = (pen, node, at, box) =>
  rig.film.titles?.px.get(node) > PX.s &&
  boxesOverlap(box, titleBox(pen, node, at)) &&
  !boxesOverlap(box, titleBox(pen, node, at, PX.s));

/** Takes the titles of these frames back to the least size. */
export function shrinkTitles(nodes) {
  const { titles } = rig.film;
  for (const node of nodes) titles.px.set(node, PX.s);
  makeEven(titles);
}

/** The sizes `px` of all titles without one of their own; `groups`: frames whose titles are equal; `around`: the titled frames round each. */
function evenTitles(film) {
  const pen = film.pen();
  const frames = film.nodes.filter(
    ({ def, homes, tracks: { size, label } }) =>
      def.layout && homes.length && !PX[size.target()] && label.values().some(Boolean),
  );
  const px = new Map(frames.map((node) => [node, largestTitle(pen, node)]));
  const titledFrameRound = (node, t) => {
    let up = parentAt(node, t);
    while (up && !(px.has(up) && up.tracks.label.target(t))) up = parentAt(up, t);
    return up ?? null;
  };
  const around = new Map(
    frames.map((node) => [
      node,
      node.homes.map(({ t }) => titledFrameRound(node, t)).filter(Boolean),
    ]),
  );
  return makeEven({ px, around, groups: framesSeenTogether(frames, titledFrameRound) });
}

/** Px of the title for which a frame has room whenever its place, its words or its form change. */
function largestTitle(pen, node) {
  const { label, folded } = node.tracks;
  let most = LARGER_TITLES_PX[0];
  for (const { t, slot } of node.homes) {
    if (!slot) continue;
    const changing = [slot, label, folded, node.hug].filter(Boolean);
    const times = [t, ...changing.flatMap((track) => track.keys.map((k) => k.t))];
    most = Math.min(most, ...times.map((at) => roomForTitle(pen, node, slot, at)));
  }
  return LARGER_TITLES_PX.find((px) => px <= most) ?? PX.s;
}

function roomForTitle(pen, node, slot, t) {
  const { label, folded } = node.tracks;
  const words = label.target(t);
  const room = slot.target(t)?.[2];
  const [left, , right] = node.hug?.target(t) ?? [0, 0, 0];
  const wide = room && room - left - right;
  if (!words || !wide || folded.target(t) > 0.5) return Infinity;
  const at100 = pen.measure(String(words), { size: 100, weight: TITLE_WEIGHT });
  return ((wide - 2 * padOf(node).side) / at100) * 100;
}

/** The groups of frames with a title that are on the stage at the same time and stand equally deep in others. */
function framesSeenTogether(frames, titledFrameRound) {
  const depthOf = (node, t) => {
    const up = titledFrameRound(node, t);
    return up ? 1 + depthOf(up, t) : 0;
  };
  const changes = frames.flatMap(({ homes, seen, tracks }) =>
    [...homes, ...seen.keys, ...tracks.label.keys].map((k) => k.t + (k.d ?? 0) + 0.01),
  );
  const groups = new Map();
  for (const t of new Set([0, ...changes])) {
    const there = frames.filter((node) => node.tracks.label.target(t) && isThere(node, t));
    for (const group of Map.groupBy(there, (node) => depthOf(node, t)).values())
      if (group.length > 1) groups.set(group.map((node) => node.id).join(), group);
  }
  return [...groups.values()];
}

function isThere(node, t) {
  for (let up = node; up; up = parentAt(up, t))
    if (!up.seen.target(t) || !up.homes.some((h) => h.t <= t)) return false;
  return true;
}

/** Lowers titles until those of a group are equal and none is larger than that of a frame round it. */
function makeEven(titles) {
  const { px, groups, around } = titles;
  const total = () => [...px.values()].reduce((a, b) => a + b, 0);
  let before = -1;
  let now = 0;
  while (now !== before) {
    before = now;
    for (const group of groups) {
      const least = Math.min(...group.map((node) => px.get(node)));
      for (const node of group) px.set(node, least);
    }
    for (const [node, frames] of around)
      px.set(node, Math.min(px.get(node), ...frames.map((frame) => px.get(frame))));
    now = total();
  }
  return titles;
}

/** Folded, it is a box like the largest of the boxes in it: its size is part of theirs. */
export function foldedSize(node) {
  const names = Object.keys(PX);
  const sizes = [];
  const collect = (frame) => {
    for (const kid of frame.pieces) {
      if (kid.def.layout) collect(kid);
      else if (kid.def.name === 'box') sizes.push(names.indexOf(kid.tracks.size.target()));
    }
  };
  collect(node);
  return names[Math.max(...sizes, 1)];
}
