// Carries a real part at a named place of a drawing, wherever the place goes.
import { part } from '../../part/index.js';

/** The seat of a place: `place` is the place, which knows its box. */
export const seat = part('seat', {
  holds: "stand it at the place: pic.at('door').put(part)",
  enters: 0,
  leaves: 0,
  sizes: false,
  isSeat: true,
  size: (_pen, s) => ({
    w: Math.max(0, ...s.kids.map((kid) => kid.w)),
    h: Math.max(0, ...s.kids.map((kid) => kid.h)),
  }),
  arrange: (_pen, s) => s.kids.map((kid) => ({ x: (s.w - kid.w) / 2, y: (s.h - kid.h) / 2 })),
  /** Its middle is that of the place; a part that is larger than the box of the place is made as small as the box. */
  rect(pen, _s, up) {
    const { place } = this;
    const box = place.def.rect.call(place, pen, place.read(), up);
    const { w, h } = this.naturalSize ?? { w: 1, h: 1 };
    const k = place.isPoint ? 1 : Math.min(1, box.w / w, box.h / h);
    return {
      x: box.x + (box.w - w * k) / 2,
      y: box.y + (box.h - h * k) / 2,
      w: w * k,
      h: h * k,
      k,
    };
  },
  find(...key) {
    const [kid] = this.kids;
    return key[0] === 1 ? kid : null;
  },
});
