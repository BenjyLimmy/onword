// Words on the screen that the voice never says: the viewer reads them alone and does not learn what they are for.
import { lineOf, short } from '../problems.js';
import { itemsOf } from './drawn-items.js';
import { sentenceFrames } from './moments.js';

const AHEAD = 2; // sentences in which it may still be said
const LEAST_WORDS = 2; // that say something: a single one is a name or a unit
const LEAST_LETTERS = 4;
const SAYS_NOTHING = new Set(
  'about after again also before been both does down each every from have here into just more most much only once other over same some still such than that their them then there these they this those very what when where which while will with would your'.split(
    ' ',
  ),
);
const ENDINGS = /(?:ing|ies|ed|es|s|e|y)$/;

const wordsIn = (text) => text.toLowerCase().match(/\p{L}+/gu) ?? [];
/** What different forms of a word have in common: open, opens, opened. */
const stemOf = (word) => {
  const short = word.replace(ENDINGS, '');
  return (short.length > 2 ? short : word).slice(0, 6);
};
const saysSomething = (word) => word.length >= LEAST_LETTERS && !SAYS_NOTHING.has(word);

/** Code, a path, a constant, or one word alone, which is a name: it is there to be seen, not to be said. */
const isCode = ({ text, look }) =>
  look?.[1] === 'mono' ||
  /[_{}<>=$/;()[\]|]|\p{L}[.:]\p{L}|--/u.test(text) ||
  !/\p{Ll}/u.test(text) ||
  !/\s/.test(text.trim());
const isPale = ({ alpha, fill }) => alpha < 0.6 || /^(?:faint|muted)/.test(String(fill));

/** The texts of one thing at t that are to be read. */
const textsOf = (entry) =>
  itemsOf(entry).filter((item) => item.kind === 'text' && !isPale(item) && !isCode(item));

/** Each text once, in the sentence at whose end it is there first. @returns {{ text, i, t, line }[]} */
function newTexts(film, frames) {
  const seen = new Map();
  for (const [i, { t }] of frames.entries()) {
    for (const entry of film.seen(t)) {
      if (!entry.op || entry.node.def.name === 'card') continue;
      for (const { text } of textsOf(entry)) {
        if (!seen.has(text)) seen.set(text, { text, i, t, line: lineOf(entry.node.site) });
      }
    }
  }
  return [...seen.values()];
}

/** One note with all of them: none of their words was said before, nor in the next two sentences. */
export function unsaidWords(film) {
  const frames = sentenceFrames(film);
  const saidFirst = new Map(); // of each stem: the sentence
  for (const [i, { row }] of frames.entries()) {
    for (const stem of wordsIn(row.text).map(stemOf)) {
      if (!saidFirst.has(stem)) saidFirst.set(stem, i);
    }
  }
  const unsaid = newTexts(film, frames).filter(({ text, i }) => {
    const words = wordsIn(text).filter(saysSomething);
    const isSaid = (word) => (saidFirst.get(stemOf(word)) ?? Infinity) <= i + AHEAD;
    return words.length >= LEAST_WORDS && !words.some(isSaid);
  });
  if (!unsaid.length) return [];
  const each = unsaid.map(({ text, t }) => `"${short(text)}" at ${t.toFixed(1)} s`).join(', ');
  const [{ line, t }] = unsaid;
  const text = `the voice says no word of ${each}: say what it is for within two sentences, or leave it out`;
  return [{ line, t, text }];
}
