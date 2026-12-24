// Everything that is asked of one moment.
import { called, short } from '../problems.js';
import { isDrawing } from './drawing-repairs.js';
import { boundsOf, itemsOf, shareIn } from './drawn-items.js';
import { reportCrossedWords, reportOverlaps, reportTextsOnTexts } from './overlap.js';
import { isAlone, noteSmallWords, reportLostSize, reportWideWords, SMALLEST_PX } from './size.js';
import { isInMessage, parentAt, partOnStage } from './where.js';
import { atTime } from './wording.js';

const FRAME = { width: 1920, height: 1080 };
const SCREEN = { x0: 0, y0: 0, x1: FRAME.width, y1: FRAME.height };
const MARGIN_PX = 24;

/** What can be seen at t, but for what is on its way in a message: { node, entry, items }[]. */
function seenAt(film, t) {
  const list = [];
  for (const entry of film.seen(t)) {
    const { node, op, alpha } = entry;
    if (alpha < 0.5 || !op || node.def.layout || isInMessage(node, t)) continue;
    const items = itemsOf(entry).filter((item) => item.alpha >= 0.5);
    if (items.length) list.push({ node, entry, items });
  }
  return list;
}

const isLoose = (node) => node.def.overlay || node.def.carrier;

const LEFT = 0.4; // of its way: until then a message lies on what it comes from

const isJustLeaving = (node, t) =>
  !!node.tracks.go?.keys.some((key) => key.d && t > key.t && t < key.t + LEFT * key.d);

/** The box of every part on the stage, and what is drawn in it: [part, box, items][]. */
function boxesOf(resting, t) {
  const parts = new Map();
  for (const { node, items } of resting) {
    if (isLoose(node) || !items.length) continue;
    const part = partOnStage(node, t);
    if (parentAt(part, t)?.def.overlay) continue;
    parts.set(part, [...(parts.get(part) ?? []), ...items]);
  }
  return [...parts].map(([part, items]) => [part, boundsOf(items), items]);
}

/** Whether the whole picture is in the frame, not a part of it. */
const isAtHome = (film, t) =>
  film.camera.keys.length === 0 || film.at(t, () => film.camera.at(t))[2] === 1;

/** While the camera flies, everything is on its way. */
const isFlying = (film, t) =>
  film.camera.keys.some((key) => key.d && t > key.t + 0.01 && t < key.t + key.d - 0.01);

/** What has to be inside the picture: of a drawing of the film's own only the words, the rest may run off as a road or a sky does. */
const kept = (resting) =>
  resting.map(({ node, items }) => {
    if (node.def.name !== 'custom') return { node, items };
    // too small to be read, they are told of as that, or the camera goes there later
    const isRead = ({ kind, size }) => kind === 'text' && size >= SMALLEST_PX / 2;
    return { node, items: items.filter(isRead) };
  });

const pastEdge = (box) =>
  Math.max(
    MARGIN_PX - box.x0,
    MARGIN_PX - box.y0,
    box.x1 - FRAME.width + MARGIN_PX,
    box.y1 - FRAME.height + MARGIN_PX,
  );

/**
 * Words that are written for the camera, too small to be read without it, and do not fit on the
 * screen when it is there. What is large enough for the whole picture may be cut close by.
 */
function reportCutWords(film, resting, t) {
  for (const { node, entry } of resting) {
    if (!isDrawing(node) || film.at(t, () => film.isDocked(node))) continue;
    const nearness = film.at(t, () => film.camera.at(t))[2];
    for (const item of itemsOf({ ...entry, window: null })) {
      if (item.kind !== 'text' || item.alpha < 0.5) continue;
      if (item.size < SMALLEST_PX / 2 || item.size / nearness >= SMALLEST_PX / 2) continue;
      const past = pastEdge(item) - MARGIN_PX;
      if (past <= 1 || shareIn(SCREEN, item) < 0.4) continue;
      film.problem(
        `"${short(item.text)}" in ${called(node, film)} reaches ${Math.round(past)} px past the edge while the camera is near, ${atTime(t)}`,
        'write it further in, to the other side of what it names, or let the camera go to a larger place',
        node.site,
        `edge ${node.id} ${item.text}`,
      );
    }
  }
}

function edgeRepair(film, node, t, word) {
  if (word) {
    return `write it further in: the words of a drawing stay ${MARGIN_PX} px inside the screen, all else may run off`;
  }
  if (isAlone(film, node, t)) {
    return 'make it smaller or take something out of it: nothing else stands in its way';
  }
  return 'show fewer things beside it, or split this picture in two';
}

function reportPastEdge(film, boxes, t) {
  for (const [node, box, items] of boxes) {
    const past = pastEdge(box);
    if (past <= 1) continue;
    const word = isDrawing(node) && items?.find((item) => pastEdge(item) === past);
    const inWords = word ? `"${short(word.text)}" in ` : '';
    film.problem(
      `${inWords}${called(node, film)} reaches ${Math.round(past)} px past the edge ${atTime(t)}`,
      edgeRepair(film, node, t, word),
      node.site,
      `edge ${node.id}`,
    );
  }
}

/** @param small collects the words that are too small, over all moments: see noteSmallWords */
export function checkMoment(film, t, small) {
  const scale = film.scales?.findLast((s) => s.t <= t)?.k ?? 1;
  const seen = seenAt(film, t);
  for (const one of seen) noteSmallWords(film, small, one, t, scale);
  const resting = isFlying(film, t) ? [] : seen.filter(({ node }) => !film.moving(node, t));
  for (const one of resting) {
    if (['custom', 'box'].includes(one.node.def.name)) reportWideWords(film, one, t);
  }

  const parts = boxesOf(resting, t);
  const looseWords = resting
    .filter(({ node }) => isLoose(node) && !isJustLeaving(node, t))
    .flatMap(({ node, items }) =>
      items.filter((item) => item.kind === 'text').map((item) => ({ ...item, node })),
    );
  if (isAtHome(film, t)) {
    const inside = boxesOf(kept(resting), t);
    reportPastEdge(film, [...inside, ...looseWords.map((word) => [word.node, word])], t);
  } else reportCutWords(film, resting, t);
  const told = reportOverlaps(film, parts, looseWords, t);
  reportTextsOnTexts(film, seen, t);
  const entries = resting.map(({ entry }) => entry);
  reportCrossedWords(film, entries, told, t);
  for (const [node] of parts) reportLostSize(film, node, t, scale);
}
