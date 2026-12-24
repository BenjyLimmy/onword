// The part text: words on the ground.

import { isLive, linear, part, rig, Swap } from '../../part/index.js';
import { gapsIn, hasGaps, takeWords, writeWithGaps } from '../shared/gaps.js';
import { replaceIn } from '../shared/rewording.js';
import { roundWords } from '../shared/rings.js';
import { settleWidths, widthNow } from '../shared/steady-width.js';
import { tintedRanges } from '../shared/text-colours.js';
import { countNewWords } from '../shared/text-diff.js';
import { morph } from '../shared/text-morph.js';
import { cellOf } from '../shared/text-rows.js';
import { arrivedText } from '../shared/text-stretch.js';
import {
  countWords,
  isOnLines,
  lineStyle,
  placedRows,
  sharesWords,
  UNSEEN_DIGITS,
  writeLetters,
} from './text-lines.js';
import { textWords } from './words-in-text.js';

export const text = part('text', {
  doc: "text(s, { size, as, align: 'left' }): words on the ground; a line break in s is a line break on screen. .to(s): words that stay glide to their new place. .type(): written on (nothing of it is there before). Its words are pieces: .mark('ivy'), .at('ivy')",
  example: `const title = text('Which row is ivy?', { size: 'xl' }), said = text('one row at a time');
say\`A question \${() => { show(title); title.type(); }}like this looks harmless.\`;
say\`The table \${() => show(said)}has no order, so it reads every row.\`;
say\`Even page \${() => said.to('one page at a time')}by page that is slow.\`;
say\`An index \${() => said.to('three pages in all')}needs only three.\`;`,
  args: ['text'],
  main: 'text',
  props: { text: 'text', typed: ['amount', 1], align: ['fixed', 'center'] },
  size(pen, s) {
    return pen.blockSize(s.text, lineStyle(s));
  },
  draw(pen, s) {
    const fill = s.off > 0.5 ? 'muted' : s.ink;
    if (s.text instanceof Swap && sharesWords(s.text.from, s.text.to)) {
      drawChange(this, pen, s, fill);
      return;
    }
    if (hasGaps(this, 'text', s.text)) {
      const rows = placedRows(pen, s, s.text);
      const style = { size: s.px, fill };
      writeWithGaps(pen, s.text, rows, gapsIn(this, 'text', s.text), style, coloursOf(s, s.text));
      return;
    }
    const style = lineStyle(s);
    const top = (s.h - pen.blockSize(s.text, style).h) / 2;
    const options = {
      ...style,
      fill,
      upTo: s.typed,
      halo: isOnLines(this) ? 'ground' : undefined,
    };
    // words with a number in them stand still while it counts
    const steady = s.align === 'left' ? undefined : widthNow(this);
    if (steady !== undefined)
      pen.block(s.text, (s.w - steady) / 2, top, { ...options, align: 'left' });
    else pen.block(s.text, s.align === 'left' ? 0 : s.w / 2, top, { ...options, align: s.align });
  },
  letters(pen, s) {
    const words = String(arrivedText(s.text) ?? '');
    if (pen.lines(words, lineStyle(s)).length > 1) return null;
    const style = { size: s.px, weight: 600 };
    const x = s.align === 'left' ? pen.measure(words, style) / 2 : s.w / 2;
    return { text: words, style, fill: s.ink, x };
  },
  reword(piece, words, how) {
    const from = this.now.text.indexOf(piece.text);
    if (from >= 0) replaceIn(this, 'text', [from, from + piece.text.length], words, how);
  },
  loses(piece, t) {
    takeWords(this, 'text', piece.text, t);
  },
  settle(film, setClock) {
    const pen = film.pen();
    for (const node of film.nodes) {
      if (node.def !== text.def || !node.homes.length || !node.tracks.text.live) continue;
      const measured = () => {
        const words = String(arrivedText(node.read().text) ?? '');
        return [words, pen.blockSize(words, { ...lineStyle(node.s), digits: 'even' }).w];
      };
      const unseen = UNSEEN_DIGITS * pen.measure('0', { size: node.s.px });
      settleWidths(film, setClock, node, measured, unseen);
    }
  },
  get: {
    ring() {
      return roundWords(this.read().px);
    },
  },
  find(key) {
    const words = String(key);
    if (typeof key !== 'string' || !key || !this.text.includes(words)) return null;
    if (words === this.text) return this;
    const had = [...this.ever].find((x) => x.def === textWords.def && x.text === words);
    return had ?? this.kid(Object.assign(textWords(words), { box: this }));
  },
  keys() {
    return this.text ? [this.text] : [];
  },
  reads() {
    const { keys, first } = this.tracks.text;
    const old = keys.length ? (keys.at(-2)?.to ?? first) : null;
    return typeof old === 'string' && old ? countNewWords(old, this.text) : countWords(this.text);
  },
  verbs: {
    to(s) {
      const old = this.text;
      if (!isLive(s) && !s?.isValue) s = String(s ?? '');
      this.change(
        'text',
        s,
        typeof s === 'string' && s !== old && sharesWords(old, s) ? { d: 0.7, ease: linear } : {},
      );
      return this;
    },
    type: writeLetters,
  },
});

const coloursOf = (s, src) =>
  s.hue ? [] : tintedRanges(rig.film.tints, src).map((r) => ({ ...r, ink: `${r.hue}.ink` }));

/** On the way to another text the words that stay glide to their new place. */
function drawChange(node, pen, s, fill) {
  const { from, to, p } = s.text;
  const rows = new Map([from, to].map((src) => [src, placedRows(pen, s, src)]));
  const rowOf = (src, i) => cellOf(rows.get(src), i)[0];
  const place = (src, i) => {
    const row = rows.get(src)[rowOf(src, i)];
    return [row.x + pen.measure(src.slice(row.from, i), lineStyle(s)), row.y];
  };
  const ranges = (src) => [...coloursOf(s, src), ...gapsIn(node, 'text', src)];
  const style = { size: s.px, fill };
  morph(pen, from, to, p, { place, rowOf, ranges, style, key: `${node.id}|${s.w}` });
}
