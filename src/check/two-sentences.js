// Makes two sentences of one, in the text of the film file.
const CLOSE = { '(': ')', '{': '}', '[': ']' };

/** Behind the quote that ends the string which begins at `from`. */
function endOfString(source, from) {
  const quote = source[from];
  let i = from + 1;
  while (i < source.length && source[i] !== quote) i += source[i] === '\\' ? 2 : 1;
  return i + 1;
}

/** Behind the brace that closes the one before `from`. */
function endOfCode(source, from) {
  const open = ['}'];
  let i = from;
  while (i < source.length && open.length) {
    const c = source[i];
    if (c === "'" || c === '"') {
      i = endOfString(source, i);
    } else if (c === '`') {
      i = templateFrom(source, i + 1).end + 1;
    } else {
      if (CLOSE[c]) open.push(CLOSE[c]);
      else if (c === open.at(-1)) open.pop();
      i += 1;
    }
  }
  return i;
}

/** The template whose first letter is at `from`: its texts and its functions, one after the other, each with where it stands. */
function templateFrom(source, from) {
  const parts = [];
  let start = from;
  let i = from;
  while (i < source.length && source[i] !== '`') {
    if (source[i] === '\\') {
      i += 2;
      continue;
    }
    if (source[i] !== '$' || source[i + 1] !== '{') {
      i += 1;
      continue;
    }
    const end = endOfCode(source, i + 2);
    parts.push({ text: source.slice(start, i), at: start });
    parts.push({ code: source.slice(i, end), at: i });
    start = end;
    i = end;
  }
  parts.push({ text: source.slice(start, i), at: start });
  return { parts, end: i };
}

/** Where a line begins in the text. */
function startOfLine(source, line) {
  let at = 0;
  for (let n = 1; n < line; n++) at = source.indexOf('\n', at) + 1;
  return at;
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const SHOWN = 24; // letters of the function that go with the text, so that it is found again

/**
 * Cuts the sentence of a line where its second step begins.
 * @param cut { line, word } the word of that step
 * @returns {{ old: string, new: string } | null} text that stands once in the file, and what to put there; null where no clause begins there
 */
export function twoSentences(source, { line, word }) {
  const from = startOfLine(source, line);
  const said = /\bsay(?:\.\w+)?`|\bask`/.exec(source.slice(from));
  if (!said) return null;
  const { parts } = templateFrom(source, from + said.index + said[0].length);
  const beginsWith = (part) => part?.text.trim().split(/\s+/)[0] === word;
  const i = parts.findIndex((part, n) => n > 1 && part.code && beginsWith(parts[n + 1]));
  if (i < 0) return null;

  const before = parts[i - 1];
  const clause = before.text.match(/(?:, (and|but|so|then) |[:;] )([^,:;.]*)$/);
  if (!clause) return null;
  const [joint, conjunction, rest] = clause;
  if (!conjunction && !rest.trim()) return null;
  const [lastWord] = before.text.slice(0, clause.index).match(/\S*$/);
  const code = parts[i].code.slice(0, SHOWN);
  const old = `${lastWord}${joint}${code}`;
  if (source.split(old).length !== 2) return null;
  const second = conjunction ? `${capital(conjunction)} ${rest}` : capital(rest);
  return { old, new: `${lastWord}. ${second}${code}` };
}
