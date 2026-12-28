// What moves in one frame, for a picture that did not come out as it should.
import { lineText } from '../problems.js';
import { describe } from './story-text.js';

const FRAME_S = 1 / 60;
const MOST = 2;

/** @returns {string} the line that sets it going and what it does, or '' while nothing moves */
export function goingOn(film, t) {
  const under = film.events.filter(
    (e) => !e.isUnseen && e.d > 0 && e.t < t + FRAME_S && e.t + e.d > t - FRAME_S,
  );
  if (!under.length) return '';
  const { cue } = under.findLast((e) => e.cue) ?? {};
  const before = film.lines.findLast(({ start }) => start <= t) ?? film.lines[0];
  const told = describe(film, under).map(({ text }) => text);
  const what = told.slice(0, MOST).join(', ') || 'the picture changes';
  return `line ${lineText(cue?.source ?? before?.line)}, ${what}`;
}
