// The part item, and what an author can hand to a list.

import { mix, Node, part, Swap } from '../../part/index.js';
import { CARRIED, CARRIED_PROPS, glideAt } from '../shared/order.js';
import { drawBand, drawDots, drawItemWords, wordsShown } from '../shared/row-pieces.js';
import { arrivedText } from '../shared/text-stretch.js';
import { colourShare, tint } from '../shared/tint.js';

/** The height of an item, and its breadth in a list that goes across. */
export const ROW_PX = 72;
export const SLOT_PX = 104;
export const DEPTH_PX = 8;
export const INDENT_PX = 32;
export const ELLIPSIS = '...';

export const item = part('item', {
  args: ['text'],
  main: 'text',
  ring: [-10, -8],
  leaves: 0.3,
  card: true,
  hidden: ['mid', ...CARRIED],
  props: { text: 'text', mid: ['number', 0], size: ['fixed', 's'], ...CARRIED_PROPS },
  size(pen, s) {
    return {
      w: pen.measure(wordsShown(s.text), { size: s.px }) + 2 * INDENT_PX,
      h: (s.px / 40) * ROW_PX,
    };
  },
  letters(pen, s) {
    const text = wordsBesideDots(arrivedText(s.text));
    const style = { size: s.px, weight: 600 };
    if (!text) return null;
    const x = mix(INDENT_PX + pen.measure(text, style) / 2, s.w / 2, s.mid);
    return { text, style, fill: 'ink', x };
  },
  draw(pen, s) {
    const glide = glideAt(s);
    const isPale = this.frame?.t === s.t ? this.frame.off : 0;
    pen.group({ x: glide * s.w * s.mid, y: glide * s.h * (1 - s.mid) }, () => {
      drawBand(pen, s, this.frame, s.mid);
      const dots = dotsShare(s.text);
      if (dots) drawDots(pen, s.w / 2, s.h / 2, s.mid, dots);
      const words = wordsBesideDots(s.text);
      const centred = s.w / 2 - pen.measure(words, { size: s.px, weight: 600 }) / 2;
      const fill = tint(s.as, (hue) => (hue && s.mid ? ['ink', `${hue}.on`, s.mid] : 'ink'));
      const x = mix(INDENT_PX, centred, s.mid);
      pen.group({ alpha: 1 - 0.6 * isPale }, () =>
        drawItemWords(pen, words, x, s.h / 2, { size: s.px, fill }, colourShare(s.as)),
      );
    });
  },
  reads() {
    return this.text === ELLIPSIS || !this.text ? 0 : this.text.split(/\s+/).length;
  },
});

/** How much of the text, which may be on its way to another one, is three dots. */
function dotsShare(text) {
  if (text instanceof Swap) return mix(dotsShare(text.from), dotsShare(text.to), text.p);
  return text === ELLIPSIS ? 1 : 0;
}

function wordsBesideDots(text) {
  if (text instanceof Swap)
    return new Swap(wordsBesideDots(text.from), wordsBesideDots(text.to), text.p);
  return text === ELLIPSIS ? '' : wordsShown(text);
}

/** An item that says what these words of a table say, and comes out of them. */
export function fromWords(words, join = ' → ') {
  const it = item(words.map((w) => w.text).join(join));
  it.words = words;
  return it;
}

/** A place where something belongs: it is empty, and can be marked, coloured and filled. */
export function emptyPlace() {
  const it = item('');
  it.hole = true;
  return it;
}

/** What an author hands to a list: words, pieces of a table, items of another list, any part. */
export function toItems(list, x) {
  const given = x?.nodes ?? (Array.isArray(x) ? x : [x]);
  const kids = given.flatMap(itemsFrom);
  for (const kid of kids) if (kid.def === item.def) fitItem(list, kid);
  return kids;
}

function itemsFrom(v) {
  if (v === null) return [emptyPlace()];
  if (v === undefined || v.isNothing) return [];
  if (!(v instanceof Node)) return [item(v)];
  if (v.def.name === 'word') return v.head ? [] : [fromWords([v])];
  if (v.def.name === 'row') return v.head || v.gap ? [] : [fromWords([...v.kids])];
  return [v];
}

/** Gives an item the size of the list and the place of its words there. */
export function fitItem(list, kid) {
  const mid = list.tracks.across.target() ? 1 : 0;
  if (kid.homes.length) {
    kid.change('mid', mid);
    return;
  }
  kid.tracks.mid.first = mid;
  kid.tracks.size.first = list.tracks.size.target();
}
