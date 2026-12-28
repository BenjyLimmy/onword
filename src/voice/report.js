// What an author is told about words the voice does not know or cannot say.

const HOW = {
  letters: 'read letter by letter',
  'letters and digits': 'letters and digits, read as',
  guessed: 'said as an English reader would guess',
};
// faults that no spelling mends
const OF_THE_SENTENCE = /pause|stop|cut off|runs|pace|pitch|sound (before|after)/;

const asKey = (word) => (/^[A-Za-z_]\w*$/.test(word) ? word : `'${word}'`);
const bare = (word) => word?.replace(/^\W+|\W+$/g, '') ?? '';
const holds = (text, word) =>
  text.split(/\s+/).some((written) => bare(written).replace(/['’]s$/, '') === word);

function describe(why, words) {
  if (why === 'letters and digits')
    return `${HOW[why]} ${words.map(({ say, word }) => `"${say}" (${word})`).join(', ')}`;
  return `${words.map(({ word }) => word).join(', ')}: ${HOW[why]}`;
}

/** Before anything is spoken: words no list knows, how they will be said, and what changes that. */
export function unsure(voice, lines) {
  const script = voice.script ?? lines;
  const open = script.filter((_, i) => !voice.lines[i] || voice.lines[i].faults.length);
  const words = (voice.guessed ?? []).filter(({ word }) =>
    open.some(({ text }) => holds(text, word)),
  );
  if (!words.length) return [];
  const told = Object.keys(HOW)
    .map((why) => [why, words.filter((word) => word.why === why)])
    .filter(([, some]) => some.length)
    .map(([why, some]) => describe(why, some));
  const terms = words.map(({ word, say }) => `${asKey(word)}: '${say.replace(/'/g, "\\'")}'`);
  return [
    `words the voice does not know: ${told.join('; ')}`,
    `  if one is said otherwise, change its spelling here and put it into the film: film(title, { terms: { ${terms.join(', ')} } }, ...)`,
  ];
}

function sentenceProblem(name, why, often) {
  const at = name ? ` at "${name}"` : '';
  return {
    what: `the voice fails here${at}: ${why}, ${often}`,
    fix: 'word the sentence differently',
  };
}

const SHORT = /(n['’]t|['’](re|ve|ll|m|d))$/i;
const PRONOUN = /^(I|you|he|she|it|we|they|that|there|what|who)$/i;
const SHORTENED = /^(am|are|is|have|has|had|will|would|not)$/i;

/** "you are" is often said "you're", and the other way: then no spelling helps, but the other form does. */
function otherForm(name, text) {
  if (SHORT.test(name)) return `write the long form of "${name}"`;
  const words = text.split(/\s+/).map(bare);
  const before = words[words.indexOf(name) - 1] ?? '';
  if (!SHORTENED.test(name) || !(PRONOUN.test(before) || /^not$/i.test(name))) return null;
  return `write "${before} ${name}" in its short form`;
}

/** S3, F5: at the beginning of a sentence the voice leaves the letter out and says "three"; inside one it says it. */
const LETTER_AND_FIGURE = /^[A-Z]\d+$/;

const beginsSentence = (name, text) =>
  text
    .split(/(?<=[.?!])\s+/)
    .some((sentence) => bare(sentence.trim().split(/\s+/)[0]).replace(/['’]s$/, '') === name);

function wordProblem(name, why, often, terms, text) {
  const heard = why.match(/'([^']+)'/)?.[1] ?? why;
  const tried = Object.entries(terms).find(
    ([key]) => key.toLowerCase() === name.toLowerCase(),
  )?.[1];
  const what = `the voice cannot say "${name}": it is heard as "${heard}", ${often}`;
  if (LETTER_AND_FIGURE.test(name) && beginsSentence(name, text)) {
    const fix = `do not begin the sentence with it, there the voice loses its letter. Put words before it: "The event from ${name} ..."`;
    return { what, fix };
  }
  const other = otherForm(name, text);
  if (other) return { what, fix: `${other}, or word the sentence differently` };
  const write = tried
    ? `"${tried.say ?? tried}" does not help; write another spelling`
    : 'write how it sounds';
  return {
    what,
    fix: `${write} in small letters, one syllable after the other: film(title, { terms: { ${asKey(name)}: '...' } }, ...). Or use another word`,
  };
}

const BEGINS_WITH_ITS_VERB =
  /^((so|and|but|then|now) )*(is|are|was|were|am|do|does|did|has|have|had|can|could|will|would|shall|should|may|might|must)(n['’]t)? /i;

/** Questions whose end rises in no take, each as one line. They refuse nothing, but other words help. */
export function soundsLikeStatement({ lines, script }) {
  return lines.flatMap(({ flat, takes }, i) =>
    flat.map((question) => {
      const words = BEGINS_WITH_ITS_VERB.test(question)
        ? 'use other words'
        : 'word it as a question, "Is it ...?" or "Does it ...?"';
      const nod = /\bright\W*$/i.test(question)
        ? ', and do not end it on "right", which is heard as "..., right?"'
        : '';
      return `line ${script[i].line}: "${question}" sounds like a statement: its end does not rise in any of ${takes} takes. The best one is used. To mend it, ${words}${nod}`;
    }),
  );
}

function twoWaysProblem({ word, lines: [first, second], heard }, script) {
  return {
    line: script[first].line,
    key: `voice two ways ${word}`,
    what: `the voice says "${word}" in two ways: "${heard[0]}" here, "${heard[1]}" on line ${script[second].line}`,
    fix: `write how it sounds, in small letters: film(title, { terms: { ${asKey(word)}: '...' } }, ...)`,
  };
}

/** What the voice could not say, or cannot, as problems of the film file. */
export function unsaid(voice, lines, terms = {}) {
  const script = voice.script ?? lines;
  const refused = (voice.refused ?? []).map(({ index, what, fix }) => ({
    line: script[index].line,
    key: `voice refuses ${index}`,
    what,
    fix,
  }));
  const spokenTerms = voice.terms ?? terms;
  const faults = voice.lines.flatMap((spoken, i) =>
    (spoken?.faults ?? []).map(([word, why, times]) => {
      const name = bare(word);
      const often = `in ${times} of ${spoken.takes} takes`;
      const problem =
        name && !OF_THE_SENTENCE.test(why)
          ? wordProblem(name, why, often, spokenTerms, script[i].text)
          : sentenceProblem(name, why, often);
      return { line: script[i].line, key: `voice ${name}`, ...problem };
    }),
  );
  return [...refused, ...faults, ...(voice.ways ?? []).map((way) => twoWaysProblem(way, script))];
}
