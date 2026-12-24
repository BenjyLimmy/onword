// The documents of the parts are plain text for a terminal: this finds the code in them and marks it for a page.

const CLOSING = { '(': ')', '[': ']', '{': '}' };

/** What starts with code: a call or a verb, an option with its value, a list or an object, a word in quotes. */
const CALL = /(?:[A-Za-z$][\w$]*(?:\.[a-z][\w$]*)*|(?:\.[a-z][\w$]*)+)\(/y;
const VERB = /[a-z]*(?:\.[a-z][\w$]*)+/y;
const OPTION = /[a-z][A-Za-z]*: (?=['[{(\d-]|true\b|false\b|null\b)/y;
const QUOTED = /'[^'\n]+'/y;
const WORD = /true|false|null|-?\d(?:[\d.]*\d)?/y;
const MARKED = /`[^`]+`/y; // by whoever wrote the document

const matchAt = (pattern, text, at) => {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0] ?? '';
};

/** The place behind the bracket that closes the one at `at`; what stands in quotes does not count. */
function behindBracket(text, at) {
  const open = [];
  for (let i = at; i < text.length; i++) {
    const quoted = matchAt(QUOTED, text, i);
    if (quoted) i += quoted.length - 1;
    else if (CLOSING[text[i]]) open.push(CLOSING[text[i]]);
    else if (text[i] === open.at(-1)) open.pop();
    if (!open.length) return i + 1;
  }
  return at;
}

/** Where the value that starts at `at` ends. */
function behindValue(text, at) {
  if (CLOSING[text[at]]) {
    const end = behindBracket(text, at);
    return text.startsWith(' => ', end) ? behindValue(text, end + 4) : end;
  }
  const value = matchAt(QUOTED, text, at) || matchAt(WORD, text, at) || matchAt(VERB, text, at);
  let end = at + value.length;
  while (text.startsWith("|'", end)) end += 1 + matchAt(QUOTED, text, end + 1).length;
  return end;
}

/** Where the code that starts at `at` ends; `at` itself when none starts there. */
function behindCode(text, at) {
  const call = matchAt(CALL, text, at);
  if (call) {
    let end = behindBracket(text, at + call.length - 1);
    if (end === at + call.length - 1) return at;
    for (let next = end; next !== -1; ) {
      end = next;
      const more = matchAt(/\.[a-z][\w$]*\(/y, text, end);
      next = more ? behindBracket(text, end + more.length - 1) : -1;
    }
    return end;
  }
  const verb = matchAt(VERB, text, at);
  if (verb) return at + verb.length;
  const option = matchAt(OPTION, text, at);
  if (option) return behindValue(text, at + option.length);
  if (text[at] === '[' || text[at] === '{') return behindBracket(text, at);
  return at + matchAt(QUOTED, text, at).length;
}

const ESCAPED = /[\\`*_<>[\]|~#]/;

const asCode = (code) => (code.includes('`') ? `\`\` ${code} \`\`` : `\`${code}\``);

/** One line of a document as markdown. */
export function marked(line) {
  let out = '';
  let i = 0;
  while (i < line.length) {
    const already = matchAt(MARKED, line, i);
    const starts = i === 0 || /[\s("]/.test(line[i - 1]);
    const end = starts ? behindCode(line, i) : i;
    if (already) {
      out += already;
      i += already.length;
    } else if (end > i) {
      out += asCode(line.slice(i, end));
      i = end;
    } else {
      out += ESCAPED.test(line[i]) ? `\\${line[i]}` : line[i];
      i += 1;
    }
  }
  return out;
}
