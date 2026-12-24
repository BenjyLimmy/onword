// How large what stands at a line and travels on it is, and the room the line needs for it.

import { sizeOf } from '../../layout/index.js';
import { clamp } from '../../part/index.js';
import { chipWidth, LOCKED_PX } from '../shared/message.js';
import { CHIP } from '../shared/way-words.js';

/** Px between two neighbours that a link joins: at `least`, beside what travels on it, and beside its words. */
const CLOSE = { across: { least: 104, load: 44, words: 36 }, down: { least: 84, load: 36 } };
const TIGHT = { across: { least: 120, load: 60, words: 48 }, down: { least: 96, load: 48 } };

/** How large the words are that stand at a line, and the things that travel on it: at scale 1. `chip`, `high`: words that are sent; `load`, `deep`: parts. */
export function travelSizes(link, pen) {
  const sent = [...link.ever];
  const { label } = link.tracks;
  const labels = label.values().filter((words) => typeof words === 'string' && words);
  const plain = sent.filter((m) => !m.load);
  const loads = sent.filter((m) => m.load).map(sizeOf);
  const widthOf = (m) => (m.now.locked ? LOCKED_PX : chipWidth(pen, m.text));
  return {
    label: Math.max(0, ...labels.map((words) => pen.measure(words, { size: 's', weight: 600 }))),
    chip: Math.max(0, ...plain.map(widthOf)),
    high: plain.length ? CHIP : 0,
    load: Math.max(0, ...loads.map((size) => size.w)),
    deep: Math.max(0, ...loads.map((size) => size.h)),
  };
}

/** The room of the largest thing that ever travels here, or null. */
export function largestLoad(link) {
  const count = link.ever.size;
  if (!count) return null;
  if (link.load?.n !== count) {
    const sent = [...link.ever];
    link.load = {
      n: count,
      w: Math.max(...sent.map((m) => (m.load ? sizeOf(m).w : (m.naturalSize?.w ?? 120)))),
      h: Math.max(...sent.map((m) => (m.load ? sizeOf(m).h : CHIP))),
    };
  }
  return link.load;
}

/** The room a link needs between two neighbours; `tight`: where the picture would else be drawn smaller than it should be; `close`: where it is too large for the frame. */
export function neededRoom(link, pen, across, { tight, close } = {}) {
  const { label, chip, high, load, deep } = travelSizes(link, pen);
  if (close || tight) {
    const px = (close ? CLOSE : TIGHT)[across ? 'across' : 'down'];
    if (across) return Math.max(px.least, Math.max(load, chip) + px.load, label + px.words);
    return Math.max(px.least, Math.max(deep, high) + px.load);
  }
  if (across) return Math.max(180, load + 60, chip * 1.35, label + 70);
  return Math.max(140, deep + 60, high + 84);
}

/** Three times what travels on it, so that one sees it go. */
export function wishedRoom(link, pen, across) {
  const { label, chip, high, load, deep } = travelSizes(link, pen);
  if (!across) return high || load ? Math.max(270, deep * 2.2) : 150;
  const travels = Math.max(chip, load);
  return Math.max(travels ? clamp(3 * travels, 360, 760) : 240, label + 120);
}
