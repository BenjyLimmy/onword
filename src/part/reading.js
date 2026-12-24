// A part at the moment that the clock stands at: its props, and the colours that follow from them.

import { between } from '../draw/index.js';
import { clock } from '../time/index.js';
import { rig } from './rig.js';
import { OUT, PX, share, toneOf } from './states.js';

/** Fills `node.s` for this moment. */
export function readNow(node) {
  const { s } = node;
  readProps(node);
  s.t = clock.t === Infinity ? 0 : clock.t;
  s.px = PX[s.size] ?? PX.m;
  const parent = node.homeAt(clock.t)?.parent;
  readColours(node, parent);
  goOutWithOthers(node, parent);
  if (s.out > 0) {
    s.tone = between(s.tone, OUT, s.out);
    s.ink = s.out < 1 ? [s.ink, 'muted', s.out] : 'muted';
  }
  s.ghost = share(s.state, 'ghost');
  s.off = share(s.state, 'off');
  return s;
}

function readProps(node) {
  const { s, def, tracks } = node;
  for (const name of node.names) {
    try {
      s[name] = tracks[name].read(def.blends[name]);
    } catch (error) {
      // a function of the author's
      s[name] = def.defaults[name];
      rig.film?.crash(error, node.site, `${name} of ${def.name}`);
    }
  }
}

function readColours(node, parent) {
  const { s } = node;
  const look = node.def.look ?? 'solid';
  const inherited = () =>
    parent && !parent.def.layout && !parent.def.overlay ? parent.read().hue : null;
  const { as } = s;
  s.hue = as ?? inherited();
  if (Array.isArray(as)) {
    const [from, to] = [as[0] ?? inherited(), as[1] ?? inherited()].map(settledHue);
    s.hue = as[2] < 0.5 ? from : to;
    s.tone = between(toneOf(from, look), toneOf(to, look), as[2]);
  } else if (Array.isArray(s.hue)) {
    const [from, to, p] = s.hue;
    s.tone = between(toneOf(from, look), toneOf(to, look), p);
  } else {
    s.tone = toneOf(s.hue ?? null, look);
  }
  s.ink = s.tone.ink;
}

const settledHue = (hue) => (Array.isArray(hue) ? hue[1] : hue);

/**
 * What stands in a thing that is out is out with it,
 * and so is a line between two things that are out.
 */
function goOutWithOthers(node, parent) {
  const { s, ends } = node;
  const around = parent ?? node.owner;
  if (around && s.out < 1 && !node.nodes) s.out = Math.max(s.out, around.read().out ?? 0);
  if (ends?.length && s.out < 1) s.out = Math.max(s.out, Math.min(...ends.map(endOut)));
}

const endOut = (end) =>
  end.nodes ? Math.min(...end.nodes.map((n) => n.read().out)) : end.read().out;
