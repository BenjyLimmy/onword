// The card with which a part of a film begins: all its parts in a list, those that are over with what they found, the present one in a frame; or this part alone.

import { piece, STAGE } from '../draw/index.js';
import { clamp, LAST, part, rig } from '../part/index.js';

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
/** From one row to the next: as much as few rows need, or the share of many. */
const ROW = { most: 220, all: 960, air: 0.2 };
/** The first in which every row has room. */
const SIZES = [
  { title: 60, found: 52 },
  { title: 52, found: 44 },
];

/** Of a title that stands alone: the first size in which it fits, and its number before it. */
const ALONE = { sizes: [92, 80, 68, 60, 52], circle: 0.72, apart: 0.55 };

const titleStyle = ({ title }) => ({ size: title, weight: 800 });
const foundStyle = ({ found }) => ({ size: found, weight: 600 });

/** How much wider than its room a row is; less than nothing where it fits. */
function tooWide(pen, one, sizes) {
  const { title, found } = one;
  const beside = found ? APART_PX + pen.measure(found, foundStyle(sizes)) : 0;
  return pen.measure(title, titleStyle(sizes)) + beside - (WIDE_PX - titleAt(one) - RIGHT_PX);
}

/** One size for all cards of the film. */
function chooseSizes(film) {
  const pen = film.pen();
  const isMany = film.chapters.length * ROW.most > ROW.all * 1.3;
  const fits = (sizes) => film.chapters.every((one) => tooWide(pen, one, sizes) <= 0);
  return (!isMany && SIZES.find(fits)) || SIZES.at(-1);
}

const sizesFor = (film) => {
  film.cardSizes ??= chooseSizes(film);
  return film.cardSizes;
};

/** The size of a title that stands alone, how wide it is with its number if it has one, and how much of that is the number. */
function alone(pen, { title, isNumbered }) {
  const measured = ALONE.sizes.map((size) => {
    const number = isNumbered ? size * (2 * ALONE.circle + ALONE.apart) : 0;
    return { size, number, w: number + pen.measure(title, titleStyle({ title: size })) };
  });
  return measured.find(({ w }) => w <= WIDE_PX) ?? measured.at(-1);
}

function drawAlone(pen, n, one) {
  const { size, number, w } = alone(pen, one);
  const [left, y, r] = [(STAGE.w - w) / 2, STAGE.h / 2, size * ALONE.circle];
  if (one.isNumbered) {
    pen.circle(left + r, y, r, { fill: 'ink' });
    pen.text(n, left + r, y, { size: size * 0.84, weight: 800, align: 'center', fill: 'ground' });
  }
  pen.text(one.title, left + number, y, { ...titleStyle({ title: size }), fill: 'ink' });
}

/** The titles that stand alone and are wider than the picture. */
function tellTooLong(film) {
  for (const [i, one] of film.chapters.entries()) {
    const { title, line } = one;
    const px = Math.ceil(alone(film.pen(), one).w - WIDE_PX);
    if (px <= 0) continue;
    film.problem(
      `the title of part ${i + 1} is ${px} px too wide for its card: "${title}"`,
      'a shorter title',
      line,
    );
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

function drawRow(pen, one, { n, y, high, here, seen, told, sizes }) {
  const { title, found } = one;
  if (seen > 0) {
    const tone = { fill: 'surface', rim: ['line', 'ink', here], edge: 'edge' };
    pen.group({ alpha: seen }, () =>
      piece(pen, LEFT_PX, y - high / 2, WIDE_PX, high, { tone, radius: 'm' }),
    );
  }
  if (one.isNumbered) {
    const x = LEFT_PX + NUMBER_PX;
    pen.circle(x, y, Math.min(48, high * 0.36), { fill: ['line', 'ink', seen] });
    const digit = { size: Math.min(56, high * 0.42), weight: 800, align: 'center' };
    pen.text(n, x, y, { ...digit, fill: ['muted', 'ground', seen] });
  }
  const ink = ['muted', 'ink', seen];
  pen.text(title, LEFT_PX + titleAt(one), y, { ...titleStyle(sizes), fill: ink });
  if (!found || !(told > 0)) return;
  const right = LEFT_PX + WIDE_PX - RIGHT_PX;
  pen.group({ alpha: told }, () =>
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
      drawAlone(pen, s.n, { title: s.title, isNumbered: s.number });
      return;
    }
    const { chapters } = rig.film;
    const sizes = sizesFor(rig.film);
    const apart = Math.min(ROW.most, ROW.all / chapters.length);
    chapters.forEach((one, i) => {
      const n = i + 1;
      const here = clamp(1 - Math.abs(s.at - n));
      drawRow(pen, one, {
        n,
        here,
        y: STAGE.h / 2 + (i - (chapters.length - 1) / 2) * apart,
        high: apart * (1 - ROW.air),
        seen: Math.min(1, here + clamp(s.at - n)),
        told: n === s.n - 1 ? s.told : Number(n < s.n),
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
      if (seconds) this.change('told', 1, { t });
      this.change('at', this.now.n, { t: t + (seconds ? LAST.state + seconds : 0) });
      return this;
    },
  },
});
rig.card = card;
