// The three assertions of these tests. Numbers read off a picture are compared with a slack in px or in seconds.

export function ok(value, message) {
  if (!value) throw new Error(message);
}

/** Two values that are written the same way in JSON. */
export function same(actual, expected, message = '') {
  const [got, wanted] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (got !== wanted)
    throw new Error(`${message} expected ${wanted?.slice(0, 200)}, got ${got?.slice(0, 200)}`);
}

export function near(actual, expected, slack = 0.02, message = '') {
  if (!(Math.abs(actual - expected) <= slack))
    throw new Error(`${message} expected ${expected}, got ${actual}`);
}
