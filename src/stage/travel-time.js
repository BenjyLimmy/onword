// How fast things go on the screen, read off the built film. What goes faster than an eye can
// follow gets more time in the next run of the body; what still does is told by src/check.

import { inspect } from '../draw/index.js';
import { TRAVEL } from '../time/index.js';

/** Moments looked at on a way. */
const STEPS = 16;

/** Seconds that a way needs. `px`: how long it would be at its highest speed all the time. */
export const seconds = (px) => px / TRAVEL.speed;

/**
 * The highest speed, in px a second, of anything on the stage between t and t + d.
 * `on`: only of these (messages, whatever they stand on). `value`: only of what follows this value.
 * With one of them, each piece of a custom drawing counts too.
 */
export function fastest(film, t, d, { on, value } = {}) {
  const things = on ?? (value ? followers(film, t, d) : travellers(film, t, d));
  const withPieces = !!value || !!on;
  const middlesAt = (step) =>
    film.at(
      t + 1e-4 + ((d - 2e-4) * step) / STEPS,
      () => new Map(things.flatMap((n) => middlesOf(film, n, withPieces))),
    );
  const speeds = new Map();
  let last = middlesAt(0);
  for (let step = 1; step <= STEPS; step++) {
    const now = middlesAt(step);
    for (const [key, [x, y]] of now) {
      if (!last.has(key)) continue;
      const [x0, y0] = last.get(key);
      if (!speeds.has(key)) speeds.set(key, []);
      speeds.get(key).push((Math.hypot(x - x0, y - y0) * STEPS) / d);
    }
    last = now;
  }
  return Math.max(0, ...[...speeds.values()].map(secondHighest));
}

/** The second highest: a word that jumps to its next place is no way. */
function secondHighest(speeds) {
  speeds.sort((a, b) => b - a);
  return speeds[Math.min(1, speeds.length - 1)];
}

/** What stands somewhere by itself, without what takes a time of its own to fly in. */
const travellers = (film, t, d) =>
  film.nodes.filter(({ def, homes, nodes }) => {
    if (!homes.length || nodes) return false;
    if (def.overlay || def.rect || def.carrier || def.attach) return false;
    return !homes.some((h) => h.d && Math.abs(h.t - t) < 0.01 && Math.abs(h.d - d) > 0.01);
  });

/** The parts that a value moves from t on. */
const followers = (film, t, d) =>
  film.nodes.filter(
    (n) =>
      n.homes.length &&
      !n.def.overlay &&
      n.changes?.some(([a, b]) => Math.abs(a - t) < 1e-6 && Math.abs(b - t - d) < 1e-6) &&
      n.names.some((name) => n.tracks[name].live),
  );

/**
 * `[key, [x, y]]` of the middle of a thing now, if it
 * is to be seen; and of each piece of a custom drawing.
 */
function middlesOf(film, node, withPieces) {
  if (node.homes[0].t > film.now() || film.presence(node) < 0.25) return [];
  if (node.def.layout && !node.framed) return [];
  const box = film.isDocked(node) ? film.onScreen(film.place(node)) : film.place(node);
  if (!box.k) return [];
  const own = [node, [box.x + (box.w * box.k) / 2, box.y + (box.h * box.k) / 2]];
  return withPieces && node.def.name === 'custom' ? [own, ...drawnIn(film, node, box)] : [own];
}

function drawnIn(film, node, box) {
  const pen = film.pen();
  pen.start();
  try {
    node.def.draw.call(node, pen, { ...node.read(), w: box.w, h: box.h });
  } catch {
    return []; // told when it is drawn
  }
  const seen = inspect(pen.finish()).filter((item) => item.alpha > 0.3);
  return [...Map.groupBy(seen, (item) => item.kind)].flatMap(([kind, items]) =>
    items.map(({ x0, x1, y0, y1 }, i) => [
      `${node.id} ${kind} ${items.length} ${i}`,
      [box.x + ((x0 + x1) / 2) * box.k, box.y + ((y0 + y1) / 2) * box.k],
    ]),
  );
}
