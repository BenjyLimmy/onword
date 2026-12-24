// Whether a sentence speaks of a thing: says its name, a word that can be read on it, or what such a thing is called.
import { alias } from '../draw/index.js';
import { isLittle } from './spoken-names.js';

/** What parts are called in speech, beside the word for the part itself. */
const KIND_WORDS = {
  code: 'file code program loop line write source block template',
  terminal: 'type run command ask answer print terminal shell window',
  ruler: 'time second minute hour day wait long countdown timeline line',
  lanes: 'time second minute hour day wait long',
  axes: 'curve line graph chart',
  bars: 'bar chart',
  histogram: 'bar chart distribution',
  graph: 'graph tree chain network map',
  table: 'table row column list',
  list: 'list name number item queue order stack row',
  formula: 'formula equation',
  number: 'count number',
};
/** What the icon of a thing stands for in speech, beside its other names. */
const ICON_WORDS = {
  person: 'you your somebody someone anybody people she he they who',
  people: 'you we everybody they who',
  server: 'machine computer node',
  package: 'program pod app',
};

const splitWords = (text) =>
  String(text)
    .split(/[^\p{L}\p{N}]+|(?<=\p{Ll})(?=\p{Lu})/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase().replace(/(?<=\w{2})s$/, ''));

/** Whether two words are one, or one begins with the other: schedule and scheduler. */
function isAkin(a, b) {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.length > 3 && long.startsWith(short);
}

/** The words of a name that say something, or all of them where none does. */
function tellingWords(name) {
  const words = splitWords(name);
  const telling = words.filter((word) => /\p{L}/u.test(word) && !isLittle(word));
  return telling.length ? telling : words;
}

const says = (words, spoken) => words.some((word) => spoken.some((other) => isAkin(word, other)));

function iconWords(icon) {
  const own = alias[icon] ?? icon;
  const others = Object.keys(alias).filter((word) => alias[word] === own);
  return [own, ...others, ...(ICON_WORDS[own] ?? '').split(' ')].filter(Boolean);
}

const NUMBERS = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
/** The numbers above one that a text says. */
export const numbersIn = (text) =>
  splitWords(text).flatMap((word) => {
    if (word === 'both' || word === 'pair') return [2];
    const number = /^\d+$/.test(word) ? Number(word) : NUMBERS.indexOf(word);
    return number > 1 ? [number] : [];
  });

/** Whether the text says one of the names of a thing. */
export const isNamedIn = ({ names }, text) => says(names.flatMap(tellingWords), splitWords(text));

/** Whether it says what such a thing is called, or how many there are of it. */
export function isMeantIn({ kind, icon, count, inside }, text) {
  const kindWords = (KIND_WORDS[kind] ?? '').split(' ').filter(Boolean);
  const words = [...(icon ? iconWords(icon) : []), ...kindWords];
  const isCounted = numbersIn(text).some((n) => n === count || n === inside);
  return isCounted || says(words, splitWords(text));
}

/** Whether it says a word that can be read on the thing. */
export const isReadIn = ({ texts }, text) => says(texts.flatMap(tellingWords), splitWords(text));
