// The part code: a source text in neutral ink.

import { clamp, LAST, linear, mix, PX, part, rig, Swap } from '../../part/index.js';
import {
  dedent,
  LETTER_PX,
  MONO_STYLE,
  ROW_PX,
  SIDE_PX,
  TOP_PX,
  titleBarHeight,
} from '../shared/mono.js';
import { replaceIn } from '../shared/rewording.js';
import { roundThing } from '../shared/rings.js';
import { fillAt } from '../shared/text-colours.js';
import { countNewWords, letterOrigins, lettersMove } from '../shared/text-diff.js';
import { morph } from '../shared/text-morph.js';
import { occurrences, widestRow } from '../shared/text-rows.js';
import { arrivedText, stretch } from '../shared/text-stretch.js';
import { drawCode, drawLit, EMPTY_PLACE, PAGE_DEPTH_PX } from './drawing.js';
import {
  colouredRanges,
  letterPoint,
  rangeBox,
  rangeNow,
  rowOf,
  rowsOf,
  scaleOf,
} from './source-places.js';

export const code = part('code', {
  doc:
    "code(lang, src, { label: 'server.js', size, as }): neutral ink, only the film's declared words coloured; common indentation is taken off, rows over 64 letters go on below. " +
    '.to(src): lines and words that stay glide to their new place. .type(): written letter by letter (nothing of it is there before). ' +
    ".at(x), .mark(x): x is some text ('replicas: 3'; .at('user', 2) the second one), a line (3) or lines ([3, 5]); a piece follows its text through .to() and takes .as('wanted'). " +
    "\u25a1 in the text is an empty place, a narrow box: 'http://\u25a1:80'; it takes a colour like a word, { missing: ['yellow', '\u25a1'] }, and .to() fills it",
  example: `const file = code('yaml', 'kind: Deployment\\nspec:\\n  replicas: 3', { label: 'web.yaml' });
say\`You write down \${() => { show(file); file.type(); }}what you want to have.\`;
say\`The kind \${() => file.mark(1)}says what it is, and \${() => file.at('replicas: 3').as('good')}this is how many.\`;
say\`For more of them \${() => file.to('kind: Deployment\\nspec:\\n  replicas: 5')}you change one number.\`;
say\`And a name \${() => file.to('kind: Deployment\\nname: web\\nspec:\\n  replicas: 5')}goes in above it.\`;`,
  args: (...given) => {
    const words = given.filter((x) => typeof x === 'string' || typeof x === 'function');
    const options = given.find((x) => x && typeof x === 'object' && !x.isValue);
    const src = given.find((x) => x?.isValue) ?? words.at(-1) ?? '';
    return { lang: words.length > 1 ? words[0] : '', src: dedent(src), ...options };
  },
  main: 'src',
  framed: true,
  ownGhost: true,
  look: 'rimmed',
  ownLabel: true,
  props: { lang: 'fixed', src: ['text', ''], typed: ['amount', 1] },
  size(pen, s) {
    const rows = rowsOf(arrivedText(s.src) ?? '');
    const scale = scaleOf(s);
    const title = s.label ? pen.measure(s.label, { size: 's' }) + 2 * SIDE_PX : 0;
    return {
      w: scale * Math.max(200, widestRow(rows) * LETTER_PX + 2 * SIDE_PX, title),
      h: scale * (titleBarHeight(s) + rows.length * ROW_PX + 2 * TOP_PX + PAGE_DEPTH_PX),
    };
  },
  draw: drawCode,
  drawLit,
  get: {
    ring() {
      return roundThing(this);
    },
    title() {
      return `code "${this.tracks.label.target() || this.text.split('\n')[0]}"`;
    },
  },
  reads() {
    const { keys, first } = this.tracks.src;
    const before = keys.length ? (keys.at(-2)?.to ?? first) : null;
    return typeof before === 'string'
      ? countNewWords(before, this.text)
      : this.text.split(/\s+/).filter(Boolean).length;
  },
  find(key, nth = 1) {
    const src = this.text;
    const wide = typeof key === 'number' || Array.isArray(key);
    const at = wide ? rangeOfLines(src, [key].flat()) : (occurrences(src, key)[nth - 1] ?? null);
    if (!at) return null;
    return pieceAt(this, src, at, wide) ?? makePiece(this, src, at, wide);
  },
  keys() {
    return this.text
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  },
  placeOfStretch(piece, s) {
    const { src } = s;
    const bar = titleBarHeight(s);
    const scale = scaleOf(s);
    const boxIn = (text) => {
      const at = rangeNow(this, piece, text);
      return at && rangeBox(text, at, piece.made.wide, s.w / scale);
    };
    const box = src instanceof Swap ? boxOnTheWay(src, boxIn) : boxIn(src ?? '');
    const { x, y, w, h } = box
      ? { ...box, y: box.y + bar }
      : { x: SIDE_PX, y: bar + TOP_PX, w: 0, h: 0 };
    return { x: x * scale, y: y * scale, w: w * scale, h: h * scale };
  },
  lettersOf(piece, s) {
    const src = arrivedText(s.src) ?? '';
    const range = rangeNow(this, piece, src);
    const text = range ? src.slice(...range) : '';
    if (!text || text.includes('\n')) return null;
    const scale = scaleOf(s);
    const style = { ...MONO_STYLE, size: PX.s * scale };
    const { w } = this.def.placeOfStretch.call(this, piece, s);
    return { text, style, fill: fillAt(colouredRanges(this, src), range[0], 'ink'), x: w / 2 };
  },
  /** Its place stays, as an empty one. */
  reword(piece, words, how) {
    const at = piece.leftAt ?? rangeNow(this, piece, this.text);
    if (at) replaceIn(this, 'src', at, words, how);
    piece.leftAt = null;
  },
  loses(piece, t) {
    const src = this.text;
    const range = rangeNow(this, piece, src);
    if (!range) return;
    const [from, to] = range;
    const empty = src.slice(from, to).replace(/[^\n]/g, EMPTY_PLACE);
    this.change('src', src.slice(0, from) + empty + src.slice(to), { d: 0, t });
    piece.leftAt = range;
    endLostMarks(this, this.text, t);
  },
  verbs: {
    to(src) {
      const { film } = rig;
      const before = this.text;
      src = dedent(src);
      if (typeof src !== 'string' || !before || src === before) {
        this.change('src', src);
        return this;
      }
      const d = lettersMove(before, src, letterPoint) ? LAST.change : 0.7;
      this.change('src', src, { d, ease: linear });
      if (film?.onStage(this) && !film.still) {
        const t = Math.max(film.t, this.readyAt);
        this.lastChange = { film, from: before, end: t + d };
        endLostMarks(this, src, t);
      }
      return this;
    },
    /** Letter by letter; before the first time nothing of it is there. */
    type() {
      const { film } = rig;
      if (!film.onStage(this)) return this;
      const { typed } = this.tracks;
      if (!typed.keys.length) typed.first = 0;
      const start = Math.max(film.t, this.readyAt);
      const letters = this.text.replace(/\s+/g, '').length;
      const least = clamp(this.text.length / 90, 0.6, 4);
      const most = clamp(letters / 26, 0.6, 4);
      this.change('typed', 0, { d: 0 });
      this.journey(clamp(film.limit - start, least, most), (t, d) =>
        this.change('typed', 1, { t, d, ease: linear }),
      );
      return this;
    },
  },
});

/** Lines a to b, counted from 1, as a range of letters; null when there are no such lines. */
function rangeOfLines(src, [a, b = a]) {
  const lines = src.split('\n');
  if (!(a >= 1 && b >= a && b <= lines.length)) return null;
  const start = (n) => lines.slice(0, n - 1).reduce((sum, line) => sum + line.length + 1, 0);
  return [start(a), start(b) + lines[b - 1].length];
}

function pieceAt(node, src, [from, to], wide) {
  return node.kids.find((x) => {
    if (x.made?.wide !== wide) return false;
    const now = rangeNow(node, x, src);
    return now && now[0] === from && now[1] === to;
  });
}

function makePiece(node, src, at, wide) {
  const piece = stretch(src.slice(...at));
  piece.made = { at, wide, version: node.tracks.src.keys.length };
  const comes = isOnlyComing(node, src, at);
  node.kid(piece);
  if (comes) piece.ready = node.lastChange.end - 0.35;
  return piece;
}

/** Whether these words come with the change that runs: they cannot be pointed at before they are there. */
function isOnlyComing({ lastChange }, src, at) {
  if (lastChange?.film !== rig.film || lastChange.end <= rig.film.t) return false;
  const origins = letterOrigins(lastChange.from, src).slice(...at);
  return origins.every((origin, i) => origin < 0 || !src[at[0] + i].trim());
}

/** The box of a stretch while the source changes: it glides when the stretch is in both wordings. */
function boxOnTheWay({ from, to, p }, boxIn) {
  const { move } = morph(null, from, to, p, { place: letterPoint, rowOf, key: 'code' });
  const old = boxIn(from);
  const fresh = boxIn(to);
  if (!old || !fresh) return fresh ?? old;
  return Object.fromEntries(
    Object.keys(fresh).map((side) => [side, mix(old[side], fresh[side], move)]),
  );
}

/** A mark on words that the new source no longer has ends now. */
function endLostMarks(node, src, t) {
  for (const mark of rig.film.marks) {
    const runs = mark.owner === node && mark.until === Infinity;
    if (runs && mark.target.made && !rangeNow(node, mark.target, src)) mark.until = t;
  }
}
