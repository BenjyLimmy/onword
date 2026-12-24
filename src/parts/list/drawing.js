// Where the strips of a list are at a frame, and drawing them.

import { clamp, panel } from '../../part/index.js';
import { followMembers, isInOrder, present } from '../shared/order.js';
import { colourShare } from '../shared/tint.js';
import { DEPTH_PX, ELLIPSIS } from './item.js';
import { blockSize, centredOffset, countItems, isNumbered } from './places.js';

/** Puts into `s` how many items it has (`n`), how `long` and `thick` its block is, and its `strips`: every line of places is one, with the items that lie on it now. */
export function followList(list, pen, s) {
  const { geometry } = list;
  const follow = (f) => followMembers(list, s.t, f);
  const places = (kids) => Math.max(s.capacity, countItems(kids), 1);
  const offset = (axis) =>
    follow((kids, since) => centredOffset(list, s.w, s.h, places(kids), since)[axis]);
  s.n = follow(countItems);
  s.long = geometry.one * follow((kids) => blockSize(geometry, places(kids)).long);
  s.thick = (follow((kids) => blockSize(geometry, places(kids)).lines) - 1) * geometry.step;
  s.strips = stripsNow(list, s, follow, places, [offset(0), offset(1)]);
  placeOnStrips(list, s, list.def.body.call(list, pen, s));
}

/** { n: how many places it has now, long, alpha, and its box }. */
function stripsNow(list, s, follow, places, [dx, dy]) {
  const { one, breadth, lead, per, step } = list.geometry;
  const { first, keys } = list.members;
  const past = [first, ...keys.filter((k) => k.t <= s.t).map((k) => k.to)];
  const count = Math.max(1, ...past.map((kids) => blockSize(list.geometry, places(kids)).lines));
  const now = places(list.members.target(s.t));
  return Array.from({ length: count }, (_, i) => {
    const n =
      per < Infinity ? follow((kids) => clamp(places(kids) - i * per, 0, per)) : follow(places);
    const isUsed = now > i * per;
    const alpha = i ? clamp(isUsed ? n : n / 3) : 1; // an empty one is soon gone
    const long = Math.max(1, n) * one;
    const box = s.across
      ? { x: dx, y: dy + i * step, w: long, h: breadth + DEPTH_PX }
      : {
          x: lead + dx + i * step,
          y: dy + (s.up ? s.h - long - DEPTH_PX : 0),
          w: per < Infinity ? breadth : s.w - lead,
          h: long + DEPTH_PX,
        };
    return { i, n, alpha, long, ...box, items: [] };
  });
}

/** Tells every item the strip that is its frame, and every strip the items on it. One that is between two strips has the whole list as its frame. */
function placeOnStrips(list, s, [x, y, w, h]) {
  const { step } = list.geometry;
  for (const kid of present(list, s.t)) {
    const box = s.of(kid);
    const own = kid.read();
    const offStrip = (strip) => Math.abs(s.across ? box.y - strip.y : box.x - strip.x);
    const strip = s.strips.find((p) => offStrip(p) < step * 0.4);
    const isOnIt = strip && (s.strips.length < 2 || offStrip(strip) < 1);
    const frame = isOnIt ? strip : { x, y, w, h };
    kid.frame = {
      t: s.t,
      x: frame.x + 3 - box.x,
      y: frame.y + 3 - box.y,
      w: frame.w - 6,
      h: frame.h - DEPTH_PX - 6,
      off: Math.max(s.off, s.ghost),
    };
    strip?.items.push({
      at: s.across ? box.x - strip.x : box.y - strip.y,
      a: box.a,
      lift: own.lift ?? 0,
      colour: colourShare(own.as),
    });
  }
  for (const strip of s.strips) strip.items.sort((a, b) => a.at - b.at);
}

export function drawList(list, pen, s) {
  for (const strip of s.strips)
    if (strip.alpha > 0.004)
      pen.group({ alpha: strip.alpha }, () => {
        const { x, y, w, h } = strip;
        panel(pen, s, x, y, w, h, { radius: 'm', deep: DEPTH_PX });
        drawLinesBetween(pen, s, strip, list.geometry);
        if (s.capacity) drawEmptyPlaces(pen, s, strip, list.geometry);
      });
  if (isNumbered(list)) drawNumbers(list, pen, s);
}

/** A line across a strip, `at` px along it. */
function drawLine(pen, s, { x, y, w }, breadth, at, alpha) {
  if (alpha <= 0.01) return;
  pen.group({ alpha }, () =>
    s.across
      ? pen.line(x + at, y + 18, x + at, y + breadth - 18, {
          stroke: 'line',
          width: 'thin',
          cap: 'flat',
        })
      : pen.line(x + 20, y + at, x + w - 20, y + at, {
          stroke: 'line',
          width: 'hair',
          cap: 'flat',
        }),
  );
}

/** Not beside a coloured one, and not under one that is carried. Who is leaving takes no line along. */
function drawLinesBetween(pen, s, strip, { one, breadth }) {
  let before = null;
  let most = 0; // how much there is of anything before this one
  for (const now of strip.items) {
    if (before) {
      const alpha =
        Math.min(now.a, most, 1) *
        clamp(now.at / (one / 2)) *
        (1 - now.lift) *
        (1 - now.colour) *
        (1 - before.colour * clamp(before.a));
      drawLine(pen, s, strip, breadth, now.at, alpha);
    }
    if (now.lift) continue;
    most = Math.max(most, now.a);
    if (now.a > 0.5 || !before) before = now;
  }
}

/** Empty places lie after the items. */
function drawEmptyPlaces(pen, s, strip, { one, breadth, per }) {
  const isWhole = per === Infinity;
  const places = isWhole ? s.capacity : Math.min(per, s.capacity - strip.i * per);
  const n = isWhole ? s.n : clamp(s.n - strip.i * per, 0, per);
  const from = s.up ? places - n : n;
  if (from > 0.01 && from < places - 0.01) {
    const colour = strip.items.at(-1)?.colour ?? 0;
    drawLine(pen, s, strip, breadth, from * one, Math.min(1, n) * (1 - colour));
  }
  for (let k = 1; k < places; k++)
    drawLine(pen, s, strip, breadth, k * one, clamp(s.up ? from - k : k - from));
}

/** After a gap nobody knows the number. */
function drawNumbers(list, pen, s) {
  const { one, breadth, per } = list.geometry;
  const known = followMembers(list, s.t, (kids) => {
    const items = kids.filter(isInOrder);
    const gap = items.findIndex((k) => k.text === ELLIPSIS);
    return gap < 0 ? Math.max(s.capacity, items.length) : gap;
  });
  const style = { size: 40, weight: 500, fill: 'muted' };
  for (let k = 0; k < Math.ceil(known); k++) {
    const strip = s.strips[Math.floor(k / per)];
    if (!strip) continue;
    const number = k + Number(s.index);
    const at = ((k % per) + 0.5) * one;
    const { x, y, long } = strip;
    pen.group({ alpha: clamp(known - k) }, () =>
      s.across
        ? pen.text(number, x + at, y + breadth + DEPTH_PX + 28, { ...style, align: 'center' })
        : pen.text(number, x - 18, y + (s.up ? long - at : at), { ...style, align: 'right' }),
    );
  }
}
