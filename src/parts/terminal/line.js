// The part line: one line of a terminal, a command behind its prompt or a line of output.

import { PX, part, rig } from '../../part/index.js';
import {
  LETTER_PX,
  LETTERS_PER_ROW,
  MONO_STYLE,
  ROW_PX,
  SIDE_PX,
  TOP_PX,
  titleBarHeight,
} from '../shared/mono.js';
import {
  colourRuns,
  fillAt,
  hasColour,
  inkOf,
  inkOfPiece,
  looksDifferent,
  tintedRanges,
} from '../shared/text-colours.js';
import { cellOf, occurrences, textRows } from '../shared/text-rows.js';
import { stretch } from '../shared/text-stretch.js';
import { inherit } from '../shared/tint.js';

/** From the edge of the band a line is drawn in to its first letter. */
const LINE_INSET_PX = 14;

export const promptText = (s) => (s.cmd ? `${s.prompt} ` : '');
export const rowsOf = (text) => textRows(text, LETTERS_PER_ROW);

/** `row` counts from the first line there ever was; the window says how far it has scrolled. */
export const line = part('line', {
  args: ['text'],
  main: 'text',
  enters: 0.18,
  leaves: 0.3,
  scope: 'terminal',
  hidden: ['row', 'high', 'cmd', 'prompt', 'typed', 'caret'],
  props: {
    text: ['text', ''],
    row: ['number', 0],
    high: ['fixed', 1],
    cmd: ['fixed', false],
    prompt: ['fixed', '$'],
    typed: ['amount', 1],
    caret: ['amount', 0],
  },
  rect(_pen, s, up) {
    return {
      x: SIDE_PX - LINE_INSET_PX,
      y: titleBarHeight(up) + TOP_PX + (s.row - up.scroll) * ROW_PX + 7,
      w: up.w - 2 * SIDE_PX + 2 * LINE_INSET_PX,
      h: s.high * ROW_PX - 14,
    };
  },
  lettersOf(piece, s) {
    const { w } = this.def.placeOfStretch.call(this, piece, s);
    const fill = inkOfPiece(piece.read(), s, s.cmd ? 'ink' : 'muted');
    return { text: piece.text, style: { ...MONO_STYLE, size: PX.s }, fill, x: w / 2 };
  },
  draw(pen, s) {
    const lead = promptText(s).length;
    const src = promptText(s) + (s.text ?? '');
    const plain = s.cmd ? 'ink' : 'muted';
    const ranges = coloursOfLine(this, s, src, plain);
    const cut = lead + Math.floor(s.typed * (src.length - lead) + 1e-6);
    let end = [LINE_INSET_PX, ROW_PX / 2 - 7];
    rowsOf(src).forEach((row, i) => {
      const text = src.slice(row.from, Math.min(row.to, cut));
      if (!text) return;
      const x = LINE_INSET_PX + row.indent * LETTER_PX;
      const y = (i + 0.5) * ROW_PX - 7;
      pen.text(
        colourRuns(text, (k) => fillAt(ranges, row.from + k, plain)),
        x,
        y,
        MONO_STYLE,
      );
      end = [x + text.length * LETTER_PX, y];
    });
    if (s.caret)
      pen.group({ alpha: s.caret }, () =>
        pen.rect(end[0] + 2, end[1] - 23, 20, 46, { fill: 'muted' }),
      );
  },
  find(key, nth = 1) {
    const src = promptText(this.now) + this.text;
    const hit = occurrences(src, key)[nth - 1];
    if (!hit) return null;
    const [from, to] = hit;
    const had = this.kids.find((x) => x.made?.from === from && x.made.to === to);
    if (had) return had;
    const piece = stretch(src.slice(from, to));
    piece.made = { from, to };
    return this.kid(piece);
  },
  placeOfStretch({ made }, s) {
    const [row, column] = cellOf(rowsOf(promptText(s) + s.text), made.from);
    return {
      x: LINE_INSET_PX + column * LETTER_PX - 4,
      y: row * ROW_PX - 2,
      w: (made.to - made.from) * LETTER_PX + 8,
      h: ROW_PX - 10,
    };
  },
  drawLit(pen, piece, s) {
    const { from, to } = piece.made;
    const { w, h } = this.def.placeOfStretch.call(this, piece, s);
    pen.rect(2, 2, w - 4, h - 4, { fill: 'surface' });
    pen.text((promptText(s) + s.text).slice(from, to), 4, h / 2, {
      ...MONO_STYLE,
      fill: inkOf(inherit(piece.read().as, s.as), 'ink'),
    });
  },
});

/** The coloured stretches of a line, the later over the earlier: its prompt, the words of the film, all of it, its pieces. */
function coloursOfLine(node, s, src, plain) {
  const lead = promptText(s).length;
  const pieces = [...node.ever].filter((x) => x.made && looksDifferent(x.read(), s));
  return [
    { from: 0, to: lead, ink: 'muted' },
    ...tintedRanges(rig.film.tints, src).map((r) => ({ ...r, ink: `${r.hue}.ink` })),
    ...(hasColour(s.as) ? [{ from: lead, to: src.length, ink: inkOf(s.as, plain) }] : []),
    ...pieces.map((x) => ({ ...x.made, ink: inkOfPiece(x.read(), s, plain) })),
  ];
}

/** The prompt that waits for a command. */
export const newPrompt = (prompt) => line('', { cmd: true, caret: 1, prompt });

export const isWaitingPrompt = (kid) => kid?.now.cmd && !kid.text;

export const linesWithWords = (node) => node.kids.filter((kid) => kid.text);
