// Whether the author wrote the seconds of a change, as { d }, or onword took them from the words about it.
import { LAST } from '../time/index.js';
import { isDrawing } from './drawing-repairs.js';

/** Whether these are the seconds of a value that goes as long as the words about it. */
export function isValueOfWords(film, { value, t, d }) {
  const isWay = film.ways.some((way) => way.kind === 'value' && way.t === t && way.d === d);
  return isWay || film.runs.some((run) => run.value === value && run.t === t);
}

/** Whether the author wrote the seconds of this event. Of what is over in a second it is not asked. */
export function isTimed(film, e) {
  const { kind, node, t, d } = e;
  if (d < LAST.change) return false;
  if (kind === 'camera') return !film.ways.some((x) => x.kind === kind && x.t === t && x.d === d);
  if (kind === 'value') return !isValueOfWords(film, e);
  if (kind !== 'change') return false;
  if (!isDrawing(node)) return d > LAST.calm; // no other change lasts so long by itself
  const keys = node.def.states
    .flatMap((name) => node.tracks[name].keys)
    .filter((key) => key.t === t && key.d === d);
  return keys.length > 0 && !keys.some((key) => key.isAsLongAsWords);
}
