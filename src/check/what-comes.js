// What comes when: a viewer reads everything on the stage, also what nobody speaks of yet. It is told, and refuses nothing.
import { bare, lineOf } from '../problems.js';
import { LAST } from '../time/index.js';
import { entrances } from './entrances.js';
import { oncePerFilm } from './once.js';
import { isMeantIn, isNamedIn, isReadIn, numbersIn } from './speaks-of.js';
import { story } from './story.js';
import { inSorts } from './things.js';
import { standsIn } from './where.js';

const MANY = 3; // things at once: two can be told of in one sentence
const LATE_S = 4; // that a thing which comes alone is called by its name
/** What only brings a thing to its place. */
const MOVES = ['enter', 'show', 'move', 'arrange'];

/** The sentences with which something comes: that of its word. What is done between two lines, or at the end of one, belongs to both sentences round it. */
function rowsAround(rows, { cue, from, isStart }) {
  if (isStart) return [0, 0];
  if (cue && cue.word !== '(end)') {
    const own = rows.filter((row) => row.line.index === cue.line);
    const row = own.findLast((one) => cue.at >= one.start - LAST.lead - 0.05) ?? own[0];
    return [rows.indexOf(row), rows.indexOf(row)];
  }
  const next = rows.findIndex((row) => row.start > from);
  if (next < 0) return [rows.length - 1, rows.length - 1];
  return [Math.max(0, next - 1), next];
}

/** Whether something happens to a thing in a sentence, or between it and another, or something is written or put into it once it is there. */
function isUsedIn(thing, { events, pointers }) {
  const isPart = (node, t) => thing.nodes.some((own) => standsIn(node, own, t));
  const isAbout = (node, t) => isPart(node, t) || !!node.ends?.some((end) => isPart(end, t));
  const comesInto = ({ kind, node, t }) =>
    kind === 'enter' && t > thing.thereAt && !thing.nodes.includes(node) && isPart(node, t);
  return (
    events.some((e) => e.node && (MOVES.includes(e.kind) ? comesInto(e) : isAbout(e.node, e.t))) ||
    pointers.some((p) => p.things.some((node) => isAbout(node, p.from)))
  );
}

/** When a thing is first told of or used, if that is only after the sentence it came with; null where that cannot be known. */
function silentUntil(thing, rows, [first, last], isAlone) {
  const now = rows.slice(first, last + 1);
  if (rows.slice(0, last + 1).some((row) => isNamedIn(thing, row.text))) return null;
  if (now.some((row) => isMeantIn(thing, row.text) || isUsedIn(thing, row))) return null;
  const later = rows.slice(last + 1);
  const named = later.find((row) => isNamedIn(thing, row.text));
  if (!named && now.some((row) => isReadIn(thing, row.text))) return null;
  const used = later.find((row) => isUsedIn(thing, row));
  const next = Math.min(named?.start ?? Infinity, used?.start ?? Infinity);
  if (next === Infinity) return null;
  // what comes alone may be told of by what it does; its name is said soon after
  const toldAt = thing.isEmpty ? next : (named?.start ?? 0);
  return isAlone && toldAt < now.at(-1).end + LATE_S ? null : next;
}

/** How the author finds it: by its name, else by the kind of part. */
function calledAt(film, { kind, nodes, titles }, t) {
  if (titles.length > 2) return `${titles[0]} and ${titles.length - 1} more`;
  if (titles.length) return titles.join(' and ');
  const name = bare(nodes[0], film, t);
  return /\p{L}/u.test(name) && name !== kind ? name : `the ${kind}`;
}

/** Whether the sentence tells of all of them together: "four programs, each with one job". There may be one more, to which they belong. */
const isCounted = (things, text) =>
  things.length > 1 && numbersIn(text).some((n) => n === things.length || n === things.length - 1);

/** Things of one kind that the sentence names one by one belong together: shop, blog and docs. */
const listedAsOne = (things, text) =>
  inSorts(things, (a, b) => a.kind === b.kind && isNamedIn(a, text) && isNamedIn(b, text));

/**
 * Every moment at which something is seen for the first time.
 * @returns {{ t, line, text: string, things: { name: string, silentUntil: number | null }[], isStart: boolean, isMany: boolean, isNoted: boolean }[]}
 * text: the sentence it comes with; silentUntil: the second at which it is first told of, if that is later; isNoted: whether an author should look at it
 */
export const whatComes = oncePerFilm((film) => {
  const rows = story(film);
  if (!rows.length) return [];
  return entrances(film).map((entrance) => {
    const { cue, from, t, isStart } = entrance;
    const span = rowsAround(rows, entrance);
    const row = rows[span[1]];
    const isOverview = !isStart && isCounted(entrance.things, row.text);
    const isMany = !isOverview && listedAsOne(entrance.things, row.text).length >= MANY;
    // one thing has to stand there first, whatever it is
    const isLone = entrance.things.length === 1;
    const things = entrance.things.map((thing) => ({
      name: calledAt(film, thing, t),
      silentUntil:
        isOverview || (isStart && isLone)
          ? null
          : silentUntil({ ...thing, thereAt: t }, rows, span, isLone),
    }));
    const picture = film.pictures.find((p) => Math.abs(p.t - from) < 0.05);
    return {
      t: from,
      line: cue?.source ?? (lineOf(picture?.site) || row.line.line),
      text: row.text,
      things,
      isStart,
      isMany,
      isNoted: isMany || things.some((thing) => thing.silentUntil !== null),
    };
  });
});
