// Which letters of an old text are still there in a new one, and what that says.

import { remember } from './remember.js';

const LETTER = /[\p{L}\p{N}_$]/u;

/** The words and signs of a text: { s, at, line }, `at` counted from the start of the text. */
function tokens(src) {
  const out = [];
  let line = 0;
  for (const m of src.matchAll(/\n|[\p{L}\p{N}_$]+|[^\s]/gu))
    if (m[0] === '\n') line++;
    else out.push({ s: m[0], at: m.index, line });
  return out;
}

/** The heaviest common sequence of a and b: pairs [i, j]. `weigh(x, y)` is 0 when they differ; neighbours that stay neighbours count more: `beside(x, y)`. */
function heaviestCommonSequence(a, b, weigh, beside = () => 0) {
  const width = b.length + 1;
  const best = new Float64Array((a.length + 1) * width);
  const last = new Float64Array((a.length + 1) * width);
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const at = i * width + j;
      const before = at - width - 1;
      const weight = weigh(a[i - 1], b[j - 1]);
      const goesOn = last[before] ? last[before] + beside(a[i - 2], a[i - 1]) : 0;
      last[at] = weight ? weight + Math.max(best[before], goesOn) : 0;
      best[at] = Math.max(best[at - 1], best[at - width], last[at]);
    }
  const pairs = [];
  let i = a.length;
  let j = b.length;
  let inRun = false;
  while (i > 0 && j > 0) {
    const at = i * width + j;
    if (inRun || (last[at] && last[at] === best[at])) {
      pairs.push([i - 1, j - 1]);
      const before = at - width - 1;
      inRun = last[before] > 0 && last[before] + beside(a[i - 2], a[i - 1]) >= best[before];
      i--;
      j--;
    } else if (best[at - 1] >= best[at - width]) j--;
    else i--;
  }
  return pairs.reverse();
}

const originsCache = new Map();

/** For each letter of b the place in a it comes from, or -1: Int32Array. */
export function letterOrigins(a, b) {
  return remember(originsCache, `${a}\u0000${b}`, () => {
    const from = new Int32Array(b.length).fill(-1);
    for (const [old, now] of commonTokens(a, b))
      for (let k = 0; k < old.s.length; k++) from[now.at + k] = old.at + k;
    return from;
  });
}

/** Pairs of tokens that stay: whole lines first, then the words between two lines that stay. */
function commonTokens(a, b) {
  const oldLines = linesOf(a);
  const newLines = linesOf(b);
  const same = heaviestCommonSequence(oldLines, newLines, (x, y) => (x.s === y.s ? x.s.length : 0));
  const pairs = [];
  let oldFrom = 0;
  let newFrom = 0;
  for (const [i, j] of [...same, [oldLines.length, newLines.length]]) {
    const old = oldLines.slice(oldFrom, i).flatMap((line) => line.tokens);
    const now = newLines.slice(newFrom, j).flatMap((line) => line.tokens);
    const common = heaviestCommonSequence(old, now, tokenWeight, pairWeight);
    pairs.push(...dropChancePairs(common.map(([p, q]) => [old[p], now[q]])));
    if (i < oldLines.length)
      pairs.push(...oldLines[i].tokens.map((token, k) => [token, newLines[j].tokens[k]]));
    oldFrom = i + 1;
    newFrom = j + 1;
  }
  return pairs;
}

/** The lines of a text that hold anything: { tokens, s }. */
function linesOf(src) {
  const lines = [...Map.groupBy(tokens(src), (token) => token.line).values()];
  return lines.map((line) => ({ tokens: line, s: line.map((token) => token.s).join(' ') }));
}

function tokenWeight(x, y) {
  if (x.s !== y.s) return 0;
  return LETTER.test(x.s) ? 2 + x.s.length : 0.5;
}

/** What two neighbours that stay neighbours count: a quote or a bracket stays with its word rather than with the sign behind it. */
const pairWeight = (x, y) => (LETTER.test(x.s) || LETTER.test(y.s) ? 1.2 : 1);

/** Drops what only happens to be the same: a bracket or a short word that would fly to another line. */
function dropChancePairs(pairs) {
  const shared = new Map();
  const linesOfPair = ([old, now]) => `${old.line}|${now.line}`;
  for (const pair of pairs) {
    const letters = LETTER.test(pair[0].s) ? pair[0].s.length : 0;
    shared.set(linesOfPair(pair), (shared.get(linesOfPair(pair)) ?? 0) + letters);
  }
  const partner = new Map();
  for (const [key, letters] of shared) {
    const [oldLine, newLine] = key.split('|');
    if (letters > (partner.get(newLine)?.letters ?? 0)) partner.set(newLine, { oldLine, letters });
  }
  return pairs.filter((pair) => {
    const [old, now] = pair;
    const letters = shared.get(linesOfPair(pair));
    const isPartner = partner.get(String(now.line))?.oldLine === String(old.line);
    return letters >= 8 || (isPartner && letters >= 2) || (letters > 0 && old.line === now.line);
  });
}

/** How many words of b were not in a. */
export function countNewWords(a, b) {
  const from = letterOrigins(a, b);
  const isNew = (word) => [...word[0]].some((_, k) => from[word.index + k] < 0);
  return [...b.matchAll(/\S+/g)].filter(isNew).length;
}

/** Whether any word is in both. */
export const hasCommonWord = (a, b) =>
  letterOrigins(a, b).some((origin, i) => origin >= 0 && LETTER.test(b[i]));

/** Whether what stays has to move. */
export const lettersMove = (a, b, place) =>
  letterOrigins(a, b).some((origin, i) => {
    if (origin < 0) return false;
    const [x0, y0] = place(a, origin);
    const [x1, y1] = place(b, i);
    return Math.abs(x0 - x1) + Math.abs(y0 - y1) > 0.5;
  });
