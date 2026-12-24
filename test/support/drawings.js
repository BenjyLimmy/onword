// Drawings of a film's own, as an author makes them with custom().
import { custom } from 'onword';

/** A dot that rolls so many px to the right while the value goes from 0 to 1. */
export const rollingDot = (turn, px) =>
  custom({
    w: 1400,
    h: 200,
    name: 'track',
    state: { turn },
    draw(pen, state) {
      pen.circle(40 + px * state.turn, 100, 20, { fill: 'ink' });
    },
  });

/** Room of so many px between two parts, in which nothing is drawn. */
export const emptySpace = (px) => custom({ w: px, h: 4, draw() {} });
