// The words a thing goes by, and whether they are said.

/** What it says by itself, where that is its name: a bar says what is said of other bars as well. */
export const ownName = (node) => (node.def.nameless ? '' : node.text);

/** Its own name, its label, its unit. */
export function names(node) {
  const { label, unit } = node.tracks;
  const list = [ownName(node), label?.target(), ...String(unit?.target() ?? '').split('|')];
  return list
    .filter((name) => typeof name === 'string' && name && name.length < 60)
    .map((name) => name.replaceAll('\n', ' '));
}

/** Every word that is said between two moments, as one text. */
export function wordsSaid(film, from, to) {
  const words = film.lines.flatMap((line) => line.words);
  return words
    .filter((w) => w.end > from && w.start < to)
    .map((w) => w.text)
    .join(' ');
}

const singular = (word) => word.toLowerCase().replace(/(?<=\w{3})s$/, '');
/**
 * Whether these words are said: a short name exactly as
 * it is written, a longer one by all its longer words.
 */
export function isNamed(name, said) {
  const plain = name.replace(/[^\p{L}\p{N}.%-]+/gu, ' ').trim();
  const spoken = said.replace(/[^\p{L}\p{N}.%-]+/gu, ' ').replace(/[.-]+(?= |$)/g, '');
  if (!plain || ['a', 'A', 'I'].includes(plain)) return false;
  if (plain.length < 4) return ` ${spoken} `.includes(` ${plain} `);
  const heard = new Set(spoken.split(' ').map(singular));
  const words = plain.split(' ').map(singular);
  const long = words.filter((w) => w.length > 3);
  return (long.length ? long : words).every((w) => heard.has(w));
}
