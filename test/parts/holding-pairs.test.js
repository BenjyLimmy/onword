// Every part held by every other one and by every piece, and every part in every layout: none is too much for the picture.
import { test } from 'node:test';
import { box, col, grid, row, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import {
  PARTS,
  PIECES_THAT_HOLD,
  PIECES_THAT_HOLD_NOTHING,
  SMALL_PARTS,
} from '../support/every-part.js';
import { placeAt, wordsAt } from '../support/probe.js';

/** By then all that came has its place. */
const SETTLED_S = 3.4;
/** Two that are large leave each other little room; this the author is told, with what to do. */
const TOLD_WHEN_FULL = /as small as it may be$/;
/** A thing that is held is small on purpose, and one of two large ones becomes so. */
const SMALL_WORDS = /px high.* below/;

/** A film in which a piece of a part holds another part from its second word on. */
function filmOf([makeWhole, pieceOf], makeHeld) {
  const made = {};
  made.film = build(() => {
    const whole = makeWhole();
    show(whole);
    say`One ${() => {
      made.owner = pieceOf(whole);
      if (!makeHeld) return;
      made.held = makeHeld();
      made.owner.hold(made.held);
    }}two three four five six seven eight nine ten.`;
  });
  return made;
}

/** What `check` says beyond what it says of the film without it, and is no matter of size alone. */
function newProblems(film, plain) {
  const all = problemsOf(film);
  const isFull = all.some((what) => TOLD_WHEN_FULL.test(what));
  const known = problemsOf(plain);
  return all.filter(
    (what) =>
      !known.includes(what) &&
      !SMALL_WORDS.test(what) &&
      !(isFull && (TOLD_WHEN_FULL.test(what) || /past the edge/.test(what))),
  );
}

/** What is wrong when this is held, in words. */
function faultsOf(owner, makeHeld) {
  const { film, held, owner: holder } = filmOf(owner, makeHeld);
  const faults = newProblems(film, filmOf(owner).film);
  const place = placeAt(film, held, SETTLED_S);
  if (!(place.w > 0 && place.h > 0 && place.here > 0.99)) faults.push('what is held is not there');

  const { w, h, k } = placeAt(film, holder, SETTLED_S);
  const { min, pad } = holder.naturalSize;
  const least = [min[0] - pad.left - pad.right, min[1] - pad.top - pad.bottom];
  // a layout gives way in its gaps, and when the picture is full that is told
  const mayGiveWay =
    holder.def.layout || problemsOf(film).some((what) => TOLD_WHEN_FULL.test(what));
  if (!mayGiveWay && (w / k < least[0] - 1 || h / k < least[1] - 1)) faults.push('it is squeezed');
  return faults;
}

const faultsWith = (parts, faults) =>
  Object.entries(parts).flatMap(([name, make]) => faults(make).map((what) => `${name}: ${what}`));

for (const [name, make] of Object.entries(PARTS))
  test(`hold: ${name}: has room for every part`, () => {
    const owner = [make, (whole) => whole];
    same(
      faultsWith(PARTS, (makeHeld) => faultsOf(owner, makeHeld)),
      [],
    );
  });

for (const [name, owner] of Object.entries(PIECES_THAT_HOLD))
  test(`hold: ${name}: has room for every small part`, () => {
    same(
      faultsWith(SMALL_PARTS, (makeHeld) => faultsOf(owner, makeHeld)),
      [],
    );
  });

for (const [name, owner] of Object.entries(PIECES_THAT_HOLD_NOTHING))
  test(`hold: ${name}: holds nothing and says what to write instead`, () => {
    const { film, owner: piece } = filmOf(owner, () => box('own repo'));
    const plain = filmOf(owner);

    const told = film.problems.filter(({ what }) => what.includes('cannot hold box "own repo"'));
    same(told.length, 1);
    ok(told[0].fix.length > 20, `it says only: ${told[0].fix}`);
    same(newProblems(film, plain.film), [told[0].what]);
    ok(!wordsAt(film, SETTLED_S).includes('own repo'), 'it is drawn all the same');
    if (!piece.nodes)
      same(placeAt(film, piece, SETTLED_S), placeAt(plain.film, plain.owner, SETTLED_S));
  });

const LAYOUTS = {
  row: (part) => row(part, box('beside')),
  col: (part) => col(part, box('below')),
  frame: (part) => row(part, box('beside'), { label: 'frame' }),
  grid: (part) => grid(2, part, box('b'), box('c'), box('d')),
};

for (const [name, layOut] of Object.entries(LAYOUTS))
  test(`a ${name} has room for every part`, () => {
    const filmWith = (inLayout, make) =>
      build(() => {
        show(inLayout(make()));
        say`One two three four five six seven eight nine ten.`;
      });
    same(
      faultsWith(PARTS, (make) =>
        newProblems(
          filmWith(layOut, make),
          filmWith((part) => part, make),
        ),
      ),
      [],
    );
  });
