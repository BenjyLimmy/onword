// A part at the moment that the clock stands at: its props, and the colours that follow from them.

import { between } from '../draw/index.js';
import { clock, Swap } from '../time/index.js';
import { rig } from './rig.js';
import { outTone, PX, share, toneOf } from './states.js';

/** States that go for all that a thing is made of; the others are a sign on its corner. */
const OF_ALL_PIECES = ['ghost', 'off'];

/** Fills `node.s` for this moment. */
export function readNow(node) {
  const { s } = node;
  readProps(node);
  s.t = clock.t === Infinity ? 0 : clock.t;
  s.px = PX[s.size] ?? PX.m;
  const parent = node.homeAt(clock.t)?.parent;
  readColours(node, parent);
  goOutWithOthers(node, parent);
  if (parent && isSpokenForBy(node, parent)) s.state ??= ofAllPieces(parent.read().state);
  // a drawing may have a state of its own that is called so
  if (!node.tracks.ghost) s.ghost = share(s.state, 'ghost');
  s.off = share(s.state, 'off');
  s.wentOut = s.out; // without its ghost, for what stands in it
  if (!node.def.ownGhost) s.out = Math.max(s.out, s.ghost);
  if (s.out > 0) {
    const hue = s.wentOut > 0 ? settledHue(s.hue) : null;
    const pale = hue ? `${hue}.ink` : 'muted';
    s.tone = between(s.tone, outTone(hue, node.def.look), s.out);
    s.ink = s.out < 1 ? [s.ink, pale, s.out] : pale;
  }
  return s;
}

/** A row without a frame has nothing of its own to be seen: what is said to it is said to all in it. */
const isBareLayout = ({ def, tracks: { label } }) =>
  def.layout && !label.first && !label.keys.some((key) => key.to);

/** Whether the state of what a thing stands in is its own too: not where that has a face or a frame to show it. */
function isSpokenForBy(node, parent) {
  if (node.held || node.def.attach) return false;
  return parent.def.layout ? isBareLayout(parent) : !parent.def.ownGhost;
}

function ofAllPieces(state) {
  if (!(state instanceof Swap)) return OF_ALL_PIECES.includes(state) ? state : undefined;
  const [from, to] = [state.from, state.to].map(ofAllPieces);
  return from || to ? new Swap(from, to, state.p) : undefined;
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
  const isColoured = parent && !parent.def.overlay && (!parent.def.layout || isBareLayout(parent));
  const inherited = () => (isColoured ? parent.read().hue : null);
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
  if (around && s.out < 1 && !node.nodes) s.out = Math.max(s.out, around.read().wentOut ?? 0);
  if (ends?.length && s.out < 1) s.out = Math.max(s.out, Math.min(...ends.map(endOut)));
}

const endOut = (end) =>
  end.nodes ? Math.min(...end.nodes.map((n) => n.read().wentOut)) : end.read().wentOut;
