// Whether so many effects are heard that none of them says anything.

const MOST_A_MINUTE = 5;
const APART_S = 1; // two that belong to different words
/** A short film may have a few more close together. */
const FEW = 5;

/** Of two effects that come together: they belong to one word, or to one change between the lines. */
const isOneEvent = (a, b) => a.cue !== undefined && a.cue === b.cue;

/** The kinds that tell of one event each; the others come in a row. */
const OF_AN_EVENT = ['arrive', 'leave', 'send', 'ok', 'no'];

/** From so many steps in one call on each of them is an event of its own. */
const SERIES = 3;

/** The sounds that are heard again within a second, though one thing happens: at one word, or in one change between the lines, and both of them named. Those with their values in one list are meant so. */
function twiceIn(heard) {
  const named = heard.filter(({ kind, isNamed }) => isNamed && OF_AN_EVENT.includes(kind));
  const isSeries = ({ kind, line, cue, isListed }) =>
    isListed ||
    named.filter((one) => one.kind === kind && one.line === line && one.cue === cue).length >=
      SERIES;
  return named.flatMap((sound, i) => {
    const before = named.slice(0, i).findLast(({ kind }) => kind === sound.kind);
    if (!before || sound.t - before.t >= APART_S || before.cue !== sound.cue) return [];
    return before.line === sound.line && isSeries(sound) ? [] : [[before, sound]];
  });
}

/**
 * @param {{ t: number, kind: string, cue?: number, isNamed?: boolean, isListed?: boolean, line?: number }[]} heard what `schedule` gives; cue: at which it was asked for; line: where the author named it
 * @param {number} duration of the film, in seconds
 * @returns {{ aMinute: number | null, close: [number, number][], twice: [object, object][] }} aMinute: how many, when these are too many; close: the seconds of those that follow another one within a second and are not of its word; twice: a sound and the same one again, where one event needs one
 */
export function tooMany(heard, duration) {
  const aMinute = heard.length / (duration / 60);
  const isMany = heard.length > FEW && aMinute > MOST_A_MINUTE;
  const twice = twiceIn(heard);
  const isTold = (a, b) => twice.some(([one, other]) => one === a && other === b);
  const close = heard
    .slice(1)
    .map((sound, i) => [heard[i], sound])
    .filter(([a, b]) => b.t - a.t < APART_S && !isOneEvent(a, b) && !isTold(a, b))
    .map(([a, b]) => [a.t, b.t]);
  return { aMinute: isMany ? aMinute : null, close, twice };
}
