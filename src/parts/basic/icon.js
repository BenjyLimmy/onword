// The part icon.

import { part } from '../../part/index.js';

const ICON_PX = { s: 72, m: 112, l: 170, xl: 260 };
export const icon = part('icon', {
  doc: 'icon(name, { label, size, as })',
  example: "icon('key', { as: 'secret' })",
  args: ['name'],
  main: 'name',
  props: { name: 'icon' },
  size(_pen, s) {
    return { w: ICON_PX[s.size], h: ICON_PX[s.size] };
  },
  draw(pen, s) {
    pen.icon(s.name, s.w / 2, s.h / 2, Math.min(s.w, s.h), {
      stroke: 'ink',
      fill: s.hue ? s.tone.fill : 'surface',
    });
  },
});
