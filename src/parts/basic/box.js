// The part box: a thing with a name.

import { depth } from '../../draw/index.js';
import { amount, panel, part } from '../../part/index.js';
import {
  BESIDE_GAP_PX,
  boxSize,
  countLines,
  ICON_BESIDE_PX,
  NAME_STYLE,
  SMALL_BOX,
  SUB_STYLE,
} from '../shared/box-sizes.js';
import { gapsIn, hasGaps, takeWords, writeWithGaps } from '../shared/gaps.js';
import { replaceIn } from '../shared/rewording.js';
import { roundThing } from '../shared/rings.js';
import { boxLayout } from './box-face.js';
import { rowsAt } from './text-lines.js';
import { boxWords } from './words-in-box.js';

/** Its size with the icon beside the name: that of size 's', and of any box that is held or heads a lane. */
function smallBoxSize(pen, s) {
  const words = Math.max(
    pen.blockSize(s.label, { size: 's', ...NAME_STYLE }).w,
    pen.blockSize(s.sub, { size: 's', ...SUB_STYLE }).w,
  );
  const icon = amount(s.icon);
  const wide = words + icon * (SMALL_BOX.icon + (words ? SMALL_BOX.gap : 0)) + 2 * SMALL_BOX.pad;
  const more =
    Math.max(0, countLines(pen, s.label, { size: 's' }) - 1) * SMALL_BOX.line +
    countLines(pen, s.sub, { size: 's' }) * SMALL_BOX.under;
  return { w: Math.max(icon ? 0 : SMALL_BOX.least, wide), h: SMALL_BOX.high + more };
}

function sizeOfBox(pen, s) {
  if (s.size === 's') return smallBoxSize(pen, s);
  const look = boxSize(s);
  const label = pen.blockSize(s.label, { size: s.px, ...NAME_STYLE });
  const sub = pen.blockSize(s.sub, { size: look.sub, ...SUB_STYLE });
  const labelLines = countLines(pen, s.label, { size: s.px });
  const subLines = countLines(pen, s.sub, { size: look.sub });
  const withoutIcon = look.high + Math.max(0, labelLines - 1) * look.line + subLines * look.under;
  if (s.beside) {
    const icon = amount(s.icon);
    const iconPx = ICON_BESIDE_PX[s.size];
    const words = Math.max(label.w, sub.w);
    const gap = words ? look.gap + BESIDE_GAP_PX : 0;
    return {
      w: Math.max(200, words + icon * (iconPx + gap) + 2 * look.pad),
      h: Math.max(withoutIcon, icon * (iconPx + 2 * look.foot - 10)),
    };
  }
  const withIcon =
    look.top +
    look.icon +
    (labelLines ? look.gap : 0) +
    labelLines * look.line +
    subLines * look.under +
    look.foot;
  return {
    w: Math.max(s.icon ? look.least : 200, label.w + 2 * look.pad, sub.w + 2 * look.pad),
    h: s.icon ? withIcon : withoutIcon,
  };
}

/** The line of a box that these words are, or stand in: 'icon', 'label', 'sub' or null. */
function lineWith({ label, sub, icon }, words) {
  if (words === 'icon' && icon) return 'icon';
  if (words === 'label' || String(label ?? '').includes(words)) return 'label';
  if (words === 'sub' || String(sub ?? '').includes(words)) return 'sub';
  return null;
}

export const box = part('box', {
  doc: "box(label, { icon, sub, as, size, state, beside: true }): a thing with a name; sub is a second line. The icon stands above the name; beside: true puts it beside it, and the box is about half as high. Size 's', and any box that is held or heads a lane, has it beside the name anyway. .set({ sub, icon }), .to(label). Its pieces are its words: .at('Running'), .mark('Running'), and .at('icon')",
  example: "box('server', { icon: 'server', sub: '10 ms' })",
  args: ['label'],
  main: 'label',
  framed: true,
  ownLabel: true,
  ownGhost: true,
  props: { icon: 'icon', sub: 'text', beside: ['fixed', false] },
  size: sizeOfBox,
  compact: smallBoxSize,
  get: {
    ring() {
      return roundThing(this);
    },
  },
  find(key) {
    if (typeof key !== 'string' || !key) return null;
    const line = lineWith(this.now, key);
    if (!line) return null;
    const words = line === key ? '' : key;
    const had = [...this.ever].find(
      ({ def, tracks }) =>
        def === boxWords.def && tracks.line.first === line && tracks.words.first === words,
    );
    if (had) return had;
    const piece = boxWords(words, line);
    piece.box = this;
    this.kid(piece);
    return piece;
  },
  keys() {
    const { label, sub, icon } = this.now;
    return [label, sub, icon && 'icon'].filter((v) => typeof v === 'string' && v);
  },
  reword(piece, words, how) {
    const line = piece.tracks.line.first;
    const now = String(this.now[line] ?? '');
    const from = line === 'icon' ? 0 : now.indexOf(piece.text);
    const to = piece.text && line !== 'icon' ? from + piece.text.length : now.length;
    if (from >= 0) replaceIn(this, line, [from, to], words, how);
  },
  loses(piece, t) {
    const line = piece.tracks.line.first;
    if (line === 'icon') this.change('icon', null, { d: 0, t });
    else takeWords(this, line, piece.text || String(this.now[line]), t);
  },
  draw(pen, s) {
    const layout = boxLayout(this, pen, s);
    const isQuiet = s.ghost > 0.5 || s.off > 0.5;
    const radius = layout.small > 0.5 ? 'm' : boxSize(s).radius;
    const mid = panel(pen, s, 0, 0, s.w, s.h, { radius });
    const dy = mid.y - (s.h - depth(s.h)) / 2;
    const { icon, iconPx, label, sub } = layout;
    const ink = isQuiet ? 'muted' : s.tone.text;
    if (s.icon) pen.icon(s.icon, icon.x, icon.y + dy, iconPx, { stroke: ink });
    const drawLine = (line, { x, y, style, isLeft }, fill) => {
      const words = s[line];
      const look = { ...style, fill };
      const align = isLeft ? 'left' : 'center';
      if (!hasGaps(this, line, words)) pen.block(words, x, y + dy, { ...look, align });
      else
        writeWithGaps(
          pen,
          words,
          rowsAt(pen, words, x, y + dy, look, align),
          gapsIn(this, line, words),
          look,
        );
    };
    drawLine('label', label, ink);
    drawLine('sub', sub, isQuiet ? 'muted' : s.tone.second);
  },
});
