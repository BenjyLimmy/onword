// Something that happens at one place of a ruler: a stem with its words.
import { clamp, mix, part, smooth } from '../../part/index.js';
import { inkColour, lineColour, RISE_PX, ROW_PX, WORDS_STYLE } from './measures.js';

/** 0 while the present has not come to it, 1 once it has passed. */
function passedShare(up, place) {
  if (up.now === undefined || up.now === null) return 1;
  return smooth(clamp(((up.now - place) / (up.to - up.from)) * 60 + 1));
}

export const event = part('event', {
  args: ['place', 'text'],
  main: 'text',
  holds: 'put it on the line: ruler.put(part, 3)',
  ownLabel: true,
  enter: 'draw',
  enters: 0.5,
  sizes: false,
  hidden: ['label'],
  props: { place: ['number', 0], text: 'text' },
  rect(_pen, s, up) {
    const { level, shift, w } = up.row(this);
    const x = up.x(s.place);
    // its words stay beside the stem and on the ruler
    const aside = clamp(x + shift, Math.min(0, x), Math.max(up.w - w, x - w)) - x;
    const y = up.y - up.high - level * ROW_PX - ROW_PX;
    this.geometry = { x: -aside, y: up.y - y };
    return { x: x + aside, y, w, h: ROW_PX };
  },
  draw(pen, s, up) {
    const { x, y } = this.geometry;
    const stroke = lineColour(s);
    pen.group({ alpha: up.on(s.place) }, () => {
      const foot = y - RISE_PX;
      const top = mix(foot, ROW_PX - 2, smooth(clamp(s.enter * 1.6)));
      pen.line(x, foot, x, top, { stroke, width: 4, cap: 'flat' });
      const r = 14 * smooth(clamp(s.enter * 3));
      pen.circle(x, y, r + 4, { fill: 'ground' });
      pen.circle(x, y, r, { fill: stroke });
      const passed = passedShare(up, s.place);
      if (passed < 1) pen.circle(x, y, Math.max(0, r - 5) * (1 - passed), { fill: 'ground' });
      pen.group({ alpha: clamp(s.enter * 2 - 1) * up.calm }, () =>
        pen.text(s.text, 0, ROW_PX / 2 - 6, {
          ...WORDS_STYLE,
          fill: inkColour(s),
          halo: 'ground',
        }),
      );
    });
  },
  reads() {
    return this.text.split(/\s+/).length;
  },
});
