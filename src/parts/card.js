// The card with which a part of a film begins: all its parts in a list, those that are over with what they found, the present one in a frame; or this part alone, after what the one before it found.

import { piece, STAGE } from '../draw/index.js';
import { clamp, LAST, mix, part, rig } from '../part/index.js';

const WIDE_PX = 1680;
const LEFT_PX = (STAGE.w - WIDE_PX) / 2;
/** Of a row: from its left edge to the middle of its number and to its title, or to a title without a number, and what stays free at its right. */
const NUMBER_PX = 100;
const TITLE_PX = 190;
const BARE_PX = 60;
const RIGHT_PX = 50;
/** Between a title and what was found. */
const APART_PX = 60;
const titleAt = ({ isNumbered }) => (isNumbered ? TITLE_PX : BARE_PX);
/** From one row to the next: as much as few rows need, or the share of many. `open`: the row with room for what was just found, on a line of its own. `few`: so much more than all may rows need that still have large titles. */
const ROW = { most: 220, all: 960, air: 0.2, open: 330, few: 1.4 };
/** The first in which every row has room; the first one only where the rows are few. */
const SIZES = [
  { title: 60, found: 52 },
  { title: 52, found: 52 },
  { title: 52, found: 44 },
];
/** What was just found, on its own line: the first size in which all of the film fit. */
const JUST_FOUND = [92, 80, 68, 60, 52, 44];
/** In an open row: from its middle up to its title and down to what was found. */
const LINES_PX = { title: 66, found: 44 };

/** The number of a row and the circle round it: a share of its height, at least what can be read on a phone. */
const DIGIT = { share: 0.42, least: 40, most: 56 };
const CIRCLE = { share: 0.36, least: 26, most: 48 };
/** So far has the circle turned when a pale number can be read on it better than a dark one: the number changes there at once, for on its way it would pass the grey of the circle. */
const TURNS_AT = 0.4;
const digitFill = (seen) => (seen < TURNS_AT ? ['muted', 'ink', seen / TURNS_AT] : 'ground');
const inRow = (high, { share, least, most }) => clamp(high * share, least, most);

/** Of a title that stands alone: the first size in which it fits, and its number before it. */
const ALONE = { sizes: [92, 80, 68, 60, 52], circle: 0.72, apart: 0.55 };
/** What the part before found, large in the middle, and above it the title of that part: the sizes of both, and from the middle of the screen up to the title and down to the other. */
const ANSWER = { sizes: [150, 130, 110, 92, 80, 68, 60, 52], title: 60, up: 110, down: 60 };

const titleStyle = ({ title }) => ({ size: title, weight: 800 });
const foundStyle = ({ found }) => ({ size: found, weight: 600 });
const justFoundStyle = ({ justFound }) => ({ size: justFound, weight: 800 });

/** How much wider than its room a row is; less than nothing where it fits. */
function tooWide(pen, one, sizes) {
  const { title, found } = one;
  const beside = found ? APART_PX + pen.measure(found, foundStyle(sizes)) : 0;
  return pen.measure(title, titleStyle(sizes)) + beside - (WIDE_PX - titleAt(one) - RIGHT_PX);
}

/** One size for all cards of the film. */
function chooseSizes(film) {
  const pen = film.pen();
  const isMany = film.chapters.length * ROW.most > ROW.all * ROW.few;
  const fits = (sizes) => film.chapters.every((one) => tooWide(pen, one, sizes) <= 0);
  const sizes = SIZES.slice(Number(isMany)).find(fits) ?? SIZES.at(-1);
  const fitsAlone = (justFound) =>
    film.chapters.every(
      (one) =>
        !one.found ||
        pen.measure(one.found, justFoundStyle({ justFound })) <= WIDE_PX - titleAt(one) - RIGHT_PX,
    );
  return { ...sizes, justFound: JUST_FOUND.find(fitsAlone) ?? JUST_FOUND.at(-1) };
}

/** Where each row stands when row `n` is open so far: { y, high } from the first to the last. */
function rowsOf(count, n, open) {
  const usual = Math.min(ROW.most, ROW.all / count);
  const beside = Math.min(ROW.most, (ROW.all - ROW.open) / Math.max(1, count - 1));
  const heights = Array.from({ length: count }, (_, i) =>
    mix(usual, i + 1 === n ? ROW.open : beside, open),
  );
  let y = (STAGE.h - heights.reduce((sum, high) => sum + high, 0)) / 2;
  return heights.map((high) => {
    y += high;
    return { y: y - high / 2, high: high * (1 - ROW.air) };
  });
}

const sizesFor = (film) => {
  film.cardSizes ??= chooseSizes(film);
  return film.cardSizes;
};

/** The size of a title that stands alone, how wide it is with its number if it has one, and how much of that is the number. */
function alone(pen, { title, isNumbered }, most = Number.POSITIVE_INFINITY) {
  const measured = ALONE.sizes
    .filter((size) => size <= most)
    .map((size) => {
      const number = isNumbered ? size * (2 * ALONE.circle + ALONE.apart) : 0;
      return { size, number, w: number + pen.measure(title, titleStyle({ title: size })) };
    });
  return measured.find(({ w }) => w <= WIDE_PX) ?? measured.at(-1);
}

function drawAlone(pen, n, one, { y = STAGE.h / 2, most } = {}) {
  const { size, number, w } = alone(pen, one, most);
  const [left, r] = [(STAGE.w - w) / 2, size * ALONE.circle];
  if (one.isNumbered) {
    pen.circle(left + r, y, r, { fill: 'ink' });
    pen.text(n, left + r, y, { size: size * 0.84, weight: 800, align: 'center', fill: 'ground' });
  }
  pen.text(one.title, left + number, y, { ...titleStyle({ title: size }), fill: 'ink' });
}

/** The size of what a part found when it stands alone, and how wide it is. */
function answer(pen, found) {
  const measured = ANSWER.sizes.map((size) => ({
    size,
    w: pen.measure(found, titleStyle({ title: size })),
  }));
  return measured.find(({ w }) => w <= WIDE_PX) ?? measured.at(-1);
}

function drawAnswer(pen, n, one) {
  const middle = STAGE.h / 2;
  drawAlone(pen, n, one, { y: middle - ANSWER.up, most: ANSWER.title });
  const style = { ...titleStyle({ title: answer(pen, one.found).size }), fill: 'ink' };
  pen.text(one.found, STAGE.w / 2, middle + ANSWER.down, { ...style, align: 'center' });
}

/** The titles that stand alone and are wider than the picture, and what was found. */
function tellTooLong(film) {
  for (const [i, one] of film.chapters.entries()) {
    const { title, found, line } = one;
    const px = Math.ceil(alone(film.pen(), one).w - WIDE_PX);
    if (px > 0) {
      film.problem(
        `the title of part ${i + 1} is ${px} px too wide for its card: "${title}"`,
        'a shorter title',
        line,
      );
    }
    const more = found && i < film.chapters.length - 1 ? answer(film.pen(), found).w - WIDE_PX : 0;
    if (more > 0) {
      film.problem(
        `what part ${i + 1} found is ${Math.ceil(more)} px too wide for the next card: "${found}"`,
        'fewer words in found',
        line,
      );
    }
  }
}

function tellTooWide(film) {
  if (!film.chapters.some(({ isListed }) => isListed)) {
    tellTooLong(film);
    return;
  }
  const sizes = sizesFor(film);
  for (const [i, one] of film.chapters.entries()) {
    const px = Math.ceil(tooWide(film.pen(), one, sizes));
    if (px <= 0) continue;
    film.problem(
      `part ${i + 1} is ${px} px too wide for its row on the card: "${one.title}"${one.found ? ` and "${one.found}"` : ''}`,
      one.found ? 'fewer words in the title or in found' : 'a shorter title',
      one.line,
    );
  }
}

/** `open`: how far the row has room for two lines; `told`: how much is there of what was found. */
function drawRow(pen, one, { n, y, high, here, seen, told, open, sizes }) {
  const { title, found } = one;
  if (seen > 0) {
    const tone = { fill: 'surface', rim: ['line', 'ink', here], edge: 'edge' };
    pen.group({ alpha: seen }, () =>
      piece(pen, LEFT_PX, y - high / 2, WIDE_PX, high, { tone, radius: 'm' }),
    );
  }
  const line = y - LINES_PX.title * open;
  if (one.isNumbered) {
    const x = LEFT_PX + NUMBER_PX;
    pen.circle(x, line, inRow(high, CIRCLE), { fill: ['line', 'ink', seen] });
    const digit = { size: inRow(high, DIGIT), weight: 800, align: 'center' };
    pen.text(n, x, line, { ...digit, fill: digitFill(seen) });
  }
  const ink = ['muted', 'ink', seen];
  const left = LEFT_PX + titleAt(one);
  pen.text(title, left, line, { ...titleStyle(sizes), fill: ink });
  if (!found) return;
  // it is gone from its own line before it comes beside the title
  const [below, beside] = [told * clamp(2 * open - 1), told * clamp(1 - 2 * open)];
  const right = LEFT_PX + WIDE_PX - RIGHT_PX;
  if (below > 0)
    pen.group({ alpha: below }, () =>
      pen.text(found, left, y + LINES_PX.found, justFoundStyle(sizes)),
    );
  if (beside > 0)
    pen.group({ alpha: beside }, () =>
      pen.text(found, right, y, { ...foundStyle(sizes), align: 'right' }),
    );
}

const card = part('card', {
  args: ['n', 'title'],
  main: 'title',
  /** at: the number of the part in the frame; told: how much is there of what the part before found; list: whether the others stand there too; number: whether it has its number. */
  props: {
    n: 'fixed',
    title: 'text',
    at: ['number', 1],
    told: ['amount', 0],
    list: 'fixed',
    number: 'fixed',
  },
  scene: STAGE,
  size: () => ({ w: STAGE.w, h: STAGE.h }),
  draw(pen, s) {
    if (!s.list) {
      const one = { title: s.title, isNumbered: s.number };
      const before = rig.film.chapters[s.n - 2];
      if (!before?.found) {
        drawAlone(pen, s.n, one);
        return;
      }
      // the one is gone before the other comes
      const here = clamp(1 - Math.abs(s.at - s.n));
      const [old, fresh] = [clamp(1 - 2 * here), clamp(2 * here - 1)];
      if (old > 0) pen.group({ alpha: old }, () => drawAnswer(pen, s.n - 1, before));
      if (fresh > 0) pen.group({ alpha: fresh }, () => drawAlone(pen, s.n, one));
      return;
    }
    const { chapters } = rig.film;
    const sizes = sizesFor(rig.film);
    const before = s.n - 1;
    const open = chapters[before - 1]?.found ? 1 - clamp(s.at - before) : 0;
    const rows = rowsOf(chapters.length, before, open);
    chapters.forEach((one, i) => {
      const n = i + 1;
      const here = clamp(1 - Math.abs(s.at - n));
      drawRow(pen, one, {
        n,
        here,
        ...rows[i],
        open: n === before ? open : 0,
        seen: Math.min(1, here + clamp(s.at - n)),
        told: n === before ? s.told : Number(n < s.n),
        sizes,
      });
    });
  },
  settle: tellTooWide,
  reads: () => 0, // the film rests on it anyway
  inner: ['goOn'],
  verbs: {
    /** What the part before found comes, and is read for so many seconds; then the frame goes on to this part. */
    goOn(seconds) {
      const { film } = rig;
      const t = Math.max(film.t, this.readyAt);
      if (seconds && this.now.list) this.change('told', 1, { t });
      this.change('at', this.now.n, { t: t + (seconds ? LAST.state + seconds : 0) });
      return this;
    },
  },
});
rig.card = card;
