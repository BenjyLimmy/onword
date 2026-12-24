// Draws a picture that is too large tighter, before it is refused.
import { PX } from '../part/index.js';
import { clamp } from '../time/index.js';

/** Sizes from small to large; no words are made smaller than the first. */
const SIZES = Object.keys(PX);

/**
 * Letters of one width are drawn smaller than the others at the same size: the least of them is a
 * step larger.
 */
const MONO = new Set(['code', 'terminal']);
const smallestIndex = (node) => (MONO.has(node.def.name) ? 1 : 0);
const canShrink = (node) => SIZES.indexOf(node.tracks.size?.target()) > smallestIndex(node);

/** A step that wins less than this share of the frame is not worth its harm. */
const WORTH = 0.004;

function standing(film, picture) {
  film.standing ??= new Map();
  const known = film.standing;
  if (!known.has(picture)) {
    const i = film.pictures.indexOf(picture);
    const t1 = film.pictures[i + 1]?.t ?? Infinity;
    const all = new Set();
    const times = [picture.t, ...film.steps.filter((t) => t > picture.t && t < t1)];
    const walk = (node, t) => {
      if (!node) return;
      all.add(node);
      if (node.def.layout) for (const k of node.members.target(t)) walk(k, t);
    };
    const roots = [{ t: picture.t, root: picture.root }, ...(picture.roots ?? [])];
    for (const t of times) walk(roots.findLast((r) => r.t <= t)?.root, t);
    known.set(picture, all);
  }
  return known.get(picture);
}

/**
 * The things of this picture for which `kind` gives a word, and all of that kind in every picture
 * that shows one of them: seen together they look alike.
 */
function alike(film, picture, kind) {
  const out = new Set();
  const open = [picture];
  const seen = new Set(open);
  while (open.length) {
    const next = open.pop();
    const here = [...standing(film, next)].filter(kind);
    const kinds = next === picture ? null : new Set(here.filter((n) => out.has(n)).map(kind));
    for (const n of here) if (!out.has(n) && (!kinds || kinds.has(kind(n)))) out.add(n);
    for (const other of film.pictures)
      if (other.root && !seen.has(other) && [...standing(film, other)].some((n) => out.has(n))) {
        seen.add(other);
        open.push(other);
      }
  }
  return [...out];
}

/** Gives the way back. */
function setOption(film, nodes, name, to) {
  const was = nodes.map((node) => [node, node.tracks[name].first]);
  for (const [node, v] of was) {
    node.asked ??= new Map();
    if (!node.asked.has(name)) node.asked.set(name, v);
    node.tracks[name].first = to(node, v);
  }
  film.forms = (film.forms ?? 0) + 1;
  return () => {
    film.forms++;
    for (const [node, v] of was) node.tracks[name].first = v;
  };
}

const closer = {
  harm: 1,
  on(film, picture) {
    if (picture.close) return null;
    const frames = alike(
      film,
      picture,
      (node) => node.def.layout && !node.def.lanes && !node.close && 'frame',
    );
    picture.close = true;
    for (const n of frames) n.close = true;
    return () => {
      picture.close = false;
      for (const n of frames) n.close = false;
    };
  },
};

const beside = {
  harm: 2,
  on(film, p) {
    const boxes = alike(
      film,
      p,
      (node) =>
        node.def.name === 'box' &&
        !node.tracks.beside.target() &&
        node.tracks.size.target() !== 's' &&
        node.tracks.icon.values().some(Boolean) &&
        'box',
    );
    return boxes.length ? setOption(film, boxes, 'beside', () => true) : null;
  },
};

const columns = (list) => ({
  harm: 3,
  on(film) {
    const { columns: now, across, capacity, up } = list.tracks;
    if (now.target() || list.geometry?.per < Infinity || up.target()) return null;
    const counts = list.members.values().map((x) => x.length);
    const most = Math.max(capacity.target(), ...counts);
    if (!(most >= 4)) return null;
    return setOption(film, [list], 'columns', () => (across.target() ? Math.ceil(most / 2) : 2));
  },
});

/** `name`: only for parts of this kind. */
const smallerWords = (name) => ({
  harm: 4,
  name,
  on(film, p) {
    const all = alike(
      film,
      p,
      (node) =>
        (name === undefined || node.def.name === name) &&
        node.def.name !== 'item' &&
        canShrink(node) &&
        !node.tracks.size.keys.length &&
        node.def.name,
    );
    for (const layout of [...all])
      if (layout.def.name === 'list')
        all.push(...[...layout.ever].filter((kid) => kid.def.name === 'item'));
    return all.length
      ? setOption(
          film,
          all,
          'size',
          (_, v) => SIZES[clamp(SIZES.indexOf(v) - 1, 0, SIZES.length - 1)],
        )
      : null;
  },
});

/**
 * Tries the steps for a picture that does not fit. `measure(cut)` lays it out and gives `{ k, over
 * }`: its scale, or none and how many times it is too large.
 */
export function squeeze(film, p, measure) {
  const steps = stepsFor(film, p);
  const taken = [];
  const first = measure(false);
  let found = first;
  const attempt = (step) => {
    const undo = step.on(film, p);
    if (!undo) return false;
    const next = measure(false);
    if (next.k || next.over < found.over - WORTH) {
      found = next;
      taken.push({ step, undo });
    } else undo();
    return !!next.k;
  };
  const cut = !first.k && !steps.some(attempt);
  if (cut) found = measure(true);
  if (!found.k) return { ...measure(cut), changed: taken.length > 0 };
  giveBack(film, p, taken, () => measure(cut).k, cut);
  return { ...measure(cut), changed: first !== found && taken.some((x) => !x.back) };
}

/** From what harms reading least to what harms it most. */
function stepsFor(film, p) {
  const here = [...standing(film, p)];
  const lists = here.filter((node) => node.def.name === 'list');
  const kinds = [...new Set(here.filter(canShrink).map((node) => node.def.name))];
  const oneSize = kinds.length > 1 ? [smallerWords()] : kinds.map(smallerWords);
  return [closer, beside, ...lists.map(columns), ...SIZES.slice(1).flatMap(() => oneSize)];
}

/**
 * Gives back what is not needed, what harms most first; sizes are undone in the order in which they
 * were made.
 */
function giveBack(film, p, taken, fits, cut) {
  for (const one of taken.toReversed()) {
    if (one === taken.at(-1) && !cut) continue;
    const after = taken.slice(taken.indexOf(one) + 1);
    if (one.step.harm === 4 && after.some((x) => x.step.harm === 4 && !x.back)) continue;
    one.undo();
    if (fits()) one.back = true;
    else one.undo = one.step.on(film, p) ?? one.undo;
  }
}
