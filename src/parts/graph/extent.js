// How far an arrangement of a graph reaches.

/** From the outermost node to a line that goes round the outside, and from that to the next. */
export const OUTER_LINE_PX = 62;
export const OUTER_STEP_PX = 40;
const OUTER_WORDS_PX = 60;

/** How far everything reaches in all the states, with room for lines that go round the outside: { from, to } are [along, across], `rim` is where the nodes end. */
export function extentOf(level, states, plan, isMeant = () => true) {
  const from = [Infinity, Infinity];
  const to = [-Infinity, -Infinity];
  states.forEach((state, k) => {
    if (!isMeant(state)) return;
    for (const [id, at] of level.places[k]) {
      const size = state.size.get(id);
      if (!size || !state.here.has(id)) continue;
      [size.m, size.c].forEach(([before, after], axis) => {
        from[axis] = Math.min(from[axis], at[axis] - before);
        to[axis] = Math.max(to[axis], at[axis] + after);
      });
    }
  });
  if (!Number.isFinite(from[0])) return { from: [0, 0], to: [200, 88], rim: 88 };
  from[0] -= plan.column;
  const rim = [from[1], to[1]];
  if (!level.back) return { from, to, rim };
  plan.outer ??= outerLines(level, states);
  from[1] -= roomOutside(plan.outer, -1);
  to[1] += roomOutside(plan.outer, 1);
  return { from, to, rim };
}

function roomOutside(outer, side) {
  const lines = [...outer.values()].filter((line) => line.side === side);
  if (!lines.length) return 0;
  const words = lines.some((line) => line.words) ? OUTER_WORDS_PX : 0;
  return OUTER_LINE_PX + OUTER_STEP_PX * (lines.length - 1) + words;
}

/** The lines that go back over several layers, round the outside: on which `side`, as which of them (`n`), and whether something stands `beyond` the one end and the other. */
function outerLines({ back, rank, places }, states) {
  const isBeyond = (id, side) =>
    states.some(
      (state, k) =>
        state.here.has(id) &&
        [...places[k]].some(
          ([other, at]) =>
            other !== id &&
            state.size.has(other) &&
            rank.get(other) === rank.get(id) &&
            (at[1] - places[k].get(id)[1]) * side > 0,
        ),
    );
  const outer = new Map();
  const count = { [-1]: 0, 1: 0 };
  for (const { key, a, b, words } of back) {
    if (a === b || rank.get(a) - rank.get(b) < 2) continue;
    const cost = (side) => isBeyond(a, side) + isBeyond(b, side);
    const side = cost(1) <= cost(-1) ? 1 : -1;
    outer.set(key, { side, n: count[side], beyond: [isBeyond(a, side), isBeyond(b, side)], words });
    count[side]++;
  }
  return outer;
}
