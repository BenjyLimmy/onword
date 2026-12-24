// The layout over.

import { across } from '../../layout/index.js';
import { keepShape } from './aligned.js';
import { layout } from './layout.js';

export const over = layout('over', {
  doc: 'over(...parts): on top of each other',
  example: "over(cells(9), text('nine'))",
  size(s) {
    const most = (f) => Math.max(0, ...s.kids.map(f));
    return {
      w: most((n) => n.w),
      h: most((n) => n.h),
      min: [most((n) => n.min[0]), most((n) => n.min[1])],
      max: [most((n) => n.max[0]), most((n) => n.max[1])],
    };
  },
  place: (s, w, h) =>
    s.kids.map((n) => {
      const [bw, bh] = keepShape(n, across(n, 0, w), across(n, 1, h));
      return { w: bw, h: bh, x: (w - bw) / 2, y: (h - bh) / 2 };
    }),
});
