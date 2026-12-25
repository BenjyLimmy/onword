// Words that are too small, or too wide for the shape they are written on, and parts that got less room than they asked for.
import { called } from '../problems.js';
import { isDrawing, largerRepair } from './drawing-repairs.js';
import { hasLetters, itemsOf } from './drawn-items.js';
import { isGoingIn, isGrowing, parentAt, partOnStage, seatOf } from './where.js';
import { atTime } from './wording.js';

export const SMALLEST_PX = 36;
const KEPT = 0.75; // a size counts as kept when so much of it is left

/**
 * To which the camera goes so close that it can be read is no word before, but a part of the picture.
 */
function noteRead(small, part, text) {
  small.read ??= new Set();
  small.read.add(`${part.id} ${text}`);
}

/** Notes the words of a node that are below the smallest size, for the whole part on the stage: part -> { sizes: word -> px, t, scale }. */
export function noteSmallWords(film, small, { node, items }, t, scale) {
  for (const item of items) {
    const { kind, text, size } = item;
    if (kind !== 'text') continue;
    if (size >= SMALLEST_PX - 0.5) {
      if (film.camera.keys.length) noteRead(small, partOnStage(node, t), text);
      continue;
    }
    if (isGoingIn(film, node, t) || isGrowing(node, t)) continue;
    if (node.def.name === 'custom' && !standStill(film, node, t, [item])) continue;
    const part = partOnStage(node, t);
    if (!small.has(part)) small.set(part, { sizes: new Map(), t, scale });
    small.get(part).sizes.set(text, size);
  }
}

function reportSmallPicture(film, picture, parts) {
  const names = [...new Set(parts.map(({ node }) => called(node, film)))].slice(0, 3);
  const least = Math.min(...parts.map(({ px }) => px));
  film.problem(
    `this picture is drawn at ${Math.round(parts[0].scale * 100)} % because it holds so much; words in ${names.join(', ')} are ${least} px high then, below ${SMALLEST_PX}`,
    'split it into two pictures, or take something out',
    picture.site,
    'small picture',
  );
}

function largerWay(film, node, t, least) {
  if (isDrawing(node)) return largerRepair(film, node, t, least);
  if (seatOf(node, t)) {
    return `its place in the drawing is too small for it: write the place larger, or as [x, y], where a part has its usual size; or go there with zoom()`;
  }
  return 'show fewer things beside it, so that it gets more room';
}

function reportSmallPart(film, node, { sizes, t }, least) {
  const [first] = sizes.keys();
  const who = called(node, film);
  const what =
    sizes.size === 1
      ? `"${first}" in ${who} is`
      : `${who}: ${sizes.size} words, "${first}" among them, are`;
  film.problem(
    `${what} ${least} px high ${atTime(t)}, below ${SMALLEST_PX}`,
    largerWay(film, node, t, least),
    node.site,
    `small ${node.id}`,
  );
}

/** One message for a part, whatever the number of its words. Where the picture was made small to fit, that picture is the cause and is named instead. */
export function reportSmallWords(film, small) {
  const isTooFull = film.problems.some((p) => /than the frame by/.test(p.what));
  const pictures = new Map();
  for (const [node, found] of small) {
    const { sizes, t, scale } = found;
    for (const text of sizes.keys()) if (small.read?.has(`${node.id} ${text}`)) sizes.delete(text);
    if (!sizes.size) continue;
    const px = Math.round(Math.min(...sizes.values()));
    const isBigInItself = [...sizes.values()].every((size) => size / scale >= SMALLEST_PX - 0.5);
    if (scale >= 1 || !isBigInItself) {
      reportSmallPart(film, node, found, px);
    } else if (!isTooFull) {
      const picture = film.pictures.findLast((p) => p.t <= t);
      pictures.set(picture, [...(pictures.get(picture) ?? []), { node, px, scale }]);
    }
  }
  for (const [picture, parts] of pictures) reportSmallPicture(film, picture, parts);
}

/** Whether these words of one drawing are where they were a moment before, or stay there a moment longer: not on their way. */
export const standStill = (film, node, t, words) =>
  [-0.06, 0.06].some((d) => {
    const then = film
      .seen(t + d)
      .filter((entry) => entry.node === node)
      .flatMap(itemsOf);
    return words.every((word) =>
      then.some(
        (x) => x.text === word.text && Math.abs(x.x0 - word.x0) + Math.abs(x.y0 - word.y0) < 0.5,
      ),
    );
  });

const huesOf = (item) => String(item?.fill || item?.stroke || '').split('.')[0];

const GAP = 0.2; // of the size of the letters: shapes no farther apart than this are one ground

/**
 * How far a text sticks out of the ground it is written on, in px. Several shapes of one colour side by side are one ground.
 * Where its middle is on none, the text may begin or end on one: by half a letter's height, as less only touches what stands beside it.
 * An outline is a ground where nothing is filled: inside a filled shape it may be a ring round one word.
 */
function pastGround(text, below) {
  const middle = (text.y0 + text.y1) / 2;
  const rects = below.filter(({ kind, y0, y1 }) => kind === 'rect' && y0 <= middle && y1 >= middle);
  const filled = rects.filter(({ fill }) => fill);
  const outlines = rects.filter(({ fill, stroke }) => !fill && stroke);
  // the gap between two bars belongs to the bar before it
  const gap = GAP * text.size;
  const isBeside = (shape, x) => shape.x1 <= x && shape.x1 >= x - gap;
  const isBetween = (shapes, x) => shapes.some(({ x0 }) => x0 >= x && x0 <= x + gap);
  const under = (shapes, x) =>
    shapes.findLast(({ x0, x1 }) => x0 <= x && x1 >= x) ??
    shapes.findLast((shape) => isBeside(shape, x) && isBetween(shapes, x));

  const far = text.size / 2;
  for (const x of [(text.x0 + text.x1) / 2, text.x0 + far, text.x1 - far]) {
    for (const shapes of [filled, outlines]) {
      const ground = under(shapes, x);
      if (!ground) continue;
      const isOff = [text.x0 + 4, text.x1 - 4].some(
        (end) => huesOf(under(shapes, end)) !== huesOf(ground),
      );
      return isOff ? { px: Math.max(ground.x0 - text.x0, text.x1 - ground.x1), ground } : null;
    }
  }
  return null;
}

/** Whether the words would have room in the shape, and only stand too far to one side. */
const wouldFit = (text, ground) => text.x1 - text.x0 < ground.x1 - ground.x0 - 8;

function widthRepair(node, item, ground) {
  if (node.def.name === 'box') return 'write fewer words, or give the box more room';
  if (wouldFit(item, ground)) {
    return `there is room for them: write them at the middle of the shape, or with align: 'left' at its left edge`;
  }
  return 'make the shape wider, or write the words smaller or in two lines';
}

/** Words that stick out of the shape they are written on. */
export function reportWideWords(film, { node, items }, t) {
  for (const [i, item] of items.entries()) {
    if (item.kind !== 'text' || !hasLetters(item.text)) continue;
    const past = pastGround(item, items.slice(0, i));
    if (!past || past.px <= 4 || !standStill(film, node, t, [item])) continue;
    film.problem(
      `"${item.text}" in ${called(node, film)} ${wouldFit(item, past.ground) ? 'goes' : 'is'} ${Math.round(past.px)} px ${wouldFit(item, past.ground) ? 'past' : 'wider than'} the shape it is written on ${atTime(t)}`,
      widthRepair(node, item, past.ground),
      node.site,
      `wide ${node.id} ${item.text}`,
    );
  }
}

const AXES = [
  { at: 'x', length: 'w', flow: 'row', name: 'width', large: 'wide' },
  { at: 'y', length: 'h', flow: 'col', name: 'height', large: 'high' },
];

/** The parts beside it, or beside what it stands in, along an axis: [part, px][], the longest first. */
function besideIt(film, node, t, { length, flow }) {
  const list = [];
  let inner = node;
  for (let up = parentAt(node, t); up; up = parentAt(up, t)) {
    if (up.def.name === flow || (up.stacked && flow === 'col')) {
      for (const part of up.members.target(t)) {
        if (part === inner) continue;
        const place = film.at(t, () => film.place(part));
        list.push([part, place[length] * place.k]);
      }
    }
    inner = up;
  }
  return list.sort((a, b) => b[1] - a[1]);
}

/** Whether nothing takes room from it. */
export const isAlone = (film, node, t) =>
  AXES.every((axis) => !besideIt(film, node, t, axis).length);

/** The axis on which there is less room for one cell more, and that room in px. */
function shortAxis(room, cells, cell) {
  const [across, down] = AXES.map(({ at, length }) => {
    const starts = cells.map((c) => c[at]);
    return room[length] * room.k - Math.max(...starts) + Math.min(...starts) - cell;
  });
  return across <= down ? { axis: AXES[0], spare: across } : { axis: AXES[1], spare: down };
}

/** A size that was asked for by name and could not be kept, by far: which way the room is short, and who takes it. */
export function reportLostSize(film, node, t, scale) {
  const { named } = node.def;
  if (!named) return;
  const size = node.tracks.size.target();
  const wanted = named[size] * scale;
  const cells = node.members.target(t);
  if (!wanted || !cells.length) return;
  if (cells.length > node.members.first.length) return; // a crowd that came later shares what there is
  const placeOf = (n) => film.at(t, () => film.place(n));
  const own = placeOf(node);
  // where what it holds is longer than itself, it can grow so far before that takes more room
  const { across, high } = node.naturalSize.pad;
  const room = { ...own, w: Math.max(own.w, across), h: Math.max(own.h, high) };
  const places = cells.map(placeOf);
  const cell = places[0].w * places[0].k;
  if (cell > wanted * KEPT) return;
  const { axis, spare } = shortAxis(room, places, cell);
  if (spare > cell) return; // it is as small as another heap beside it, which is told

  const others = besideIt(film, node, t, axis).slice(0, 3);
  const cause = others.length
    ? `the ${axis.name} is taken by ${others.map(([part, px]) => `${called(part, film)} ${Math.round(px)} px`).join(', ')}: put less beside it`
    : `the frame is not ${axis.large} enough for it`;
  const smaller = Object.keys(named).findLast((name) => named[name] * scale * 0.9 <= cell);
  film.problem(
    `${called(node, film)} asks for size '${size}', which is ${Math.round(wanted)} px a cell, and gets ${Math.round(cell)} px ${atTime(t)}`,
    `${cause}, change its columns${smaller ? `, or ask for size '${smaller}'` : ', or show fewer cells'}`,
    node.site,
    `squeezed ${node.id}`,
  );
}
