// One step of a histogram, and what falls into it.
import { clamp, mix, Node, part, rig } from '../../part/index.js';
import { digits } from '../shared/numbers.js';
import { inherit } from '../shared/tint.js';
import { highestCount } from './counts.js';
import { solidFill, valueInk } from './label.js';

/** Seconds that one grain falls. */
export const FALL_TIME = 0.55;
export const NUMBER_STYLE = { size: 40, weight: 500 };

/** 0 to 1, always the same for the same grain. */
const unevenShare = (bin, grain) => {
  const v = Math.sin(bin * 12.9898 + grain * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export const bin = part('bin', {
  main: 'n',
  ring: [5, 5],
  /** `falls`: { t, d, grains } of each time that something falls into it. */
  hidden: ['n', 'falls'],
  props: { n: ['count', 0], falls: ['fixed', []] },
  live(_pen, s) {
    const peak = highestCount(this.home.parent);
    s.high = s.n > 0 ? Math.max(8 * clamp(s.n), s.h * (s.n / peak)) : 0;
    s.grain = clamp(s.h / peak, 10, 22);
    s.gap = Math.min(2, s.w * 0.08);
  },
  body(_pen, s) {
    const high = Math.max(s.high, 26);
    const wide = Math.max(s.w, 34);
    return [(s.w - wide) / 2, s.h - high, wide, high];
  },
  draw(pen, s) {
    const chart = this.home.parent.read();
    const own = inherit(s.as, chart.as);
    const fill = solidFill(own);
    const w = s.w - 2 * s.gap;
    if (chart.counts && s.n > 0) {
      pen.group({ alpha: clamp(s.n) }, () =>
        pen.text(digits(s.n), s.w / 2, s.h - s.high - 30, {
          ...NUMBER_STYLE,
          weight: 700,
          align: 'center',
          digits: 'even',
          fill: valueInk(own),
        }),
      );
    }
    if (s.high > 0) pen.rect(s.gap, s.h - s.high, w, s.high, { fill, radius: 0 });
    const grainWidth = Math.min(w, 26);
    for (const p of this.falling(s)) {
      const y = mix(-20, s.h - s.high - s.grain, p * p);
      pen.rect((s.w - grainWidth) / 2, y, grainWidth, s.grain, { fill, radius: 3 });
    }
  },
  verbs: {
    /** How far each grain that is in the air has fallen, 0 to 1. */
    falling(s) {
      const nth = this.id - this.home.parent.id;
      return s.falls.flatMap(({ t, d, grains }) =>
        Array.from({ length: grains }, (_, i) => {
          const wait = grains < 2 ? 0 : (d * (i + 0.7 * unevenShare(nth, i))) / grains;
          return (s.t - (t + wait)) / FALL_TIME;
        }).filter((p) => p > 0 && p < 1),
      );
    },
    set(props) {
      const { n } = this.tracks;
      const { film } = rig;
      const isOnTheWay =
        film && this.now.n > 0 && n.first === 0 && n.keys.every((key) => key.t >= film.t);
      // nothing has landed yet: what falls has the colour from the start
      if ('as' in props && isOnTheWay) this.change('as', props.as, { d: 0 });
      return Node.prototype.set.call(this, props);
    },
  },
});
