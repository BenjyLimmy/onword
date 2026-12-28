// Ways to write a word that the voice gets wrong, so that it is read as it sounds.

/** Written alike and said in two ways. */
const TWO_SOUNDS = { read: ['red', 'reed'], lead: ['led', 'leed'], live: ['lyve', 'liv'] };
/** Two consonants that begin a syllable together. */
const TOGETHER = /^([bcfgkp][lr]|[dt]r|s[cklmnptw]|[cpstw]h|tw|qu)$/;
/** An open first syllable, as its vowel is called: de-bug, i-dem-potent. */
const LONG = { a: 'ay', e: 'ee', i: 'eye', o: 'oh', u: 'you' };
const MOST = 3;

/** The syllables of a word in small letters, by its spelling: post gres, i dem po tent. */
function syllables(word) {
  const pieces = word.replace(/([^aeiouy])e$/, '$1').match(/[aeiouy]+|[^aeiouy]+/g) ?? [];
  const out = [''];
  pieces.forEach((piece, i) => {
    const isBetween = i > 0 && i < pieces.length - 1 && !/^[aeiouy]/.test(piece);
    if (!isBetween) {
      out[out.length - 1] += piece;
      return;
    }
    const begins = TOGETHER.test(piece.slice(-2)) ? 2 : 1;
    out[out.length - 1] += piece.slice(0, -begins);
    out.push(piece.slice(-begins));
  });
  if (/[^aeiouy]e$/.test(word)) out[out.length - 1] += 'e';
  return out;
}

const longFirst = ([first, ...rest]) => [
  first.replace(/^([^aeiouy]*)([aeiou])$/, (_, before, vowel) => before + LONG[vowel]),
  ...rest,
];
/** A last s after a vowel is read as z. */
const sharpEnd = (word) => word.replace(/([aeiou])s$/, '$1ss');

/**
 * @param {string} name a word as it is written
 * @param {string[]} [refused] spellings that did not help
 * @returns {string[]} spellings to try, the likeliest first; none for a word of one syllable that nobody knows another way to write
 */
export function spellingsOf(name, refused = []) {
  const small = name.toLowerCase();
  const known = [small, ...refused.map((spelling) => spelling.toLowerCase())];
  const isLetters = /^[A-Z]{2,}$/.test(name);
  const parts = name
    .replace(/(?<=\w)\.(?=\w)/g, ' dot ')
    .replace(/(?<=[a-z\d])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/g, ' ')
    .split(/[\s\-_/]+/)
    .filter(Boolean);
  const inSyllables = syllables(small);
  const tries = [
    ...(TWO_SOUNDS[small] ?? []),
    ...(isLetters ? [[...name].join(' '), small] : []),
    ...(parts.length > 1 ? [parts.join(' ').toLowerCase()] : []),
    ...(isLetters || parts.length > 1 || !/^[a-z]+$/.test(small)
      ? []
      : [inSyllables, longFirst(inSyllables)].map((all) => sharpEnd(all.join(' ')))),
  ];
  return [...new Set(tries)].filter((one) => !known.includes(one.toLowerCase())).slice(0, MOST);
}
