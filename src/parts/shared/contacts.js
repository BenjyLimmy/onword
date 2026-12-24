// What the function that sends a message does to the receiver when it is there: from that follows how the message meets it.

import { holderAt, PX, rig, saysEnd, standsIn } from '../../part/index.js';
import { wordsIn } from '../../stage/index.js';
import { linear, STAND, setClock, smooth } from '../../time/index.js';
import { CONTACT_S, LOST_HUE, STRUCK_S } from './contact.js';
import { easeHit } from './hit.js';
import { outerFramedPart } from './homes.js';

/** What begins so shortly before or after a message is there is its effect. */
const SAME_MOMENT_S = 0.06;
/** What is struck is another thing at once: so long its new look, and its new words, take. */
const LOOKS_NEW_S = 0.08;
const WORDS_NEW_S = 0.24;
const DRAWING_ENDS_S = 0.25;
/** Props with words that a viewer reads. */
const WORDS = new Set(['text', 'sub', 'label', 'src']);
/** Props with which a thing looks another way. */
const LOOKS = new Set(['as', 'state', 'out', 'broken', 'on']);
const OF_ALL_PARTS = new Set(['as', 'state', 'label', 'out']);

/** Looks at a message when its function is done, and again once everything has its place and its time. */
export function watchContacts(film, m) {
  if (m.met.cue && !m.fails && !m.load && !m.met.inRow)
    m.met.cue.whenDone.push(() => findSeat(film, m));
  if (film.watchesContacts) return;
  film.watchesContacts = true;
  film.whenPlaced.push((view) => {
    for (const m of film.nodes)
      if (m.met && !m.fails && !m.handed) {
        if (m.met.inRow) m.meets = meetingFromRow(film, m);
        else if (m.load) goInAtOnce(film, m);
        else m.meets = meeting(film, m, view);
      }
  });
}

/**
 * A part waits before its receiver for the word that takes it over; but not where the function that
 * sent it has made something of it there. At a place of a drawing it is the drawing that changes.
 */
function goInAtOnce(film, m) {
  const { t, cue, goal } = m.met;
  if (m.load.home?.parent !== m) return;
  setClock(t);
  const drawing = drawingOf(goal);
  const done = changesIn(film, m, isAt(goal), t, cue);
  if (!done.length) return;
  done.forEach(setOutAtOnce);
  const { into } = m.tracks;
  into.keys = [];
  into.key(t, CONTACT_S, CONTACT_S, linear);
  const target = drawing ? (up) => ({ r: up.of(goal), scale: 1 }) : pieceThatChanges(done, goal, t);
  m.meets = target ? { how: 'becomes', target } : { how: 'goes in' };
}

/** The drawing of the film's own of which this is a named place, or null. */
const drawingOf = (goal) => (goal.def.name === 'place' ? holderAt(goal) : null);

/** What is at the goal of a message. What happens at a place of a drawing, the drawing does. */
function isAt(goal) {
  const drawing = drawingOf(goal);
  return (node) => node === goal || node === drawing || standsIn(node, goal);
}

/** `how`: 'strikes', 'becomes' (then `target` gives where, at every frame) or 'goes in' (`where`: the place it keeps). */
function meeting(film, m, view) {
  const { t, cue, goal } = m.met;
  setClock(t);
  const done = changesIn(film, m, isAt(goal), t, cue);
  done.forEach(setOutAtOnce);
  if (isStruck(done)) {
    strikeAll(film, m);
    return { how: 'strikes', leaves: done.some(({ kind }) => kind === 'leaves') };
  }
  const target = wordsThatChange(m, t, view) ?? pieceThatChanges(done, goal, t);
  if (target) return { how: 'becomes', target };
  setClock(t);
  view.place(m);
  if (!m.metAt) return { how: 'goes in' };
  const { front, at, edge } = m.metAt;
  // nothing holds it where there is no side: it does not go along with a thing that goes away
  return { how: 'goes in', where: edge ? null : { front, at } };
}

/** What is written in its row stays there, whatever comes of it. */
function meetingFromRow(film, m) {
  const { t, cue, goal } = m.met;
  setClock(t);
  const done = changesIn(film, m, isAt(goal), t, cue);
  done.forEach(setOutAtOnce);
  if (!isStruck(done)) return { how: 'tells' };
  strikeAll(film, m);
  return { how: 'strikes' };
}

const isStruck = (done) => done.some(isEnd) && !done.some(isBeginning);

/** All that its function does in that moment belongs to the blow. */
function strikeAll(film, m) {
  const { t, cue } = m.met;
  for (const change of changesIn(film, m, () => true, t, cue)) strike(film, m, change);
  m.tracks.go.keys.at(-1).ease = easeHit;
}

/** What changes, comes or goes in this moment by this function, among the parts that `isMeant` takes: { node, kind, name, key }. */
function changesIn(film, m, isMeant, t, cue) {
  const isNow = (at) => Math.abs(at - t) < SAME_MOMENT_S;
  // a piece that only points at words is no other thing
  const mine = film.nodes.filter(
    ({ def }, i) => def !== m.def && !isPointer(def) && isMeant(film.nodes[i]),
  );
  const changed = mine.flatMap((node) =>
    Object.entries(node.tracks).flatMap(([name, { keys }]) =>
      keys
        .filter((key) => key.by === cue && isNow(key.blow ?? key.t))
        .map((key) => ({ node, kind: 'changes', name, key })),
    ),
  );
  const left = mine
    .filter(({ left }) => left?.cue === cue && isNow(left.t))
    .map((node) => ({ node, kind: 'leaves', key: node.seen.keys.at(node.left.key) }));
  const comes = (event) =>
    event.kind === 'enter' &&
    event.cue === cue &&
    event.t > t - SAME_MOMENT_S &&
    event.t < t + STAND;
  const entered = film.events
    .filter((event) => comes(event) && mine.includes(event.node))
    .map(({ node }) => ({ node, kind: 'enters' }));
  return [...changed, ...left, ...entered];
}

const isPointer = ({ pointsOnly, drawnByWhole }) => !!(pointsOnly || drawnByWhole);

/** The thing goes out, fails or is gone. */
const isEnd = ({ node, kind, name, key }) =>
  kind === 'leaves' ||
  (kind === 'changes' && (saysEnd(node, name, key.to) || (name === 'broken' && key.to > 0.5)));

/** Something else is there from now on: the one is exchanged for the other. */
const isBeginning = ({ kind, name, key }) =>
  kind === 'enters' || (name === 'state' && key.to === null && key.d > 0);

/** It happens in the frame of the blow, and what is told of the film says so. */
function strike(film, m, { node, kind, name, key }) {
  // the states of a drawing have names that the film gives them
  if (kind === 'changes' && isOpenDrawing(node) && !OF_ALL_PARTS.has(name))
    return strikeDrawing(node, name, key);
  const d = struckSeconds(kind, name);
  // another message of the same function may have struck it in this moment
  if (!key?.d || !d || key.blow !== undefined) return;
  const event = film.events.find((e) => e.node === node && e.t === key.t && e.d === key.d);
  if (event) event.d = d;
  key.d = d;
  const isPaler = name === 'out' || (name === 'state' && key.to === 'ghost');
  if (isPaler && m.tracks.as.target() === LOST_HUE) goPaleAfterBlow(node, key);
}

/** What a blow ends in a drawing is over soon, where the author does not say how long it takes. */
function strikeDrawing(node, name, key) {
  if (saysEnd(node, name, key.to) && key.isAsLongAsWords) key.d = Math.min(key.d, DRAWING_ENDS_S);
}

/** What a message changes in a drawing sets out in the moment in which it is there, with all its pace. */
function setOutAtOnce({ node, kind, key }) {
  if (kind === 'changes' && isOpenDrawing(node) && key.ease === smooth)
    key.ease = (p) => 1 - (1 - p) ** 2;
}

/**
 * A blow in the colour of what fails gives it to the thing as long as it stands, and only then an
 * outline is left. One in another colour is no failure: what it ends is an outline at once.
 */
function goPaleAfterBlow({ tracks: { as } }, key) {
  const { t } = key;
  const { stands, goes } = STRUCK_S;
  const own = as.keys.find((one) => one.t === t);
  const colour = as.target(t);
  as.keys = as.keys.filter((one) => one.t !== t);
  as.insert({ t, d: 0, to: LOST_HUE, ease: linear, isBlow: true });
  // its face is nearly gone when it has its own colour again
  const back = { t: t + stands + goes / 2, d: goes, to: colour, ease: linear };
  as.insert(own ? { ...own, ...back, blow: t } : { ...back, isBlow: true });
  Object.assign(key, { blow: t, t: t + stands, d: goes });
}

function struckSeconds(kind, name) {
  if (kind === 'leaves' || WORDS.has(name)) return WORDS_NEW_S;
  return LOOKS.has(name) ? LOOKS_NEW_S : 0;
}

/** Finds the words that the function wrote in the receiver: those that say the same as the message, or else the first. */
function findSeat(film, m) {
  const { t, cue, goal } = m.met;
  // what comes to a piece of a text changes the text
  const holder = outerFramedPart(goal);
  const isMeant = (node) => node === goal || node === holder || node.within(goal);
  const written = changesIn(film, m, isMeant, t, cue).filter(
    ({ kind, name, key }) =>
      kind === 'changes' && WORDS.has(name) && typeof key.to === 'string' && key.to,
  );
  const isShared = ({ key }) => Number(saysSame(m.text, key.to));
  const [change] = written.sort((a, b) => isShared(b) - isShared(a));
  if (!change) return;
  const { node, name, key } = change;
  film.later(t - film.t, () => {
    const seat = wordsFor(m.text, node, key.to, wordsBefore(node.tracks[name], key));
    if (seat) m.seat = { node, words: seat, t: key.t + key.d };
  });
}

/** The words of the message where they stand now, or the line that has some of them, or the first new one. */
function wordsFor(sent, node, now, before) {
  const lines = now
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const line =
    lines.find((one) => saysSame(sent, one)) ??
    lines.find((one) => !before.includes(one)) ??
    lines[0];
  return (now.includes(sent) && wordsIn(node, sent)) || wordsIn(node, line);
}

const wordsBefore = ({ keys, first }, key) =>
  String(keys[keys.indexOf(key) - 1]?.to ?? first ?? '');

/** Where these words stand at every frame, and how large they are beside those of the message. */
function wordsThatChange({ seat }, t, { place, letters }) {
  if (!seat || !isSeen(seat.node, t)) return null;
  const said = letters(seat.words, seat.t + 0.02);
  const r = place(seat.words);
  if (!said || !(r.w > 0)) return null;
  return (up) => {
    const now = up.of(seat.words);
    const k = now.w / r.w;
    const middleX = now.x + said.x * k;
    return {
      r: { x: middleX, y: now.y, w: 0, h: now.h },
      scale: Math.min(1, (said.style.size * k) / PX.s),
    };
  };
}

const lettersOf = (words) =>
  String(words)
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];

function saysSame(a, b) {
  const known = new Set(lettersOf(b));
  return lettersOf(a).some((word) => known.has(word));
}

/** The one piece that changes in a frame, or a thing without a side that could hide a message. */
function pieceThatChanges(done, goal, t) {
  const pieces = new Set(done.filter(({ kind }) => kind === 'changes').map(({ node }) => node));
  const [piece] = pieces;
  if (pieces.size !== 1 || (piece === goal && !isOpenDrawing(goal))) return null;
  if (!isSeen(piece, t)) return null;
  if (piece === drawingOf(goal)) return (up) => ({ r: up.of(goal) });
  return (up) => {
    const r = up.of(piece);
    return r.w > 0 ? { r } : null;
  };
}

/** It is there, and not in a frame that is folded. */
function isSeen(node, t) {
  setClock(t);
  const [, , folded] = rig.film.behind(node);
  return !(folded > 0.5) && rig.film.presence(node) > 0.4;
}

const isOpenDrawing = ({ def }) => def.name === 'custom';
