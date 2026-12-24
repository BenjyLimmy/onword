// Where the icon, the name and the second line of a box stand.

import { depth } from '../../draw/index.js';
import { amount, clamp, mix, rig, smallness, smooth } from '../../part/index.js';
import {
  BESIDE_GAP_PX,
  boxSize,
  countLines,
  ICON_BESIDE_PX,
  NAME_STYLE,
  SMALL_BOX,
  SUB_STYLE,
} from '../shared/box-sizes.js';
import { wordWidths } from '../shared/word-widths.js';
import { LEADING } from './text-lines.js';

/** How far the two lines of a box move apart while one of them is marked: the ring goes between them. */
const APART_PX = 12;
/** Px of the letters in the small form, and of the second line by the name of its size. */
const SMALL_PX = 40;
const SUB_PX = { s: 40, m: 52 };

/** Where the icon and the words of a box stand at this frame, in its own px: `icon` its middle, `label` and `sub` where their block begins, or its middle. */
export function boxLayout(node, pen, s) {
  const look = boxSize(s);
  const small = s.size === 's' ? 1 : smallness(node, s.t);
  const label = lineOf(pen, s.label, {
    px: mix(s.px, SMALL_PX, small),
    asWritten: s.px,
    high: mix(look.line, SMALL_BOX.line, small),
    style: NAME_STYLE,
  });
  const sub = lineOf(pen, s.sub, {
    px: mix(SUB_PX[look.sub], SMALL_PX, small),
    asWritten: look.sub,
    high: mix(look.under, SMALL_BOX.under, small),
    style: SUB_STYLE,
  });
  const icon = amount(s.icon);
  const iconPx = mix(iconSize(s, look), SMALL_BOX.icon, small);
  const gap = mix(s.beside ? look.gap + BESIDE_GAP_PX : SMALL_BOX.gap, SMALL_BOX.gap, small);
  const [labelWide, labelTurned] = wordWidths(pen, node, 'label', label.style);
  const [subWide, subTurned] = wordWidths(pen, node, 'sub', sub.style);
  const roomForWords = Math.max(20, s.w - 2 * SMALL_BOX.pad - icon * (iconPx + gap));
  const widest = (a, b) => Math.min(Math.max(a, b), roomForWords);
  const words = widest(labelWide, subWide);

  // on the way the name first steps aside, then the icon comes down beside it: they never cross
  const level = s.beside ? 1 : small;
  const isLeft = icon > 0 && level === 1;
  const stepAside = smooth(clamp(level * 1.7));
  const comeDown = smooth(clamp((level - 0.4) / 0.6));
  const iconHigh = icon * (iconPx + label.share * look.gap) * (1 - comeDown);
  const iconWide = icon * (iconPx + (words ? gap : 0));
  const mid = { x: s.w / 2, y: (s.h - depth(s.h)) / 2 };
  const marked = label.share && sub.share ? APART_PX * (rig.film.markedNow?.(node) ?? 0) : 0;
  const slack =
    icon && s.size !== 's' && !s.beside ? (spareHeight(node, pen, s) / 2) * (1 - small) : 0;
  const top = mid.y - (iconHigh + label.high + sub.high + marked) / 2 - slack;
  const left = mid.x - (iconWide + words) / 2;
  const wordsX = (wide, all) => {
    const from = mid.x - (iconWide + all) / 2 + iconWide;
    return isLeft ? from : mix(mid.x, from + (icon ? wide : all) / 2, stepAside);
  };
  return {
    small,
    iconPx,
    icon: {
      x: mix(mid.x, left + iconPx / 2, stepAside),
      y: mix(top + iconPx / 2, mid.y, comeDown),
    },
    label: {
      x: wordsX(labelTurned, widest(labelTurned, subWide)),
      y: top + iconHigh + label.inset,
      isLeft,
      style: label.style,
    },
    sub: {
      x: wordsX(subTurned, widest(labelWide, subTurned)),
      y: top + iconHigh + label.high + marked + sub.inset,
      isLeft,
      style: sub.style,
    },
  };
}

/** The name or the second line: how much of it is there, the height it takes, and the air over its letters. */
function lineOf(pen, words, { px, asWritten, high, style }) {
  const share = amount(words);
  const count = Math.max(1, countLines(pen, words, { size: asWritten }));
  return {
    share,
    high: share * count * high,
    inset: (count * high - count * px * LEADING) / 2,
    style: { size: px, ...style },
  };
}

function iconSize(s, look) {
  return s.beside ? (ICON_BESIDE_PX[s.size] ?? SMALL_BOX.icon) : look.icon;
}

/** By how much a card is higher than it needs to be because one beside it needs that height now, so that icon and name stay level with those of its neighbours. What only once stood there leaves no empty line. */
function spareHeight(node, pen, s) {
  const { film } = rig;
  const own = node.def.size.call(node, pen, s).h;
  const more = s.h - own;
  if (more < 1) return 0;
  const at = film.place(node);
  const needed = (other) => {
    const place = film.place(other);
    const isLevel = Math.abs(place.y - at.y) < 2 && Math.abs(place.h * place.k - at.h * at.k) < 2;
    if (!isLevel) return 0;
    const { h } = other.def.size.call(other, pen, other.read());
    return clamp((h - own) / more) * film.presence(other);
  };
  const neighbours = film.nodes.filter(
    (n) => n !== node && n.def === node.def && n.homes.length && film.presence(n) > 0,
  );
  return more * Math.max(0, ...neighbours.map(needed));
}
