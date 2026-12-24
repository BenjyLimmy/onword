/** Every two things of a list, each pair once. */
export const pairsOf = (list) =>
  list.flatMap((one, i) => list.slice(i + 1).map((other) => [one, other]));
