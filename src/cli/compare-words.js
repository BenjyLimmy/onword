// The sentences of a table held against those that a film says, one after the other.

/** What it costs to say of two lists that they belong together so: the cheapest way through both is told. */
const COST = { alone: 1, voice: 0.1, words: 0.3, unlike: 1.6 };
const ALIKE = 0.4; // so much of their words two sentences share, or they are not the same one

/** Without what nobody hears: marks of markdown, and the form of quotation marks. */
const plain = (text) =>
  text
    .replace(/[*`]/g, '')
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const wordsOf = (text) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

/** Which share of their words two sentences have in common, from 0 to 1. */
function likeness(a, b) {
  const both = [...a.set].filter((word) => b.set.has(word)).length;
  return (2 * both) / (a.set.size + b.set.size || 1);
}

function costOf(a, b) {
  const voice = a.row.who === b.row.who ? 0 : COST.voice;
  if (a.text === b.text) return voice;
  const like = likeness(a, b);
  return like < ALIKE ? Infinity : voice + COST.words + COST.unlike * (1 - like);
}

const readied = (rows) =>
  rows.map((row) => ({ row, text: plain(row.text), set: wordsOf(plain(row.text)) }));

/** For each beginning of both lists what the rest of them costs. */
function costs(wanted, said) {
  const rest = Array.from({ length: wanted.length + 1 }, () => Array(said.length + 1).fill(0));
  for (let i = wanted.length; i >= 0; i--) {
    for (let j = said.length; j >= 0; j--) {
      if (i === wanted.length || j === said.length) {
        rest[i][j] = (wanted.length - i + said.length - j) * COST.alone;
        continue;
      }
      rest[i][j] = Math.min(
        rest[i + 1][j + 1] + costOf(wanted[i], said[j]),
        rest[i + 1][j] + COST.alone,
        rest[i][j + 1] + COST.alone,
      );
    }
  }
  return rest;
}

/** What is different between two sentences that belong together. */
function differences(a, b) {
  const pair = { row: a.row, line: b.row };
  return [
    ...(a.text === b.text ? [] : [{ is: 'words', ...pair }]),
    ...(a.row.who === b.row.who ? [] : [{ is: 'voice', ...pair }]),
  ];
}

/**
 * Which sentences of two lists belong together, the same or nearly.
 * @param {{ who?: string, text: string }[]} one
 * @param {{ who?: string, text: string }[]} other
 * @returns {{ a?: object, b?: object }[]} in their order: a of the first list, b of the other; one of them alone when nothing there belongs to it.
 *   Each { row, text }: as it was given, and what is heard of it
 */
export function pairUp(one, other) {
  const [wanted, said] = [readied(one), readied(other)];
  const rest = costs(wanted, said);
  const pairs = [];
  let [i, j] = [0, 0];
  while (i < wanted.length || j < said.length) {
    const [a, b] = [wanted[i], said[j]];
    if (a && b && rest[i][j] === rest[i + 1][j + 1] + costOf(a, b)) {
      pairs.push({ a, b });
      i += 1;
      j += 1;
    } else if (a && (!b || rest[i][j] === rest[i + 1][j] + COST.alone)) {
      pairs.push({ a });
      i += 1;
    } else {
      pairs.push({ b });
      j += 1;
    }
  }
  return pairs;
}

/**
 * @param {{ n, who: string, text: string }[]} table what is to be said
 * @param {{ n, who: string, text: string }[]} film what the film says
 * @returns {{ is: 'missing' | 'more' | 'words' | 'voice', row?: object, line?: object }[]} in their
 * order. row: of the table; line: of the film; of a sentence that only one of them has, the other is the one before it
 */
export function compareWords(table, film) {
  let [row, line] = [];
  return pairUp(table, film).flatMap(({ a, b }) => {
    row = a?.row ?? row;
    line = b?.row ?? line;
    if (a && b) return differences(a, b);
    return [{ is: a ? 'missing' : 'more', row, line }];
  });
}
