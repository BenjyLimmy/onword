// One bar: its amount, and its name under the line.
import { isLive, part } from '../../part/index.js';
import { CARRIED, CARRIED_PROPS } from '../shared/order.js';
import { inherit } from '../shared/tint.js';
import { highestAmount, numberShare, numberStyle } from './amounts.js';
import { solidFill, VALUE_STYLE, valueInk, valueWords } from './label.js';

export const NAME_ROOM_PX = 64;
const VALUE_ROOM_PX = 66;
const NAME_STYLE = { size: 's', weight: 600 };
const WIDEST_PX = { s: 220, m: 300, l: 380, xl: 460 };

export const bar = part('bar', {
  args: ['name', 'value'],
  main: 'value',
  ring: [6, 6],
  leaves: 0.3,
  hidden: CARRIED,
  props: { name: 'text', value: ['count', null], ...CARRIED_PROPS },
  size(pen, s) {
    const { value } = this.tracks;
    if (isLive(value.first) || value.live) {
      this.highestSeen = Math.max(this.highestSeen ?? 0, s.value);
    }
    const amount = valueWords(Math.abs(s.value), numberStyle(this.chart));
    const least = Math.max(
      pen.measure(s.name, NAME_STYLE) + 36,
      pen.measure(amount, VALUE_STYLE) + 24,
    );
    const most = WIDEST_PX[this.chart.now.size] ?? WIDEST_PX.m;
    return {
      w: Math.max(170, least),
      h: 480,
      min: [least, 260],
      max: [Math.max(least, most), 760],
    };
  },
  live(_pen, s) {
    const room = s.h - NAME_ROOM_PX - VALUE_ROOM_PX;
    s.barHue = inherit(s.as, this.chart.read().as);
    s.high = s.value > 0 ? Math.max(6, (room * s.value) / highestAmount(this.chart)) : 0;
    s.base = s.h - NAME_ROOM_PX;
    s.wide = Math.round(Math.min(200, s.w * 0.62));
    s.words = valueWords(s.value, numberStyle(this.chart));
    s.there = numberShare(this);
  },
  /** Its number, the bar and its name. */
  body(pen, s) {
    const words = s.there * pen.measure(s.words, VALUE_STYLE);
    const w = Math.max(s.wide, pen.measure(s.name, NAME_STYLE), words) + 12;
    const top = s.base - s.high - VALUE_ROOM_PX * s.there;
    return [(s.w - w) / 2, top, w, s.base + (s.name ? 62 : 8) - top];
  },
  draw(pen, s) {
    const { base, high, wide, barHue } = s;
    const x = s.w / 2;
    const left = x - wide / 2;
    const top = base - high;
    const up = s.lift * 10;
    const halo = s.lift > 0.02 ? 'ground' : undefined;
    const aside = s.slide * Math.min(1, 10 * (1 - s.enter)) * s.w;
    pen.group({ y: -up, x: aside }, () => {
      if (high > 0) {
        if (s.lift) {
          pen.rect(left - 7, top - 7, wide + 14, high + 7, { fill: 'ground', radius: 18 });
        }
        // round at the top only: its foot is cut off at the line
        pen.clip(left, top, wide, high, () =>
          pen.rect(left, top, wide, high + 40, {
            fill: solidFill(barHue),
            radius: Math.min(14, high / 2),
          }),
        );
      }
      if (s.there > 0) {
        pen.group({ alpha: s.there }, () =>
          pen.text(s.words, x, top - 38, {
            ...VALUE_STYLE,
            align: 'center',
            fill: valueInk(barHue),
            halo,
          }),
        );
      }
      if (s.name) {
        pen.text(s.name, x, base + 40 + up, {
          ...NAME_STYLE,
          align: 'center',
          fill: 'muted',
          halo,
        });
      }
    });
  },
  reads() {
    return 1;
  },
});
