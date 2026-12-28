// What the author has to judge: `check` tells it and does not refuse the film for it.
import { isNamed, names } from '../film/index.js';
import { called, lineOf, quote } from '../problems.js';
import { coveredSigns } from './covered-sign.js';
import { cutByEdge } from './cut-by-edge.js';
import { cutByWindow } from './cut-by-window.js';
import { comeCutOff } from './cut-off.js';
import { deniedColours } from './denied.js';
import { emptyBelow, smallDrawings } from './filled.js';
import { keptByJumps } from './kept.js';
import { labelsThatTouch } from './labels-touch.js';
import { muchSilence } from './much-silence.js';
import { emptyScreens } from './nothing-there.js';
import { oldStates } from './old-state.js';
import { wordsInTurn } from './pale-words.js';
import { passedThrough } from './passed-through.js';
import { pausesForNothing } from './pauses.js';
import { silentLists } from './silent-lists.js';
import { smallestWords } from './small-words.js';
import { statesNotRead } from './states-not-read.js';
import { story } from './story.js';
import { wordsStruckThrough } from './struck.js';
import { goneTooSoon } from './too-soon.js';
import { wordsThatFlash, wordsTooBrief } from './unread-words.js';
import { unsaidWords } from './unsaid.js';
import { movementsNotSeen } from './unseen-moves.js';
import { standsIn } from './where.js';

const WORKS_S = 6; // a part goes on working so long while nothing has to do with it

/** How much of a ruler has passed at t, from 0 to 1, or null. */
const passedOn = (film, ruler, t) =>
  film.at(t, () => {
    const { now, from, to } = ruler.read();
    return typeof now === 'number' ? (now - from) / (to - from) : null;
  });

/** Whether time passes on this ruler, at the same word, while the message is on its way. */
function runsDuring(film, ruler, { t, d, cue }) {
  const isMoved = film.events.some(
    (e) =>
      e.cue === cue &&
      ['value', 'change'].includes(e.kind) &&
      (e.node === ruler || !e.node) &&
      e.t < t + d - 0.05 &&
      e.t + e.d > t + 0.05,
  );
  if (!isMoved || film.at(t + d / 2, () => film.presence(ruler)) < 0.5) return false;
  const from = passedOn(film, ruler, t);
  return from !== null && Math.abs(passedOn(film, ruler, t + d) - from) > 0.01;
}

/** A message that seems to need all the time that passes on a ruler while it is on its way. */
export function messagesOnTheClock(film) {
  const list = [];
  const rulers = film.nodes.filter((n) => n.def.name === 'ruler' && n.homes.length);
  const messages = film.events.filter(
    (e) => e.kind === 'journey' && e.cue && e.d > 0.1 && e.node && e.node.def.name !== 'ruler',
  );
  for (const message of messages) {
    const { source: line, word } = message.cue;
    if (!rulers.some((ruler) => runsDuring(film, ruler, message))) continue;
    if (list.some((note) => note.line === line && note.word === word)) continue;
    list.push({
      line,
      word,
      t: message.t,
      text: `at "${word}" time passes on the ruler while a message is on its way, as if it took so long; if it does not, move the clock at an earlier word`,
    });
  }
  return list;
}

/** So long a question may be heard with nothing but the picture that it comes from. */
const SHORT_QUESTION_S = 2.5;

/** A question at which nothing changes and nothing is ringed, unless it is short. */
export function questionsWithoutSign(film) {
  const rows = story(film);
  const list = [];
  for (const line of film.lines.slice(1)) {
    if (line.who !== 'learner' || line.end - line.start <= SHORT_QUESTION_S) continue;
    const own = rows.filter((r) => r.line === line);
    const hasSign = own.some((r) => r.told || r.pointers.length || r.running);
    const isTold = rows.still.some((s) => s.over && s.rows.some((r) => own.includes(r)));
    if (!own.length || hasSign || isTold) continue;
    list.push({
      line: line.line,
      t: own[0].start,
      text: `nothing changes and nothing is ringed while the learner asks "${own.map((r) => r.text).join(' ')}": let what the question is about change, or ring it with x.mark() at its word`,
    });
  }
  return list;
}

/** The stretches in which a node is shown at work: [from, until][]. */
function workOf(film, node) {
  const { first, keys } = node.tracks.state;
  const states = [{ t: node.homes[0].t, to: first }, ...keys];
  return states.flatMap(({ t, to }, i) => {
    if (to !== 'busy' || states[i - 1]?.to === 'busy') return [];
    const next = states.slice(i + 1).find((state) => state.to !== 'busy');
    const gone = node.gone > t ? node.gone : Infinity;
    return [[t, Math.min(film.duration, gone, next?.t ?? Infinity)]];
  });
}

/** When the last thing between two times is over that has to do with the node: a change, a mark or its name. */
function lastAbout(film, node, words, [from, until]) {
  const isAbout = (other, t) =>
    standsIn(other, node, t) ||
    (other.ends ?? other.stops ?? []).some(
      (end) => standsIn(end, node, t) || standsIn(node, end, t),
    );
  const changes = film.events
    .filter((e) => e.node && e.t < until && e.t + e.d > from && isAbout(e.node, e.t))
    .map((e) => e.t + e.d);
  const marks = film.marks
    .filter((m) => m.from < until && m.until > from && standsIn(m.target, node, m.from))
    .map((m) => m.until);
  const spoken = words
    .filter(
      (w) => w.end > from && w.start < until && names(node).some((name) => isNamed(name, w.text)),
    )
    .map((w) => w.end);
  return Math.max(from, ...changes, ...marks, ...spoken);
}

/** A part that is still at work long after the last thing that had to do with it. */
export function stillAtWork(film) {
  const words = film.lines.flatMap((line) => (line.who === 'narrator' ? line.words : []));
  const workers = film.nodes.filter((n) => n.homes.length && n.tracks.state);
  return workers.flatMap((node) =>
    workOf(film, node).flatMap(([from, until]) => {
      const t = lastAbout(film, node, words, [from, until]);
      if (until - t <= WORKS_S) return [];
      const text = `${called(node, film)} stays busy until ${until.toFixed(1)} s, and nothing has to do with it any more: still at work? if not, take the sign away with .set({ state: null })`;
      return [{ line: lineOf(node.site), t, text }];
    }),
  );
}

/** The words from a cue to the next pause. */
function wordsAfter({ words }, cue) {
  const from = words.findIndex((w) => w.end > cue.at);
  const to = words.findIndex((w, i) => i >= from && /[,.:;?!]$/.test(w.text));
  return words.slice(from, to + 1);
}

/** A number that is still where it begins when the words at which it was to change are over. */
export function lateNumbers(film) {
  const list = [];
  for (const { t, d, cue, node } of film.events) {
    if (!cue || !(d > 0.5) || node?.def.name !== 'number' || t - cue.at < 0.5) continue;
    if (film.at(t - 0.05, () => film.presence(node)) < 0.5) continue;
    const said = wordsAfter(film.lines[cue.line], cue);
    if (!said.length || said.at(-1).end >= t + 0.3) continue;
    const before = film.at(t - 0.05, () => node.read()[node.def.main ?? 'value']);
    list.push({
      line: cue.source,
      t,
      text: `${called(node, film)} only begins to change when "${said.map((w) => w.text).join(' ')}" is over, and stands at ${before} until then: add it at an earlier word, or let it begin at the first number that is meant`,
    });
  }
  return list;
}

/** Whether the picture is the same at every later word as if these changes of one track had not been. */
function areForNothing(film, changes) {
  const [{ track, t }] = changes;
  const keys = changes.map(({ key }) => key);
  const times = film.cues.map(({ settled }) => settled + 0.05).filter((time) => time > t);
  return [...times, film.duration].every((time) => {
    const look = () => JSON.stringify(film.frame(time));
    return look() === track.without(keys, look);
  });
}

/** A state of a drawing, or a value, that changes and does nothing in the whole film: is it forgotten in the drawing? */
export function changesForNothing(film) {
  const byTrack = Map.groupBy(film.trackChanges, ({ track }) => track);
  return [...byTrack.values()]
    .filter((all) => all.every(({ isUnseen }) => isUnseen) && areForNothing(film, all))
    .map(([{ node, cue, track, t }]) => {
      const state = node?.names.find((name) => node.tracks[name] === track);
      const what = node ? `the state "${state}" of ${called(node, film)}` : 'a value()';
      const mend = node ? 'use it in draw(pen, s)' : 'give the value to a part or a drawing';
      return {
        line: cue?.source ?? film.lines.find((line) => line.start > t)?.line ?? 0,
        t,
        text: `${what} changes, and nothing in the picture follows it: ${mend}, or leave it out`,
      };
    });
}

/** What a part found stands on the card of the next one; after the last part, and in one that is tried alone, there is none. */
export function unseenFindings(film) {
  const last = film.chapters.length - 1;
  return film.chapters.flatMap(({ found, line, t }, i) =>
    found && i >= last
      ? [
          {
            line,
            t,
            text: `no card shows what part ${i + 1} found, ${quote(found)}: the card of the next part does; if none is to come, leave found out and say it`,
          },
        ]
      : [],
  );
}

/** Each with its kind, which remarks.js puts in order. */
const NOTES = {
  unseen: movementsNotSeen,
  passed: passedThrough,
  flash: wordsThatFlash,
  soon: goneTooSoon,
  brief: wordsTooBrief,
  pale: wordsInTurn,
  empty: emptyScreens,
  comesCut: comeCutOff,
  edge: cutByEdge,
  window: cutByWindow,
  sign: coveredSigns,
  lists: silentLists,
  silent: muchSilence,
  old: oldStates,
  unfound: unseenFindings,
  pauses: pausesForNothing,
  clock: messagesOnTheClock,
  unasked: questionsWithoutSign,
  busy: stillAtWork,
  kept: keptByJumps,
  number: lateNumbers,
  nothing: (film) => [...changesForNothing(film), ...statesNotRead(film)],
  struck: wordsStruckThrough,
  filled: smallDrawings,
  low: emptyBelow,
  small: smallestWords,
  touch: labelsThatTouch,
  denied: deniedColours,
  unsaid: unsaidWords,
};

export const notes = (film) =>
  Object.entries(NOTES)
    .flatMap(([kind, find]) => find(film).map((note) => ({ kind, ...note })))
    .sort((a, b) => a.t - b.t);
