// Which things change their place, when, and which of them go together.

const SAME_WAY_PX = 60;

const lengthOf = ([x, y]) => Math.hypot(x, y);

export const isInLayouts = (node) =>
  node.homes.length &&
  !node.nodes &&
  !node.def.rect &&
  !node.def.overlay &&
  !node.def.carrier &&
  !node.def.attach &&
  node.homes.every((home) => !home.parent || home.parent.def.layout);

export function departures(film) {
  const moments = new Map();
  for (const n of film.nodes)
    if (isInLayouts(n))
      for (const move of movesOf(n)) {
        const key = move.way.t.toFixed(3);
        moments.set(key, [...(moments.get(key) ?? []), move]);
      }
  return moments.values();
}

const movesOf = (node) =>
  node.homes.flatMap((home, i) => {
    const moves = [];
    if (i && home.d && (!node.def.layout || node.framedAt(home.t))) {
      const from = `${node.def.name} ${node.homes[i - 1].parent?.id}`;
      moves.push({ n: node, way: home, home: true, from, to: home.parent });
    }
    home.slot.keys.forEach((key, j) => {
      const a = home.slot.keys[j - 1]?.to;
      const b = key.to;
      if (key.d && a && b && lengthOf([b[0] - a[0], b[1] - a[1]]) > 8)
        moves.push({ n: node, way: key, from: home.parent?.id, to: home.parent });
    });
    return moves;
  });

/**
 * Those that go together, as one thing: from one place, the same way; and where no new picture is
 * shown, all that change their home.
 */
export function groupsOf(moves, ends, shown) {
  const groups = [];
  for (const move of moves) {
    const [a, b] = ends.map((e) => e.get(move.n));
    const way =
      a && b ? [(b.x0 + b.x1 - a.x0 - a.x1) / 2, (b.y0 + b.y1 - a.y0 - a.y1) / 2] : [0, 0];
    const size = a ? ((a.x1 - a.x0) * (a.y1 - a.y0)) / (1920 * 1080) : 0;
    const group = groups.find(
      (g) => (!shown && g.home && move.home) || (g.from === move.from && goAlike(g, move.to, way)),
    );
    if (group) {
      group.moves.push(move);
      group.list.push(move.n);
      group.size = Math.max(group.size, size);
    } else
      groups.push({
        from: move.from,
        to: move.to,
        home: move.home,
        moves: [move],
        list: [move.n],
        way,
        size,
      });
  }
  return groups;
}

/** The same way, or equal things that go to a place each, as pods to their nodes. */
function goAlike(group, to, way) {
  const [x, y] = group.way;
  if (lengthOf([x - way[0], y - way[1]]) < SAME_WAY_PX) return true;
  return group.to !== to && x * way[0] + y * way[1] > 0.8 * lengthOf(group.way) * lengthOf(way);
}
