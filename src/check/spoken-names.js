// Which parts of the picture a sentence speaks of.
import { said } from '../problems.js';
import { isCarried } from './where.js';

const LITTLE = new Set(
  'a an the i you he she it we they me him her us them my your his its our their this that these those one two three all each every both many more most none no not and or but so if then than as at by for from in into of off on out over to up with is are was be been do does did has have had can will would may must what when where which who why how now here there only just also again still yes look see get got go goes say says'.split(
    ' ',
  ),
);

/** A word of the narration without the signs round it. */
export const bareWord = ({ text }) => text.replace(/^[("']+|[.,:;?!)"']+$/g, '');

/** A text as a list of words that can be compared. */
export const wordsOf = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[’]/g, "'")
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/'s$/, ''))
    .filter(Boolean);

/** Whether a word, as wordsOf gives it, says nothing about a thing. */
export const isLittle = (word) => LITTLE.has(word);

/** The same word, or one the plural of the other. */
export const isAlike = (a, b) => a === b || (a.length > 2 && (a === `${b}s` || b === `${a}s`));

/** Whether the words of a name stand one after the other in a list. */
export const hasName = (list, name) =>
  list.some((_, i) =>
    name.every((word, k) => list[i + k] !== undefined && isAlike(list[i + k], word)),
  );

/** The parts on the stage at t. */
export const partsAt = (film, t) =>
  film.nodes.filter(
    (node) =>
      !node.nodes &&
      !isCarried(node) &&
      node.homes.length &&
      film.at(t, () => film.presence(node)) > 0.5,
  );

/** The short texts that a part shows at t: its name first. */
export const textsOf = (film, node, t) =>
  film
    .at(t, () =>
      node.def.empty?.call(node)
        ? []
        : [said(node, t), node.tracks.label?.target(t), node.tracks.sub?.target(t)],
    )
    .filter((text) => typeof text === 'string' && text && !text.includes('\n'));

/** Whether these words can be the name of a thing. */
const isName = (words) =>
  words.length > 0 &&
  words.length <= 4 &&
  !words.every((word) => LITTLE.has(word) || /^[\d.,%]+$/.test(word) || word.length < 2);

/** Which of these parts are named by the words that are spoken: name -> parts. */
export function namedParts(film, spoken, parts, t) {
  const named = new Map();
  for (const part of parts) {
    const noName = part.def.nameless ? said(part, t) : null;
    for (const text of textsOf(film, part, t).slice(0, 2)) {
      if (text === noName) continue;
      const name = wordsOf(text);
      if (!isName(name) || !hasName(spoken, name)) continue;
      const key = name.join(' ');
      named.set(key, [...(named.get(key) ?? []), part]);
    }
  }
  return named;
}

/** The part that these words of the narration speak of, or undefined. */
export function spokenPart(film, words, t) {
  const spoken = wordsOf(words.map((w) => w.text).join(' '));
  const named = namedParts(film, spoken, partsAt(film, t), t);
  return [...named.values()].at(-1)?.[0];
}
