// What stands on the stage: who enters, leaves, travels, is held, marked or looked at, and when.

import { attention } from './attention.js';
import { coming } from './coming.js';
import { holding } from './holding.js';
import { laying } from './laying.js';
import { leaving } from './leaving.js';
import { membership } from './membership.js';
import { showing } from './show.js';

/** What left so shortly ago left in the same change. */
const ONE_CHANGE_S = 0.6;

/** The half of a film that is about the picture; src/film adds the narration and the clock. */
export class Stage {
  /** Whether a part is in the picture, as far as the film is written. */
  onStage(node) {
    if (node.seen.target() === 0) return false;
    if (node.def.overlay) return node.homes.length > 0 && node.ends.every((e) => this.onStage(e));
    if (node.nodes) return node.nodes.every((n) => this.onStage(n));
    const { home } = node;
    if (!home) return false;
    return home.parent ? this.onStage(home.parent) : this.root === node;
  }

  /** Taken off in this very change. */
  justRemoved(x, t) {
    if (!x.left || x.seen.target() !== 0) return false;
    return Math.abs(x.left.t - t) < ONE_CHANGE_S || (!!this.cue && x.left.cue === this.cue);
  }

  /** In the picture, or gone from it in this very change, only because what it stood in went. */
  standsOrJustLeft(node, t) {
    if (node.nodes || node.def.overlay || node.seen.target() === 0) return this.onStage(node);
    let top = node;
    for (let up = node; up; up = up.home?.parent) {
      if (!up.home || (up.seen.target() === 0 && !this.justRemoved(up, t))) return false;
      top = up;
    }
    return top === this.root;
  }

  /** Just delivered by a message, and still to be seen where it arrived. */
  justDelivered(node, t) {
    const carrier = node.home?.parent;
    return !!carrier?.def.carrier && carrier.left && carrier.left.t > t - 0.1;
  }
}

Object.assign(Stage.prototype, showing, coming, leaving, membership, holding, laying, attention);
