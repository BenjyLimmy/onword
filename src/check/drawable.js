// Whether the drawings of the author can be painted at every moment: an error in one of them would
// stop `make` in the middle of its frames.
import { paint } from '../draw/index.js';
import { near, quote } from '../problems.js';

const LOOK_EVERY_S = 0.2;
/** The first frame of a change: there a length is still next to nothing. */
const JUST_BEGUN_S = 1 / 60;
/** Nobody sees this canvas: it is as small as may be, and refuses what a large one refuses. */
const CANVAS = { width: 48, height: 27, frame: 1920 };

function momentsOf(film) {
  const begins = film.events.map((e) => e.t + JUST_BEGUN_S);
  const steps = Array.from({ length: Math.ceil(film.duration / LOOK_EVERY_S) }, (_, i) => i);
  const times = [...begins, ...steps.map((i) => i * LOOK_EVERY_S)];
  return [...new Set(times)].filter((t) => t >= 0 && t < film.duration).sort((a, b) => a - b);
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
