// In no example does a thing jump, stand there from one frame to the next, or leave the frame empty.
import { test } from 'node:test';
import { ok } from '../support/assert.js';
import { filmNames, loadExample } from '../support/examples.js';
import { drawnFor, momentsBetween } from '../support/probe.js';

const FRAME_S = 1 / 60;
/** The fastest that the eye can follow, in px of the 1920 px wide frame. */
const FARTHEST_PX = 45;
/** Of 1: a thing takes at least three frames to come or to go. */
const MOST_BRIGHTER = 0.35;
/** Of 1: below this a jump is not seen. */
const FAINT = 0.1;

/** What a film may do all the same, with the reason. */

/** Lines, marks on a scale and the words within a text: their box follows their ends or their words. */
const WITHOUT_MIDDLE = new Set(['edge', 'event', 'stretch']);
const hasMiddle = ({ def, homes }) =>
  homes.length > 0 && !def.layout && !def.free && !WITHOUT_MIDDLE.has(def.name);

/** The middles of these things at t, and how much of each is there. */
const middlesAt = (film, nodes, t) =>
  film.at(t, () =>
    nodes.map((node) => {
      const { x, y, w, h, k } = film.place(node);
      return { x: x + (w * k) / 2, y: y + (h * k) / 2, here: film.presence(node) };
    }),
  );

/** A flight goes on where the thing itself was drawn. */
const fliesOn = (film, node, t) =>
  film.flights.some((flight) => flight.from === node && Math.abs(flight.t - t) < 1.2 * FRAME_S);

/** What is wrong with the step of a thing from one frame to the next, or nothing. */
function faultOf(film, node, before, now, t) {
  const moved = Math.hypot(now.x - before.x, now.y - before.y);
  if (moved >= FARTHEST_PX && now.here > FAINT && before.here > FAINT) return `jumps ${moved} px`;
  if (Math.abs(now.here - before.here) >= MOST_BRIGHTER && !fliesOn(film, node, t))
    return `changes from ${before.here} to ${now.here}`;
}

for (const name of filmNames())
  test(`examples: nothing jumps in ${name}`, async () => {
    const film = (await loadExample(name)).build();
    const nodes = film.nodes.filter(hasMiddle);
    let before = middlesAt(film, nodes, 0);
    for (const t of momentsBetween(FRAME_S, film.duration, FRAME_S)) {
      const now = middlesAt(film, nodes, t);
      nodes.forEach((node, i) => {
        const fault = faultOf(film, node, before[i], now[i], t);
        const isDrawn = (moment) => drawnFor(film, node, moment).length > 0;
        const isSeen = fault && isDrawn(t - FRAME_S) && isDrawn(t);
        ok(!isSeen, `${node.title} ${fault} at ${t.toFixed(2)} s`);
      });
      before = now;
    }
  });

/** A length or a tone that is not a number: the thing is told to be drawn, and nothing is seen of it. */
const isNoNumber = (x) => typeof x === 'number' && !Number.isFinite(x);

for (const name of filmNames())
  test(`examples: from its first thing on, the frame of ${name} is never empty, and all in it can be drawn`, async () => {
    const film = (await loadExample(name)).build();
    let hasBegun = false;
    for (const t of momentsBetween(0, film.duration, 0.05)) {
      const drawn = film.frame(t);
      hasBegun ||= drawn.length > 0;
      ok(!hasBegun || drawn.length > 0, `nothing is drawn at ${t.toFixed(2)} s`);
      ok(!drawn.flat(Infinity).some(isNoNumber), `a size is not a number at ${t.toFixed(2)} s`);
    }
  });
