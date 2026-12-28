// A row of a timeline: its name, its bars on the axis, and what came of it at the end.

import { clamp, part, smooth } from '../../part/index.js';
import { quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { contentsNow } from '../shared/content.js';
import { tint } from '../shared/tint.js';
import { drawSigns } from './brace.js';
import { afterLines } from './hits.js';
import { piece } from './piece.js';
import {
  BAR_STYLE,
  EDGE_PX,
  endStyle,
  NAME_STYLE,
  PAD_PX,
  rowsOf,
  SCREEN,
  STEP_GAP_PX,
  sized,
} from './plan.js';

const LINE_HEIGHT = 1.1;
/** What goes on after the axis fades out over so many px. */
const FADE_PX = 70;
const FADE_STEPS = 14;
/** So many seconds before the time is where it is cut a bar begins to turn. */
const TURN_S = 0.2;
/** So far beside its bar are words that have no room in it. */
const BESIDE_PX = 20;

/** So far outside of its bar and its name lies a ring round a row: in what is left between two rows stand the words of a line. */
const RING_PX = 12;
/** From the middle of a line of letters to its highest and lowest ink, in sizes. */
const [ABOVE, BELOW] = [0.4, 0.53];
const titled = {
  title() {
    return quote(this.text || this.key);
  },
};

export const row = part('row of a timeline', {
  ...piece,
  args: ['name'],
  main: 'name',
  hidden: ['label', 'now', 'signs'],
  props: { name: 'text', now: 'number', signs: 'fixed' },
  get: {
    ...titled,
    ring() {
      const { plan } = this.timeline;
      if (plan.isOver) return [-26, -6];
      const { size } = sized(NAME_STYLE, plan);
      const outer = ((rowsOf(this.text).length - 1) / 2) * size * LINE_HEIGHT;
      const out = (ink) => Math.max(plan.high / 2, outer + ink * size) + RING_PX - plan.step / 2;
      return [-26, Math.min(-6, out(ABOVE)), Math.min(-6, out(BELOW))];
    },
  },
  rect() {
    const { plan } = this.timeline;
    return { x: 0, y: plan.rowAt(this.slot), w: SCREEN.w, h: plan.step };
  },
  live(_pen, s) {
    const { plan } = this.timeline;
    s.plan = plan;
    s.middle = plan.middle(this.slot) - plan.rowAt(this.slot);
    const now = s.now ?? Infinity;
    const lines = [...this.lines].map((line) => line.read());
    const hits = lines.map((line) => ({
      at: line.at,
      cut: line.cut,
      again: line.again,
      share: line.hit * turnedAt(this.tracks.now, now, line.cut),
    }));
    const bars = this.members.target(clock.t).filter((kid) => kid.def === bar.def);
    const after = afterLines(
      bars.map((kid) => kid.read()),
      hits,
    );
    s.now = Math.min(now, after.until);
    s.bars = new Map(bars.map((kid, i) => [kid, after.bars[i]]));
    // where a line crosses, no words stand, from the start
    s.walls = lines.flatMap((line) => [line.at, ...(line.hits ? [line.cut] : [])]).map(plan.x);
    s.word = lines.find((line) => line.hit > 0)?.word ?? '';
  },
  draw(pen, s) {
    const { isOver, high } = s.plan;
    const style = { ...sized(NAME_STYLE, s.plan), align: 'left' };
    const { size } = style;
    for (const [text, alpha] of contentsNow(s.name)) {
      const lines = rowsOf(text);
      const over = s.plan.braces * s.plan.growth;
      const y = isOver ? s.middle - high / 2 - over - 14 - size / 2 : s.middle;
      for (const [i, line] of lines.entries())
        pen.group({ alpha }, () =>
          pen.text(
            line,
            EDGE_PX,
            y + (i - (isOver ? lines.length - 1 : (lines.length - 1) / 2)) * size * LINE_HEIGHT,
            style,
          ),
        );
    }
    drawSigns(pen, s.signs, s);
  },
  find(key) {
    const bars = this.kids.filter((kid) => kid.def === bar.def);
    if (typeof key === 'number') return bars.at(key < 0 ? key : key - 1);
    return (
      this.kids.find((kid) => kid.text === String(key) || (kid.key && kid.key === key)) ?? null
    );
  },
  keys() {
    return this.kids.map((kid) => kid.text).filter(Boolean);
  },
});

/** 0 to 1: whether the time has come to where a line cuts. It turns within the last moments before that, if the time gets there at all. */
function turnedAt(track, now, cut) {
  const isThere = now >= cut - 1e-6;
  const run = track.keys.findLast(({ t }) => t <= clock.t);
  const before = run && track.at(run.t);
  if (isThere || !run?.d || !(run.to >= cut)) return isThere ? 1 : 0;
  const speed = (run.to - before) / run.d;
  return smooth(clamp((now - cut) / (speed * TURN_S) + 1));
}

const faceOf = (as) => tint(as, (hue) => hue ?? 'ink');
const onFace = (as) => tint(as, (hue) => (hue ? `${hue}.on` : 'ground'));
const paleOf = (as) => tint(as, (hue) => (hue ? `${hue}.soft` : 'sunk'));
const onPale = (as) => tint(as, (hue) => (hue ? `${hue}.ink` : 'muted'));

/**
 * From one moment to another. How long it is now, and what a line does to it, is worked out by its row. What it says
 * is most often said of other rows as well.
 */
export const bar = part('bar of a timeline', {
  ...piece,
  args: ['from', 'to', 'words'],
  main: 'words',
  nameless: true,
  hidden: ['label', 'grown', 'from', 'to'],
  props: {
    from: ['number', 0],
    to: ['number', 1],
    words: ['text', ''],
    ahead: 'fixed',
    isStep: 'fixed',
    grown: ['number', 1],
  },
  ring: [6, 6],
  get: titled,
  rect(_pen, s, up) {
    const { plan, middle } = up;
    const spans = up.bars.get(this) ?? { from: s.from, to: s.to, lost: [], again: 0, over: 0 };
    const begin = spans.lost[0]?.from ?? spans.from;
    const until = Math.max(begin, Math.min(spans.to, up.now));
    const gap = s.isStep ? STEP_GAP_PX / 2 : 2;
    const at = (v) => plan.x(Math.min(v, plan.to));
    const x0 = at(begin) + gap;
    const end = s.ahead ? spans.to : until;
    const w = Math.max(8, at(end) - gap - x0);
    this.shape = { spans, begin, until, gap, x: (v) => at(v) - x0, x0 };
    return { x: x0, y: middle - plan.high / 2, w, h: plan.high };
  },
  draw(pen, s, up) {
    if (!this.shape || s.from >= up.plan.to) return;
    const { spans, begin, until, gap, x } = this.shape;
    const { plan } = up;
    const h = plan.high;
    const [left, right] = [x(begin) + gap, x(spans.to) - gap];
    const look = { radius: 16 * plan.growth };
    // half of the way to its end is half of its length
    const run = Math.max(
      left,
      x(begin + (until - begin) * s.grown) - gap * (until >= spans.to ? 1 : 0),
    );
    const goesOn = spans.to > plan.to + 1e-6;
    if (s.ahead && right > run) this.drawPlan(pen, s, { left, right, h, look, goesOn });
    const cuts = [];
    for (const lost of spans.lost) {
      const end = Math.min(run, x(lost.to));
      if (end - left < 1) continue;
      const from = x(lost.from) + gap;
      const fill = lost.share < 1 ? blend(faceOf(s.as), 'red', lost.share) : 'red';
      pen.rect(from, 0, end - from, h, { fill, radius: Math.min(look.radius, (end - from) / 2) });
      cuts.push({ from, to: end, fill: lost.share < 0.5 ? onFace(s.as) : 'red.on' });
    }
    const start = spans.lost.length ? x(spans.lost.at(-1).to) : left;
    if (run - start > 1 && !(spans.over >= 1)) {
      const alpha = 1 - spans.over;
      pen.group({ alpha }, () =>
        drawBar(pen, start, run, h, { fill: faceOf(s.as), ...look }, goesOn && until >= plan.to),
      );
      cuts.push({ from: start, to: run, fill: onFace(s.as) });
    }
    this.drawWords(pen, s, up, { left, right, run, cuts });
  },
  inner: ['drawPlan', 'drawWords'],
  verbs: {
    /** What has not been yet: a pale bar, or the outline of a step. What never will be is an outline too. */
    drawPlan(pen, s, { left, right, h, look, goesOn }) {
      const { spans } = this.shape;
      const outline = s.isStep ? 1 : spans.over;
      const as = s.isStep ? null : s.as;
      if (outline < 1)
        pen.group({ alpha: 1 - outline }, () =>
          drawBar(pen, left, right, h, { fill: paleOf(as), ...look }, goesOn),
        );
      if (outline > 0)
        pen.rect(left + 2, 2, right - left - 4, h - 4, {
          ...look,
          stroke: 'faint',
          width: 4,
          dash: true,
          alpha: outline,
        });
    },
    drawWords(pen, s, up, { left, right, run, cuts }) {
      const { plan } = up;
      const style = { ...sized(BAR_STYLE, plan), align: 'left' };
      const y = plan.high / 2;
      const { spans, x0 } = this.shape;
      const walls = up.walls.map((wall) => wall - x0);
      const told = up.word || (typeof s.words === 'string' ? s.words : '');
      // where it begins again stands the word for that, and its own words make way
      const anew = spans.again && told ? this.shape.x(spans.lost.at(-1).to) : Infinity;
      const free = {
        ...{ left, right, walls },
        isStep: s.isStep,
        ends: roomsBehind(this, up).map((end) => end - x0),
      };
      for (const [text, alpha] of contentsNow(s.words)) {
        const w = pen.measure(text, style);
        const place = placeOfWords(w, free);
        const write = (from, to, fill) =>
          to > from &&
          pen.clip(from, -20, to - from, plan.high + 40, () =>
            pen.text(text, place.x, y, { ...style, fill }),
          );
        const stays = place.x > anew - 1 ? 1 - spans.again : 1;
        pen.group({ alpha: alpha * stays }, () => {
          if (place.isBeside) {
            const isThere = clamp((run - right) / 12 + 1);
            pen.group({ alpha: isThere }, () =>
              pen.text(text, place.x, y, {
                ...style,
                fill: tint(s.as, (hue) => (hue ? `${hue}.ink` : 'ink')),
              }),
            );
            return;
          }
          if (s.ahead) {
            // over the edge between what was and what is to come it is written in both colours
            for (const { from, to, fill } of cuts) write(from, to, fill);
            write(run, right, s.isStep ? 'muted' : onPale(s.as));
            return;
          }
          const isIn = clamp((run - place.x - w) / clamp(right - place.x - w, 1, 16));
          const cut = cuts.find(({ from, to }) => place.x >= from - 1 && place.x < to) ?? cuts[0];
          if (cut)
            pen.group({ alpha: isIn }, () =>
              pen.text(text, place.x, y, { ...style, fill: cut.fill }),
            );
        });
      }
      if (anew === Infinity) return;
      const from = anew + PAD_PX;
      const isIn = clamp((run - from - pen.measure(told, style) - 10) / 16);
      pen.group({ alpha: spans.again * isIn }, () =>
        pen.text(told, from, y, { ...style, fill: onFace(s.as) }),
      );
    },
  },
});

/** Between two colours, of which the first may be on its way itself. */
function blend(a, b, p) {
  if (!Array.isArray(a)) return [a, b, p];
  return p < 0.5 ? a : b;
}

/** A bar that goes on after the axis has no end: its last px fade. */
function drawBar(pen, from, to, h, look, goesOn) {
  const radius = Math.min(look.radius, (to - from) / 2);
  if (!goesOn || to - from < FADE_PX * 1.5) {
    pen.rect(from, 0, to - from, h, { ...look, radius });
    return;
  }
  const solid = to - FADE_PX;
  pen.rect(from, 0, solid - from, h, { ...look, radius });
  pen.rect(solid - radius, 0, radius, h, { ...look, radius: 0 });
  // each lies over the one before it, so that no seam is seen between them
  const seen = (i) => (i < FADE_STEPS ? 1 - (i + 0.5) / FADE_STEPS : 0);
  for (let i = FADE_STEPS - 1; i >= 0; i--)
    pen.rect(solid, 0, ((i + 1) * FADE_PX) / FADE_STEPS, h, {
      ...look,
      radius: 0,
      alpha: 1 - (1 - seen(i)) / (1 - seen(i + 1)),
    });
}

/** Up to where words may stand behind a bar: a line, or else the next bar or the end of the axis. */
function roomsBehind(node, up) {
  const { plan } = up;
  const { from, to } = up.bars.get(node) ?? { from: 0, to: 0 };
  const next = [...up.bars.values()].map((one) => one.from).filter((v) => v > from + 1e-6);
  const end = plan.x(Math.min(plan.to, ...next));
  return [Math.min(end, ...up.walls.filter((wall) => wall > plan.x(to) + 4)), end];
}

/** The words of a bar stand in it where no line crosses them; in a step in its middle; with no room in it behind it. */
function placeOfWords(w, { left, right, walls, isStep, ends }) {
  if (isStep) return { x: (left + right - w) / 2 };
  const all = [
    left,
    ...walls.filter((wall) => wall > left + 4 && wall < right - 4).sort((a, b) => a - b),
    right,
  ];
  const rooms = all.slice(1).map((end, i) => [all[i], end]);
  const room = rooms.find(([a, b]) => b - a >= w + 2 * PAD_PX);
  if (room) return { x: room[0] + PAD_PX };
  const beside = right + BESIDE_PX;
  const isNarrow = right - left < w + 2 * PAD_PX;
  if (isNarrow && ends.some((end) => end - beside >= w)) return { x: beside, isBeside: true };
  return { x: Math.max(left + 8, (left + right - w) / 2) };
}

/** What came of a row. Without words it is an empty place. */
export const end = part('end of a row', {
  ...piece,
  args: ['words'],
  main: 'words',
  nameless: true,
  hidden: ['label'],
  props: { words: ['text', ''] },
  get: titled,
  ring: [14, 4],
  rect(pen, s, { plan, middle }) {
    const column = plan.columns.find(({ title }) => title === this.column) ?? { x: 0, w: 1 };
    const style = { ...sized(endStyle(plan.columns.length), plan), align: 'left' };
    const { size } = style;
    const now = contentsNow(s.words).map(([text]) => rowsOf(text));
    const lines = Math.max(1, ...now.map((list) => list.length));
    const w = Math.max(
      ...now.flat().map((line) => pen.measure(line, style)),
      now.length ? 0 : column.w,
    );
    const h = lines * size * LINE_HEIGHT;
    return { x: column.x, y: middle - h / 2, w, h };
  },
  draw(pen, s, { plan }) {
    const style = { ...sized(endStyle(plan.columns.length), plan), align: 'left' };
    const { size } = style;
    const texts = contentsNow(s.words);
    const isEmpty = 1 - texts.reduce((sum, [, alpha]) => Math.max(sum, alpha), 0);
    const high = plan.high * 0.7;
    if (isEmpty > 0)
      pen.rect(2, s.h / 2 - high / 2, Math.max(8, s.w - 4), high, {
        stroke: 'faint',
        width: 4,
        dash: true,
        radius: 16,
        alpha: isEmpty,
      });
    for (const [text, alpha] of texts)
      for (const [i, line] of rowsOf(text).entries())
        pen.group({ alpha }, () =>
          pen.text(line, 0, (i + 0.5) * size * LINE_HEIGHT, {
            ...style,
            fill: tint(s.as, (hue) => (hue ? `${hue}.ink` : 'ink')),
          }),
        );
  },
});
