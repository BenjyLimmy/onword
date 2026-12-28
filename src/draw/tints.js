// The words that a film gave a colour, found in a text.

const EDGE = { before: '(?<![\\p{L}\\p{N}_])', after: '(?![\\p{L}\\p{N}_])' };
/** What stands before a word and turns it into its opposite: the colour would say what the words deny. */
const DENIED = /(?<![\p{L}\p{N}_])(?:not|no)\s+$/iu;
const escaped = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * @param {Map<string, string>} tints from each word, or words together, to its hue. The longest is found first, so that words together win over one of them
 * @returns {(text: string) => { from: number, to: number, hue: string }[]} where they lie, but for a word behind "not" or "no"
 */
export function tintFinder(tints) {
  if (!tints.size) return () => [];
  const words = [...tints.keys()].sort((a, b) => b.length - a.length).map(escaped);
  const pattern = new RegExp(`${EDGE.before}(${words.join('|')})${EDGE.after}`, 'gu');
  return (text) =>
    [...text.matchAll(pattern)]
      .filter(({ index }) => !DENIED.test(text.slice(0, index)))
      .map(({ 0: word, index }) => ({
        from: index,
        to: index + word.length,
        hue: tints.get(word),
      }));
}
