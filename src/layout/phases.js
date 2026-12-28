// The stretches of a picture in which nothing changes its place, and who stands where in them.
import { current, inPicture } from './current.js';

/** When something leaves a layout of this picture: from then on its place can go to others. */
export function leavingTimes(list) {
  const out = new Set();
  const layouts = new Set(
    list.flatMap((phase) => phase.times.flatMap((t) => [...layoutsIn(phase.root, t)])),
  );
  for (const layout of layouts)
    for (const key of layout.members.keys)
      if (
        inPicture(key.t) &&
        !current.cuts?.includes(key.t) &&
        layout.members.target(key.t - 1e-6).some((x) => !key.to.includes(x))
      )
        out.add(key.t);
  return [...out].slice(0, 12);
}

export function layoutsIn(root, t, out = new Set()) {
  if (root?.def.layout) {
    out.add(root);
    for (const k of root.members.target(t)) layoutsIn(k, t, out);
  }
  return out;
}

/** Whether a part that is `wide` stands in the picture at any time of it. */
export const holdsWide = (list) =>
  list.some(({ root, times }) =>
    times.some((t) =>
      [root, ...[...layoutsIn(root, t)].flatMap(({ members }) => members.target(t))].some(
        (node) => node?.def.wide,
      ),
    ),
  );

export function phasesOf(film, picture) {
  const { t0, t1 } = current;
  const roots = [{ t: t0, root: picture.root }, ...(picture.roots ?? [])];
  const rootAt = (t) => roots.findLast((r) => r.t <= t).root;
  const inOrder = (times) => [...new Set(times)].sort((a, b) => a - b);
  const steps = inOrder([t0, ...film.steps.filter(inPicture)]);
  const layouts = new Set(steps.flatMap((t) => [...layoutsIn(rootAt(t), t)]));
  const told = [...layouts].flatMap(movesOfStory).filter(inPicture);
  const from = inOrder([
    t0,
    ...told,
    ...(current.cuts ?? []),
    ...current.rooms.map((room) => room.t),
  ]);
  return from.map((t, i) => {
    const end = from[i + 1] ?? t1;
    const times = [t, ...steps.filter((u) => u > t && u < end)];
    return {
      t,
      end,
      times,
      root: rootAt(times.at(-1)),
      first: rootAt(t),
      slots: new Map(),
      opens: current.rooms.some((room) => room.opens && t < room.t),
      k: t < current.opening?.until - 1e-6 ? current.opening.k : null,
    };
  });
}

/** The author changes these to see the things in a layout stand another way. */
const ORDERS = ['folded', 'gap', 'align', 'lined', 'columns'];

/** When a layout is folded or unfolded, or takes another order, or a list in it is cut in two. */
const movesOfStory = (layout) => [
  ...ORDERS.flatMap((name) => layout.tracks[name]?.keys ?? []).map((key) => key.t),
  ...[...layout.ever].flatMap((x) => x.cuts ?? []),
];

/**
 * Whether a layout is a titled frame at any time of the phase that is laid out: the room for a
 * frame that is drawn in later is there from the start.
 */
export const framedHere = (node) =>
  current?.phase ? current.phase.times.some((t) => node.framedAt(t)) : node.framed;

/**
 * The places in a layout during a phase, each with who stands there: one after the other when the
 * first has left.
 */
export function placesIn(node) {
  const { phase } = current;
  if (!phase.slots.has(node)) {
    let list = null;
    for (const t of phase.times) {
      const here = arrangedKids(node, t);
      if (!list) {
        list = here.map((x) => [x]);
        continue;
      }
      here.forEach((x, i) => {
        if (list.some((s) => s.includes(x))) return;
        const at = i ? list.findIndex((s) => s.includes(here[i - 1])) + 1 : 0;
        if (list[at] && !list[at].some((y) => here.includes(y))) list[at].push(x);
        else list.splice(at, 0, [x]);
      });
    }
    phase.slots.set(node, list);
  }
  return phase.slots.get(node);
}

/**
 * The kids a part arranges; the others say themselves where they are, and a scene is the whole
 * picture and takes no room from anyone.
 */
export const arrangedKids = (node, t) =>
  node.members.target(t).filter((kid) => !kid.def.rect && !kid.def.scene);
