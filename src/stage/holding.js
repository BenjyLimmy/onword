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
  /** Puts a part beside its owner. It keeps to the owner until it is dropped. */
  attach(given, owner, options) {
    const isOn = this.onStage(owner);
    const isBrace = !!given.def.attach;
    const isShown = this.onStage(given);
    // the pieces it is over may come one by one, but one of them is there
    if (isBrace && isOn && !given.spanned.some((n) => this.onStage(n)))
      return this.shownWithout(given.spanned[0], given);
    if (isBrace && isOn && isShown && owner.extras.target().includes(given)) return given;
    const isHeld = isShown && given.home.parent?.extras.target().includes(given);
    const x = isHeld && !isBrace ? this.copyOf(given) : given; // there is one brace, wherever it goes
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

/** When it has arrived, and has folded if it was folding. */
const readyToHold = (owner) => Math.max(owner.readyAt, owner.tracks.folded?.end ?? 0);
