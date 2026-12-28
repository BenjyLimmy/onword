const LINGER_S = 0.25;
const APART_S = 0.02;
/** Before each sentence of the learner: whoever reads does not hear that it is another voice. */
const OTHER_VOICE = '– ';
const SENTENCE_END = /[.?!]["')\]]*$/;

export function sentencesOf(words) {
  const sentences = [];
  let from = 0;
  words.forEach((word, i) => {
    const isLast = i === words.length - 1;
    if (!isLast && !SENTENCE_END.test(word.text)) return;
    sentences.push(words.slice(from, i + 1));
    from = i + 1;
  });
  return sentences;
}

/** One subtitle a sentence, from its first word until shortly after its last. Where two speak, those of `ask` have a dash. */
export function subtitles(lines) {
  const isOfTwo = lines.some(({ who }) => who !== lines[0].who);
  const list = lines.flatMap(({ who, words }) =>
    sentencesOf(words).map((sentence) => ({
      from: sentence[0].start,
      to: sentence.at(-1).end + LINGER_S,
      text: `${isOfTwo && who === 'learner' ? OTHER_VOICE : ''}${sentence.map(({ text }) => text).join(' ')}`,
    })),
  );
  return list.map((subtitle, i) => {
    const latest = (list[i + 1]?.from ?? Infinity) - APART_S;
    return { ...subtitle, to: Math.min(subtitle.to, latest) };
  });
}
