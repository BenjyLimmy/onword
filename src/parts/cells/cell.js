// One of many cells: a square, or an icon that stands for itself.
import { panel, part, rig, slot } from '../../part/index.js';
import { inherit, tint } from '../shared/tint.js';

/** A smaller cell is a plain square, without an edge. */
const PLAIN_BELOW_PX = 40;
/** In a smaller one an icon stands for itself, without a card. */
export const BARE_BELOW_PX = 80;
/** A smaller icon is a blot. */
const LEAST_ICON_PX = 24;

/** Grows into its place while it is filled. */
const drawFilled = (pen, s, draw) =>
  pen.group({ x: 0, y: 0, cx: s.w / 2, cy: s.h / 2, scale: 0.75 + 0.25 * s.on, alpha: s.on }, draw);

function drawBareIcon(pen, s, one, as) {
  const hue = tint(as, (h) => h);
  const drawIcon = (look) => pen.icon(s.icon, s.w / 2, s.h / 2, one * 0.94, look);
  if (s.on < 1) pen.group({ alpha: 1 - s.on }, () => drawIcon({ stroke: 'faint' }));
  drawFilled(pen, s, () =>
    drawIcon({
      stroke: one < 56 && hue ? hue : 'ink',
      fill: hue ? tint(as, (h) => h ?? 'surface') : 'surface',
    }),
  );
}

export const cell = part('cell', {
  framed: true,
  sizes: false,
  hidden: ['on'],
  ownGhost: true,
  props: { on: ['amount', 1], icon: 'icon' },
  draw(pen, s) {
    const { parent } = this.home;
    const as = inherit(s.as, parent?.read().as);
    const one = Math.min(s.w, s.h);
    const margin = one * 0.083;
    const w = s.w - 2 * margin;
    const h = s.h - 2 * margin;
    const radius = Math.min(18, w * 0.22);
    if (s.icon && (parent?.bare ?? w < BARE_BELOW_PX)) {
      drawBareIcon(pen, s, one, as);
      if (one < LEAST_ICON_PX) {
        rig.film?.problem?.(
          `the icons of ${parent?.title ?? this.title} are ${Math.round(one)} px large and cannot be told apart`,
          'show fewer of them, or leave the icon out: they are squares then',
          parent?.site ?? this.site,
        );
      }
      return;
    }
    if (s.on < 1) slot(pen, margin, margin, w, h, { radius });
    if (s.on <= 0) return;
    drawFilled(pen, s, () => {
      if (w < PLAIN_BELOW_PX) {
        // without a colour it is white, as the large ones are
        pen.rect(margin, margin, w, h, { fill: tint(as, (hue) => hue ?? 'surface'), radius });
        const stroke = tint(as, (hue) => hue ?? 'line');
        pen.rect(margin, margin, w, h, { stroke, width: 'thin', radius });
        return;
      }
      const middle = panel(pen, s, margin, margin, w, h, { radius });
      if (s.icon) {
        pen.icon(s.icon, middle.x, middle.y, Math.round(w * 0.5), { stroke: s.tone.text });
      }
    });
  },
  options: { fill: ['as'] },
  verbs: {
    fill({ as } = {}) {
      if (as !== undefined) this.as(as);
      return this.setOwn({ on: 1 });
    },
    empty() {
      return this.setOwn({ on: 0 });
    },
  },
});
