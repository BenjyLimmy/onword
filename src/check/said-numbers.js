// Whether a word on the screen is said, also when it is written in figures there and the voice has it in words.
const SMALL =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );
const TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const UNITS = [
  [1e6, 'million'],
  [1e3, 'thousand'],
  [100, 'hundred'],
];

/** 150 as ['one', 'hundred', 'fifty']. */
function inWords(n) {
  if (n < 20) return [SMALL[n]];
  if (n < 100) return [TENS[Math.floor(n / 10) - 2], ...(n % 10 ? [SMALL[n % 10]] : [])];
  const [unit, name] = UNITS.find(([size]) => n >= size);
  return [...inWords(Math.floor(n / unit)), name, ...(n % unit ? inWords(n % unit) : [])];
}

/** What the forms of a word have in common: wait, waits, waited. */
const stemOf = (word) =>
  word
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/(?:ing|ed|es|s|e)$/, '');

/** @param {string[]} words @returns {Set<string>} */
export const stemsSaid = (words) => new Set(words.flatMap((word) => word.split('-')).map(stemOf));

/** Whether a word as it is written on the screen is among those said. "a hundred" is 100 as well as "one hundred". */
export function isSpoken(said, word) {
  if (said.has(stemOf(word))) return true;
  const [figures] = word.match(/\d+(?:,\d{3})*/) ?? [];
  if (!figures || /\d[.:]\d/.test(word)) return false;
  const names = inWords(Number(figures.replace(/,/g, '')));
  const needed = names.length > 1 && names[0] === 'one' ? names.slice(1) : names;
  return needed.every((name) => said.has(stemOf(name)));
}
