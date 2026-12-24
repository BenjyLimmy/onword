// How large what stands at a line and travels on it is, and the room the line needs for it.

import { sizeOf } from '../../layout/index.js';
import { clamp } from '../../part/index.js';
import { chipWidth, LOCKED_PX } from '../shared/message.js';
import { CHIP } from '../shared/way-words.js';
import { sizeOfMarks } from './traffic.js';
import { roomForWaiting } from './traffic-road.js';

/** More than this a line of those that wait does not take from the parts. */
const MOST_WAITING_PX = { across: 1200, down: 520 };
/** So long a line shows that something goes on it. */
const TRAFFIC_PX = 360;
/** And so long a road on which one looks at those that wait. */
const ROAD_PX = 1000;

const broadOf = ({ road = 0, px }) => Math.max(road, px);
const marksOn = ({ traffic }) => (traffic ? broadOf(sizeOfMarks(traffic)) : 0);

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
    high: Math.max(plain.length ? CHIP : 0, marksOn(link)),
    load: Math.max(0, ...loads.map((size) => size.w)),
    deep: Math.max(0, ...loads.map((size) => size.h)),
  };
}

/** The room of the largest thing that ever travels here, or null. */
export function largestLoad(link) {
  const sent = largestSent(link);
  const px = marksOn(link);
  if (!px) return sent;
  return { w: Math.max(px, sent?.w ?? 0), h: Math.max(px, sent?.h ?? 0) };
}

function largestSent(link) {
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
  const waiting = clamp(roomForWaiting(link), 0, MOST_WAITING_PX[across ? 'across' : 'down']);
  if (close || tight) {
    const px = (close ? CLOSE : TIGHT)[across ? 'across' : 'down'];
    if (across)
      return Math.max(px.least, Math.max(load, chip) + px.load, label + px.words, waiting);
    return Math.max(px.least, Math.max(deep, high) + px.load, waiting);
  }
  if (across) return Math.max(180, load + 60, chip * 1.35, label + 70, waiting);
  return Math.max(140, deep + 60, high + 84, waiting);
}

/** So long that one sees the traffic go, and the line of those that wait grow. */
const wishedForTraffic = ({ traffic }) => (sizeOfMarks(traffic).road ? ROAD_PX : TRAFFIC_PX);

/** Three times what travels on it, so that one sees it go. */
export function wishedRoom(link, pen, across) {
  const { label, chip, high, load, deep } = travelSizes(link, pen);
  if (!across) return high || load ? Math.max(270, deep * 2.2) : 150;
  const travels = Math.max(chip, load);
  const least = travels ? clamp(3 * travels, 360, 760) : 240;
  return Math.max(least, label + 120, link.traffic ? wishedForTraffic(link) : 0);
}
