// Sentences that only take time.
const NUMBERS = [
  ...['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  ...['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen'],
  ...['sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'],
];

/** So many words: 'one two three', and after twenty from the beginning. */
export const words = (count) =>
  Array.from({ length: count }, (_, i) => NUMBERS[i % NUMBERS.length]).join(' ');
