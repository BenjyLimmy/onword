// The part `place`: a point of a plot that draws nothing. A part stands on it, a link ends there.

import { clamp, part } from '../../part/index.js';

export const place = part('place', {
  args: ['x', 'y'],
  holds: true,
  layer: 7,
  free: true,
  enters: 0,
  ring: [16, 16],
  props: { x: 'number', y: 'number', of: 'fixed' },
  size: (_pen, s) => ({
    w: Math.max(12, ...s.kids.map((kid) => kid.w)),
    h: Math.max(12, ...s.kids.map((kid) => kid.h)),
  }),
  arrange: (_pen, s) => s.kids.map((kid) => ({ x: (s.w - kid.w) / 2, y: (s.h - kid.h) / 2 })),
  placeNow() {
    const s = this.read();
    return [s.x, s.y];
  },
  rect(_pen, s, up) {
    const natural = this.naturalSize;
    const w = natural ? natural.w - natural.pad.left - natural.pad.right : 12;
    const h = natural ? natural.h - natural.pad.top - natural.pad.bottom : 12;
    const [x, y] = up.at(s.x, s.y);
    return { x: x - w / 2, y: y - h / 2, w, h };
  },
  draw(pen, s) {
    if (s.hue) pen.circle(s.w / 2, s.h / 2, 11, { fill: s.tone.line });
    for (const kid of this.kids) {
      if (kid.def.name !== 'text' && kid.def.name !== 'number') continue;
      const box = s.of(kid);
      // no line runs through words
      pen.group({ alpha: clamp(box.a) }, () =>
        pen.rect(box.x - 6, box.y + 2, box.w + 12, box.h - 4, { fill: 'ground', radius: 8 }),
      );
    }
  },
  get: {
    x(s) {
      return s.x;
    },
    y(s) {
      return s.y;
    },
  },
  verbs: {
    /** It draws nothing itself, so what stands there comes in its own way. */
    put(x, options) {
      this.setKids([x], options);
      return x;
    },
  },
});
