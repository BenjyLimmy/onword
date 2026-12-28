// When a picture makes room for what comes later into it, and how large it is drawn until then.
import { clamp, LAST, TRAVEL } from '../time/index.js';
import { current } from './current.js';
import { AT_EDGE, FRAME, LARGER, LATER, OFF_MIDDLE, OPENING, STEPS } from './measures.js';
import { costOf } from './middle.js';

const ASIDE = { off: OFF_MIDDLE };

/**
 * Room for what comes later is there from the start, so that nothing has to move for it. It is made
 * late, in one move, where it would leave what the picture opens with small or aside, or hold the
 * picture off the middle for long. `most`: the largest scale it may open with.
 */
export function makeRoomLate(film, laid, { picture, k, most }, again) {
  current.rooms = [];
  current.opening = null;
  if (film.still || current.scene) return laid;
  const measure = () => costOf(again().list, k).all;
  // the first of them stands still only when it has come
  const from = picture.t + (picture.t > 0 ? picture.d : 0);
  const makeOpening = (rooms) => makeRoomForSecond(film, { from, k, most }, measure, rooms);

  const second = growthsIn(measure()[0]).find((s) => s.from - from >= OPENING.least);
  const last =
    roomForLast(film, measure, [], LATER) ??
    (second && roomBehind(film, measure, roomAt(film, second.from, from)));
  const late = last ? [last] : [];
  const withLate = makeOpening(late);
  const rooms = opens(withLate) ? withLate : makeOpening([]);
  const behind = opens(rooms) && roomBehind(film, measure, rooms[0]);
  if (behind) current.rooms = [rooms[0], behind];
  else
    current.rooms = [rooms, makeOpening([]), late].find((x) => opens(x) && x.length === 1) ?? late;
  if (current.rooms.length) current.opening = scaleBeforeRooms(measure(), k, most);
  return again();
}

const opens = ([room]) => !!room?.opens;

/**
 * What a picture opens with is its subject: the others get their room when the first of them comes
 * that does not find a place beside it. Gives all rooms, with those that are made anyway.
 */
function makeRoomForSecond(film, { from, k, most }, measure, rooms) {
  current.rooms = rooms;
  const [whole, next] = measure();
  const late = growthsIn(whole).filter((s) => roomAt(film, s.from, from).t - from >= OPENING.least);
  if (!late.length) {
    // the first that comes is the one that has its room late
    const isFirst = next?.room && !growthsIn(whole).length;
    return isFirst ? rooms.map((room) => ({ ...room, opens: true })) : rooms;
  }
  const until = ({ from: t }, seconds) => {
    current.rooms = [roomAt(film, t, from, seconds), ...rooms];
    return measure();
  };
  let all = until(late[0]);
  const [first] = all;
  const scale = Math.min(most, scaleOfOpening(first, k));
  const isAside = whole.stretches.some((s) => s.from < late[0].from && isOff(s, whole, ASIDE));
  const isSmall = scale >= k * OPENING.larger;
  const isAlmostAll = areaOf([first]) > areaOf(all) * OPENING.whole;
  if (isAlmostAll || !(isAside || isSmall)) return rooms;
  const least = isSmall ? Math.max(scale / OPENING.alike, k * OPENING.larger) : k;
  let last = late[0];
  for (const growth of late.slice(1)) {
    const [opening] = until(growth);
    const here = Math.min(most, scaleOfOpening(opening, k));
    current.opening = { k: here, until: current.rooms[0].t };
    const [drawn] = measure();
    current.opening = null;
    if (here < least || drawn.stretches.some((s) => isOff(s, drawn, ASIDE))) break;
    last = growth;
  }
  all = until(last);
  all = until(last, secondsFor(waysBetween(all[0], all[1])));
  return isAside || scaleBeforeRooms(all, k, most) ? current.rooms : rooms;
}

/**
 * What comes much later waits for its room where that would hold the picture off the middle: further
 * than `limit.off` for longer than `limit.long`. `before`: the rooms that are made earlier.
 */
function roomForLast(film, measure, before, limit) {
  current.rooms = before;
  const all = measure();
  const off = secondsOff(all, limit);
  if (!off) return null;
  // what one state wins by falling into two is no gain
  const inAll = (phases) => secondsOff(phases, limit.isOne ? { off: LATER.off, long: 0 } : limit);
  let best = null;
  let least = inAll(all);
  for (const { phase, stretch } of growths(all)) {
    const room = silenceBefore(film, stretch.from);
    if (room.t - phase.t < limit.long) continue;
    current.rooms = [...before, room];
    const here = measure();
    const i = here.findIndex((x) => x.room === room);
    const ways = waysBetween(here[i - 1], here[i]);
    const moved = ways.filter((d) => d > 8).length;
    const won = off - secondsOff(here, limit);
    if (won <= Math.max(limit.long, moved) || inAll(here) >= least) continue;
    least = inAll(here);
    best = silenceBefore(film, stretch.from, secondsFor(ways));
  }
  return best;
}

/**
 * A second move has to be worth more than the first: it is made for one state of the picture that
 * stands off for long, not for several that follow each other.
 */
const roomBehind = (film, measure, opening) =>
  roomForLast(film, measure, [opening], { ...LATER, isOne: true }) ??
  roomForLast(film, measure, [opening], { ...AT_EDGE, isOne: true });

/**
 * Until its last room is made a picture is drawn as large as what is there allows; where the others
 * need the scale of the whole, only its opening is. So sizes change once. Null where it would not
 * be worth a change.
 */
function scaleBeforeRooms(all, k, most) {
  const last = all.findLastIndex((phase) => phase.room);
  const [first, ...others] = all.slice(0, last);
  const alone = scaleOfOpening(first, k);
  const together = Math.min(alone, ...others.map((phase) => scaleOfAll(phase, k)));
  const inOne = together * OPENING.alike >= alone;
  const scale = Math.min(most, inOne ? together : alone);
  if (scale < k * OPENING.larger) return null;
  return { k: scale, until: (inOne ? all[last] : all[1]).t };
}

/** The largest scale of these at which all that is there in a phase stays in this room. */
function largestIn(steps, room, { stretches }, k) {
  const fits = (scale) =>
    stretches.every(({ box }) => [0, 1].every((a) => (box[a + 2] * scale) / k <= room[a] + 0.5));
  return Math.max(k, steps.find(fits) ?? 0);
}

const scaleOfOpening = (phase, k) =>
  largestIn([...LARGER.toReversed(), ...STEPS], OPENING.room, phase, k);
const scaleOfAll = (phase, k) => largestIn(STEPS, [FRAME.w, FRAME.h], phase, k);

/** Whether a box reaches further than another one to any side. */
const isLarger = (a, b) =>
  [0, 1].some((n) => a[n] < b[n] - 8 || a[n] + a[n + 2] > b[n] + b[n + 2] + 8);

const isOff = (s, phase, { off }) =>
  [0, 1].some((a) => Math.abs(s.off[a] + phase.shift[a]) > off[a]);

/** The largest area that all of it takes in one of these phases. */
const areaOf = (phases) =>
  Math.max(...phases.flatMap(({ stretches }) => stretches.map(({ box: [, , w, h] }) => w * h)));

/**
 * The seconds that a picture stands further off the middle than this, where they are many at a
 * time; `isOne`: many with the same things.
 */
function secondsOff(all, limit) {
  let sum = 0;
  let long = 0;
  const count = () => {
    if (long >= limit.long) sum += long;
    long = 0;
  };
  for (const phase of all) {
    const grown = limit.isOne ? growthsIn(phase) : [];
    for (const s of phase.stretches) {
      if (grown.includes(s)) count();
      if (isOff(s, phase, limit)) long += s.d;
      else count();
    }
  }
  count();
  return sum;
}

/** The stretches from which on more is there than before. */
const growthsIn = ({ stretches }) =>
  stretches.filter((s, i) => i > 0 && isLarger(s.box, stretches[i - 1].box));

const growths = (all) =>
  all.flatMap((phase) =>
    phase.stretches
      .filter((s, i) => {
        const before = phase.stretches[i - 1]?.box;
        return before && [0, 1, 2, 3].some((n) => Math.abs(s.box[n] - before[n]) > 8);
      })
      .map((stretch) => ({ phase, stretch })),
  );

/** How far each part goes when the picture makes room between these phases. */
const waysBetween = (one, two) =>
  [...two.start]
    .filter(([node]) => one.end.has(node) && !node.def.layout)
    .map(([node, y]) => {
      const x = one.end.get(node);
      return Math.hypot(
        ...[0, 1].map(
          (a) => x[a] + x[a + 2] / 2 + one.shift[a] - y[a] - y[a + 2] / 2 - two.shift[a],
        ),
      );
    });

const secondsFor = (ways) =>
  clamp((Math.max(0, ...ways) * TRAVEL.peak) / LATER.slow, LATER.least, LATER.most);

/**
 * When the opening of a picture that began at `from` makes room for what comes at t: in the silence
 * before that sentence, or with what comes, where the silence is too early.
 */
function roomAt(film, t, from, want) {
  const calm = silenceBefore(film, t, want);
  const isEarly = calm.t - from < OPENING.least || t - calm.t - calm.d > OPENING.empty;
  return { ...(isEarly ? { t, until: t, d: film.paceAt(t) } : calm), opens: true };
}

/**
 * The silence before the sentence in which something comes at t: where a movement of `want` seconds
 * begins and how long it takes. `key` asks the voice to leave that room the next time the film is
 * built.
 */
function silenceBefore(film, t, want = LATER.least) {
  const cue = film.cues.find((c) => c.from <= t + 1e-3 && c.settled >= t - 1e-3);
  const line = film.lines[cue?.line];
  const word = line?.words[cue.begins];
  if (!word) return { t, until: t, d: want };
  const said = (line.words[cue.begins - 1] ?? film.lines[cue.line - 1]?.words.at(-1))?.end ?? 0;
  const end = word.start - LAST.lead;
  const earlier = film.cues.filter((c) => c.t < end - 1e-3 && c !== cue);
  const over = Math.max(said, film.thoughtUntil(t), ...earlier.map((c) => c.settled));
  const d = clamp(end - over - 0.05, LAST.shortest, want);
  return { t: Math.min(end - d, t), until: t, d, want, key: `${cue.line}|${cue.begins}` };
}
