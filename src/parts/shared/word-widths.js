// How wide the words of a prop get in a picture.

import { chainOf, isLive, LAST, mix, parentAt, rig, smooth } from '../../part/index.js';
import { clock } from '../../time/index.js';

/** The widest that the words of a box get in this picture while they are there, so that a change of one word moves neither the icon nor the words beside it; one that comes or goes makes room. */
export const widestWords = (pen, node, name, style) => wordWidths(pen, node, name, style)[0];

/** The same, and beside it the width by which words stand that become others: the old ones in their place until they are gone, the new ones in theirs. */
export function wordWidths(pen, node, name, style, t = clock.t) {
  const { from, until } = pictureAt(node, t);
  const { keys, first } = node.tracks[name];
  const old = keys.findLast((k) => k.t <= from && k.t < until);
  const comes = keys.filter((k) => k.t > from && k.t < until);
  const stretches = widthStretches(old ? old.to : first, comes, from, (v) =>
    widthOf(pen, v, style),
  );

  const comesFromPictureBefore =
    !clock.settled && from > 0 && t < from + LAST.move && node.homes[0].t < from - 0.001;
  if (comesFromPictureBefore) {
    const [was] = wordWidths(pen, node, name, style, from - 0.001);
    const { width } = stretches[0];
    const isOther = !!old?.d && old.t + old.d > from;
    const d = isOther ? old.t + old.d - from : LAST.move;
    if (((was && width) || isOther) && Math.abs(was - width) > 0.5)
      stretches.splice(0, 1, { t: 0, d: 0, width: was }, { t: from, d, width, isOther });
  }
  return widthsAt(stretches, t);
}

function widthOf(pen, words, style) {
  const now = isLive(words) ? words() : words;
  return now == null || now === '' ? 0 : pen.blockSize(String(now), style).w;
}

/** The picture in which this node stands at t. While it fades with the old picture, it stands as it stood there. */
function pictureAt(node, t) {
  const root = chainOf(node, (up) => parentAt(up, t)).at(-1);
  const { pictures } = rig.film;
  const shows = (picture) => picture.root === root || picture.roots?.some((r) => r.root === root);
  const isShown = pictures.some(shows);
  let i = pictures.length - 1;
  while (i > 0 && (pictures[i].t > t || (isShown && !shows(pictures[i])))) i--;
  return { from: pictures[i]?.t ?? 0, until: pictures[i + 1]?.t ?? Infinity };
}

/** '?' stands for a name that is not known yet: it is in the middle until the name comes. */
const isPlaceholder = (v) => typeof v === 'string' && /^[^\p{L}\p{N}]{1,3}$/u.test(v);

/** One { t, d, width, isOther } for each stretch in which there are words; `isOther`: they take the place of words that go. */
function widthStretches(first, keys, from, measure) {
  const stretches = [{ t: from, d: 0, width: measure(first) }];
  let words = first;
  for (const { t, d, to } of keys) {
    const width = measure(to);
    const last = stretches.at(-1);
    const isSameKind = isPlaceholder(words) === isPlaceholder(to);
    words = to;
    if (last.width && width && isSameKind) last.width = Math.max(last.width, width);
    else stretches.push({ t, d, width, isOther: true });
  }
  return stretches;
}

function widthsAt([first, ...later], t) {
  let wide = first.width;
  let turned = wide;
  for (const { t: at, d, width, isOther } of later) {
    if (t < at) continue;
    const share = d && t < at + d ? (t - at) / d : 1;
    const between = mix(wide, width, smooth(share));
    turned = between;
    if (isOther && wide && width) turned = share < 0.5 ? wide : width;
    wide = between;
  }
  return [wide, turned];
}
