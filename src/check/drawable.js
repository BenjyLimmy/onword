// Whether everything can be drawn at every moment: what stops while a frame is drawn is missing in it, and
// what cannot be painted would stop `make` in the middle of its frames.
import { paint } from '../draw/index.js';
import { near, quote } from '../problems.js';

const LOOK_EVERY_S = 0.2;
const FPS = 60;
/** Nobody sees this canvas: it is as small as may be, and refuses what a large one refuses. */
const CANVAS = { width: 48, height: 27, frame: 1920 };

/** These seconds as the frames of the film that they are in, each once: many things change in the same one. */
function framesAt(film, times) {
  const last = film.duration * FPS;
  const frames = new Set(times.map((t) => Math.round(t * FPS)).filter((i) => i >= 0 && i < last));
  return [...frames].sort((a, b) => a - b).map((i) => i / FPS);
}

/**
 * The first frame of every change, where a length is still next to nothing, its middle and its last one: between two
 * values there may be what neither of them is.
 */
const insideChanges = ({ events }) =>
  events.flatMap(({ t, d }) => {
    const first = (Math.floor(t * FPS) + 1) / FPS;
    return d ? [first, t + d / 2, (Math.ceil((t + d) * FPS) - 1) / FPS] : [first];
  });

function momentsOf(film) {
  const steps = Array.from({ length: Math.ceil(film.duration / LOOK_EVERY_S) }, (_, i) => i);
  return framesAt(film, [...insideChanges(film), ...steps.map((i) => i * LOOK_EVERY_S)]);
}

/** Draws these seconds, or each change of the film: what stops meanwhile is told by the film itself. */
export function drawEach(film, times = insideChanges(film)) {
  if (film.broken) return;
  for (const t of framesAt(film, times)) film.frame(t);
}

/** Why it cannot be painted, and what to write instead. */
function reasonOf(film, error) {
  const { unknown, known } = error;
  if (!known) {
    return [error.message.split('\n')[0], 'look at what draw() gives to the pen at that moment'];
  }
  const hue = film.colours[unknown];
  const nearest = near(unknown, known).slice(0, 4).map(quote).join(', ');
  return [
    `the pen has no colour ${quote(unknown)}`,
    hue
      ? `${unknown} is ${hue} in this film: give the pen ${quote(hue)}`
      : `the nearest are ${nearest}`,
  ];
}

/**
 * @param {number[]} [times] the seconds to look at; without them, the whole film
 * @returns {boolean} whether one of them cannot be painted; each is told once, at its line
 */
export function drawingsFail(film, times) {
  if (film.broken || !film.nodes.some((node) => node.def.name === 'custom')) return false;
  const context = new OffscreenCanvas(CANVAS.width, CANVAS.height).getContext('2d');
  const scale = CANVAS.width / CANVAS.frame;
  const failed = new Set();
  for (const t of times ?? momentsOf(film)) {
    for (const { node, op } of film.drawn(t)) {
      if (node.def.name !== 'custom' || failed.has(node)) continue;
      try {
        paint(context, [op], { scale });
      } catch (error) {
        failed.add(node);
        const [why, fix] = reasonOf(film, error);
        film.problem(`${node.title} cannot be drawn at ${t.toFixed(1)} s: ${why}`, fix, node.site);
      }
    }
  }
  return failed.size > 0;
}
