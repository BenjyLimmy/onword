// The strip below the picture, in which the captions stand.

import { createPen } from '../draw/index.js';
import { names } from '../film/index.js';
import { captions } from './captions.js';
import { STRIP_ROWS, WIDTH } from './shape.js';

/** A phone shows the 1920 px of a frame on about 390: this is text of 14.6 px there. */
const SIZE_PX = 72;
const LINE_PX = 92;
const MARGIN_PX = 96;
/** Where the first line stands, also of a caption that has no second one: so none jumps in height. */
const FIRST_LINE_PX = (STRIP_ROWS - LINE_PX) / 2;
/** The second voice speaks on a ground of its own. Not in a hue: in a film each has a meaning. */
const GROUND = { fill: 'line', radius: 'l' };
const AROUND_PX = { x: 40, y: 58 };

const LOOK = { size: SIZE_PX, weight: 600 };

function draw(pen, { who, lines }) {
  pen.start();
  if (who !== 'narrator') {
    const width = Math.max(...lines.map((text) => pen.measure(text, LOOK))) + 2 * AROUND_PX.x;
    const height = (lines.length - 1) * LINE_PX + 2 * AROUND_PX.y;
    pen.rect((WIDTH - width) / 2, FIRST_LINE_PX - AROUND_PX.y, width, height, GROUND);
  }
  lines.forEach((text, i) => {
    pen.text(text, WIDTH / 2, FIRST_LINE_PX + i * LINE_PX, { ...LOOK, align: 'center' });
  });
  return pen.finish();
}

/** The captions of a film that is built, and what the strip shows at a second. */
export function captionStrip(film) {
  const pen = createPen();
  const all = captions(film.lines, {
    names: film.nodes.flatMap(names),
    widthOf: (text) => pen.measure(text, LOOK),
    most: WIDTH - 2 * MARGIN_PX,
  });
  const empty = [];
  const drawn = new Map(all.map((caption) => [caption, draw(pen, caption)]));
  return {
    captions: all,
    /** A display list, the same one as long as a caption stands there. */
    at: (t) => drawn.get(all.find(({ from, to }) => from <= t && t < to)) ?? empty,
  };
}
