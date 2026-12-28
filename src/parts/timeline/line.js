// What crosses the rows of a timeline: a line at one moment, with its name, and the time that it leaves.

import { clamp, part, share } from '../../part/index.js';
import { contentsNow, drawCross } from '../shared/content.js';
import { tint } from '../shared/tint.js';
import { piece } from './piece.js';
import {
  EDGE_PX,
  endStyle,
  FOOT_STYLE,
  OVER_PX,
  placeId,
  SCREEN,
  SIGN_PX,
  sized,
  TOP_PX,
  TOP_STYLE,
} from './plan.js';

const LINE_PX = 11;
const CROSS_PX = 62;
/** Between two rows it is smaller, so that a ring round either of them has room beside it. */
const CROSS_BETWEEN_PX = 50;

/** The rows that a line crosses, from top to bottom: [first, last, first, last], stretches of slots that follow each other. */
export function stretchesOf(rows, slots) {
  const all = [...slots]
    .filter(([key]) => !rows || rows.includes(key))
    .map(([, slot]) => slot)
    .sort((a, b) => a - b);
  if (!rows) return all.length ? [all[0], all.at(-1)] : [];
  const list = [];
  for (const slot of all) {
    if (list.at(-1) === slot - 1) list[list.length - 1] = slot;
    else list.push(slot, slot);
  }
  return list;
}

/**
 * [top, bottom][] in px of the picture. Through all rows it goes down to the axis. `at`: where the names stand over the
 * rows, the line begins over that of the first one, if it goes past it.
 */
function spansOf({ timeline }, { through, isWhole, at }) {
  const { plan } = timeline;
  const half = plan.high / 2;
  const isPast = plan.isOver && plan.x(at) > plan.left + plan.names.w * plan.growth + 30;
  const list = Array.from({ length: through.length / 2 }, (_, i) =>
    through.slice(2 * i, 2 * i + 2),
  );
  return list.map(([first, last]) => [
    isPast && first === 0 ? plan.rowAt(0) : plan.middle(first) - half - OVER_PX,
    isWhole && plan.ticks.length ? plan.axisAt : plan.middle(last) + half + OVER_PX,
  ]);
}

/** What a line and the time that it leaves have: they say which rows they cross. */
const crossing = { through: ['numbers', []], isWhole: 'fixed' };
/** Where these words stand over the rows that it crosses. */
function placeFor({ timeline, key }, { through }, words, isRoom) {
  const start = Math.round(through[0] ?? 0);
  const place = timeline.plan.levels.places.get(placeId(key, start, words, isRoom));
  return place && { x: place.x, y: heightOf(timeline.plan, start, place.level), start };
}

function colourOf(s) {
  const no = share(s.state, 'no');
  const own = tint(s.as, (hue) => hue ?? 'ink');
  if (!no) return own;
  return no < 1 && !Array.isArray(own) ? [own, 'red', no] : 'red';
}
const inkOf = (s) =>
  share(s.state, 'no') > 0.5 ? 'red.ink' : tint(s.as, (hue) => (hue ? `${hue}.ink` : 'ink'));

export const line = part('line of a timeline', {
  ...piece,
  args: ['name'],
  main: 'name',
  enter: 'draw',
  hidden: ['label', 'at', 'cut', 'hit', 'again', 'hits', 'word', 'through', 'isWhole'],
  props: {
    ...crossing,
    name: 'text',
    at: ['number', 0],
    cut: ['number', 0],
    /** 0 to 1: how far what it does to the bars has come. */
    hit: ['amount', 0],
    hits: 'fixed',
    again: 'fixed',
    word: 'fixed',
  },
  ring: [14, 4],
  rect(_pen, s) {
    const { plan } = this.timeline;
    const spans = spansOf(this, s);
    if (!spans.length) return { x: 0, y: 0, w: 1, h: 1 };
    const x = plan.x(s.at);
    const top = spans[0][0];
    return { x: x - LINE_PX, y: top, w: 2 * LINE_PX, h: spans.at(-1)[1] - top };
  },
  draw(pen, s) {
    const spans = spansOf(this, s);
    if (!spans.length) return;
    const top = spans[0][0];
    const all = spans.at(-1)[1] - top;
    for (const [a, b] of spans) {
      const upTo = clamp((s.enter * all - (a - top)) / (b - a));
      if (upTo > 0)
        pen.line(LINE_PX, a - top, LINE_PX, b - top, {
          stroke: colourOf(s),
          width: LINE_PX,
          upTo,
          cap: 'flat',
        });
    }
    this.writeName(pen, s, top);
  },
  inner: ['writeName'],
  verbs: {
    writeName(pen, s, top) {
      const { plan } = this.timeline;
      const no = share(s.state, 'no');
      const style = { ...sized(TOP_STYLE, plan), align: 'left', fill: inkOf(s) };
      const sign = SIGN_PX * plan.growth;
      for (const [text, alpha] of contentsNow(s.name)) {
        const place = placeFor(this, s, text);
        if (!place) continue;
        const x = place.x - (plan.x(s.at) - LINE_PX) + sign * no;
        const y = place.y - top;
        const cross = (place.start ? CROSS_BETWEEN_PX : CROSS_PX) * plan.growth;
        pen.group({ alpha: alpha * clamp(2 * s.enter - 1) }, () => {
          drawCross(pen, x - sign + (CROSS_PX / 2) * plan.growth, y, cross, no);
          pen.text(text, x, y, style);
        });
      }
    },
  },
});

/** Where the words over a row stand: at the first one in the strip over all of them. */
const heightOf = (plan, start, level) =>
  start === 0
    ? plan.topAt(level)
    : plan.middle(start) -
      plan.high / 2 -
      OVER_PX -
      (TOP_STYLE.size / 2 - 4 + level * TOP_PX) * plan.growth;

/** The time that a line leaves what is under way: a pale stretch behind the bars, up to where it cuts. */
export const room = part('time that a line leaves', {
  ...piece,
  args: ['text'],
  main: 'text',
  hidden: ['label', 'from', 'to', 'grown', 'through', 'isWhole'],
  props: {
    ...crossing,
    text: 'text',
    from: ['number', 0],
    to: ['number', 0],
    grown: ['number', 1],
  },
  rect(_pen, s) {
    const { plan } = this.timeline;
    const spans = spansOf(this, s);
    if (!spans.length) return { x: 0, y: 0, w: 1, h: 1 };
    const [x, top] = [plan.x(s.from), spans[0][0]];
    const right = plan.x(Math.min(plan.to, s.to));
    return { x, y: top, w: Math.max(1, right - x), h: spans.at(-1)[1] - top };
  },
  draw(pen, s) {
    const spans = spansOf(this, s);
    if (!spans.length) return;
    const { plan } = this.timeline;
    const top = spans[0][0];
    const w = s.w * s.grown;
    const [soft, edge] = [
      tint(s.as, (hue) => (hue ? `${hue}.soft` : 'sunk')),
      tint(s.as, (hue) => (hue ? `${hue}.edge` : 'muted')),
    ];
    for (const [a, b] of spans) {
      const [y, h] = [a - top + 6, b - a - 12];
      pen.rect(0, y, w, h, { fill: soft });
      pen.rect(Math.max(0, w - 7), y, 7, h, { fill: edge });
    }
    const style = {
      ...sized(TOP_STYLE, plan),
      align: 'left',
      fill: tint(s.as, (hue) => (hue ? `${hue}.ink` : 'muted')),
    };
    for (const [text, alpha] of contentsNow(s.text)) {
      const place = placeFor(this, s, text, true);
      if (place)
        pen.group({ alpha: alpha * clamp(3 * s.grown - 2) }, () =>
          pen.text(text, place.x - plan.x(s.from), place.y - top, style),
        );
    }
  },
});

/** The name of a column of ends. */
export const title = part('title of the ends', {
  ...piece,
  isHeading: true,
  args: ['text'],
  main: 'text',
  hidden: ['label'],
  props: { text: 'text' },
  rect(pen, s) {
    const { plan } = this.timeline;
    const { x } = plan.columns.find((one) => one.title === this.text) ?? { x: 0 };
    return {
      x,
      y: plan.topAt(0) - 36,
      w: pen.measure(s.text, sized(endStyle(plan.columns.length), plan)),
      h: 72,
    };
  },
  draw(pen, s) {
    const { plan } = this.timeline;
    const style = sized(endStyle(plan.columns.length), plan);
    pen.text(s.text, 0, s.h / 2, { ...style, align: 'left' });
  },
});

/** Words under everything: the question, or what follows. */
export const foot = part('words of a timeline', {
  ...piece,
  args: ['text'],
  main: 'text',
  hidden: ['label'],
  props: { text: 'text' },
  rect(pen, s) {
    const w = Math.max(1, pen.measure(s.text, sized(FOOT_STYLE, this.timeline.plan)));
    // the sign of the time to think stands at their right
    return {
      x: Math.max(EDGE_PX, (SCREEN.w - w) / 2 - 60),
      y: this.timeline.plan.wordsAt - 40,
      w,
      h: 80,
    };
  },
  draw(pen, s) {
    pen.text(s.text, 0, s.h / 2, {
      ...sized(FOOT_STYLE, this.timeline.plan),
      align: 'left',
      fill: tint(s.as, (hue) => (hue ? `${hue}.ink` : 'ink')),
    });
  },
});
