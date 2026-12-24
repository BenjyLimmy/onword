// The part `level`: one height that has a name, a limit or a target.
import { amount, clamp, mix, part } from '../../part/index.js';
import { quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { ownerOf } from '../shared/plot.js';
import { drawnShare, outlined } from '../shared/strokes.js';
import { checkInside } from './arguments.js';
import { drawOverlapBands } from './overlap-band.js';
import { HOLD_AT_PLACE, plotRect, titleGetters, windowNow } from './piece.js';
import { drawPieceWords, wordsShown } from './piece-words.js';
import { EDGE_FADE_PX } from './ticks.js';

export const level = part('level', {
  holds: HOLD_AT_PLACE,
  args: ['y', 'label'],
  main: 'y',
  layer: 2,
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  enters: 0.6,
  leaves: 0.35,
  sizes: false,
  isLine: true,
  props: { y: 'number', dashed: ['fixed', true] },
  rect: plotRect,
  placeNow() {
    const [from, to] = ownerOf(this).read().x;
    return [(from + to) / 2, this.read().y];
  },
  placeAlong(s, up) {
    const [share] = drawnShare(this, { t: clock.t, enter: this.seen.at(clock.t) });
    const y = up.toY(s.y);
    const pieces = (from, to) => [[from, to].map((x) => [x - up.x0, y - up.y1])];
    return { f: () => y, lo: up.x0, hi: mix(up.x0, up.x1, share), pieces };
  },
  body() {
    const s = this.read();
    const up = windowNow(this);
    return [0, clamp(up.toY(s.y) - up.y1, 0, up.y0 - up.y1), up.x1 - up.x0, 0];
  },
  words(s, up) {
    if (!amount(s.label)) return null;
    return {
      text: s.label,
      px: mix(up.x0, up.x1, this.anchor ?? 1),
      py: up.toY(s.y),
      angle: 0,
      gap: 14 + (this.extraGap ?? 0),
    };
  },
  draw(pen, s, up) {
    const [share, alpha] = drawnShare(this, s);
    const y = up.toY(s.y) - up.y1;
    const w = up.x1 - up.x0;
    const drawLine = (stroke, width, dash) =>
      pen.line(0, y, w * share, y, { stroke, width, dash, cap: 'flat' });
    const outside = Math.max(-y, y - up.y0 + up.y1);
    pen.group({ alpha: alpha * clamp(1 - outside / EDGE_FADE_PX) }, () => {
      outlined(pen, s.marked, (stroke, width) => drawLine(stroke, width - 2));
      drawOverlapBands(pen, this, s, up);
      drawLine(s.hue ? s.tone.line : 'muted', 5, s.dashed);
    });
    drawPieceWords(pen, this, s, up, up.x0, up.y1, alpha * wordsShown(this, s.t));
  },
  get: titleGetters,
  verbs: {
    to(y, options) {
      checkInside(ownerOf(this), undefined, y, `the level ${quote(this.text)}`);
      return this.goThere({ y }, options);
    },
  },
});
