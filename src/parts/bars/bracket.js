// A name for a stretch of the line of a histogram, above what fell there.
import { clamp, Node, part } from '../../part/index.js';
import { highestBetween } from './counts.js';

const WORDS_STYLE = { size: 's', weight: 700 };

export const bracket = part('bracket', {
  main: 'text',
  ownLabel: true,
  hidden: ['label'],
  props: { from: 'fixed', to: 'fixed', text: 'text' },
  args: ['from', 'to', 'text'],
  rect(_pen, s, up) {
    const share = highestBetween(this.home.parent, s.from, s.to);
    const x = up.x(s.from);
    const above = up.counts ? 142 : 96;
    const y = up.top + (up.base - up.top) * (1 - share) - above;
    return { x, y, w: up.x(s.to) - x, h: 70 };
  },
  draw(pen, s) {
    const half = pen.measure(s.text, WORDS_STYLE) / 2;
    const up = this.home.parent.s;
    const left = up.x(s.from);
    const x = clamp(s.w / 2, half - left, up.w - half - left);
    pen.poly(
      [
        [2, 70],
        [2, 54],
        [s.w - 2, 54],
        [s.w - 2, 70],
      ],
      { stroke: s.as ? s.tone.line : 'ink', width: 4 },
    );
    pen.text(s.text, x, 22, {
      ...WORDS_STYLE,
      align: 'center',
      fill: s.as ? s.ink : 'ink',
      halo: 'ground',
    });
  },
  verbs: {
    set(props) {
      if ('as' in props) this.bins.set({ as: props.as });
      return Node.prototype.set.call(this, props);
    },
  },
});
