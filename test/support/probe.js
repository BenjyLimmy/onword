// Reads a built film at second t: where things stand, what is drawn, when it changes. Lengths are px of the 1920 x 1080 frame.
import { hash, inspect } from '../../src/draw/index.js';
import { same } from './assert.js';

/** A change sets out so many seconds before its word is heard. */
export const LEAD = 0.15;

/** Below this a text is as good as gone. */
const SEEN = 0.02;

/** Where a thing stands, its scale k, and how much of it is there, from 0 to 1. */
export const placeAt = (film, thing, t) =>
  film.at(t, () => {
    const { x, y, w, h, k } = film.place(thing);
    return { x, y, w: w * k, h: h * k, k, here: film.presence(thing) };
  });

export const propAt = (film, thing, name, t) => film.at(t, () => thing.read()[name]);

export const right = (place) => place.x + place.w;
export const bottom = (place) => place.y + place.h;
export const middleX = (place) => place.x + place.w / 2;
export const middleY = (place) => place.y + place.h / 2;
export const middle = (place) => [middleX(place), middleY(place)];

/** The texts on the screen: { text, x0, y0, x1, y1, size, alpha, fill }. */
export const textsAt = (film, t) =>
  inspect(film.frame(t)).filter((item) => item.kind === 'text' && item.alpha > SEEN);

/** The words on the screen, in the order in which they are drawn. */
export const wordsAt = (film, t, leastAlpha = SEEN) =>
  textsAt(film, t)
    .filter((item) => item.alpha > leastAlpha)
    .map((item) => item.text);

/** The words that can be read by now, not those that only begin to come. */
export const clearWordsAt = (film, t) => wordsAt(film, t, 0.5);

/** What is drawn for one thing, without what stands in it. */
export const drawnFor = (film, thing, t) =>
  film
    .drawn(t)
    .filter((item) => item.node === thing && item.op)
    .flatMap((item) => inspect([item.op], item.window));

/** The stroke of the ring that mark() draws, or nothing while there is none. */
export const ringAt = (film, t) =>
  inspect(film.frame(t))
    .filter((item) => item.kind === 'rect' && item.stroke && !item.fill && item.width === 5)
    .at(-1);

/** When a word of a line is heard; the word may be given by its first letters. */
export const wordStart = (film, line, word) =>
  film.lines[line].words.find((spoken) => spoken.text.startsWith(word)).start;

/** When the change at a word sets out. */
export const cueAt = (film, line, word) => wordStart(film, line, word) - LEAD;

/** When the picture sets out for a word: at its cue, or before it where a new thing needs a place first. */
export const pictureSetsOut = (film, line, word) =>
  film.cues.find((cue) => cue.line === line && cue.word.startsWith(word)).from;

/** The message that was sent on a link as the n-th. */
export const sentOn = (link, n = 0) => [...link.ever][n];

/** From when to when a message is on its way. */
export const journeyOf = (message) => {
  const legs = message.tracks.go.keys.filter((key) => key.d);
  return [legs[0].t, legs.at(-1).t + legs.at(-1).d];
};

/** Moments from one second up to another, which is not among them. */
export const momentsBetween = (from, to, step = 1 / 60) =>
  Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

/** Any frame can be asked first: backwards the film draws the same as forwards. */
export function sameBackwards(film, frames = 40) {
  const moments = Array.from({ length: frames }, (_, i) => (i * film.duration) / frames);
  const forwards = moments.map((t) => hash(film.frame(t)));
  const backwards = moments.toReversed().map((t) => hash(film.frame(t)));
  same(backwards.toReversed(), forwards, 'asked backwards:');
}
