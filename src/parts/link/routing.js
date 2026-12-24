// The choice of ways for all lines of a moment together.

import { bestSpot } from '../shared/way-words.js';
import { endInFrame } from './aims.js';
import { candidateWays } from './candidates.js';
import { clashCost, priceWay, touchingLength } from './cost.js';
import { byLengthAndPlace } from './obstacles.js';
import { spreadEnds } from './spread-ends.js';

const MOST_ROUNDS = 4;

const isLoop = (line) => line.a.node === line.b.node;

/** Gives every line of this moment its `way` and `path`. */
export function routeLines(lines, frame, at) {
  const between = lines.filter((line) => !isLoop(line)).sort(byLengthAndPlace);
  chooseWays(between, frame);
  for (const line of between) {
    const { lane, sa, sb } = line;
    line.way = {
      ...line.way,
      lane,
      ...(sa !== undefined && { sa }),
      ...(sb !== undefined && { sb }),
    };
    delete line.way.paths;
    endInFrame(line, at);
  }
  for (const line of lines.filter(isLoop)) chooseLoop(line, lines, frame);
}

/** All lines of one moment together. Each first takes the way that is best for it alone, and lines that end at one side get their places there; then, where two of them still cross
 * or run on each other, one after the other tries its other ways. `lines` stand in an order that comes from where they are: so it does not matter which was made first. */
function chooseWays(lines, frame) {
  for (const line of lines) {
    line.ways = candidateWays(line);
    for (const way of line.ways) {
      line.way = way;
      way.alone = priceWay(line, frame).cost;
    }
    line.way = line.ways.reduce((p, q) => (q.alone < p.alone ? q : p));
  }
  const costOfAll = () => {
    spreadEnds(lines, frame);
    return lines.reduce((sum, line, i) => {
      const clashes = lines.slice(i + 1).reduce((n, other) => n + clashCost(line, other), 0);
      return sum + line.cost + clashes;
    }, 0);
  };
  let cost = costOfAll();
  let before = Infinity;
  for (let round = 0; round < MOST_ROUNDS && cost < before - 1; round++) {
    before = cost;
    for (const line of lines) cost = tryOtherWays(line, lines, cost, costOfAll);
  }
}

/** Gives a line that clashes with others the way with which all together cost least. Returns that cost. */
function tryOtherWays(line, lines, cost, costOfAll) {
  const { way: first, ways } = line;
  const clashes = lines.reduce((n, other) => n + (other === line ? 0 : clashCost(line, other)), 0);
  const tooMuch = clashes + line.cost - first.alone;
  if (tooMuch < 1) return cost;
  let best = first;
  let least = cost;
  for (const way of ways) {
    if (way === best || way.alone >= first.alone + tooMuch) continue;
    line.way = way;
    const total = costOfAll();
    if (total < least - 1) {
      least = total;
      best = way;
    }
  }
  line.way = best;
  costOfAll();
  return least;
}

/** Round one thing: where there is room for the words, clear of the other lines. */
function chooseLoop(line, lines, frame) {
  const others = lines.filter((other) => other.path && other !== line).map((other) => other.path);
  const solid = [...line.solid, line.a.box];
  let best = null;
  for (const candidate of candidateWays(line)) {
    const way = { ...candidate, lane: line.lane };
    line.way = way;
    const { path } = priceWay(line, frame);
    const spot = line.words && bestSpot(path, line.words, { solid, ways: others, frame });
    const cost = line.cost + touchingLength(path, others, 5) * 40 + (spot ? spot.cost * 4 : 0);
    if (!best || cost < best.cost) best = { cost, way, path };
  }
  Object.assign(line, best);
  delete line.way.paths;
}
