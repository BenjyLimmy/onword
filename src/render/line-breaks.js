// Where a line of text may break: what is one thing to a reader stays together, and a comma is the best place.

/** What a break between two words costs, by what it parts. */
const BREAK = { atClause: 0, beforeClause: 1, beforePhrase: 2, elsewhere: 4, within: 1000 };
/** A break costs so much more behind a word that leans on the next one, such as "the". */
const LEANING_COST = 6;
/** They lean a little: "in every second it covers", but "reports it in the log". */
const PRONOUN_COST = 2;
/** It costs so much less where the voice is silent for a moment. */
const SILENCE_GAIN = 3;
const SILENCE_S = 0.2;
const MOST_WORDS_OF_NAME = 4;

const setOf = (text) => new Set(text.split(' '));
const OPENS_CLAUSE = setOf(
  'and but or nor so because that which who whose when while until where if unless although though than then as',
);
const OPENS_PHRASE = setOf(
  'in on at by for from with without into onto over under between through to of about after before is are was were has have had can could will would may might must should',
);
const LEANS = setOf(
  `${[...OPENS_CLAUSE, ...OPENS_PHRASE].join(' ')} a an the this these those my your his her its our their every each no any some one be been do does did not very more less most only how what`,
);
const PRONOUNS = setOf('i you he she it we they there');
const NUMBER = setOf(
  'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million billion',
);

const ENDS_CLAUSE = /[,:;.?!–—][”’"')\]]*$/;
const BEGINS_ASIDE = /^[“‘"'([]/;

const bare = (word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}%]+$/gu, '').toLowerCase();
const isDigits = (word) => /^\p{N}/u.test(bare(word));
/** "fifteen", "fifty-eight", "3,200". */
const isNumber = (word) => isDigits(word) || NUMBER.has(bare(word).split('-')[0]);
const isCapital = (word) => /^\p{Lu}/u.test(word);
/** "API", which is seldom the whole name: "API server". */
const isAbbreviation = (word) => /^\p{Lu}[\p{Lu}\d]+$/u.test(word);

/** Pairs that the narration says more than once are its terms, such as "control plane". */
export function repeatedPairs(lines) {
  const seen = new Set();
  const again = new Set();
  const isPlain = (word) => !LEANS.has(word) && !PRONOUNS.has(word);
  for (const { words } of lines) {
    for (let i = 1; i < words.length; i++) {
      const [before, after] = [bare(words[i - 1].text), bare(words[i].text)];
      if (ENDS_CLAUSE.test(words[i - 1].text) || !isPlain(before) || !isPlain(after)) continue;
      const pair = `${before} ${after}`;
      if (seen.has(pair)) again.add(pair);
      seen.add(pair);
    }
  }
  return [...again];
}

/** The places inside the names of several words that are said here. */
function insideNames(words, names) {
  const said = words.map(({ text }) => bare(text));
  const inside = new Set();
  for (const name of names) {
    const parts = name.split(/\s+/).map(bare).filter(Boolean);
    if (parts.length < 2 || parts.length > MOST_WORDS_OF_NAME) continue;
    for (let at = 0; at + parts.length <= said.length; at++) {
      if (!parts.every((part, i) => part === said[at + i])) continue;
      for (let i = 1; i < parts.length; i++) inside.add(at + i);
    }
  }
  return inside;
}

/** Whether these two words are one thing to a reader: a number and its unit, two words of a name. */
function belongTogether(before, after) {
  if (ENDS_CLAUSE.test(before)) return false;
  if (isNumber(before) || isDigits(after)) return true;
  return isAbbreviation(before) ? !LEANS.has(bare(after)) : isCapital(before) && isCapital(after);
}

/** What a break before the word `i` costs. */
function breakCost(words, i, inside) {
  const [before, after] = [words[i - 1], words[i]];
  if (inside.has(i) || belongTogether(before.text, after.text)) return BREAK.within;
  if (ENDS_CLAUSE.test(before.text)) return BREAK.atClause;
  const [last, next] = [bare(before.text), bare(after.text)];
  let cost = BREAK.elsewhere;
  if (OPENS_CLAUSE.has(next) || BEGINS_ASIDE.test(after.text)) cost = BREAK.beforeClause;
  else if (OPENS_PHRASE.has(next)) cost = BREAK.beforePhrase;
  if (LEANS.has(last)) cost += LEANING_COST;
  if (PRONOUNS.has(last)) cost += PRONOUN_COST;
  if (after.start - before.end >= SILENCE_S) cost -= SILENCE_GAIN;
  return Math.max(0, cost);
}

/**
 * What a break before each of these words costs, 0 for the best place.
 * @param {{ text: string, start: number, end: number }[]} words of a sentence
 * @param {string[]} names a name of several words is never parted
 */
export function breakCosts(words, names) {
  const inside = insideNames(words, names);
  return words.map((_, i) => (i ? breakCost(words, i, inside) : 0));
}
