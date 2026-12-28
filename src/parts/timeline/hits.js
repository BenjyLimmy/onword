// What a line does to the bars of a row that it crosses: which of them is lost there, and what comes later because of it.

/** Two moments closer than this are one. */
const SAME = 1e-6;

/**
 * The bars of a row, [{ from, to }], after these lines: [{ at, cut, again, share }]. What is under way `at` a line and
 * not done at its `cut` is lost. With `again` it begins there once more, and all behind it is so much later; without it
 * the row ends there. `share`, 0 to 1: how far that has come.
 * Gives { until, bars: [{ from, to, lost: [{ from, to, share }], again, over }] }: at `until` the row ends.
 */
export function afterLines(bars, lines) {
  const list = bars.map(({ from, to }) => ({ from, to, lost: [], again: 0, over: 0 }));
  let until = Infinity;
  const inOrder = lines.filter(({ share }) => share > 0).sort((a, b) => a.at - b.at);
  for (const line of inOrder) {
    if (line.at >= until) continue;
    if (line.again) beginAgain(list, line);
    else until = endAt(list, line);
  }
  return { until, bars: list };
}

/** The place in the list of what is lost at a line. What is done in the time that was left is not. */
const lostAt = (list, { at, cut }) =>
  list.findIndex(({ from, to }) => from < at - SAME && to > at + SAME && to > cut + SAME);

function lose(bar, { cut, share }) {
  const late = (cut - bar.from) * share;
  bar.lost.push({ from: bar.from, to: cut, share });
  bar.from = cut;
  return late;
}

function beginAgain(list, line) {
  const i = lostAt(list, line);
  if (i < 0) return;
  const late = lose(list[i], line);
  list[i].to += late;
  list[i].again = line.share;
  for (const next of list.slice(i + 1)) {
    next.from += late;
    next.to += late;
  }
}

/** The row ends there, also between two bars; not where the one under way is done in the time that was left. */
function endAt(list, line) {
  const i = lostAt(list, line);
  if (i < 0 && line.cut > line.at + SAME) return Infinity;
  if (i >= 0) lose(list[i], line);
  for (const bar of list) if (bar.from >= line.at - SAME) bar.over = line.share;
  return line.cut;
}
