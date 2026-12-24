// The part bar: what a thing does from one moment to another.

import { clamp, part, rig, smooth } from '../../part/index.js';

export const WORD_STYLE = { size: 's', weight: 600 };

/** Its room is the part of it that has been, or all of it when it is known `ahead`. */
export const bar = part('bar', {
  args: ['from', 'to', 'text'],
  main: 'text',
  ownLabel: true,
  sizes: false,
  hidden: ['label'],
  ownGhost: true,
  props: {
    from: ['number', 0],
    to: ['number', 1],
    text: ['text', ''],
    ends: 'fixed',
    ahead: 'fixed',
  },
  make({ ends }) {
    if (Array.isArray(ends)) rig.film?.hue(ends[1]);
  },
  rect(_pen, s, up) {
    const isWhole = s.ahead && up.now > s.from;
    const begin = up.x(s.from);
    const end = Math.max(begin, up.x(isWhole ? s.to : Math.min(s.to, up.now)));
    return { x: begin, y: 4, w: Math.max(1, end - begin), h: up.h - 8 };
  },
  draw(pen, s, up) {
    if (s.w < 1.5) return;
    const [lastWord, lastHue] = [s.ends].flat();
    const isOver = up.now >= s.to;
    const isGone = s.ghost > 0.5;
    const grown = s.ahead ? clamp((up.x(Math.min(up.now, s.to)) - up.x(s.from)) / s.w) : 1;
    const cap = isOver && lastHue ? Math.max(6, Math.min(14, s.w * 0.1)) : 0;
    if (isGone || grown < 1) drawRoom(pen, s, isGone);
    if (s.out > 0) pen.rect(1, 1, s.w - 2, s.h - 2, { ...rim(s), stroke: 'line' });
    if (!isGone && s.w * grown > 1) {
      if (cap) drawFace(pen, s, 0, s.w, up.hueOf(lastHue));
      drawFace(pen, s, 1, s.w * grown - 2 - cap, s.hue ? s.tone.fill : 'line');
    }
    const words = String(isOver && lastWord ? lastWord : (s.text ?? ''));
    drawWords(pen, s, words, s.w - cap, isGone || grown < 0.5);
  },
});

const radiusOf = (s) => Math.min(12, s.w / 3);
const rim = (s) => ({ width: 'thin', radius: radiusOf(s) });

/** The room of a bar that is not there yet, or no more. */
function drawRoom(pen, s, isGone) {
  const pale = (s.hue ? s.tone.soft : null) ?? 'sunk';
  pen.rect(1, 1, s.w - 2, s.h - 2, {
    ...rim(s),
    fill: isGone ? undefined : pale,
    stroke: s.hue ? s.tone.line : 'faint',
    dash: isGone,
  });
}

const drawFace = (pen, s, x, w, fill) =>
  pen.rect(x, 0, Math.max(2, w), s.h, { fill, radius: Math.min(radiusOf(s), w / 2) });

/** A word that has no room in its bar stays away. */
function drawWords(pen, s, words, w, isOnPale) {
  const need = pen.measure(words, WORD_STYLE) + 24;
  const alpha = smooth(clamp((w - need) / 12));
  if (!words || alpha <= 0) return;
  const plain = isOnPale ? 'muted' : 'ink';
  const coloured = isOnPale ? s.ink : s.tone.text;
  const style = { ...WORD_STYLE, align: 'center', fill: s.hue ? coloured : plain };
  pen.group({ alpha }, () => pen.text(words, w / 2, s.h / 2 + 2, style));
}
