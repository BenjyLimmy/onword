// Words that go while others come in the same place: both are half pale there, and neither can be read. At rest nothing shows it.
import { lineOf } from '../problems.js';
import { commonOf, hasLetters, isSolid, itemsOf, shareIn } from './drawn-items.js';
import { inSeconds } from './wording.js';

const STEP_S = 0.05; // from one look to the next
const LEAST_S = 0.15; // what is over sooner is not seen
const PALE = [0.2, 0.95]; // of its strength
const SHARE = 0.3; // of the smaller one that lies on the other
const STILL_PX = 2; // what goes further than that from one look to the next is on its way

const areaOf = ({ x0, y0, x1, y1 }) => (x1 - x0) * (y1 - y0);
const isPale = ({ alpha }) => alpha > PALE[0] && alpha < PALE[1];

/** The seconds in which something comes while something else goes. */
function looks(film) {
  const [goes, comes] = [[], []];
  for (const { seen } of film.nodes) {
    for (const { t, d, to } of seen.keys) if (d > 0) (to > 0 ? comes : goes).push([t, t + d]);
  }
  const times = new Set();
  for (const [from, to] of goes) {
    for (const [a, b] of comes) {
      if (a >= to || b <= from) continue;
      const last = Math.min(b, to);
      for (let n = Math.ceil(Math.max(a, from) / STEP_S); n * STEP_S <= last; n++) times.add(n);
    }
  }
  return [...times].sort((a, b) => a - b);
}

/** The words that are half pale at t and lie bare: nothing solid is drawn over them. */
function paleWords(film, t) {
  const items = film
    .drawn(t)
    .filter(({ op }) => op)
    .flatMap((entry) => itemsOf(entry).map((item) => ({ ...item, node: entry.node })));
  return items.filter(
    (item, i) =>
      item.kind === 'text' &&
      hasLetters(item.text) &&
      isPale(item) &&
      !items.slice(i + 1).some((over) => isSolid(over) && shareIn(over, item) > SHARE),
  );
}

function liesOn(a, b) {
  const [w, h] = commonOf(a, b);
  return w > 0 && h > 0 && w * h > SHARE * Math.min(areaOf(a), areaOf(b));
}

/** The words that stood in the same place at the look before, each with how much stronger it has become. */
const standing = (now, before) =>
  now.flatMap((word) => {
    const was = before.find(
      ({ node, text, x0, y0 }) =>
        node === word.node &&
        text === word.text &&
        Math.abs(x0 - word.x0) < STILL_PX &&
        Math.abs(y0 - word.y0) < STILL_PX,
    );
    return was ? [{ ...word, grows: word.alpha - was.alpha }] : [];
  });

/** Pairs of words, one that goes and one that comes, each with its looks. */
function pairsIn(film) {
  const pairs = new Map();
  let before = [];
  for (const n of looks(film)) {
    const now = paleWords(film, n * STEP_S);
    const words = standing(now, before);
    for (const old of words.filter(({ grows }) => grows < 0)) {
      for (const fresh of words.filter(({ grows }) => grows > 0)) {
        if (old.node === fresh.node || old.text === fresh.text || !liesOn(old, fresh)) continue;
        const key = `${old.node.id} ${old.text} ${fresh.node.id} ${fresh.text}`;
        const pair = pairs.get(key) ?? { old, fresh, t: n * STEP_S, count: 0 };
        pair.count += 1;
        pairs.set(key, pair);
      }
    }
    before = now;
  }
  return [...pairs.values()].filter(({ count }) => count * STEP_S > LEAST_S - 0.01);
}

/** What is so only at the change of one text for another: of several at one word the first is named. @returns {{ line, t, text, fix }[]} */
export function wordsInTurn(film) {
  const told = new Map();
  for (const { old, fresh, t, count } of pairsIn(film)) {
    const line =
      film.cues.findLast((cue) => cue.from <= t + 0.01)?.source ?? lineOf(fresh.node.site);
    if (told.has(line)) continue;
    told.set(line, {
      line,
      t,
      text: `"${old.text}" goes while "${fresh.text}" comes in the same place: for ${inSeconds(count * STEP_S)} they lie on each other, and neither can be read`,
      fix: 'let the first go at an earlier word, or keep one text and change its words',
    });
  }
  return [...told.values()];
}
