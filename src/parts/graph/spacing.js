// Numbers in a row that keep their distance.

export const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** The one move for all that lets most of them stay; null has no wish. */
export function commonShift(moves) {
  const list = moves.filter((move) => move !== null).sort((a, b) => a - b);
  const n = list.length;
  if (!n) return 0;
  const lo = list[(n - 1) >> 1];
  const hi = list[n >> 1];
  if (lo > 0) return lo;
  return hi < 0 ? hi : 0;
}

/** Places nearest to the wished ones (least squares) that keep the order and the distances. */
export function nearestInOrder(wish, weight, apart) {
  const start = [0];
  for (const distance of apart) start.push(start.at(-1) + distance);
  const averageOf = (block) => block.sum / block.weight;
  const blocks = [];
  wish.forEach((w, i) => {
    let block = { sum: (w - start[i]) * weight[i], weight: weight[i], n: 1 };
    while (blocks.length && averageOf(blocks.at(-1)) >= averageOf(block)) {
      const last = blocks.pop();
      block = {
        sum: last.sum + block.sum,
        weight: last.weight + block.weight,
        n: last.n + block.n,
      };
    }
    blocks.push(block);
  });
  return blocks
    .flatMap((block) => Array(block.n).fill(averageOf(block)))
    .map((v, i) => v + start[i]);
}
