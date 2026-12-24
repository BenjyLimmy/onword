// One of the amounts of which a bar is made: they lie on each other in it, the first at the foot.
import { clamp, part } from '../../part/index.js';
import { inherit, tint } from '../shared/tint.js';
import { solidFill } from './label.js';

export const NAME_STYLE = { size: 's', weight: 600 };
/** So high a share is before its name is written in it, and when it is all there. */
const NAME_FROM_PX = 30;
const NAME_ALL_PX = 36;
const EDGE_PX = 3;
const ROUND_PX = 14;

/** From its track alone: reading the piece would read the bar, whose amount is the sum of these. */
export const amountNow = (kid) => Math.max(0, kid.tracks.value.read() ?? 0);
export const sharesOf = (bar) => bar.kids.filter((kid) => kid.def.name === 'share');

export const share = part('share', {
  args: ['name', 'value'],
  main: 'value',
  ring: [2, 4],
  sizes: false,
  props: { name: 'text', value: ['count', null] },
  /** Its stretch of the bar; `up` is what the bar has worked out for this frame. */
  rect(_pen, _s, up) {
    const all = sharesOf(this.bar);
    const below = all.slice(0, all.indexOf(this)).reduce((sum, kid) => sum + amountNow(kid), 0);
    const perUnit = up.value > 0 ? up.high / up.value : 0;
    const h = amountNow(this) * perUnit;
    return {
      x: (up.w - up.wide) / 2,
      y: up.base - below * perUnit - h - up.lift * 10,
      w: up.wide,
      h,
    };
  },
  draw(pen, s, up) {
    if (s.h < 0.5) return;
    const isTop = sharesOf(this.bar).findLast((kid) => amountNow(kid) > 0) === this;
    const isFoot = sharesOf(this.bar).find((kid) => amountNow(kid) > 0) === this;
    const hue = inherit(s.as, up.barHue);
    pen.clip(0, 0, s.w, s.h, () =>
      pen.rect(0, 0, s.w, s.h + (isTop ? 40 : 0), {
        fill: solidFill(hue),
        radius: isTop ? Math.min(ROUND_PX, s.h / 2) : 0,
      }),
    );
    if (!isFoot) pen.rect(0, s.h - EDGE_PX, s.w, EDGE_PX, { fill: 'ground' });
    const alpha = clamp((s.h - NAME_FROM_PX) / (NAME_ALL_PX - NAME_FROM_PX));
    if (!s.name || !alpha) return;
    pen.group({ alpha }, () =>
      pen.text(s.name, s.w / 2, s.h / 2, {
        ...NAME_STYLE,
        align: 'center',
        fill: tint(hue, (one) => (one ? `${one}.on` : 'ink')),
      }),
    );
  },
  reads: () => 1,
});
