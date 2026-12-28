// What is not as it should be only for a moment in a sentence: it leaves and comes back, or turns red and back. The frame at the end of the sentence is right again, so nobody finds it there.
import { called, short } from '../problems.js';
import { hasLetters, itemsOf } from './drawn-items.js';

const LOOK_S = 0.1;
const LEAST_LOOKS = 3; // so long it is gone, or red
const SEEN = 0.5; // of its strength

const isRed = ({ fill, stroke }) => [fill, stroke].some((hue) => /^red\b/.test(String(hue)));

/** What is seen at t: the words, and how many things of each part are red. */
function lookAt(film, t) {
  const words = new Set();
  const red = new Map();
  for (const entry of film.seen(t)) {
    if (!entry.op) continue;
    for (const item of itemsOf(entry)) {
      if (item.alpha < SEEN) continue;
      if (item.kind === 'text' && hasLetters(item.text)) words.add(item.text);
      if (isRed(item)) red.set(entry.node, (red.get(entry.node) ?? 0) + 1);
    }
  }
  return { words, red };
}

/** Whether so many looks one after the other pass the test. */
function lasts(looks, test) {
  let count = 0;
  return looks.some((look) => {
    count = test(look) ? count + 1 : 0;
    return count >= LEAST_LOOKS;
  });
}

const MOST = 3; // names that are told
const named = (what, names) =>
  names.length
    ? [
        `${what}: ${names.slice(0, MOST).join(', ')}${names.length > MOST ? ` and ${names.length - MOST} more` : ''}`,
      ]
    : [];

/**
 * @param {number} from when the first change of a sentence begins
 * @param {number} to when the last one is over
 * @returns {string[]} what is so only for a moment between them
 */
export function fleeting(film, from, to) {
  const count = Math.max(2, Math.ceil((to - from) / LOOK_S));
  const looks = Array.from({ length: count + 1 }, (_, i) =>
    lookAt(film, from + ((to - from) * i) / count),
  );
  const [first, last] = [looks[0], looks.at(-1)];
  const gone = [...first.words].filter(
    (text) => last.words.has(text) && lasts(looks, ({ words }) => !words.has(text)),
  );
  const reddened = [...new Set(looks.flatMap(({ red }) => [...red.keys()]))].filter((node) => {
    const redAt = ({ red }) => red.get(node) ?? 0;
    // what ends red has turned red, and the frame at the end shows it
    return redAt(last) <= redAt(first) && lasts(looks, (look) => redAt(look) > redAt(first));
  });
  const names = new Set(reddened.map((node) => called(node, film, from)));
  return [
    ...named(
      'leaves and comes back',
      gone.map((text) => `"${short(text)}"`),
    ),
    ...named('turns red and back', [...names]),
  ];
}
