// Changes that come too close to each other to be seen.
import { LATE } from '../film/index.js';
import { called, short } from '../problems.js';
import { heard } from './story.js';
import { standsIn } from './where.js';
import { atTime } from './wording.js';

const NEARER_S = 0.3; // the voice puts neighbouring words up to this much nearer to each other than the estimate
const SAME_MOMENT_S = 0.03;

/** What changes or leaves while a value that it shows is still running. */
function changeDuring(film, { t, end }) {
  const showing = film.nodes.filter((node) =>
    node.changes?.some(([from, to]) => from === t && Math.abs(to - end) < 1e-6),
  );
  return film.events.find(
    (e) =>
      (e.kind === 'change' || e.kind === 'leave') &&
      e.t > t + 0.3 &&
      e.t < end - 0.2 &&
      showing.some((node) => standsIn(node, e.node, e.t)),
  );
}

/** A value that runs to the end of its sentence, while something at a later word needs it to have arrived. */
export function runsCutShort(film) {
  for (const run of film.runs) {
    const { value, to, t, end, site } = run;
    const next = value.changes.find(([from]) => from > t + 0.01 && from < end - 0.1);
    const other = next ? null : changeDuring(film, run);
    if (!next && !other) continue;
    const arrives = `${end.toFixed(1)} s`;
    film.problem(
      next
        ? `.run(${to}) does not arrive: the same value changes again ${atTime(next[0])}, and it would be there at ${arrives}`
        : `.run(${to}) is still on its way when ${other.node.title} changes ${atTime(other.t)}; it arrives at ${arrives}`,
      `use .to(${to}): it is there before the next change; .run() goes on to the end of the sentence`,
      site,
      `run ${to}`,
    );
  }
}

/** What was told to one thing in one moment is one state: the brief ones, with all that was told. */
function briefStates(film) {
  const states = new Map();
  for (const told of film.briefStates) {
    const { node, t, next } = told;
    const wasThere = node.shown < t - 0.6; // one that only just comes had no state before that was seen
    if (!wasThere || film.at(next, () => film.presence(node)) <= 0.5) continue;
    const key = `${node.id} ${t}`;
    states.set(key, { ...told, all: [...(states.get(key)?.all ?? []), told] });
  }
  return [...states.values()];
}

const MOST_TELLING = ['sub', 'label', 'text', 'as', 'state'];

/** What a state is called: the colour it gives, or the words. */
function wordOf(film, all) {
  const inWords = ({ name, value }) => {
    if (name !== 'as') return typeof value === 'string' && value;
    if (value === null || value === undefined) return '';
    return Object.keys(film.colours).find((colour) => film.colours[colour] === value);
  };
  return all
    .sort((a, b) => MOST_TELLING.indexOf(a.name) - MOST_TELLING.indexOf(b.name))
    .map(inWords)
    .find(Boolean);
}

/** A state that the next one replaces before anybody could see it. */
export function statesTooBrief(film) {
  for (const { node, t, next, cue, all } of briefStates(film)) {
    const word = wordOf(film, all);
    const state = word ? `"${short(word)}"` : 'neutral';
    const change = cue ? `at "${cue.word}"` : 'after the line';
    const after = next - t;
    const comes =
      after < SAME_MOMENT_S
        ? 'comes in the same moment'
        : `replaces it ${after.toFixed(2)} s later`;
    film.problem(
      `${called(node, film, next)} is ${state} ${atTime(t)} and nobody sees it: the change ${change} ${comes}`,
      'put a few words between the two; where a message brings the first one, let that land at its word: .send(x, { lands: true })',
      cue?.source ?? node.site,
      `brief ${cue?.word} ${word}`,
    );
  }
}

/** The journey or picture that ends last of those that set out before this cue and are not its own. */
const lastBefore = (film, cue) =>
  film.events
    .filter((e) => ['journey', 'show'].includes(e.kind) && e.cue !== cue && e.t < cue.at)
    .reduce((a, b) => (a && a.t + a.d >= b.t + b.d ? a : b), null);

/**
 * With estimated times: a change that the end of a journey nearly reaches. With the voice `make` would refuse it.
 * One that comes later still is told of while the film is built.
 */
export function changesTooClose(film) {
  for (const cue of film.cues) {
    if (heard(film, film.lines[cue.line])) continue;
    const before = lastBefore(film, cue);
    if (!before) continue;
    const over = before.t + before.d - cue.at;
    if (over <= LATE + 0.02 - NEARER_S || over > LATE + 0.02) continue;
    const what = before.kind === 'show' ? 'the new picture' : 'what is on its way';
    const since = before.cue ? ` since "${before.cue.word}"` : '';
    film.problem(
      `the change at "${cue.word}" comes just when ${what}${since} arrives: with the real voice it may come too early`,
      'move one of the two a few words away, or put both into one function: the second then waits for the first',
      cue.source,
      `tight ${cue.word}`,
    );
  }
}
