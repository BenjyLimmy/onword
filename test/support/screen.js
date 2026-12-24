// What a viewer sees at second t.
import { inspect } from '../../src/draw/index.js';
import { textsAt, wordsAt } from './probe.js';

/** Texts and shapes, but for those as good as gone. */
export const seenAt = (film, t) => inspect(film.frame(t)).filter((item) => item.alpha > 0.02);

/** All words on the screen as one text. */
export const sentenceAt = (film, t) => wordsAt(film, t).join(' ');

/** The text with exactly these words, which must be there. */
export function textNamed(film, t, words) {
  const text = textsAt(film, t).find((item) => item.text === words);
  if (text) return text;
  const others = wordsAt(film, t).join(' | ');
  throw new Error(`"${words}" is not on screen at ${t.toFixed(2)} s; there is ${others}`);
}

/** The middle of all words together, from left to right. */
export function middleOfTexts(film, t) {
  const texts = textsAt(film, t);
  const left = Math.min(...texts.map((item) => item.x0));
  const right = Math.max(...texts.map((item) => item.x1));
  return (left + right) / 2;
}
