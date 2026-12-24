// The part `brace`: one name for a thing, for some
// of its pieces, or for several things side by side.
import { clamp, isLive, mix, Node, part, problem, rig } from '../part/index.js';
import { nothing, quote } from '../problems.js';

const DEPTH_PX = 26;
const GAP_PX = 18;
const SIDES = ['bottom', 'top', 'left', 'right'];

const piecesOf = (list) => list.flatMap((x) => x.nodes ?? [x]);
const isLevel = (side) => side === 'bottom' || side === 'top';

/** Films that are made, with whether they hold a formula: that does not change any more. */
const madeFilms = new WeakMap();

function hasFormulas(film) {
  const look = () => film.nodes.some((node) => node.def.name === 'formula');
  if (!film.scales) return look();
  if (!madeFilms.has(film)) madeFilms.set(film, look());
  return madeFilms.get(film);
}

/**
 * In a film with formulas a number or a letter alone stands for a term of one, and looks like it.
 */
function fontOf(text) {
  const { film } = rig;
  const isNumber = /^[\d.,\s]+$/.test(text);
  const isLetter = /^[a-z]$/i.test(text);
  if (!(isNumber || isLetter) || !film || !hasFormulas(film)) return 'ui';
  return isNumber ? 'math' : 'math.italic';
}

/** In words that follow a value every digit has the same room, so that they do not shake. */
const wordStyle = (node, s) => ({
  size: s.px,
  weight: 700,
  font: fontOf,
  digits: isLive(node.tracks.text.target()) ? 'even' : undefined,
});
const wordsHeight = (s) => s.px * 1.2;

/**
 * The box of a brace beside an edge: `long` px along
 * it, starting at `from`, and `deep` px away from it.
 */
const boxBeside = (side, edge, { from, long, deep }) =>
  ({
    bottom: { x: from, y: edge + GAP_PX, w: long, h: deep },
    top: { x: from, y: edge - GAP_PX - deep, w: long, h: deep },
    right: { x: edge + GAP_PX, y: from, w: deep, h: long },
    left: { x: edge - GAP_PX - deep, y: from, w: deep, h: long },
  })[side];

/** Takes a place, along the edge and away from it, to px of the box. */
const placer = (side, deep) =>
  ({
    bottom: (along, away) => [along, away],
    top: (along, away) => [along, deep - away],
    right: (along, away) => [away, along],
    left: (along, away) => [deep - away, along],
  })[side];

const MOVE = 0;
const LINE = 1;
const CURVE = 2;

/** The steps of the line: from a over the tip in the middle to b. */
function bracePath(a, b, at) {
  const middle = (a + b) / 2;
  const r = Math.min(26, (b - a) / 4);
  const back = DEPTH_PX / 2 + 2;
  const to = (...points) => points.flatMap(([along, away]) => at(along, away));
  return [
    MOVE,
    ...to([a, 0]),
    CURVE,
    ...to([a, DEPTH_PX * 0.7], [a + r * 0.3, back], [a + r, back]),
    LINE,
    ...to([middle - r, back]),
    CURVE,
    ...to([middle - r * 0.4, back], [middle, DEPTH_PX * 0.6], [middle, DEPTH_PX + 4]),
    CURVE,
    ...to([middle, DEPTH_PX * 0.6], [middle + r * 0.4, back], [middle + r, back]),
    LINE,
    ...to([b - r, back]),
    CURVE,
    ...to([b - r * 0.3, back], [b, DEPTH_PX * 0.7], [b, 0]),
  ];
}

const lowOf = (box, side) => (isLevel(side) ? box.x : box.y);
const highOf = (box, side) => (isLevel(side) ? box.x + box.w : box.y + box.h);
const edgeOf = (box, side) =>
  ({ bottom: box.y + box.h, top: box.y, left: box.x, right: box.x + box.w })[side];

/**
 * From where to where these boxes reach along a side. One
 * that is still coming, by its `a`, counts for its share.
 */
function spanOf(boxes, side) {
  const most = Math.max(...boxes.map((box) => box.a), 0.01);
  // the most present first: one that begins to leave must not change what the others count for
  const order = [...boxes].sort((one, other) => other.a - one.a);
  const [firm] = order;
  let a = lowOf(firm, side);
  let b = highOf(firm, side);
  for (const box of order) {
    a = mix(a, Math.min(a, lowOf(box, side)), box.a / most);
    b = mix(b, Math.max(b, highOf(box, side)), box.a / most);
  }
  return [a, b];
}

/** A node and all that holds it, from the inside out. */
function chainOf(node) {
  const chain = [];
  for (let x = node; x; x = x.home?.parent ?? x.owner) chain.push(x);
  return chain;
}

const makeBrace = part('brace', {
  args: ['text', 'of'],
  main: 'text',
  ownLabel: true,
  enter: 'draw',
  enters: 0.6,
  attach: 'bottom',
  holds: 'let the part hold it that the brace is over: x.hold(part)',
  hidden: ['over', 'label'],
  props: { text: 'text', over: ['number', 0], side: ['fixed', 'bottom'], size: ['fixed', 's'] },
  make({ of }) {
    this.ranges = [of];
    this.side = this.tracks.side.target();
  },
  size(pen, s) {
    const w = pen.measure(s.text, wordStyle(this, s));
    return isLevel(s.side)
      ? { w: Math.max(w, 80), h: DEPTH_PX + 12 + wordsHeight(s) }
      : { w: DEPTH_PX + 26 + w, h: Math.max(80, wordsHeight(s)) };
  },
  /** Along what it is over, at this frame, clear of all that stands there. */
  rect(pen, s, up) {
    const { side } = s;
    const i = Math.floor(s.over);
    const p = s.over - i;
    const here = reachOf(this, up, i, pen, s);
    const next = p ? reachOf(this, up, i + 1, pen, s) : here;
    const [a, b, edge] = here.map((v, k) => mix(v, next[k], p));
    const w = pen.measure(s.text, wordStyle(this, s));
    const middle = (a + b) / 2;
    const half = isLevel(side) ? w / 2 : wordsHeight(s) / 2;
    const from = Math.min(a, middle - half);
    const long = Math.max(b, middle + half) - from;
    const deep = isLevel(side) ? DEPTH_PX + 18 + wordsHeight(s) : DEPTH_PX + 26 + w;
    let words = middle;
    if (isLevel(side) && this.home.parent?.def.layout !== true) {
      // the words stay over what the brace belongs to, where there is room for them
      const left = Math.min(0, (up.w - w) / 2);
      words = clamp(middle, left + w / 2, up.w - left - w / 2);
    }
    this.geometry = { a: a - from, b: b - from, deep, words: words - from };
    return boxBeside(side, edge, { from, long, deep });
  },
  draw(pen, s) {
    const { a, b, deep, words } = this.geometry;
    const { side } = s;
    const at = placer(side, deep);
    const stroke = s.hue ? s.tone.line : 'ink';
    pen.path(bracePath(a, b, at), { stroke, width: 'normal', upTo: s.enter });
    const away = DEPTH_PX + (isLevel(side) ? 16 + wordsHeight(s) / 2 : 26);
    const [x, y] = at(words, away);
    const align = { left: 'right', right: 'left' }[side] ?? 'center';
    const fill = s.hue ? s.ink : 'ink';
    pen.group({ alpha: clamp(s.enter * 2 - 1) }, () =>
      pen.text(s.text, x, y, { ...wordStyle(this, s), align, fill }),
    );
  },
  reads() {
    return this.text.split(/\s+/).length;
  },
  get: {
    /** What it is over from now on. */
    spanned() {
      return piecesOf(this.ranges[Math.round(this.tracks.over.target())] ?? this.ranges[0]);
    },
    /** What it stands beside: the whole its pieces are in, or what holds all of them. */
    target() {
      const list = this.spanned;
      const [first, ...rest] = list;
      const { whole } = first;
      if (!rest.length && whole === first) return first;
      if (list.every((node) => node.whole === whole)) return whole;
      const chains = rest.map(chainOf);
      return chainOf(first).find((x) => chains.every((chain) => chain.includes(x))) ?? whole;
    },
  },
  verbs: {
    /** Moves to other pieces. */
    over(...parts) {
      if (parts.some((x) => x?.isNothing)) return this;
      if (!parts.length || !parts.every((x) => x instanceof Node)) {
        problem(
          `a brace goes over parts, and got ${parts.map(quote).join(', ') || 'nothing'}`,
          'write .over(list.at([2, 4]))',
        );
        return this;
      }
      const { film } = rig;
      const isAbsent = film?.onStage(this) && !parts.some((x) => film.onStage(x));
      if (isAbsent) return film.shownWithout(parts[0], this);
      this.ranges.push(parts);
      return this.setOwn({ over: this.ranges.length - 1 });
    },
  },
});

/** What a brace says: a text, a number, a value, or a function of what is true now. */
const isWords = (x) => ['string', 'number'].includes(typeof x) || isLive(x) || !!x?.isValue;

const isOptions = (x) => x && Object.getPrototypeOf(x) === Object.prototype;

/** brace(x, 'three copies') */
export const brace = Object.assign(
  (...given) => {
    const options = isOptions(given.at(-1)) ? given.pop() : {};
    const words = isWords(given.at(-1)) ? given.pop() : '';
    if (given.some((x) => x?.isNothing)) return nothing;
    if (!given.length || !given.every((x) => x instanceof Node)) {
      problem(
        `brace() goes over parts, and got ${given.map(quote).join(', ') || 'nothing'}`,
        "write brace(x, 'three copies'), or brace(list.at([2, 4]), 'words')",
      );
      return nothing;
    }
    const line = given.find((x) => x.def.overlay);
    if (line) {
      problem(
        `a brace goes over parts, and ${line.title} is a line between them`,
        "give the line its words: link(a, b, { label: 'words' })",
      );
      return nothing;
    }
    if (options.side && !SIDES.includes(options.side)) {
      problem(`a brace has no side "${options.side}"`, `its sides are ${SIDES.join(', ')}`);
      delete options.side;
    }
    return makeBrace(words, given, options);
  },
  {
    def: Object.assign(makeBrace.def, {
      doc: `brace(x, 'three copies', { side: 'bottom'|'top'|'left'|'right', size, as }): a name for a part, for pieces of one, brace(list.at([2, 4]), 'words'), or for several parts side by side, brace(a, b, 'words'). The words may be a function: brace(x, () => k.now + ' left').
Show it with show() or add(). It keeps to them while they move and grow. .to('other words'), .over(list.at([4, 6])) slides to other pieces.`,
      example: `const word = list([...'unbreakable'], { across: true });
show(word);
const part = brace(word.at([1, 2]), 'not');
say\`Take \${() => add(part)}the beginning of the word.\`;
say\`Then \${() => { part.over(word.at([3, 7])); part.to('what you do'); }}the middle.\`;`,
    }),
  },
);

/**
 * From where to where along its side, and where
 * that side is, in the px of what it stands beside.
 */
function reachOf(brace, up, i, pen, s) {
  const { side } = s;
  const whole = brace.home.parent;
  const isLayout = whole.def.layout;
  const boxes = piecesOf(brace.ranges[Math.min(i, brace.ranges.length - 1)]).map((node) => {
    if (node === whole) return { ...up.of(node), a: 1 };
    return { ...(isLayout ? up.outline(node) : up.of(node)), a: up.of(node).a };
  });
  const visible = boxes.filter((box) => box.a > 0.01);
  const spanned = visible.length ? visible : boxes;
  const [a, b] = spanOf(spanned, side);
  if (!isLayout) {
    const isUnderLabel = !whole.def.ownLabel && whole.read().label && side === 'top';
    return [a, b, edgeOf(up.of(whole), side) - (isUnderLabel ? 56 : 0)];
  }
  const middle = (a + b) / 2;
  const half = isLevel(side) ? pen.measure(s.text, wordStyle(brace, s)) / 2 : wordsHeight(s) / 2;
  const from = Math.min(a, middle - half);
  const to = Math.max(b, middle + half);
  const beside = whole.kids
    .filter((kid) => kid.seen.at(s.t) > 0.01 && !kid.def.rect)
    .map((kid) => up.outline(kid))
    .filter((box) => highOf(box, side) > from && lowOf(box, side) < to);
  const edges = [...spanned, ...beside].map((box) => edgeOf(box, side));
  const isAfter = side === 'bottom' || side === 'right';
  return [a, b, isAfter ? Math.max(...edges) : Math.min(...edges)];
}
