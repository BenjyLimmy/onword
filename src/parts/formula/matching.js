// Which term of a new form is which term of the old one.

export const isSign = ({ kind, slot, number, text }) =>
  kind === 'glyph' && !slot && number === undefined && !/^[\p{L}∞]/u.test(text);
const isWord = (term) => term.kind === 'glyph' && !isSign(term);

/** How much it matters that a term keeps its place. */
export function worthOf(term) {
  if (term.kind !== 'glyph') return 8;
  if (!isSign(term)) return 10;
  return term.role === 'mopen' || term.role === 'mclose' ? 3 : 4;
}

export function areAlike(a, b) {
  if (a.key === b.key) return true;
  const areNumbers = a.number !== undefined && b.number !== undefined;
  return areNumbers && Math.abs(a.number - b.number) < 1e-9;
}

/** What stands over a fraction's bar never becomes what stands under it. */
function isAcrossBar(a, b) {
  let i = 0;
  while (a[i] && a[i] === b[i]) i++;
  return (a[i] === 'o' && b[i] === 'u') || (a[i] === 'u' && b[i] === 'o');
}

const hasOtherHue = (a, b) => Boolean(a.hue && b.hue && a.hue !== b.hue);

/**
 * What each pair of old i and new j is worth with all that
 * follows: `paired` when the two become one, `best` in any case.
 */
function worthTables(old, now, worthOfPair) {
  const best = Array.from({ length: old.length + 2 }, () => new Float64Array(now.length + 2));
  const paired = best.map((row) => row.slice());
  for (let i = old.length - 1; i >= 0; i--) {
    for (let j = now.length - 1; j >= 0; j--) {
      const worth = worthOfPair(old[i], now[j]);
      // side by side is worth more
      const next = paired[i + 1][j + 1] ? paired[i + 1][j + 1] + 2 : 0;
      paired[i][j] = worth ? worth + Math.max(best[i + 1][j + 1], next) : 0;
      best[i][j] = Math.max(paired[i][j], best[i + 1][j], best[i][j + 1]);
    }
  }
  return { best, paired };
}

/** The pairs [old, new] that are worth most together, in reading order, the leftmost first. */
function pairsInOrder(old, now, { best, paired }) {
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < old.length && j < now.length) {
    const [lastOld, lastNew] = pairs.at(-1) ?? [];
    const isNext = lastOld === i - 1 && lastNew === j - 1;
    const worth = paired[i][j];
    if (worth && (worth === best[i][j] || (isNext && worth + 2 >= best[i][j]))) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (best[i + 1][j] === best[i][j]) {
      i++;
    } else {
      j++;
    }
  }
  return pairs;
}

/**
 * { pairs: [[old, new], ...], crossed: [new, ...] }: the reading order
 * holds, terms in the same place of the structure and next to each other
 * go together. `crossed` are numbers and letters that changed sides.
 */
export function pairTerms(old, now) {
  // a red r stays the red r: it never becomes a blue one, unless only the colours change
  const isSameText = old.length === now.length && old.every((term, i) => term.key === now[i].key);
  const mayPair = (a, b) =>
    areAlike(a, b) && !isAcrossBar(a.branch, b.branch) && (isSameText || !hasOtherHue(a, b));
  const worthOfPair = (a, b) => {
    if (!mayPair(a, b)) return 0;
    return worthOf(b) + (a.branch === b.branch ? 5 : 0) + (a.hue && a.hue === b.hue ? 6 : 0);
  };
  const pairs = pairsInOrder(old, now, worthTables(old, now, worthOfPair));
  const usedOld = new Set(pairs.map(([i]) => i));
  const usedNew = new Set(pairs.map(([, j]) => j));
  const crossed = [];
  now.forEach((term, j) => {
    if (usedNew.has(j) || !isWord(term)) return;
    const i = old.findIndex((other, k) => !usedOld.has(k) && mayPair(other, term));
    if (i < 0) return;
    usedOld.add(i);
    pairs.push([i, j]);
    crossed.push(j);
  });
  return { pairs, crossed };
}

/**
 * Pairs of terms between the same two neighbours as before: the
 * new one is written over the old one. 3 + 1 becomes 4 + 1.
 */
export function pairRewritten(old, now, pairs) {
  const oldOf = new Map(pairs.map(([i, j]) => [j, i]));
  const used = new Set(oldOf.values());
  const found = [];
  now.forEach((term, j) => {
    if (oldOf.has(j) || !isWord(term)) return;
    const i = j ? (oldOf.get(j - 1) ?? -2) + 1 : 0;
    const isBeforeNext = j + 1 < now.length ? oldOf.get(j + 1) === i + 1 : i === old.length - 1;
    const other = old[i];
    if (!other || used.has(i) || !isBeforeNext) return;
    if (isWord(other) && other.branch === term.branch && !hasOtherHue(other, term)) {
      found.push([i, j]);
    }
  });
  return found;
}
