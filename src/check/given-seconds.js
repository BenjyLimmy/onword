// Whether the author wrote the seconds of a change, as { d }, or onword took them from the words about it.
import { LAST } from '../time/index.js';
import { isDrawing } from './drawing-repairs.js';

/** Whether these are the seconds of a value that goes as long as the words about it. */
export function isValueOfWords(film, { value, t, d }) {
  const isWay = film.ways.some((way) => way.kind === 'value' && way.t === t && way.d === d);
  return isWay || film.runs.some((run) => run.value === value && run.t === t);
}

const TOUCH_S = 0.02;

/** Whether the author gave seconds to this change of a drawing. */
function hasGivenSeconds({ node, t, d }) {
  const keys = node.def.states
    .flatMap((name) => node.tracks[name].keys)
    .filter((key) => key.t === t && key.d === d);
  return keys.length > 0 && !keys.some((key) => key.isAsLongAsWords);
}

/** The seconds of all steps in turn of which this one is part, `{ d: [0.5, 1.6] }`: the author wrote them together. */
function secondsInTurn(film, step) {
  const others = film.events.filter(
    (e) =>
      e.kind === 'change' &&
      e.node === step.node &&
      e.cue === step.cue &&
      e.d > TOUCH_S &&
      hasGivenSeconds(e),
  );
  let [from, until] = [step.t, step.t + step.d];
  const before = () => others.find((e) => Math.abs(e.t + e.d - from) < TOUCH_S);
  const after = () => others.find((e) => Math.abs(e.t - until) < TOUCH_S);
  for (let one = before(); one; one = before()) from = one.t;
  for (let one = after(); one; one = after()) until = one.t + one.d;
  return until - from;
}

/** Whether the author wrote the seconds of this event. Of what is over in a second it is not asked. */
export function isTimed(film, e) {
  const { kind, node, t, d } = e;
  if (kind === 'change' && d > 0 && isDrawing(node)) {
    return hasGivenSeconds(e) && (d >= LAST.change || secondsInTurn(film, e) >= LAST.change);
  }
  if (d < LAST.change) return false;
  if (kind === 'camera') return !film.ways.some((x) => x.kind === kind && x.t === t && x.d === d);
  if (kind === 'value') return !isValueOfWords(film, e);
  if (kind !== 'change') return false;
  return d > LAST.calm; // no other change lasts so long by itself
}
