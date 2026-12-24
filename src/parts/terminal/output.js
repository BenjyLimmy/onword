// What a program says, as an author can write it.

import { dedent } from '../shared/mono.js';

/** Output as lines: a text, a list of lines, or a table (rows of cells, the first is its header), set in columns. */
export function linesOf(output) {
  if (output === undefined || output === null || output === '') return [];
  if (!Array.isArray(output)) return dedent(String(output)).split('\n');
  if (!Array.isArray(output[0])) return output.map(String);
  const columns = Math.max(...output.map((row) => row.length));
  const widths = Array.from({ length: columns }, (_, c) =>
    Math.max(...output.map((row) => String(row[c] ?? '').length)),
  );
  return output.map((row) =>
    row
      .map((cell, c) => String(cell).padEnd(widths[c] + 3))
      .join('')
      .trimEnd(),
  );
}
