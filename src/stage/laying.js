// One thing laid on another, like two sheets held against the light, and taken off again.

import { called, site } from '../problems.js';
import { fastest } from './travel-time.js';

/** The least seconds in which a sheet goes onto another: its words are read against those below. */
const LAY_S = 1.1;

export const laying = {
  layOn(x, under) {
    if (!mayLie(this, x, under)) return x;
    x.laidAt = site();
    const { parent } = x.home;
    x.cameFrom = { parent, next: parent?.kids.slice(parent.kids.indexOf(x) + 1) ?? [] };
    this.beat();
    slowly(this, x, (t) => {
      this.takeOver(x, t);
      x.side = 'on';
      x.held = false;
      under.extras.key(t, 0, [...under.extras.target(), x]);
      under.ever.add(x);
      under.touched.push(t);
      this.settle(x, under, t, t, true, {});
      x.home.on = true;
    });
    return x;
  },

  liftOff(x) {
    if (!x.home?.on || !this.onStage(x)) {
      this.problem(
        `${called(x, this)} lies on nothing here`,
        'lay it on something first: b.layOn(a)',
      );
      return x;
    }
    const { parent, next } = x.cameFrom;
    if (!parent || !this.onStage(parent)) {
      this.problem(
        `the place from which ${called(x, this)} came is not in the picture any more`,
        'show the two beside each other: show(row(a, b))',
      );
      return x;
    }
    this.beat();
    slowly(this, x, () => {
      const kids = [...parent.kids];
      const before = next.find((kid) => kids.includes(kid));
      kids.splice(before ? kids.indexOf(before) : kids.length, 0, x);
      parent.setKids(kids);
    });
    return x;
  },
};

/** Runs fn(t) with a pace that leaves time to look, and has what comes next wait for the end. */
function slowly(film, x, fn) {
  const t = Math.max(film.t, x.readyAt);
  const before = film.moveSeconds;
  const speedAt = (from, d) => fastest(film, from, d);
  const d = film.still ? before : film.way('lay', x, LAY_S, speedAt, t);
  film.moveSeconds = Math.max(before, d);
  if (film.cue) film.cue.went = true;
  fn(t);
  if (x.home.d) x.home.d = film.moveSeconds;
  film.moveSeconds = before;
  if (film.still) return;
  film.t = Math.max(film.t, t + d);
  film.occupy(film.t, x.title);
  film.arrived();
}

function mayLie(film, x, under) {
  const it = called(x, film);
  if (!under?.def || under.isNothing) {
    film.problem(`${it} is laid on nothing`, 'name the thing below: b.layOn(a)');
    return false;
  }
  const isPiece = (node) => node.whole !== node || node.def.overlay || node.def.attach;
  if (isPiece(x) || isPiece(under) || x === under || under.within(x)) {
    const [what, whole] = isPiece(x) ? [it, x.whole] : [called(under, film), under.whole];
    film.problem(
      x === under ? `${it} is laid on itself` : `${what} cannot lie on another thing or carry one`,
      whole === x || whole === under
        ? 'lay one part on another: b.layOn(a)'
        : `lay the whole ${whole.def.name} on the other`,
    );
    return false;
  }
  const missing = [x, under].find((node) => !film.onStage(node));
  if (missing) {
    film.problem(`${called(missing, film)} is not in the picture`, 'show both first');
    return false;
  }
  if (x.home.on && x.home.parent === under) return false;
  return true;
}
