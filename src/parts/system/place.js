// A place in a system: a named row of a store, a free place of a queue, or what a program works on.

import { clamp, Node, part, share } from '../../part/index.js';
import {
  CONTENT_PX,
  contentsNow,
  contentWidth,
  drawContent,
  drawCross,
  hueOf,
} from '../shared/content.js';
import { INSET_PX, PLACE_STYLE, SIDE_PX } from '../shared/plate.js';

/** From the side of a row to what it holds. */
const SEAT_INSET_PX = 10;

export const place = part('slot', {
  args: ['name'],
  main: 'content',
  framed: true,
  ownGhost: true,
  ownSign: 'no',
  ownLabel: true,
  enters: 0,
  hidden: ['label', 'name', 'there', 'atHead'],
  props: {
    name: 'fixed',
    content: 'text',
    there: ['amount', 1],
    atHead: ['fixed', false],
  },
  rect() {
    const { boxes } = this.thing.system.plan;
    const [box, outer] = [boxes.get(this), boxes.get(this.thing)];
    return { ...box, x: box.x - outer.x, y: box.y - outer.y };
  },
  draw(pen, s) {
    const { growth, boxes } = this.thing.system.plan;
    const { seat } = boxes.get(this);
    const dead = share(s.state, 'no');
    const y = s.h / 2;
    const alpha = clamp(2 * s.there - 1) * (1 - 0.55 * share(this.thing.now.state, 'no'));
    pen.group({ alpha }, () => {
      if (s.name) {
        pen.rect(0, 0, s.w, s.h, { fill: ['sunk', 'red.soft', dead], radius: 14 });
        const size = PLACE_STYLE.size * growth;
        pen.text(s.name, SIDE_PX * growth, y, { ...PLACE_STYLE, size, align: 'left' });
      }
      const contents = contentsNow(s.content);
      const free = s.atHead ? 0 : 1 - dead - contents.reduce((sum, [, there]) => sum + there, 0);
      const outline = { stroke: 'faint', width: 3, dash: true, radius: 14 * growth };
      pen.group({ alpha: free }, () =>
        pen.rect(seat.x - seat.w / 2, y - seat.h / 2, seat.w, seat.h, outline),
      );
      drawCross(pen, seat.x, y, seat.h, dead);
      for (const [text, there] of contents) {
        const look = { text, hue: hueNow(s, text), ghost: s.ghost, growth, high: seat.h };
        pen.group({ alpha: there }, () => drawContent(pen, { x: seat.x, y, ...look }));
      }
    });
  },
  get: {
    title() {
      const { name } = this.tracks;
      return name.first ? `"${name.first}"` : `a place in ${this.thing.title}`;
    },
  },
  options: { to: ['as', 'state', 'd'] },
  verbs: {
    /** What it held is gone when it dies. */
    set(props) {
      if (props.state === 'no') fill(this, null);
      return Node.prototype.set.call(this, props);
    },
    to(content, options) {
      fill(this, content, options);
      return this;
    },
    reset() {
      const { content, state, as } = this.tracks;
      fill(this, content.first, { state: state.first });
      this.change('as', as.first, { known: true });
      return this;
    },
  },
});

/** From now on, or from t on, it holds this. A colour and a state belong to what is there, and go with it. */
export function fill(node, content, { as, state, d, t } = {}) {
  for (const [name, value] of Object.entries({ content, state, as }))
    if ((node.tracks[name].target() ?? null) !== (value ?? null))
      node.change(name, value ?? null, { d, t });
}

/** Its own colour, or the one that its word has in this film. */
function hueNow({ as }, text) {
  const own = Array.isArray(as) ? as[as[2] < 0.5 ? 0 : 1] : as;
  return own ?? hueOf(text);
}

/** So wide is the widest that it ever holds, at growth 1. */
export function seatWidth(pen, { tracks }) {
  const words = tracks.content.values().filter(Boolean).map(String);
  if (!words.length) return tracks.atHead.first ? 0 : CONTENT_PX.w;
  return Math.max(...words.map((text) => contentWidth(pen, text)));
}

/** Its box in a thing that stands from x on and is w wide, with its middle at y; `seat`: what it holds, from the left of that box. */
export function boxOfPlace(node, { x, w }, y, { growth, step, seats }) {
  const h = Math.min(CONTENT_PX.h * growth, step - 14);
  const wide = seats.get(node) * growth;
  const seat = { x: wide / 2, w: wide, h };
  if (node.tracks.atHead.first)
    return { x: x + w - INSET_PX - wide, y: y - h / 2, w: wide, h, seat };
  if (!node.tracks.name.first) return { x: x + (w - wide) / 2, y: y - h / 2, w: wide, h, seat };
  const row = { x: x + INSET_PX, y: y - h / 2 - 6, w: w - 2 * INSET_PX, h: h + 12 };
  return { ...row, seat: { ...seat, x: row.w - SEAT_INSET_PX - wide / 2 } };
}
