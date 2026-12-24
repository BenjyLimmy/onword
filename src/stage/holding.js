// What stands beside its owner and keeps to it: held things and braces.

import { natural } from '../layout/index.js';
import { part, rig } from '../part/index.js';
import { clock } from '../time/index.js';

/** Stands for a part that is in two places at once. */
const copyOf = part('copy', {
  size() {
    const { w, h } = natural(this.src, clock.t);
    return { w, h };
  },
  draw(_pen, s) {
    const { pad } = this.src.naturalSize;
    rig.film.drawAs(this.src, {
      x: pad.left,
      y: pad.top,
      w: s.w - pad.left - pad.right,
      h: s.h - pad.top - pad.bottom,
      k: 1,
    });
  },
  // the author never made a copy
  get: {
    title() {
      return this.src.title;
    },
    text() {
      return this.src.text;
    },
  },
});

export const holding = {
  /**
   * Puts a part beside its owner. It keeps to the owner until it is dropped, or held by another one:
   * it is one thing, and goes there. `copy` leaves it where it is, and one like it is held.
   */
  attach(given, owner, options) {
    const isOn = this.onStage(owner);
    const isBrace = !!given.def.attach;
    const isShown = this.onStage(given);
    // the pieces it is over may come one by one, but one of them is there
    if (isBrace && isOn && !given.spanned.some((n) => this.onStage(n)))
      return this.shownWithout(given.spanned[0], given);
    const isCopy = isShown && !isBrace && !!options.copy; // there is one brace, wherever it goes
    if (isOn && isShown && !isCopy && owner.extras.target().includes(given)) return given;
    const x = isCopy ? this.copyOf(given) : given;
    if (x === given) tellTwoOwners(this, given, owner);
    const wasVisible = isOn && this.takeOver(x, this.t);
    const t = isOn
      ? Math.max(
          this.t - (isBrace || options.from ? 0 : this.early(this.cue, [])),
          readyToHold(owner),
          ...(wasVisible ? [] : (x.spanned ?? []).map((n) => n.readyAt)),
        )
      : Math.max(this.t, owner.gone, 0);
    x.side = options.side ?? 'bottom';
    x.held = !!options.held;
    owner.extras.key(t, 0, [...owner.extras.target(), x]);
    owner.ever.add(x);
    owner.touched.push(t);
    if (isOn) {
      this.settle(x, owner, t, t, wasVisible, options);
      if (!wasVisible && !options.from) this.planEntrance(x, t, t, true);
    }
    return x;
  },

  copyOf(x) {
    const copy = copyOf();
    copy.src = x;
    x.copies = (x.copies ?? []).concat(copy);
    return copy;
  },
};

/** Two owners in one function: the first would never be seen with it. */
function tellTwoOwners(film, x, owner) {
  if (x.def.attach || !film.onStage(x)) return;
  const before = x.home.parent;
  const isHeldNow = before?.extras.target().includes(x) && x.homes.at(-1).t >= film.t;
  if (!isHeldNow || before === owner) return;
  film.problem(
    `${x.title} is held by ${before.title} and by ${owner.title} at the same time, and it is one thing`,
    'one for each: hold it here with { copy: true }',
  );
}

/** When it has arrived, and has folded if it was folding. */
const readyToHold = (owner) => Math.max(owner.readyAt, owner.tracks.folded?.end ?? 0);
