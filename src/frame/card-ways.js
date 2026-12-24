// The way of a card from one list into another.
import { setClock } from '../time/index.js';

/**
 * Straight out, over to the height of its place between the two, and straight in, so that it covers
 * nothing that stands in them.
 */
export function crossBetweenLists(film, { place, extent, presence }) {
  const cards = film.nodes.filter((node) => node.def.card);
  const lists = new Set(
    cards
      .flatMap((node) => node.homes.map((home) => home.parent))
      .filter((node) => node && !node.def.layout),
  );
  const boxAt = (find, node, t) => {
    setClock(t);
    return { ...find(node) };
  };
  for (const node of cards)
    node.homes.forEach((home, i) => {
      const from = node.homes[i - 1]?.parent;
      const to = home.parent;
      if (!isBetweenLists(home, from, to)) return;
      const start = { list: boxAt(extent, from, home.t), card: boxAt(place, node, home.t) };
      const arrival = home.t + home.d;
      const end = { list: boxAt(extent, to, arrival), card: boxAt(place, node, arrival) };
      const others = [...lists]
        .filter((node) => node !== from && node !== to && node.homes.length && presence(node) > 0.5)
        .map((x) => ({ ...extent(x) }));
      const axis = apartAlong(start.list, end.list);
      if (axis) home.pass = passAlong(axis, start, end, others);
    });
}

const isBetweenLists = (home, from, to) =>
  home.d && !home.bend && from && to && from !== to && !from.def.layout && !to.def.layout;

function apartAlong(a, b) {
  if (a.x + a.w * a.k < b.x || b.x + b.w * b.k < a.x) return 'x';
  return a.y + a.h * a.k < b.y || b.y + b.h * b.k < a.y ? 'y' : null;
}

/**
 * The shares of the way along this axis at which the card is out of its list, and at which it goes
 * into the other.
 */
function passAlong(axis, start, end, others) {
  const [size, other, high] = axis === 'x' ? ['w', 'y', 'h'] : ['h', 'x', 'w'];
  const middle = (r) => r[axis] + (r[size] * r.k) / 2;
  const edge = (r, side) => (side > 0 ? r[axis] + r[size] * r.k : r[axis]);
  const [from, to] = [middle(start.card), middle(end.card)];
  const way = Math.sign(to - from);
  const spare = 0.2 * way * start.card[size] * start.card.k;
  const ends = [start.card, end.card];
  const top = Math.min(...ends.map((r) => r[other]));
  const low = Math.max(...ends.map((r) => r[other] + r[high] * r.k));
  const inTheWay = others.filter(
    (r) =>
      r[other] < low &&
      r[other] + r[high] * r.k > top &&
      (edge(r, -way) - edge(start.list, way)) * way > 0,
  );
  const [first] = [end.list, ...inTheWay].map((r) => edge(r, -way)).sort((u, v) => (u - v) * way);
  const share = (at) => (at - from) / (to - from);
  let [a, b] = [share(edge(start.list, way) + spare), share(first - spare)];
  const between = (a + b) / 2;
  if (b - a < 0.24) [a, b] = [between - 0.12, between + 0.12];
  return { axis, a: Math.max(0, a), b: Math.min(1, b) };
}
