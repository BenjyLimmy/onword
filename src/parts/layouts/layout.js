// What every layout has: a frame, a title, folding, and the verbs that change what stands in it.

import { hugged } from '../../layout/index.js';
import { clamp, flat, Node, part, problem } from '../../part/index.js';
import { quote } from '../../problems.js';
import { framePad, isFolded, titleBox } from '../shared/frame-titles.js';
import { roundAll } from '../shared/rings.js';
import { drawFrame, framedSize, placeFolded } from './frame-drawing.js';
import { layoutVerbs, VERB_OPTIONS } from './layout-verbs.js';

/** What these options of a layout can be; the first is what they are when nothing is said. */
const CHOICES = {
  gap: ['normal', 'near', 'none'],
  align: ['center', 'start', 'end'],
  lined: [undefined, true, false],
};

/** Makes the part for a layout from `size(s)`, the room its content needs, and `place(s, w, h)`, the boxes of its kids in that room. */
export const layout = (name, { props, size, place, ...def }) =>
  part(name, {
    args: ['...parts'],
    layout: true,
    ownLabel: true,
    look: 'rimmed',
    ownGhost: true,
    props: { size: ['fixed', 'auto'], folded: ['number', 0], ...props },
    make({ parts, size, label }) {
      if (size !== undefined && !label)
        problem(
          `${name}() has no size without a label: it is that of its title`,
          'give size to the parts in it',
        );
      checkChoices(this, name);
      this.setKids(flat(parts).filter((x) => isPart(x, name)));
    },
    get: {
      ring() {
        return roundAll(this);
      },
    },
    size(pen, s) {
      return framedSize(this, pen, s, size.call(this, s));
    },
    arrange(_pen, s) {
      if (isFolded(s)) return placeFolded(s);
      const pad = framePad(this);
      const boxes = place.call(this, s, s.w - 2 * pad.side, s.h - pad.top - pad.bottom);
      return boxes.map((box) => ({ ...box, x: box.x + pad.side, y: box.y + pad.top }));
    },
    title(pen) {
      const { w, h } = this.s;
      const [x, y] = hugged(this, w, h);
      return titleBox(pen, this, { x, y });
    },
    /** It keeps room for what comes, and is drawn round what is there. */
    body(_pen, s) {
      return hugged(this, s.w, s.h);
    },
    /** Out of the way before the label comes by. */
    inside: (s) => 1 - clamp(s.folded * 2.5),
    draw(pen, s) {
      drawFrame(this, pen, s);
    },
    options: VERB_OPTIONS,
    verbs: layoutVerbs,
    ...def,
  });

function checkChoices(node, name) {
  for (const [option, names] of Object.entries(CHOICES)) {
    const track = node.tracks[option];
    if (!track || names.includes(track.first)) continue;
    const known = names.filter((v) => v !== undefined).map(quote);
    problem(
      `${name}() has no ${option} ${quote(track.first)}`,
      `write ${option}: ${known.join(', ')}`,
    );
    [track.first] = names;
  }
}

function isPart(x, name) {
  if (x?.isNothing) return false;
  if (x instanceof Node) return true;
  problem(
    `${quote(x)} in ${name}() is not a part`,
    typeof x === 'string' ? `write text(${quote(x)})` : 'give parts',
  );
  return false;
}
