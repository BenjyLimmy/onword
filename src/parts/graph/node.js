// The part node of a graph, and what stands inside one that is opened.

import { clamp, mix, panel, part } from '../../part/index.js';

const HEIGHT_PX = 88;
const ICON_PX = 48;
const ICON_GAP_PX = 16;
/** Round what is in an opened node. */
const OPEN_PAD = { side: 36, top: 84, bottom: 36 };
const NAME_STYLE = { size: 's', weight: 700 };

/** The things in a list of kids: no lines, and no names of rows. */
export const nodesOf = (kids) => kids.filter((kid) => !kid.def.rect);

/** What is in an opened node: seen only through its frame, so what the node holds outside is not. */
export const insideHolder = part('inside', {
  props: { open: ['number', 0] },
  size: (_pen, s) => s.kids[0] ?? { w: 0, h: 0 },
  arrange: (_pen, s) => s.kids.map(() => ({ x: 0, y: 0 })),
  inside: (s) => clamp(s.open * 2.5 - 1.5),
  clip(_pen, s) {
    return s.of(this.home.parent);
  },
  find(...key) {
    const [kid] = this.kids;
    if (!kid) return null;
    if (kid.def.find) return kid.at(...key);
    return key[0] === 1 || kid.text === key[0] ? kid : null;
  },
});

/** A name, with an icon beside it. Opened, it is a frame round what is inside it. */
export const node = part('node', {
  args: ['label'],
  main: 'label',
  holds: true,
  framed: true,
  ownLabel: true,
  hidden: ['open', 'visited'],
  ownGhost: true,
  props: { icon: 'icon', open: ['number', 0], visited: ['amount', 0] },
  size(pen, s) {
    const icon = s.icon ? ICON_PX + ICON_GAP_PX : 0;
    const w = Math.max(s.icon ? 0 : 140, pen.measure(s.label, NAME_STYLE) + icon + 60);
    const [kid] = s.kids;
    if (!kid || s.open <= 0.5) return { w, h: HEIGHT_PX };
    return {
      w: Math.max(w + 12, kid.w + 2 * OPEN_PAD.side),
      h: kid.h + OPEN_PAD.top + OPEN_PAD.bottom,
    };
  },
  arrange: (_pen, s) => s.kids.map((kid) => ({ x: (s.w - kid.w) / 2, y: OPEN_PAD.top })),
  draw(pen, s) {
    const { open } = s;
    let mid = { x: s.w / 2, y: 40 };
    if (open > 0)
      pen.rect(0, 0, s.w, s.h, {
        fill: 'sunk',
        stroke: s.hue ? s.tone.line : 'rim',
        width: 'thin',
        radius: mix(18, 36, open),
      });
    if (open < 1)
      pen.group({ alpha: 1 - open }, () => {
        mid = panel(pen, s, 0, 0, s.w, s.h, { radius: 'm' });
      });
    if (s.visited)
      pen.rect(0, 0, s.w, s.h, {
        stroke: s.tone.text === 'ink' ? 'ink' : s.tone.edge,
        width: 5 * s.visited,
        radius: 18,
      });

    const ink = s.ghost > 0.5 || s.off > 0.5 ? 'muted' : s.tone.text;
    const fill = open > 0 ? [ink, 'ink', open] : ink;
    const icon = s.icon ? ICON_PX + ICON_GAP_PX : 0;
    const whole = pen.measure(s.label, NAME_STYLE) + icon;
    const x = mix(mid.x - whole / 2, OPEN_PAD.side, open);
    const y = mix(mid.y, 46, open);
    if (s.icon) pen.icon(s.icon, x + ICON_PX / 2, y, ICON_PX, { stroke: fill });
    pen.text(s.label, x + icon, y, { ...NAME_STYLE, fill });
  },
  reads() {
    return this.text.split(/\s+/).length;
  },
  find(...key) {
    return this.kids[0]?.at(...key) ?? null;
  },
});
