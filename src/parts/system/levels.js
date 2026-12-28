// On which level each thing in a system stands, so that a way can go straight.

const ROUNDS = 4;
const LEAST_LEVELS = 2;

/** So many levels are needed by the longest program, the fullest store, and what passes under a store, in these systems. */
export const countLevels = (systems) =>
  Math.max(
    LEAST_LEVELS,
    ...systems.flatMap(({ things, ways }) => [
      ...things.map(({ lines, places }) => Math.max(lines.length, places.length)),
      ...passingUnder(things, ways).map(({ low, over }) => low + Math.max(1, over.places.length)),
      ...ledBelow(things, ways).map((way) => floorOf(way, things, ways) + lanesOf(things, ways)),
    ]),
  );

/** The level at which a way begins or ends: that of a line or a place, else that of the first thing in it. */
export const levelOf = ({ line, place, thing }) =>
  line?.level ?? (place ? place.level : (thing.places[0]?.level ?? thing.level ?? null));

/**
 * A place stands level with the line that writes to it; those whose ways pass other things stand
 * lowest, in their order. What is left takes the free levels from the top.
 */
export function giveLevels({ things, ways }, count) {
  for (const one of things) {
    one.under = 0;
    for (const x of [one, ...one.places]) x.level = null;
  }
  for (const { low, over } of passingUnder(things, ways)) over.under = Math.max(over.under, low);
  const led = ledBelow(things, ways);
  for (const over of led.flatMap((way) => passedBy(way, things)))
    over.under = Math.max(over.under, lanesOf(things, ways));
  const kept = ways.filter((way) => !way.isReplaced && !led.includes(way));
  for (const [{ under }, places] of lowPlaces(things, ways))
    for (const [i, place] of places.entries()) place.level = count - under - places.length + i;
  for (const way of ways) way.lane = undefined;
  for (const way of led) giveLane(way, led, count);
  spread(kept, count);
  for (const { places } of things) {
    const left = places.filter(({ level }) => level === null);
    for (const place of left) claim(place, 0, count);
    if (left.length) spread(kept, count);
  }
  for (const one of things) one.level ??= 0;
  for (const way of kept) {
    const passed = passedBy(way, things);
    const free = count - Math.min(...passed.map(({ under }) => under));
    way.isLow = passed.length > 0 && [way.from, way.to].every((end) => levelOf(end) >= free);
  }
}

/** The things between the two ends of a way. */
function passedBy({ from, to }, things) {
  const [a, b] = [from.thing.column, to.thing.column].sort((p, q) => p - q);
  return things.filter(({ column }) => column > a && column < b);
}

/** A store with named places ends below the last one: a way can pass there. */
const endsEarly = ({ lines, places }) =>
  !lines.length && places.length > 0 && places.every(({ tracks }) => tracks.name.first);

/** The ways from a line, or to one, that would run through a store: a line keeps its level, so they are led below it. */
const ledBelow = (things, ways) =>
  ways.filter((way) => {
    if (way.isReplaced || !way.from.line === !way.to.line) return false;
    const passed = passedBy(way, things);
    if (!passed.length || !passed.every(endsEarly)) return false;
    return (way.from.line ?? way.to.line).level < floorOf(way, things, ways);
  });

const farEnd = ({ from, to }) => (from.line ? to : from);
/** Those that lead to the same thing go on one level. */
const goalsOf = (led) => [...new Set(led.map((way) => farEnd(way).place ?? farEnd(way).thing))];
const lanesOf = (things, ways) => goalsOf(ledBelow(things, ways)).length;

/** So many levels are above such a way: those of what it passes, with the lines that write there. */
function floorOf(way, things, ways) {
  const passed = passedBy(way, things);
  const writers = ways.filter(
    ({ isReplaced, from, to }) => !isReplaced && from.line && passed.includes(to.thing),
  );
  return Math.max(
    ...passed.map(({ places }) => places.length),
    ...writers.map(({ from }) => from.line.level + 1),
  );
}

/** What it leads to stands level with it, if nothing else has given that a level. */
function giveLane(way, led, count) {
  const goals = goalsOf(led);
  const goal = farEnd(way);
  way.lane = count - goals.length + goals.indexOf(goal.place ?? goal.thing);
  if (levelOf(goal) === null) give(goal, way.lane, count);
}

const waysPassing = (things, ways) =>
  ways.filter(
    (way) => !way.isReplaced && !way.from.line && !way.to.line && passedBy(way, things).length > 0,
  );

/** Of each thing the places that such a way comes from or leads to, in the order of the thing. */
function lowPlaces(things, ways) {
  const ends = new Set(waysPassing(things, ways).flatMap(({ from, to }) => [from.place, to.place]));
  const placesOf = things.map((one) => [one, one.places.filter((place) => ends.has(place))]);
  return new Map(placesOf.filter(([, places]) => places.length));
}

/** Each thing that ways pass under, `over`, with the number of the lowest levels that they take. */
function passingUnder(things, ways) {
  const low = lowPlaces(things, ways);
  const numberAt = ({ thing }) => low.get(thing)?.length ?? 1;
  return waysPassing(things, ways).flatMap((way) =>
    passedBy(way, things).map((over) => ({
      low: Math.max(numberAt(way.from), numberAt(way.to)),
      over,
    })),
  );
}

/** From where a way comes to where it leads, and then back to what still has none. */
function spread(ways, count) {
  for (let n = 0; n < ROUNDS; n++)
    for (const { from, to } of ways) if (levelOf(to) === null) give(to, levelOf(from), count);
  for (const { from, to } of ways) if (levelOf(from) === null) give(from, levelOf(to), count);
}

function give({ line, place, thing }, level, count) {
  if (level === null || line || thing.lines.length) return;
  if (place) claim(place, level, count);
  else if (!thing.places.length) thing.level = level;
  else {
    for (const [i, one] of thing.places.entries())
      claim(one, Math.min(level + i, count - 1), count);
  }
}

/** The level that is wanted, or the next one that is free in its thing: first below, then above. */
function claim(place, wanted, count) {
  if (place.level !== null) return;
  const { places, under } = place.thing;
  const isFree = (level) => level < count - under && !places.some((one) => one.level === level);
  const below = Array.from({ length: count - wanted }, (_, i) => wanted + i);
  const above = Array.from({ length: wanted }, (_, i) => wanted - 1 - i);
  place.level = [...below, ...above].find(isFree) ?? count - 1;
}
