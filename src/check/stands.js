// What still stands from before on the things that a sentence names. Whether it agrees with the words is for the author to see: it is told, and refuses nothing.
import { thingsAt } from './facts.js';
import { oncePerFilm } from './once.js';
import { isNamedIn } from './speaks-of.js';
import { hasName, wordsOf } from './spoken-names.js';
import { story } from './story.js';

const AFTER_S = 0.45; // what a sentence changes is there by then
const BEFORE_S = 0.16; // and what the next one changes is not
const PIECES = 4; // facts of one thing: more are not read

/** web-1, node 2: a word with the number that tells equal things apart. */
const NUMBERED = /(\p{L}+?)s?[\s-]?(\d+)/gu;

/** Whether the sentence means another of several equal things: web-2, where the thing is web-1. */
function isOther(words, text) {
  const [own] = words.toLowerCase().matchAll(NUMBERED);
  if (!own) return false;
  const [, stem, number] = own;
  const isSaidWithNumber = [...text.toLowerCase().matchAll(NUMBERED)].some(
    ([, word]) => word === stem,
  );
  return isSaidWithNumber && !(text.match(/\d+/g) ?? []).includes(number);
}

const isSaid = (words, text) =>
  words !== '' && isNamedIn({ names: [words] }, text) && !isOther(words, text);

const isThingSaid = ({ words, ends }, text) =>
  isSaid(words, text) || (ends.length > 1 && ends.every((end) => isSaid(end, text)));

/** A piece has more words than its name, and begins with that: `web-2: no node`. */
const isPieceSaid = (piece, text) => isSaid(piece.match(/[\p{L}\p{N}][^\s:,]*/u)?.[0] ?? '', text);

/** Goes along the sentences and keeps since which of them each fact stands. */
class Memory {
  known = new Map();

  /** What is known of a thing in sentence n. It goes on from where the thing was seen last, also in an earlier picture. */
  of({ node, name, facts }, n) {
    const before = this.known.get(node);
    const sinceOf = (text) => [text, before?.since.get(text) ?? n];
    const now = {
      came: before?.came ?? n,
      since: new Map([name, ...facts.map(({ text }) => text)].map(sinceOf)),
      isTold: before?.isTold ?? false,
    };
    this.known.set(node, now);
    return now;
  }
}

/** What is to be told of a thing in a sentence: what an earlier one changed; and once, how it looked when it came. */
function toTell(thing, memory, { n, text, events }) {
  const { came, since, isTold } = memory;
  const isNamed = isThingSaid(thing, text);
  if (isNamed) memory.isTold = true;
  const isNewPicture = events.some(({ kind }) => kind === 'show');
  const isMeant = (fact) =>
    isNamed || isNewPicture || (fact.piece && isPieceSaid(fact.piece, text));
  const isLeft = (from) => from > came && from < n;
  const facts = thing.facts
    .map((fact) => ({ ...fact, since: since.get(fact.text) }))
    .filter((fact) =>
      fact.since > came ? isLeft(fact.since) && isMeant(fact) : isNamed && !isTold && fact.isState,
    )
    .sort((a, b) => isPieceSaid(b.piece ?? '', text) - isPieceSaid(a.piece ?? '', text));
  const named = since.get(thing.name);
  const isNewName = isLeft(named) && thing.words !== '' && (isNamed || isNewPicture);
  const agrees = hasName(wordsOf(text), wordsOf(thing.words));
  return {
    name: thing.name,
    since: isNewName && !agrees ? named : null,
    facts: facts.map((fact) => ({ text: fact.text, since: fact.since })),
  };
}

/** Equal things with equal facts as one. */
function together(things) {
  const groups = new Map();
  for (const { name, since, facts } of things) {
    const key = JSON.stringify([name, since, facts]);
    const told = facts.slice(0, PIECES);
    const more = facts.length - told.length;
    const group = groups.get(key) ?? { name, since, count: 0, facts: told, more };
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * @returns {{ n: number, t: number, who: string, text: string, things: { name: string, since: number | null, count: number, facts: { text: string, since: number }[], more: number }[] }[]}
 * the sentences that name something with a state, a colour, a second line or a piece of an earlier sentence; since: the number of that sentence, 0 for the start
 */
export const stands = oncePerFilm((film) => {
  const rows = story(film);
  const memory = new Memory();
  for (const thing of thingsAt(film, 0)) memory.of(thing, 0);
  return rows.flatMap((row, i) => {
    const { n, who, text, start, end } = row;
    const next = rows[i + 1]?.start ?? film.duration;
    const things = thingsAt(film, Math.min(end + AFTER_S, next - BEFORE_S))
      .map((thing) => toTell(thing, memory.of(thing, n), row))
      .filter(({ since, facts }) => since !== null || facts.length);
    return things.length ? [{ n, t: start, who, text, things: together(things) }] : [];
  });
});
