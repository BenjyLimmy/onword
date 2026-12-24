// A piece of a text that was pointed at.

import { clamp, LAST, part, rig, Swap, smooth } from '../../part/index.js';
import { rewording } from './rewording.js';

/**
 * A stretch of a text the author pointed at. It has been there all along, so it does not enter;
 * its part draws it and says where it is, with two functions in its definition:
 * `placeOfStretch(stretch, s)`, and `drawLit(pen, stretch, s)`, which writes it once more at full strength
 * while its part is quiet under a focus. `lettersOf(stretch, s)` are its letters, for a stretch
 * that goes elsewhere, and `loses(stretch, t)` leaves its place empty; `reword(stretch, words, how)`
 * writes others there.
 */
export const stretch = part('stretch', {
  drawnByWhole: true,
  args: ['text'],
  main: 'text',
  enters: 0,
  leaves: 0,
  props: { text: 'fixed', from: 'fixed', to: 'fixed' },
  rect(_pen, _s, up) {
    const { parent } = this.home;
    return parent.def.placeOfStretch.call(parent, this, up);
  },
  verbs: rewording,
  options: { to: ['d'] },
  letters(_pen, _s, up) {
    const { parent } = this.home;
    return parent.def.lettersOf?.call(parent, this, up);
  },
  draw(pen, s, up) {
    const { parent } = this.home;
    const share = focusShare(this, s.t);
    if (share) pen.group({ alpha: share }, () => parent.def.drawLit?.call(parent, pen, this, up));
  },
});

function focusShare(node, t) {
  const shares = rig.film.focuses
    .filter((focus) => focus.things.includes(node))
    .map(
      ({ from, until }) =>
        smooth(clamp((t - from) / LAST.state)) * (1 - smooth(clamp((t - until) / LAST.state))),
    );
  return Math.max(0, ...shares);
}

/** The text a change arrives at, or the text itself. */
export const arrivedText = (v) => (v instanceof Swap ? v.to : v);
