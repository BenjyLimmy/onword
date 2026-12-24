// What the voice leaves out or cannot read.

const SIGNS = {
  '×': 'times',
  '*': 'times',
  '→': 'to',
  '=': 'is',
  '≠': 'is not',
  '<': 'less than',
  '>': 'more than',
  '≤': 'at most',
  '≥': 'at least',
  '&': 'and',
  '+': 'plus',
  '−': 'minus',
  '÷': 'divided by',
  '≈': 'about',
  '~': 'about',
  '²': 'squared',
  '³': 'cubed',
  '^': 'to the power of',
  '√': 'the root of',
  π: 'pi',
  '|': 'or',
};

/**
 * What the voice leaves out or cannot read in a written
 * word: `[what, repair]`, or nothing when it can be said.
 */
export function unsayable(text) {
  const word = text.replace(/^[("'`]+|[.,:;?!)"'`]+$/g, '');
  const sign = [...word].find((c) => c in SIGNS);
  if (sign) {
    return [
      `the voice does not say the "${sign}"${word === sign ? '' : ` in "${word}"`}`,
      `write it as a word: ${SIGNS[sign]}`,
    ];
  }
  if (/^\d+\/\d+$/.test(word)) {
    return [
      `the voice reads "${word}" as two numbers with a slash`,
      'write it as words: half, two thirds, three of five',
    ];
  }
  if (
    /^\d+(\.\d+){2,}$/.test(word) ||
    /:\/\//.test(word) ||
    (word.match(/(?<=[\p{L}\p{N}])[./\\](?=[\p{L}\p{N}])/gu) ?? []).length > 2
  ) {
    return [
      `"${word}" is too long to be listened to`,
      'say what it is (this address, the full name) and show it at that word',
    ];
  }
  return null;
}
