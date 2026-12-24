// The rings round marked things.

import { RADIUS, ring, WIDTH } from '../draw/index.js';
import { standsIn } from '../part/index.js';
import { clamp, clock, LAST, mix, setClock, smooth } from '../time/index.js';
import { scopeOf } from './emphasis.js';
import { NOWHERE } from './homes.js';
import { envelope } from './showing.js';

const HURRY_S = 0.15;
const RING_GAP_PX = 12; // between the lines of two rings side by side
const TOUCHING_PX = 1; // things that overlap by less stand side by side
const SLIDE_PX = 220;

/**
 * Seconds that a ring is on its way to a thing at which it stays so long: in a walk it rests at
 * each, unless there is no time to.
 */
export const wayOfRing = (stay) => (stay < HURRY_S ? stay : Math.min(LAST.state, stay * 0.55));

export function markDrawings(view) {
  const { film, pen } = view;

  /** How far the ring round a piece of this box is there: its lines make room for it. */
  function markedNow(owner) {
    const near = film.marks.filter(
      (mark) => mark.target.box === owner && clock.t >= mark.from - 1 && clock.t <= mark.until + 1,
    );
    return Math.max(0, ...near.map((m) => (staysOn(m, owner) ? 1 : envelopeOf(m))));
  }

  function drawMark(mark) {
    if (mark.target.def.ownMark) return; // it draws its mark itself, from s.marked
    // one that comes from another place is there from its first frame
    const on = (mark.before && isOn(mark) ? 1 : envelopeOf(mark)) * view.presence(mark.target);
    if (on <= 0.004) return;
    const come = mark.before ? wayCome(mark) : 1;
    if (come < 1) drawRing(mark, onTheWay(ringed(mark.before.target), kept(mark), come), 1, on);
    else if (mark.after && clock.t >= mark.until) return;
    else drawRing(mark, kept(mark), alphaOf(mark, on), on);
    for (const n of film.nodes) if (hasSign(n) && standsIn(n, mark.target)) drawSign(n);
  }

  function drawRing(mark, r, alpha, on) {
    // as wide on the screen as ever, however close the camera is
    const near = view.nearness(mark.target);
    const scale = r.k / near;
    const group = { x: r.x, y: r.y, scale, alpha, quiet: 0, scope: scopeOf(mark.target) };
    pen.group(group, () => ring(pen, 0, 0, r.w * near, r.h * near, styleOf(mark, on)));
  }

  const alphaOf = (mark, on) =>
    mark.before ? Math.max(on, clock.t < mark.until ? view.presence(mark.target) : 0) : on;

  const hasSign = (node) =>
    node.homes.length && ['ok', 'no', 'busy'].includes(node.tracks.state?.at(clock.t));

  /** A sign on a corner lies over the ring. */
  function drawSign(n) {
    const p = view.place(n);
    if (p === NOWHERE) return;
    const alpha = view.presence(n);
    pen.group({ x: p.x, y: p.y, scale: p.k, alpha, quiet: 0, scope: scopeOf(n) }, () =>
      view.sign(n, view.live(n)),
    );
  }

  /**
   * What the ring of this mark goes round. Beside another ring it draws back on that side, so that
   * two of them never run into one.
   */
  function kept(mark) {
    const r = ringed(mark.target);
    const out = (offOf(mark) + WIDTH.normal) * r.k;
    let { x, y, w, h } = r;
    for (const other of film.marks) {
      if (!isRingBeside(other, mark)) continue;
      const q = ringed(other.target);
      const far = (offOf(other) + WIDTH.normal) * q.k;
      const gaps = [
        q.x - (x + w * r.k),
        x - (q.x + q.w * q.k),
        q.y - (y + h * r.k),
        y - (q.y + q.h * q.k),
      ];
      const free = Math.max(...gaps);
      if (free < -TOUCHING_PX) continue; // one stands in the other
      // where the things stand close, the rings lie on their edges or a little within
      const nearest = Math.min(4 * r.k, (free - RING_GAP_PX) / 2);
      const back = Math.min((RING_GAP_PX - (free - out - far)) / 2, out - nearest);
      if (back <= 0) continue;
      const side = gaps.indexOf(free);
      if (side < 2) w -= back / r.k;
      else h -= back / r.k;
      if (side === 1) x += back;
      if (side === 3) y += back;
    }
    return { ...r, x, y, w, h };
  }

  const isRingBeside = (other, mark) =>
    other !== mark &&
    other.target !== mark.target &&
    !other.target.def.ownMark &&
    isOn(other) &&
    view.presence(other.target) > 0.5;

  /**
   * What the ring goes round. A row of a table asks for less than its own box: `ring: [dx, dy]` is
   * how far out it lies; `[dx, above, below]` where these differ.
   */
  function ringed(node) {
    const r = view.extent(node);
    const first = node.nodes?.[0] ?? node;
    const out = first.ring ?? first.def.ring;
    if (!out) return r;
    const [dx, dy, low = dy] = out.map((v) => v - 2 - 5);
    return { x: r.x - dx * r.k, y: r.y - dy * r.k, w: r.w + 2 * dx, h: r.h + dy + low, k: r.k };
  }

  return { markedNow, drawMark, ringed };
}

const isOn = (mark) => clock.t >= mark.from && clock.t < mark.until;

const envelopeOf = (mark) => envelope(clock.t, mark.from, mark.until);

const staysOn = (mark, owner) =>
  isOn(mark) &&
  (mark.before?.target.box === owner ||
    (mark.after?.target.box === owner && clock.t >= mark.from + 0.3));

function wayCome(mark) {
  const stay = Math.max(mark.until - mark.from, 0.01);
  const way = clamp((clock.t - mark.from) / Math.max(mark.d ?? 0, mark.way ?? wayOfRing(stay)));
  return stay < HURRY_S || way === 1 ? way : smooth(way);
}

const onTheWay = (from, to, p) => ({
  x: mix(from.x, to.x, p),
  y: mix(from.y, to.y, p),
  w: mix(from.w * from.k, to.w * to.k, p) / to.k,
  h: mix(from.h * from.k, to.h * to.k, p) / to.k,
  k: to.k,
});

const isFramed = (mark) => mark.target.def.framed || mark.target.framed;

/** The pen makes no corner rounder than half of the box: a ring round a circle is one. */
function radiusOf(mark) {
  if (mark.target.isRound) return Infinity;
  return isFramed(mark) ? RADIUS.l : RADIUS.s;
}

function styleOf(mark, on) {
  // the colour of words on the face of the box they stand in
  const face = (mark.target.nodes?.[0] ?? mark.target).ground;
  return {
    p: mark.before ? 1 : on,
    off: offOf(mark),
    radius: radiusOf(mark),
    colour: face ?? 'ink',
    rim: !face,
  };
}

const offOf = (mark) => (mark.target === mark.owner && isFramed(mark) ? 9 : 2);

/**
 * Joins marks that follow each other in one part: the ring slides from the one to the next, where
 * that is not too far.
 */
export function joinMarks(film, { ringed }) {
  const middle = ({ target }) => {
    const r = ringed(target);
    return [r.x + (r.w * r.k) / 2, r.y + (r.h * r.k) / 2];
  };

  const isFar = (a, b) => {
    setClock(b.from);
    const [p, q] = [middle(a), middle(b)];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > SLIDE_PX;
  };
  film.marks.forEach((mark, i) => {
    const before = film.marks.slice(0, i).findLast((b) => followsOn(b, mark));
    mark.before = before && !isFar(before, mark) ? before : undefined;
    if (mark.before) mark.before.after = mark;
  });
}

const followsOn = (a, b) =>
  a.owner === b.owner && a.until === b.from && !a.target.def.ownMark && !b.target.def.ownMark;
