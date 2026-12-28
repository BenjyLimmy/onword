// The pen a part is given: a text or icon that is changing cross-fades, and words the film gave a
// colour take it.
import { clamp, mix, Swap, turns } from '../time/index.js';
import { TEXT } from './theme.js';
import { tintFinder } from './tints.js';

const LEADING = 1.25;

/** How far a text rises while it turns into another, in shares of its size. */
const RISE = 0.16;

const plain = (fill) =>
  fill === undefined || fill === 'ink' || fill === 'muted' || fill === 'faint';

const sizeOf = ({ size = 'm' } = {}) => TEXT[size] ?? size;

const empty = (s) => s == null || s === '';

/** Words with `fit` keep so much free of that width, and come while it grows by so much more. */
const FIT = { free: 24, comes: 20 };

/** `['there', 'left', share]`, two texts in one place, like two texts of which one becomes the other; a list of coloured pieces is none. */
const asSwap = (s) =>
  Array.isArray(s) && s.length === 3 && !Array.isArray(s[0]) && typeof s[2] === 'number'
    ? new Swap(s[0], s[1], clamp(s[2]))
    : s;

export function brush(pen, tints) {
  const own = Object.create(pen);
  const tinted = tinter(tints);
  const blocks = new Map();

  /** Draws the old and the new of what is changing, each as far as it is there. */
  function crossFade(swap, draw) {
    const [old, fresh] = turns(swap);
    if (old) own.group({ alpha: old }, () => draw(swap.from, -swap.p));
    if (fresh) own.group({ alpha: fresh }, () => draw(swap.to, 1 - swap.p));
  }

  /**
   * `font` may be a function of the words: while one text turns into another, each has its own.
   * `own.even`: the words follow a value, so all digits get the same room and nothing beside them
   * shakes.
   */
  function faced(s, style) {
    const face =
      typeof style?.font === 'function' ? { ...style, font: style.font(String(s)) } : style;
    return own.even && !face?.digits ? { ...face, digits: 'even' } : face;
  }

  function measure(given, style) {
    const s = asSwap(given);
    if (s instanceof Swap) return mix(measure(s.from, style), measure(s.to, style), s.p);
    return empty(s) ? 0 : pen.measure(String(s), faced(s, style));
  }

  /** Words that are to `fit` a width: as much of them as there is room. */
  function fitted(s, x, y, { fit, alpha = 1, ...style }) {
    const words = Array.isArray(s) ? s.map(([word]) => word).join('') : s;
    const room = clamp((fit - measure(words, style) - FIT.free) / FIT.comes);
    if (room * alpha > 0) text(s, x, y, { ...style, alpha: alpha * room });
  }

  function text(given, x, y, style = {}) {
    const s = asSwap(given);
    if (s instanceof Swap) {
      const size = sizeOf(style);
      crossFade(s, (words, off) => text(words, x, y + size * RISE * off, style));
      return;
    }
    if (empty(s)) return;
    if (style.fit !== undefined) {
      fitted(s, x, y, style);
      return;
    }
    // its colours are chosen already
    if (Array.isArray(s)) {
      pen.text.call(own, s, x, y, style);
      return;
    }
    const words = String(s);
    const face = faced(words, style);
    const runs = plain(face.fill) ? tinted(words) : null;
    const coloured = runs?.map(([word, hue]) => [word, hue ? `${hue}.ink` : (face.fill ?? 'ink')]);
    pen.text.call(own, coloured ?? words, x, y, face);
  }

  function icon(name, x, y, size, style) {
    if (name instanceof Swap) crossFade(name, (one) => icon(one, x, y, size, style));
    else if (name) pen.icon.call(own, name, x, y, size, style);
  }

  /** Splits a text at its line breaks and, where a line is wider than `width`, between words. */
  function lines(s, { width = Infinity, ...style } = {}) {
    if (s instanceof Swap) s = s.to;
    if (empty(s)) return [];
    const key = `${s}|${width}|${style.size}|${style.weight}|${style.font}`;
    if (!blocks.has(key))
      blocks.set(
        key,
        String(s)
          .split('\n')
          .flatMap((line) => wrapped(line, width, style)),
      );
    return blocks.get(key);
  }

  function wrapped(given, width, style) {
    const out = [];
    let line = null;
    for (const word of given.split(' ')) {
      const longer = line === null ? word : `${line} ${word}`;
      if (line?.trim() && measure(longer, style) > width) {
        out.push(line);
        line = word;
      } else line = longer;
    }
    out.push(line ?? '');
    return out;
  }

  function blockSize(s, style) {
    const list = lines(s, style);
    const size = sizeOf(style);
    return {
      w: Math.max(0, ...list.map((l) => measure(l, style))),
      h: list.length * size * LEADING,
    };
  }

  /**
   * A text of several lines; x, y is the middle of its top edge, or its corner with align 'left'.
   * With `middle`, y is the middle of all its lines. upTo 0..1 writes it on.
   */
  function block(s, x, y, { width, upTo = 1, middle = false, ...style } = {}) {
    if (s instanceof Swap) {
      crossFade(s, (words) => block(words, x, y, { width, middle, ...style }));
      return;
    }
    const list = lines(s, { width, ...style });
    const high = sizeOf(style) * LEADING;
    if (middle) y -= (list.length * high) / 2;
    const all = list.reduce((n, l) => n + l.length, 0);
    let before = 0;
    list.forEach((line, i) => {
      const written = (upTo * all - before) / Math.max(line.length, 1);
      const part = upTo >= 1 ? 1 : Math.min(1, Math.max(0, written));
      before += line.length;
      if (part > 0) text(line, x, y + high * (i + 0.5), { align: 'center', ...style, upTo: part });
    });
  }

  return Object.assign(own, { text, icon, measure, lines, block, blockSize });
}

/** [text, hue or null] for each stretch of a string, or null when no word in it has a colour. */
function tinter(tints) {
  const find = tintFinder(tints);
  const known = new Map();
  return (s) => {
    if (!known.has(s)) known.set(s, stretches(s, find(s)));
    return known.get(s);
  };
}

function stretches(s, ranges) {
  const out = [];
  let at = 0;
  for (const { from, to, hue } of ranges) {
    if (from > at) out.push([s.slice(at, from), null]);
    out.push([s.slice(from, to), hue]);
    at = to;
  }
  if (at < s.length) out.push([s.slice(at), null]);
  return ranges.length ? out : null;
}
