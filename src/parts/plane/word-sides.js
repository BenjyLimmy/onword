// Finds, once for the film, at which side of its tip each vector has its words.
import { amount, mix } from '../../part/index.js';
import { ownerOf } from '../shared/plot.js';
import { restMoments } from '../shared/readings.js';

const LINE_HIGH = 42;

const wordsMeet = (a, b) =>
  Math.abs(a.cx - b.cx) < a.hw + b.hw + 6 && Math.abs(a.cy - b.cy) < LINE_HIGH;

/** Whether an arrow runs through the box of some words. */
function runsThrough(arrow, up, words) {
  const [x0, y0] = up.at(...arrow.tail());
  const [x1, y1] = up.at(...arrow.tip());
  for (let i = 0; i <= 12; i++) {
    const isNear =
      Math.abs(mix(x0, x1, i / 12) - words.cx) < words.hw + 6 &&
      Math.abs(mix(y0, y1, i / 12) - words.cy) < 24;
    if (isNear) return true;
  }
  return false;
}

/** The words of a vector at this moment, as `wordsPlace` gives them; null when it has none. */
function wordsNow(pen, node, up) {
  const s = node.read();
  const text = node.textNow(s);
  if (!amount(text)) return null;
  const [tipX, tipY] = up.at(...node.tip());
  const [tailX, tailY] = up.at(...node.tail());
  return node.wordsPlace(pen, s, up, text, tipX - tailX, tipY - tailY);
}

/**
 * Adds what each seat of the nth vector's words costs at
 * this moment: words on words 2, a vector through them 1.
 */
function addCostsNow(costs, pen, film, vectors, nth) {
  const node = vectors[nth];
  if (film.presence(node) < 0.05) return;
  film.place(node);
  const plane = ownerOf(node);
  const near = vectors.filter((other) => ownerOf(other) === plane && film.presence(other) > 0.05);
  const taken = near
    .filter((other) => vectors.indexOf(other) < nth)
    .map((other) => wordsNow(pen, other, plane.s))
    .filter(Boolean);
  for (const seat of costs.keys()) {
    node.seat = seat;
    const words = wordsNow(pen, node, plane.s);
    if (!words) return;
    for (const other of taken) {
      if (wordsMeet(other, words)) costs[seat] += 2;
    }
    for (const other of near) {
      if (runsThrough(other, plane.s, words)) costs[seat] += 1;
    }
  }
}

/**
 * Each takes the side where its words meet the fewest
 * arrows, and the fewest words of the vectors before it.
 */
export function chooseSides(film, setClock, vectors) {
  const pen = film.pen();
  const times = restMoments(film);
  for (let t = 0.1; t < film.duration; t += 0.25) times.push(t);
  vectors.forEach((node, nth) => {
    const costs = [0, 0.05, 0.1].map((cost) => cost * times.length);
    for (const t of times) {
      setClock(t);
      addCostsNow(costs, pen, film, vectors, nth);
    }
    node.seat = costs.indexOf(Math.min(...costs));
  });
}
