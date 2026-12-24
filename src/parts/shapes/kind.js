// Makes one kind of shape from its outline.
import { mix as blend, see } from '../../draw/index.js';
import { clamp, LAST, mix, part, smooth } from '../../part/index.js';
import { outlined } from '../shared/strokes.js';
import { tint } from '../shared/tint.js';
import { HOLD_ON_BOARD, takeIn } from './board.js';
import { moveVerbs } from './move-verbs.js';
import { boundsOf } from './points.js';
import { COMMON_OPTIONS, whereVerbs } from './shape-verbs.js';

const mixedInk = (colour) =>
  typeof colour === 'string' ? colour : blend(mixedInk(colour[0]), mixedInk(colour[1]), colour[2]);
export const paler = (colour, alpha) => see(mixedInk(colour), alpha);

let boardInUse = null;

/**
 * Makes a shape while `board` is known to it: its outline may ask for it before it stands there.
 */
export function makeOnBoard(board, make, props) {
  boardInUse = board;
  try {
    return takeIn(board, make(props));
  } finally {
    boardInUse = null;
  }
}

/** The share of its line that is drawn while a shape comes. */
export const lineShare = (s) => (s.enter >= 1 ? 1 : 1 - Math.cbrt(1 - s.enter));

/**
 * The colour of the face at a `fill` from 0 to 1: up to 0.5 the soft one, then on to the full one.
 */
export function faceColour([soft, full], s) {
  const solid = clamp(s.fill * 2 - 1);
  return solid ? [soft, full, solid] : soft;
}

/** How much of the face is there, at this fill and with the state it has. */
export const faceShare = (s) => clamp(s.fill * 2) * (1 - s.ghost) * (1 - s.out);

const paintVerbs = {
  /** Takes a point in units to px of its own box. */
  px(s, up) {
    return ([x, y]) => [up.X(x) - s.left, up.Y(y) - s.top];
  },
  /** 1 while it is on its way: then it covers what it passes. */
  movingShare({ steps, go }) {
    const p = go - Math.floor(go);
    return steps.length ? clamp(p * 60) * smooth(clamp((1 - p) * 5)) : 0;
  },
  /** [soft, full]: the colours of its face. */
  inkOf(s) {
    return [
      tint(s.hue, (hue) => (hue ? `${hue}.soft` : 'surface')),
      tint(s.hue, (hue) => hue ?? 'line'),
    ];
  },
  /** One ring is traced and then filled; several are blocks, put down one after the other. */
  paint(pen, s, up) {
    const { rings, open } = this.geometry();
    const toPx = this.px(s, up);
    const drawn = lineShare(s);
    const isMany = rings.length > 1;
    const face = faceShare(s) * (isMany ? 1 : clamp(drawn * 2 - 1));
    const strength = mix(0.78, 1, Math.max(clamp(s.fill * 2 - 1), this.movingShare(s)));
    const fill = paler(faceColour(this.inkOf(s), s), strength * face);
    const line = { closed: !open, stroke: s.hue || open ? s.tone.line : 'ink' };
    const blockWidth = isMany ? 'thin' : 'normal';
    rings.forEach((ring, i) => {
      const share = isMany ? smooth(clamp((s.enter * (rings.length + 2) - i) / 3)) : drawn;
      if (share <= 0) return;
      const height = isMany ? 0.3 * (1 - share) : 0;
      const points = ring.map(([x, y]) => toPx([x, y + height]));
      const alpha = isMany ? share : 1;
      const upTo = isMany ? 1 : share;
      if (!open && face > 0) pen.group({ alpha }, () => pen.poly(points, { closed: true, fill }));
      outlined(pen, s.marked, (stroke, width) =>
        pen.poly(points, { closed: !open, stroke, width }),
      );
      pen.group({ alpha: (1 - s.ghost) * alpha }, () =>
        pen.poly(points, { ...line, upTo, width: open ? 'bold' : blockWidth }),
      );
      pen.group({ alpha: s.ghost }, () =>
        pen.poly(points, { ...line, upTo, width: 'normal', dash: true }),
      );
    });
  },
};

const baseProps = {
  at: ['fixed', [0, 0]],
  steps: ['fixed', []],
  go: ['number', 0],
  fill: ['number', 0.5],
  name: 'fixed',
  words: 'fixed',
};

const baseOptions = {
  label: ['as', 'size'],
  turn: ['round'],
  copy: ['turn', 'round', 'by', 'at', 'corner', 'as', 'label', 'fill', 'w', 'h', 'r', 'state'],
  minus: ['as', 'fill', 'label'],
  and: ['as', 'fill', 'label'],
};

/** What is no verb for authors: onword asks a shape for its place, its sides and its colours. */
const INNER = [
  ...['pose', 'end', 'geometry', 'sideOf', 'sideNames', 'sideNode', 'piece'],
  ...['px', 'movingShare', 'inkOf', 'paint', 'form', 'last', 'take', 'sunkHues'],
];

/**
 * One kind of shape. `outline(s)`: { rings: [[x, y], ...]
 * round its middle, sides: { name: { line, at, out } } }.
 */
export function shapeKind(name, { props = {}, verbs, enters = 0.9, isFlat = false, ...def }) {
  const make = part(name, {
    args: (given) => given,
    main: 'name',
    holds: HOLD_ON_BOARD,
    takes: [...COMMON_OPTIONS, ...Object.keys(props)],
    ownLabel: true,
    ownMark: true,
    ownGhost: true,
    inner: INNER,
    hidden: ['steps', 'go', 'words', ...(isFlat ? ['fill'] : [])],
    atStart: ['at', 'corner', 'name', 'label'],
    instead: { at: '.moveTo(x, y) or .move(dx, dy)', label: ".label('r')" },
    sizes: false,
    sizesWhy: 'its size is the number of units it is made with',
    enter: 'draw',
    enters() {
      return this.atOnce ? 0 : enters;
    },
    leaves: LAST.state,
    props: { ...baseProps, ...props },
    size: () => ({ w: 24, h: 24 }),
    arrange: () => [],
    make({ label, corner }) {
      this.board = boardInUse;
      if (corner) {
        const { x0, y0 } = boundsOf(this.def.outline.call(this, this.now).rings.flat());
        this.change('at', [corner[0] - x0, corner[1] - y0]);
      }
      if (label !== undefined) {
        this.tracks.label.first = undefined;
        this.firstLabel = label;
      }
    },
    rect(_pen, s, up) {
      const { x0, y0, x1, y1 } = this.geometry().box;
      s.left = up.X(x0);
      s.top = up.Y(y1);
      return {
        x: s.left,
        y: s.top,
        w: Math.max(1, up.X(x1) - s.left),
        h: Math.max(1, up.Y(y0) - s.top),
      };
    },
    draw(pen, s, up) {
      this.paint(pen, s, up);
    },
    find(key, ...more) {
      const found = this.def.part?.call(this, key, ...more);
      if (found) return found;
      const names = this.sideNames();
      return names.includes(key) || names.includes(String(key)) ? this.sideNode(key) : null;
    },
    keys() {
      return [...new Set(this.sideNames())];
    },
    ...def,
    options: { ...baseOptions, ...def.options },
    get: {
      title() {
        const words = this.tracks.name.target() ?? this.kids.map((kid) => kid.text).find(Boolean);
        return words ? `${name} "${words}"` : name;
      },
      ...def.get,
    },
    verbs: { ...whereVerbs, ...moveVerbs, ...paintVerbs, ...verbs },
  });
  make.def.makeSame = make;
  return make;
}
