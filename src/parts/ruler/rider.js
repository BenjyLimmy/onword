// Carries a part along the line.
import { clamp, part } from '../../part/index.js';
import { RISE_PX } from './measures.js';

export const rider = part('rider', {
  props: { place: ['count', 0] },
  enters: 0.35,
  size: (_pen, s) => s.kids[0] ?? { w: 0, h: 0 },
  arrange: (_pen, s) => s.kids.map(() => ({ x: 0, y: 0, w: s.w, h: s.h })),
  rect(_pen, s, up) {
    const { w, h } = this.naturalSize ?? { w: 0, h: 0 };
    // words between things stand at the height of their middle
    const isWords = ['text', 'number'].includes(this.kids[0]?.def.name);
    const lift = isWords ? Math.max(0, up.tall - h) / 2 : 0;
    const x = up.x(clamp(s.place, up.from, up.to)) - w / 2;
    return { x, y: up.y - RISE_PX - 6 - h - lift, w, h };
  },
  find(...key) {
    const [kid] = this.kids;
    if (key[0] === 1 || kid?.text === key[0]) return kid;
    return kid?.def.find ? kid.at(...key) : null;
  },
});
