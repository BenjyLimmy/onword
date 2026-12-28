// How much of the screen a full-screen drawing uses. Parts are placed and made as large as may be by onword; a drawing is not.
import { STAGE } from '../draw/index.js';
import { bare, lineOf } from '../problems.js';
import { boundsOf, itemsOf } from './drawn-items.js';
import { oncePerFilm } from './once.js';
import { strokes } from './strokes.js';

const CELL_PX = 60;
const [COLUMNS, ROWS] = [STAGE.w / CELL_PX, STAGE.h / CELL_PX];
const VISIBLE = 0.3;
/** Of the screen: what is larger is the ground, a sky or a floor. */
const GROUND = 0.5;

const clipped = ({ x0, y0, x1, y1 }) => ({
  x0: Math.max(0, x0),
  y0: Math.max(0, y0),
  x1: Math.min(STAGE.w, x1),
  y1: Math.min(STAGE.h, y1),
});

/** Small boxes along a line: the box round a slanted one would hold much on which nothing is. */
function alongLine(points) {
  return points.flatMap(([x, y], i) => {
    const [fromX, fromY] = points[Math.max(0, i - 1)];
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / CELL_PX));
    return Array.from({ length: steps }, (_, k) => {
      const [px, py] = [fromX + ((x - fromX) * k) / steps, fromY + ((y - fromY) * k) / steps];
      return { x0: px - 1, y0: py - 1, x1: px + 1, y1: py + 1 };
    });
  });
}

/** The boxes of what is seen at t, without the ground; `lines`: also of what is drawn as a line, which takes longer. */
function boxesAt(film, t, { lines }) {
  const isVisible = ({ alpha }) => alpha >= VISIBLE;
  const isFilled = (item) => isVisible(item) && (item.kind !== 'path' || item.fill);
  const isOnScreen = ({ x0, y0, x1, y1 }) => x1 > x0 && y1 > y0;
  const isGround = ({ x0, y0, x1, y1 }) => (x1 - x0) * (y1 - y0) >= GROUND * STAGE.w * STAGE.h;
  const linesOf = ({ op, window }) => strokes([op], window).filter(isVisible);
  return film
    .seen(t)
    .filter((entry) => entry.op && isVisible(entry))
    .flatMap((entry) =>
      lines
        ? linesOf(entry).flatMap(({ points }) => alongLine(points))
        : itemsOf(entry).filter(isFilled),
    )
    .map(clipped)
    .filter((box) => isOnScreen(box) && !isGround(box));
}

/** The squares of the screen on which these boxes are. */
function squaresOf(boxes) {
  const squares = new Set();
  for (const { x0, y0, x1, y1 } of boxes)
    for (let x = Math.floor(x0 / CELL_PX); x < x1 / CELL_PX; x++)
      for (let y = Math.floor(y0 / CELL_PX); y < y1 / CELL_PX; y++) squares.add(x + y * COLUMNS);
  return squares;
}

const shareOf = (boxes) => squaresOf(boxes).size / (COLUMNS * ROWS);

/** Of the screen: a picture that uses less looks lost on it. No film that was judged good uses less for so long. */
const LITTLE = 0.08;
const LONG_S = { small: 5, empty: 2, low: 6 };
const LOOK_EVERY_S = 0.5;

/** The drawing that is the whole picture at t, also while it draws nothing, with the camera on all of it. */
function sceneAt(film, t) {
  return film.at(t, () => {
    const isHome = film.camera.at(t)[2] === 1;
    const isWhole = (n) => n.def.scene && film.presence(n) > 0.5 && !film.isLeftBehind(n);
    return isHome ? film.nodes.find(isWhole) : undefined;
  });
}

/** In which part of the screen a box lies, in words. */
function placeIn({ x0, y0, x1, y1 }) {
  const third = (from, to, size, [low, high]) => {
    const middle = (from + to) / 2 / size;
    if (middle < 1 / 3) return low;
    return middle > 2 / 3 ? high : '';
  };
  const down = third(y0, y1, STAGE.h, ['upper', 'lower']);
  const across = third(x0, x1, STAGE.w, ['left', 'right']);
  if (!down && !across) return 'in the middle';
  if (!across) return `in the ${down} middle`;
  return `at the ${down ? `${down} ` : ''}${across}`;
}

/** The stretches in which all that a full-screen drawing shows, and the way that it goes, uses little of the screen. */
const smallStretches = oncePerFilm((film) => {
  const list = [];
  let now = null;
  for (let t = LOOK_EVERY_S / 2; t < film.duration; t += LOOK_EVERY_S) {
    const node = sceneAt(film, t);
    const filled = node ? boxesAt(film, t, { lines: false }) : [];
    const isEnough = shareOf(filled) >= LITTLE;
    const boxes = node && !isEnough ? [...filled, ...boxesAt(film, t, { lines: true })] : [];
    const goesOn = !!now && now.node === node && !now.boxes.length === !boxes.length;
    const all = goesOn ? [...now.boxes, ...boxes] : boxes;
    const share = shareOf(all);
    if (!node || isEnough || share >= LITTLE) {
      now = null;
      continue;
    }
    if (!goesOn) {
      now = { node, from: t - LOOK_EVERY_S / 2 };
      list.push(now);
    }
    Object.assign(now, { boxes: all, share, to: t + LOOK_EVERY_S / 2 });
  }
  return list.filter(({ from, to, boxes }) => to - from > LONG_S[boxes.length ? 'small' : 'empty']);
});

const nameOf = (film, node, t) => bare(node, film, t).replace(/^custom$/, 'the drawing');

/** @returns {{ line, t, text }[]} a full-screen drawing that stays small, or empty, for long */
export function smallDrawings(film) {
  if (!film.nodes.some(({ def }) => def.scene)) return [];
  return smallStretches(film).map(({ node, from, to, share, boxes }) => {
    const name = nameOf(film, node, from);
    const seconds = Math.round(to - from);
    const text = boxes.length
      ? `for ${seconds} s ${name} uses ${Math.max(1, Math.round(share * 100))} % of the screen, ${placeIn(boundsOf(boxes))}: draw it larger, or begin near it with zoom(drawing.at('its place'))`
      : `for ${seconds} s nothing is to be seen in ${name}: begin with what the first sentence is about`;
    return { line: lineOf(node.site), t: from, text };
  });
}

/** Down the screen: what holds nothing from here on stands in the upper part. */
const LOWER = 0.62 * STAGE.h;
const isAbove = ({ y1 }) => y1 < LOWER;

/** How far down a drawing goes that shows something, and nothing in the lower part of the screen; else 0. */
function lowAt(film, t) {
  const filled = boxesAt(film, t, { lines: false });
  if (!filled.length || !filled.every(isAbove)) return 0;
  const lines = boxesAt(film, t, { lines: true });
  return lines.every(isAbove) ? boundsOf(filled).y1 : 0;
}

/** @returns {{ line, t, text, fix, weight }[]} a full-screen drawing below which the screen stays empty for long; not the card of a part, and not what is told to be small */
export function emptyBelow(film) {
  const list = [];
  let now = null;
  const isSmall = (t) => smallStretches(film).some(({ from, to }) => t > from && t < to);
  for (let t = LOOK_EVERY_S / 2; t < film.duration; t += LOOK_EVERY_S) {
    const node = sceneAt(film, t);
    const isDrawing = !!node && node.def.name !== 'card' && !isSmall(t);
    const low = isDrawing ? lowAt(film, t) : 0;
    if (!low) {
      now = null;
      continue;
    }
    if (now?.node !== node) {
      now = { node, from: t - LOOK_EVERY_S / 2, low };
      list.push(now);
    }
    now.to = t + LOOK_EVERY_S / 2;
    now.low = Math.max(now.low, low);
  }
  return list
    .map((one) => ({ ...one, seconds: one.to - one.from }))
    .filter(({ seconds }) => seconds >= LONG_S.low)
    .map(({ node, from, low, seconds }) => ({
      line: lineOf(node.site),
      t: from,
      text: `for ${Math.round(seconds)} s the lower part of the screen is empty: ${nameOf(film, node, from)} ends at ${Math.round((low / STAGE.h) * 100)} % of its height`,
      fix: 'draw it larger, or bring below it what the sentence speaks of',
      weight: seconds,
    }));
}
