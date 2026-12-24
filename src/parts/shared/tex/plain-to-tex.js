// What an author writes plainly, '(25 - 9) / (5 - 3) = 8', to TeX: a
// slash is a fraction, a whole word is upright, x^10 has all of 10 up.

const wordSet = (words) => new Set(words.split(' '));
const FUNCTIONS = wordSet(
  'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log ln lg exp lim max min sup inf det gcd deg dim ker arg Pr',
);
const SHORT_WORDS = wordSet('of by in is at or if no as on per');
const GREEK_NAMES = wordSet(
  'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi pi rho sigma tau phi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Phi Psi Omega infty',
);
const SIGNS = {
  '<=': '\\le',
  '>=': '\\ge',
  '!=': '\\ne',
  '~=': '\\approx',
  '->': '\\to',
  '=>': '\\Rightarrow',
  '+-': '\\pm',
  '*': '\\times',
  '...': '\\dots',
  '·': '\\cdot',
  '%': '\\%',
  '−': '-',
  '#': '\\#',
  '&': '\\&',
  $: '\\$',
  '?': '{?}',
};
const BRACKETS = new Map([
  ['(', ')'],
  ['{', '}'],
  ['[', ']'],
]);
/** §3§ stands for the third value; words of three letters and more after a word belong to it. */
const TOKENS =
  /§\d+§|\\[a-zA-Z]+|\\.|<=|>=|!=|~=|->|=>|\+-|\.\.\.|\d[\d,]*(?:\.\d+)?|\.\d+|[A-Za-z]+(?: [A-Za-z]{3,})*|\s+|./gu;
/** Commands that stand between two factors, so that a fraction ends there. */
const OPERATORS = /^\\(times|cdot|approx|to|le|ge|ne|pm|quad|qquad|;|,|:|!| )$/;

/**
 * Whether the source is TeX of its own accord: a command with
 * arguments, or an environment. `own` are the names of the film.
 */
export const isTex = (source, own) =>
  /\\(left|right|begin|over|\\)/.test(source) ||
  [...source.matchAll(/\\([a-zA-Z]+)\s*[{[]/g)].some(([, name]) => !own.has(name));

const isName = (word) =>
  FUNCTIONS.has(word) || GREEK_NAMES.has(word) || word === 'sqrt' || word === 'mod';
const isTall = (tex) => /\\(frac|sqrt|sum|int)/.test(tex);

/**
 * 1,000: the comma of a number takes no room after it.
 * A comma before anything but three digits is a comma.
 */
const numberTex = (token) => token.replace(/,(?=\d{3}(?!\d))/g, '{,}').replace(/,$/, ', ');

function tokensOf(source) {
  const isPhraseWithName = (token) => /^[A-Za-z]+ /.test(token) && token.split(' ').some(isName);
  return (source.match(TOKENS) ?? []).flatMap((token) =>
    isPhraseWithName(token) ? token.split(/( )/) : [token],
  );
}

// A reader is { tokens, at }. What it reads is an item { tex, inner, factor }:
// `inner` is it without its brackets, `factor` says that a fraction may take it.

const isAtEnd = ({ tokens, at }, end) => at >= tokens.length || tokens[at] === end;
const isSpace = (token) => /^\s+$/.test(token ?? '');
const joined = (items) => items.map((item) => item.tex).join('');
/** A fraction needs no brackets round what is over or under it. */
const joinedBare = (items) =>
  items.length === 1 && items[0].inner !== undefined ? items[0].inner : joined(items);

/** Reads up to the token `end`, or all there is. */
function readList(reader, end) {
  const items = [];
  while (!isAtEnd(reader, end)) {
    const token = reader.tokens[reader.at];
    if (isSpace(token)) {
      reader.at++;
      items.push({ isGap: true });
    } else if (token === '/') {
      reader.at++;
      items.push(readFraction(reader, end, items));
    } else {
      items.push(readFactor(reader) ?? readSign(reader));
    }
  }
  return items.flatMap((item, i) => {
    if (!item.isGap) return [item];
    return isRoomNeeded(items, i) ? [{ tex: '\\;' }] : [];
  });
}

/** Whether a space of the author's is seen: beside a word, and round a % that asks what is left. */
function isRoomNeeded(items, i) {
  const [before, after] = [items[i - 1], items[i + 1]];
  if (!before || !after) return false;
  const isRest = (at) => items[at]?.isPercent && items[at - 1]?.isGap && items[at + 1]?.isGap;
  const isOf = (at) => items[at + 2]?.isWord; // 20 % of 50
  if (before.isPercent) return after.factor;
  if (after.isPercent) return isRest(i + 1) && !isOf(i + 1);
  return !!before.factor && !!after.factor && !!(before.isWord || after.isWord);
}

/**
 * After a slash: takes the factors that stand together
 * before it from the items, and reads those after it.
 */
function readFraction(reader, end, items) {
  while (isSpace(reader.tokens[reader.at])) reader.at++;
  while (items.at(-1)?.isGap) items.pop();
  const over = [];
  while (items.at(-1)?.factor) over.unshift(items.pop());
  const under = [];
  while (!isAtEnd(reader, end)) {
    const factor = readFactor(reader);
    if (!factor) break;
    under.push(factor);
  }
  return { factor: true, tex: `\\frac{${joinedBare(over)}}{${joinedBare(under)}}` };
}

function readSign(reader) {
  const token = reader.tokens[reader.at++];
  return { tex: SIGNS[token] ? `${SIGNS[token]} ` : token, isPercent: token === '%' };
}

/** One atom with all that stands up or down at it; null, and nothing read, when there is none. */
function readFactor(reader) {
  let factor = readAtom(reader);
  if (!factor) return null;
  for (;;) {
    const mark = reader.tokens[reader.at];
    if (mark !== '^' && mark !== '_') return factor;
    reader.at++;
    const minus = reader.tokens[reader.at] === '-' ? '-' : '';
    if (minus) reader.at++;
    const small = readAtom(reader) ?? { tex: '' };
    factor = { factor: true, tex: `${factor.tex}${mark}{${minus}${small.inner ?? small.tex}}` };
  }
}

function readAtom(reader) {
  const token = reader.tokens[reader.at];
  if (token === undefined) return null;
  if (BRACKETS.has(token)) return readBrackets(reader, token);
  if (token[0] === '\\') return readCommand(reader, token);
  if (/^[A-Za-z]/.test(token)) return readWord(reader, token);
  const isNumber = /^[\d.]*\d$/.test(token) || /^\d/.test(token);
  if (!isNumber && token[0] !== '§' && token !== '∞' && token !== 'π') return null;
  reader.at++;
  return { factor: true, tex: isNumber ? numberTex(token) : token };
}

function readBrackets(reader, open) {
  const close = BRACKETS.get(open);
  reader.at++;
  const inner = joined(readList(reader, close));
  const isClosed = reader.tokens[reader.at] === close;
  if (isClosed) reader.at++;
  if (open === '{') return { factor: true, tex: `{${inner}}`, inner };
  const tex = isTall(inner)
    ? `\\left${open}${inner}\\right${isClosed ? close : '.'}`
    : `${open}${inner}${isClosed ? close : ''}`;
  return { factor: true, inner: open === '(' ? inner : undefined, tex };
}

/** A colour, a value or a sign of TeX. */
function readCommand(reader, command) {
  reader.at++;
  if (reader.tokens[reader.at] !== '{') {
    return { factor: !OPERATORS.test(command), tex: `${command} ` };
  }
  reader.at++;
  const inner = joined(readList(reader, '}'));
  reader.at++;
  return { factor: true, tex: `${command}{${inner}}` };
}

function readWord(reader, word) {
  reader.at++;
  if (word === 'sqrt' && reader.tokens[reader.at] === '(') {
    return { factor: true, tex: `\\sqrt{${readAtom(reader).inner}}` };
  }
  if (FUNCTIONS.has(word) || GREEK_NAMES.has(word)) return { factor: true, tex: `\\${word} ` };
  const isUpright = word.length > 2 || SHORT_WORDS.has(word);
  return { factor: true, isWord: isUpright, tex: isUpright ? `\\text{${word}}` : word };
}

export const plainToTex = (source) => joined(readList({ tokens: tokensOf(source), at: 0 }));
