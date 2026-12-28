// The things that stand on a board: plates, cards, words, bars, and real parts that are given their place there.

import { clamp, PX, part, Swap, share } from '../../part/index.js';
import { quote } from '../../problems.js';
import { bothInOne } from '../custom/jump.js';
import {
  CONTENT_PX,
  contentsNow,
  contentWidth,
  drawContent,
  drawTick,
  hueOf,
} from '../shared/content.js';
import { drawFace, drawLines, drawName, PLACE_STYLE, SIDE_PX } from '../shared/plate.js';
import { tint } from '../shared/tint.js';
import { pointAt } from '../shared/way-geometry.js';
import { placeOnWay, shareSeen } from './passing.js';
import {
  BAR_PX,
  insideOf,
  looksLikeCode,
  SUB_GAP_PX,
  SUB_STYLE,
  TICK_PX,
  WORDS_STYLE,
} from './room.js';

const LINE_HEIGHT = 1.25;
/** The middle of the tick on a card, from its right side, and how large it is. */
const TICK_AT_PX = 40;

/** What all of them have: a box, which the plan of the board fills in. */
const standing = {
  movedBy: ['box'],
  ownLabel: true,
  ownSign: 'no',
  sizes: false,
  hidden: ['label', 'box'],
  /** What something goes behind just now is drawn over it. */
  last() {
    return this.board.isPassed(this) ? 1 : 0;
  },
  get: {
    title() {
      return quote(this.key);
    },
  },
};
const box = ['numbers', [0, 0, 1, 1]];
const rect = (_pen, { box: [x, y, w, h] }) => ({ x, y, w, h });

/** A line of a program or a row of a store: a place that can be pointed at. */
const insidePart = (name, more) =>
  part(name, {
    args: ['label'],
    ownLabel: true,
    enters: 0,
    leaves: 0,
    sizes: false,
    pointsOnly:
      'it is a place to point at: .mark(), focus(), zoom(); what happens in it is written on the board: .to({ ... })',
    size: () => ({ w: 1, h: 1 }),
    rect(_pen, s, up) {
      return this.plate.placeInside(this, s.label, up);
    },
    draw() {},
    ...more,
  });
const linePlace = insidePart('line', { scope: 'terminal' });
const rowPlace = insidePart('row', {});

export const plate = part('plate', {
  ...standing,
  args: ['name'],
  main: 'name',
  framed: true,
  ownGhost: true,
  look: 'rimmed',
  hidden: ['label', 'box', 'body', 'ran', 'closed'],
  props: {
    name: 'text',
    icon: 'icon',
    sub: 'text',
    body: 'text',
    ran: ['number', 0],
    closed: ['amount', 0],
    box,
  },
  rect,
  draw(pen, s) {
    const { growth, room } = this.board.plan;
    const [dead, off] = [share(s.state, 'no'), s.closed];
    const own = tint(s.as, (hue) => (hue ? `${hue}.soft` : 'surface'));
    drawFace(pen, s, { as: s.as, own, dead, off, ghost: share(s.state, 'ghost') });
    const now = { ...s, dead, over: Math.max(dead, off), growth };
    const draws = (body) => () => {
      const inside = insideOf(this.key, { ...body, sub: settled(s.sub) }, s, growth, room);
      drawInside(pen, now, body, inside);
    };
    const { body } = s;
    if (body instanceof Swap) bothInOne(pen, draws(body.from ?? {}), draws(body.to ?? {}), body.p);
    else draws(body ?? {})();
    const { name, icon, w } = s;
    const inside = insideOf(this.key, { ...settled(body), sub: settled(s.sub) }, s, growth, room);
    const fill = off > 0 ? ['ink', 'muted', off] : undefined;
    const dies = room.dies(this.key);
    drawName(pen, { w, name, icon, growth, head: inside.head, dead, dies, fill });
    // while the plate still grows, its small words would stand on its name
    const lacks = Math.max(0, this.tracks.box.target()[3] - s.h);
    const alpha = clamp(1 - lacks / (SUB_STYLE.size * growth * 0.5));
    // each at the foot that it has by itself: those that go stay where they were while others come, or none
    for (const [sub, there] of contentsNow(s.sub)) {
      const { foot } = insideOf(this.key, { ...settled(body), sub }, s, growth, room);
      drawSub(pen, { sub }, { x: s.w / 2, y: foot, growth, alpha: alpha * there });
    }
  },
  inner: ['placeInside', 'show'],
  verbs: {
    placeInside(one, label, up) {
      const { growth, room } = this.board.plan;
      const body = settled(up.body) ?? {};
      const inside = insideOf(this.key, { ...body, sub: settled(up.sub) }, up, growth, room);
      if (one.isLine) {
        const { from, step } = inside.lines;
        const i = Math.max(0, (body.runs ?? []).indexOf(label));
        return { x: 18, y: from + i * step + 5, w: up.w - 36, h: Math.max(1, step - 6) };
      }
      const { y, h } = inside.rows.find(({ name }) => name === label) ?? { y: 0, h: 1 };
      return { x: 12, y, w: up.w - 24, h };
    },
    /** From now on, or from t on, it runs these lines and holds these rows. */
    show({ runs, holds }, how) {
      const body = { runs, holds };
      if (JSON.stringify(settled(this.tracks.body.target())) !== JSON.stringify(body))
        this.change('body', body, how);
      this.places ??= new Map();
      for (const [list, make, isLine] of [
        [runs, linePlace, true],
        [holds, rowPlace, false],
      ])
        for (const name of list ?? []) {
          if (this.places.has(name)) continue;
          const one = make(name);
          Object.assign(one, { plate: this, maker: this, isLine });
          this.places.set(name, one);
          this.setKids([...this.kids, one]);
        }
    },
  },
});

/** What a prop is in the end, while it changes. */
const settled = (v) => (v instanceof Swap ? settled(v.to) : v);

function drawInside(pen, s, { runs }, { head, lines, rows }) {
  const { growth, w, dead, over, quiet } = s;
  if (runs?.length) {
    const ran = Math.min(s.ran, runs.length);
    const lit = clamp(ran) * clamp(runs.length - ran);
    const font = looksLikeCode(runs) ? undefined : 'ui';
    drawLines(pen, {
      w,
      from: head,
      ...lines,
      growth,
      lines: runs,
      ran,
      lit,
      dead: over,
      quiet,
      font,
      isCut: ran > 0 && ran < runs.length,
    });
  }
  for (const { name, y, h, nameAt } of rows) {
    pen.rect(12, y, w - 24, h, { fill: ['sunk', 'red.soft', dead], radius: 14 });
    const style = { ...PLACE_STYLE, size: PLACE_STYLE.size * growth, align: 'left' };
    pen.text(name, 12 + SIDE_PX * growth, nameAt, style);
  }
}

/** Small words with their middle at x: from y down, or, `isBeside`, from x on at the height y. */
function drawSub(pen, { sub }, { x, y, growth, isBeside, alpha = 1 }) {
  const size = SUB_STYLE.size * growth;
  for (const [text, there] of contentsNow(sub))
    pen.group({ alpha: there * alpha }, () => {
      for (const [i, row] of String(text).split('\n').entries()) {
        const at = isBeside ? y : y + (i + 0.5) * size * 1.15;
        pen.text(row, x, at, { ...SUB_STYLE, size, align: isBeside ? 'left' : 'center' });
      }
    });
}

/** Which of its ways a card is on, from 1, or 0 while it stands; after its last one it stands. */
function wayOn({ trips = [] }, trip) {
  const n = Math.min(Math.ceil(trip), trips.length);
  return n > trip ? n : 0;
}

/** How much is seen of a card on its way. */
function seenOnWay({ trips, isMessage }, trip) {
  const n = wayOn({ trips }, trip);
  if (!n) return isMessage ? 0 : 1;
  return shareSeen(trips[n - 1].passing, trip - n + 1);
}

/** From passing words to the edge of the picture. */
const EDGE_PX = 24;
const cardLook = {
  ...standing,
  movedBy: ['box', 'trip'],
  ownSign: ['no', 'ok'],
  args: ['words'],
  main: 'words',
  framed: true,
  ownGhost: true,
  hidden: ['label', 'box', 'trip', 'wide', 'crossed'],
  props: {
    words: 'text',
    sub: 'text',
    wide: ['number', 0],
    crossed: ['amount', 0],
    trip: ['number', 0],
    box: ['numbers', [0, 0, 0]],
  },
  rect(pen, s) {
    const { growth } = this.board.plan;
    const w = (contentWidth(pen, s.words, s.wide) + TICK_PX * share(s.state, 'ok')) * growth;
    const h = CONTENT_PX.h * growth;
    const [at, y] = this.stand(s) ?? s.box;
    // words that pass over what is near the edge of the picture are whole too
    const x = this.isMessage ? clamp(at, w / 2 + EDGE_PX, 1920 - w / 2 - EDGE_PX) : at;
    return { x: x - w / 2, y: y - h / 2, w, h };
  },
  draw(pen, s) {
    const { growth } = this.board.plan;
    const sure = share(s.state, 'ok');
    const size = { growth, high: s.h, beside: TICK_PX * sure, least: s.wide };
    const middle = { x: s.w / 2, y: s.h / 2, ...size };
    const ghost = share(s.state, 'ghost');
    const dead = share(s.state, 'no');
    const isThere = seenOnWay(this, s.trip);
    for (const [text, there] of contentsNow(s.words)) {
      const own = Array.isArray(s.as) ? s.as[s.as[2] < 0.5 ? 0 : 1] : s.as;
      const hue = dead > 0.5 ? 'red' : (own ?? hueOf(text));
      pen.group({ alpha: there * isThere }, () =>
        drawContent(pen, { ...middle, text, hue, ghost: Math.max(ghost, dead) }),
      );
    }
    // from corner to corner, and a little over it: a card that is crossed out
    if (s.crossed > 0)
      pen.line(-8, s.h + 6, s.w + 8, -6, { stroke: 'ink', width: 9 * growth, upTo: s.crossed });
    drawTick(pen, s.w - TICK_AT_PX * growth, s.h / 2, TICK_AT_PX * growth, sure);
    const isBeside = s.box[2] > 0.5;
    const at = isBeside
      ? { x: s.w + SUB_GAP_PX * growth, y: s.h / 2 }
      : { x: s.w / 2, y: s.h + 11 * growth };
    drawSub(pen, s, { ...at, growth, isBeside, alpha: this.stand(s) ? 0 : 1 });
  },
  inner: ['stand'],
  verbs: {
    /** Where its middle is on its way, or nothing while it stands. */
    stand({ trip }) {
      const n = wayOn(this, trip);
      if (!n) return null;
      const points = this.board.pathOf(this, n - 1);
      const { passing } = this.trips[n - 1];
      return points && pointAt(points, placeOnWay(passing, trip - n + 1));
    },
  },
};
export const card = part('card', cardLook);
/** The same, when it comes on a way: it is there at once, behind or on what it comes from. */
export const goingCard = part('card', { ...cardLook, enters: 0 });
/** Words that are gone when they are there. */
export const passingCard = part('card', { ...cardLook, enters: 0, leaves: () => 0 });

export const words = part('words', {
  ...standing,
  args: ['words'],
  main: 'words',
  props: { words: 'text', letters: ['number', PX.m], box },
  hidden: ['label', 'box', 'letters'],
  rect,
  draw(pen, s) {
    const size = s.letters * this.board.plan.growth;
    for (const [text, there] of contentsNow(s.words)) {
      const rows = String(text).split('\n');
      const top = s.h / 2 - ((rows.length - 1) / 2) * size * LINE_HEIGHT;
      pen.group({ alpha: there }, () => {
        for (const [i, row] of rows.entries())
          pen.text(row, s.w / 2, top + i * size * LINE_HEIGHT, {
            ...WORDS_STYLE,
            size,
            align: 'center',
            fill: s.hue ? s.ink : 'ink',
          });
      });
    }
  },
});

export const bar = part('bar', {
  ...standing,
  args: ['share'],
  main: 'name',
  props: { name: 'text', sub: 'text', share: ['count', 0], box },
  rect,
  draw(pen, s) {
    const { growth } = this.board.plan;
    const h = BAR_PX.h * growth;
    const y = s.h - h;
    const style = { ...PLACE_STYLE, size: PLACE_STYLE.size * growth };
    pen.text(s.name, 8 * growth, y - 30 * growth, { ...style, align: 'left' });
    pen.text(s.sub, s.w - 8 * growth, y - 30 * growth, {
      ...style,
      align: 'right',
      fill: s.hue ? s.ink : 'ink',
    });
    pen.rect(0, y, s.w, h, { fill: 'sunk', stroke: 'line', width: 'thin', radius: 14 });
    const full = clamp(s.share) * s.w;
    if (full > 0.5)
      pen.clip(0, y, full, h, () => pen.rect(0, y, s.w, h, { fill: s.hue ?? 'muted', radius: 14 }));
  },
});

/** A place that is kept free: it has its room, ways go round it, and nothing of it is seen. */
export const freePlace = part('place', {
  ...standing,
  empty: () => true,
  props: { box },
  rect,
  draw() {},
});

/** Carries a real part at its place on the board; one that is too large for the room it was given becomes smaller. */
export const guest = part('drawing', {
  ...standing,
  props: { box },
  size: (_pen, s) => ({
    w: Math.max(1, ...s.kids.map((kid) => kid.w)),
    h: Math.max(1, ...s.kids.map((kid) => kid.h)),
  }),
  arrange: (_pen, s) => s.kids.map((kid) => ({ x: (s.w - kid.w) / 2, y: (s.h - kid.h) / 2 })),
  rect(_pen, { box: [x, y, w, h] }) {
    if (this.fills) return { x, y, w, h, k: this.board.plan.growth };
    const own = this.naturalSize ?? { w, h };
    const most = this.kind === 'draw' ? 1 : this.board.plan.growth;
    const k = Math.min(most, w / own.w, h / own.h);
    return {
      x: x + (w - own.w * k) / 2,
      y: y + (h - own.h * k) / 2,
      w: own.w * k,
      h: own.h * k,
      k,
    };
  },
});
