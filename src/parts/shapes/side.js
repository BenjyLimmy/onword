// The part `side`: a named line of a shape, with its words.
import { amount, clamp, LAST, mix, part } from '../../part/index.js';
import { clock } from '../../time/index.js';
import { mathsRoom as roomOf, writeMaths } from '../shared/maths-words.js';
import { outlined } from '../shared/strokes.js';
import { HOLD_ON_BOARD, valuesNow } from './board.js';
import { boundsOf } from './points.js';

const WORDS_GAP_PX = 16;

/**
 * The size of the words at a side in px, and how far
 * their middle lies from the point it gives them.
 */
export function wordsAtSide(pen, { text, big }, found) {
  const { w, h } = roomOf(pen, text, big);
  const [outX, outY] = [found.out?.[0] ?? 0, -(found.out?.[1] ?? 0)];
  const off = found.out ? WORDS_GAP_PX + (Math.abs(outX) * w) / 2 + (Math.abs(outY) * h) / 2 : 0;
  return { w, h, dx: outX * off + (found.from ?? 0) * (w / 2), dy: outY * off };
}

export const side = part('side', {
  args: ['key', 'text'],
  main: 'text',
  holds: HOLD_ON_BOARD,
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  enters: 0.7,
  leaves: LAST.state,
  sizes: false,
  hidden: ['key', 'big', 'drawn', 'label'],
  props: { key: 'fixed', text: 'text', big: ['fixed', 'l'], drawn: ['amount', 0] },
  size: () => ({ w: 24, h: 24 }),
  arrange: () => [],
  /** The box of its words, or else of its line: what a link, a mark or a formula finds. */
  rect(pen, s, up) {
    const { line, x, y, ...words } = this.on(pen, s);
    const bounds = boundsOf(line.length ? line : [[x, y]]);
    const share = amount(s.text);
    const w = Math.max(8, words.w);
    const h = Math.max(8, words.h);
    return {
      x: mix(bounds.x0 - 4, x - w / 2, share) - up.left,
      y: mix(bounds.y0 - 4, y - h / 2, share) - up.top,
      w: mix(bounds.x1 - bounds.x0 + 8, w, share),
      h: mix(bounds.y1 - bounds.y0 + 8, h, share),
    };
  },
  draw(pen, s, up) {
    const { solid, seen, ...at } = this.on(pen, s);
    const box = this.def.rect.call(this, pen, s, up);
    const left = box.x + up.left;
    const top = box.y + up.top;
    const line = at.line.map(([x, y]) => [x - left, y - top]);
    const share = s.enter >= 1 ? 1 : 1 - Math.cbrt(1 - s.enter);
    if (line.length > 1) {
      outlined(pen, s.marked * solid, (stroke, width) =>
        pen.poly(line, { stroke, width: width + 4 }),
      );
      const alpha = s.drawn * solid;
      const look = { stroke: s.tone.line, width: 'bold', upTo: share };
      if (alpha > 0.01) pen.group({ alpha }, () => pen.poly(line, look));
    }
    const there = amount(s.text) * seen * clamp(share * 3 - 1.4);
    if (there > 0.01) {
      pen.group({ alpha: there }, () =>
        writeMaths(pen, s.text, at.x - left, at.y - top, { size: s.big, fill: s.ink }),
      );
    }
    if (!line.length) {
      outlined(pen, s.marked, (stroke, width) =>
        pen.rect(-8, -2, box.w + 16, box.h + 4, { stroke, width: width / 3, radius: 's' }),
      );
    }
  },
  reads() {
    return 1;
  },
  /** Words lie over every shape; only what passes over their own shape hides them on its way. */
  last(pen) {
    const { shape } = this;
    const s = this.read();
    const words = amount(s.text) ? this.on(pen, s) : null;
    const board = valuesNow(shape.board);
    if (!words) return 1;
    const covers = ({ x0, y0, x1, y1 }) =>
      board.X(x0) < words.x + words.w / 2 &&
      board.X(x1) > words.x - words.w / 2 &&
      board.Y(y1) < words.y + words.h / 2 &&
      board.Y(y0) > words.y - words.h / 2;
    const order = shape.board.pieces;
    let free = 1;
    for (const other of order.slice(order.indexOf(shape) + 1)) {
      if (!other.geometry || !other.homes.length) continue;
      const moving = other.movingShare(other.read()) * Math.min(1, other.seen.at(clock.t) * 4);
      if (moving > 0 && covers(other.geometry().box)) free = Math.min(free, 1 - moving);
    }
    return free;
  },
  verbs: {
    to(text) {
      this.change('text', text);
      return this;
    },
    /** In px of the board: the line, and the middle of the words beside it. */
    on(pen, s) {
      const { shape } = this;
      const board = valuesNow(shape.board);
      const found = shape.sideOf(s.key, shape.geometry());
      const { w, h, dx, dy } = wordsAtSide(pen, s, found);
      return {
        line: (found.line ?? []).map(([x, y]) => [board.X(x), board.Y(y)]),
        w,
        h,
        x: board.X(found.at[0]) + dx,
        y: board.Y(found.at[1]) + dy,
        seen: found.seen ?? 1,
        solid: found.solid ?? 1,
      };
    },
  },
});
