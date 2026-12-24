// How much of a thing is there.

import { holderAt } from '../part/index.js';
import { clamp, clock, mix, smooth } from '../time/index.js';
import { holdersAt, homeNow } from './homes.js';
import { comingIn, veil } from './showing.js';

export function presences(view) {
  /**
   * How much there is of what a thing stands in, for one that came there in full view: that the
   * frame round it is only coming itself takes nothing from it. `since`: when it set out for that
   * place.
   */
  function ground(node, since) {
    const home = node.homes[homeNow(node)];
    const up = home?.parent;
    return (
      (comingIn(node, since) ? 1 : node.seen.at(clock.t)) *
      (up ? ground(up, since) * inside(up, node) : 1)
    );
  }

  const footing = (kid, home) =>
    (home.ferry ? ground(home.parent, home.t) : presence(home.parent)) * inside(home.parent, kid);

  function presence(node) {
    if (node.nodes) return Math.min(...node.nodes.map(presence));
    const seen = node.seen.at(clock.t);
    if (seen <= 0 || !node.homes.length || node.homes[0].t > clock.t) return 0;
    if (node.def.overlay) return seen * Math.min(...node.ends.map(footOf));
    const i = homeNow(node);
    const home = node.homes[i];
    const there = home.parent ? footing(node, home) : 1;
    if (i === 0 || clock.t >= home.t + home.d) return seen * veil(node) * there;
    return seen * veil(node) * mix(1, there, smooth(clamp((clock.t - home.t) / home.d)));
  }

  /** What there is of an end of a line, or of the folded frame that stands for it. */
  const footOf = (end) => (view.place(end).k ? clamp(presence(end) + behind(end)[0]) : 0);

  /** A folded layout hides what is in it, not what it holds at its side. */
  const inside = (node, kid) =>
    !node.def.inside || (node.def.layout && kid.side && !node.members.target(clock.t).includes(kid))
      ? 1
      : node.def.inside.call(node, node.read());

  /**
   * For a line to something in a folded frame: how much of the frame stands for it now, and which
   * one.
   */
  function behind(e) {
    let outermost = [0];
    for (let up = holderAt(e); up; up = holderAt(up)) {
      if (!up.def.inside || !up.def.layout) continue;
      const folded = 1 - up.def.inside(up.read());
      if (folded > 0.001) outermost = [folded * presence(up), up, folded];
    }
    return outermost;
  }

  /** 0 while a node rests, 1 for most of a move: lines to it run from middle to middle then. */
  function unrest(node) {
    let most = 0;
    const move = (t, d) => {
      if (d && clock.t > t && clock.t < t + d) {
        const p = (clock.t - t) / d;
        most = Math.max(most, clamp(Math.min(p, 1 - p) * 5));
      }
    };
    for (let n = node; n; ) {
      const home = n.homes[homeNow(n)];
      if (!home) break;
      move(home.t, home.d);
      const key = home.slot.keys[home.slot.indexBegun(clock.t)];
      if (key) move(key.t, key.d);
      n = home.parent;
    }
    return smooth(most);
  }

  return { presence, footing, inside, behind, unrest };
}

/**
 * Marks what goes in full view into something that is only coming, and until when all that is on
 * the way has to be drawn for it.
 */
export function findFerries(film) {
  for (const node of film.nodes)
    for (const home of node.homes.slice(1)) {
      if (!home.d) continue;
      const holders = holdersAt(home.parent, home.t);
      holders.forEach((up, i) => {
        const key = comingIn(up, home.t, home.t);
        if (!key) return;
        home.ferry = true;
        for (const node of holders.slice(0, i + 1))
          node.ferry = Math.max(node.ferry ?? 0, key.t + key.d);
      });
    }
}
