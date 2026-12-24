/**
 * The few shapes every part is made of. Each takes a pen first; a box includes its thick lower
 * edge.
 */
import { RADIUS, WIDTH } from './theme.js';

/**
 * The colours of a thing. hue: null (neutral) or a hue name.
 * kind 'solid' for things (a box, a cell, a message), 'rimmed' for things that hold others (a
 * table, a list, a frame).
 */
export function tone(hue, kind = 'solid') {
  if (!hue)
    return { fill: 'surface', rim: 'rim', edge: 'edge', text: 'ink', second: 'muted', line: 'ink' };
  if (kind === 'rimmed')
    return {
      fill: 'surface',
      rim: `${hue}.line`,
      edge: `${hue}.edge`,
      text: 'ink',
      second: 'muted',
      line: `${hue}.line`,
    };
  return {
    fill: hue,
    rim: hue,
    edge: `${hue}.edge`,
    text: `${hue}.on`,
    second: [`${hue}.on`, hue, 0.14],
    line: `${hue}.line`,
  };
}

/** Two tones and how far from the first to the second: how a thing changes colour. */
export const between = (a, b, p) => {
  if (p <= 0) return a;
  return p >= 1 ? b : Object.fromEntries(Object.keys(a).map((k) => [k, [a[k], b[k], p]]));
};

export const depth = (h) => Math.round(Math.max(4, Math.min(10, h * 0.07)));

/**
 * A solid piece with a thick lower edge. state: 'plain', 'ghost' (outline only), 'off' (flat and
 * grey). press 0..1: pushed down.
 * Returns the middle of its face, where a label goes.
 */
export function piece(
  pen,
  x,
  y,
  w,
  h,
  { tone: t = tone(), radius = 'l', state = 'plain', press = 0, deep = depth(h) } = {},
) {
  const r = typeof radius === 'number' ? radius : RADIUS[radius];
  const face = h - deep;
  const d = Math.round(deep * press);
  if (state === 'ghost') {
    pen.rect(x, y, w, h, {
      stroke: t.line === 'ink' ? 'faint' : t.line,
      width: Math.min(4, Math.max(3, h * 0.03)),
      radius: r,
      dash: true,
    });
    return { x: x + w / 2, y: Math.round(y + h / 2) };
  }
  if (state === 'off') {
    pen.rect(x, y + deep, w, face, { fill: 'sunk', stroke: 'rim', width: 'thin', radius: r });
    return { x: x + w / 2, y: Math.round(y + deep + face / 2) };
  }
  pen.rect(x, y + deep, w, face, { fill: t.edge, radius: r });
  pen.rect(x, y + d, w, face, { fill: t.fill, stroke: t.rim, width: 'thin', radius: r });
  return { x: x + w / 2, y: Math.round(y + d + face / 2) };
}

/** An empty place where something belongs. */
export function slot(pen, x, y, w, h, { hue, radius = 'l' } = {}) {
  pen.rect(x, y, w, h, {
    fill: hue ? `${hue}.soft` : 'sunk',
    stroke: hue ? `${hue}.line` : 'faint',
    width: Math.min(4, Math.max(3, h * 0.03)),
    radius,
    dash: true,
  });
}

/**
 * mark: an ink ring that stands `off` px clear of the thing. p 0..1 draws it. `rim`: with a thin
 * rim of the ground on its outer side, so that it is seen on a dark or filled place too; never
 * inside, where it would cut what the ring goes round.
 */
export function ring(
  pen,
  x,
  y,
  w,
  h,
  { radius = RADIUS.s, off = 9, p = 1, colour = 'ink', rim = false } = {},
) {
  const o = off + WIDTH.normal;
  const far = o + WIDTH.normal / 2 + 1; // it begins under the stroke and shows 2.5 px
  if (rim)
    pen.rect(x - far, y - far, w + 2 * far, h + 2 * far, {
      stroke: 'ground',
      width: 3,
      radius: radius + far,
      upTo: p,
    });
  pen.rect(x - o, y - o, w + 2 * o, h + 2 * o, {
    stroke: colour,
    width: 'normal',
    radius: radius + o,
    upTo: p,
  });
}

/**
 * A small round sign on a corner: 'ok', 'no', 'busy'. turn: how far the busy sign has turned, in
 * turns. cx, cy is its centre.
 */
export function badge(
  pen,
  cx,
  cy,
  kind,
  { size = 56, colour = 'ink', on = 'ground', turn = 0.1, p = 1 } = {},
) {
  if (kind === 'busy') {
    pen.circle(cx, cy, size / 2 + 4, { fill: 'ground' });
    pen.circle(cx, cy, size / 2, { fill: 'surface', stroke: 'line', width: 7 });
    pen.group({ x: cx, y: cy, rotate: turn }, () =>
      pen.circle(0, 0, size / 2, { stroke: colour, width: 7, upTo: 0.3 }),
    );
    return;
  }
  pen.circle(cx, cy, size / 2 + 4, { fill: 'ground' });
  pen.circle(cx, cy, size / 2, { fill: colour });
  const s = size / 56;
  const strokes = kind === 'ok' ? TICK : CROSS;
  for (const points of strokes)
    pen.poly(
      points.map(([a, b]) => [cx + a * s, cy + b * s]),
      { stroke: on, width: 6 * s, upTo: p },
    );
}

/** The strokes of the signs, about their middle, on a badge of 56 px. */
const TICK = [
  [
    [-12, 1],
    [-4, 9.5],
    [12.5, -9],
  ],
];

const CROSS = [
  [
    [-9.5, -9.5],
    [9.5, 9.5],
  ],
  [
    [9.5, -9.5],
    [-9.5, 9.5],
  ],
];

/** A dot on a curve or a line, with a rim that keeps it clear of what lies beneath. */
export const dot = (pen, x, y, { r = 14, colour = 'ink', hollow } = {}) => {
  pen.circle(x, y, r + 4, { fill: 'ground' });
  pen.circle(
    x,
    y,
    r,
    hollow ? { fill: 'ground', stroke: colour, width: 'normal' } : { fill: colour },
  );
};
