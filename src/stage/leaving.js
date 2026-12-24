// How a thing leaves the picture.

import { LAST } from '../time/index.js';
import { successor, tree } from './tree.js';

export const leaving = {
  remove(given) {
    const x = successor(given);
    if (!this.onStage(x)) {
      this.problem(`${x.title} is not in the picture`, 'take this remove out, or show it first');
      return x;
    }
    for (const n of x.nodes ?? [x]) {
      if (isPaintedByWhole(n)) tellItStays(this, n);
      else this.leave(n);
    }
    return x;
  },

  leave(x) {
    const parent = x.home?.parent;
    const isHeld = parent?.extras.target().includes(x);
    if (parent && !isHeld && parent.kids.includes(x) && !x.def.overlay && !x.owner) {
      parent.unkid(x);
    } else {
      const t = Math.max(this.t - this.early(this.cue, tree([x])), x.readyAt);
      if (isHeld) {
        const others = parent.extras.target().filter((e) => e !== x);
        parent.extras.key(t, 0, others);
        parent.touched.push(t);
      }
      this.fade(x, t);
      if (!isHeld && this.root === x) this.root = null;
    }
    this.untie(this.t);
  },

  /** It becomes something else from t on. A word of a text leaves its place there empty. */
  goInto(x, t) {
    const whole = x.home?.parent;
    this.t = t;
    const isHeldBeside = whole?.extras.target().includes(x);
    if (!whole?.def.loses || isHeldBeside) {
      this.leave(x);
    } else {
      whole.def.loses.call(whole, x, t);
      x.seen.key(t, 0, 0);
    }
    x.seen.keys.at(-1).d = 0;
  },

  fade(x, t) {
    const { leaves = LAST.leave } = x.def;
    const usual = typeof leaves === 'function' ? leaves.call(x) : leaves;
    const d = this.still ? 0 : usual;
    x.seen.keys = x.seen.keys.filter((k) => k.t <= t); // what was still to come never does
    const isGone = x.left && x.seen.target(t) === 0;
    x.left = { t, key: isGone ? x.left.key : x.seen.keys.length, cue: this.cue };
    x.seen.key(t, d, 0);
    x.gone = t + d;
    this.note(x, t, d, 'leave');
    this.sound('leave', t);
  },

  /**
   * A link that came only to carry something goes, and nobody
   * waits for that. What is sent on it soon after keeps it.
   */
  dismiss(x, t) {
    x.dismissed = { t, keys: x.seen.keys.length };
    x.seen.key(t, this.still ? 0 : LAST.leave, 0);
    x.gone = t + LAST.leave;
    this.events.push({ t, d: LAST.leave, node: x, kind: 'leave', passing: true });
  },
};

/** Words of a text, a piece of code, a place in a drawing: nothing of it is a picture of its own. */
const isPaintedByWhole = ({ def }) => !!(def.pointsOnly || def.drawnByWhole);

function tellItStays(film, piece) {
  const { whole, def } = piece;
  const paler = def.pointsOnly ? '' : ', or let the piece go pale: .out()'; // words have no look of their own
  film.problem(
    `${piece.title} is drawn by ${whole.title} and cannot leave it alone`,
    `change what the whole ${whole.def.name} says or shows with .to()${paler}`,
  );
}
