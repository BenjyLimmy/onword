// Which values of a part say that it is ended: nobody is there any more who could take something in.

/** The states in which that is so. */
const ENDS = new Set(['ghost', 'no']);

/** The props that can say it. A drawing of the film's own names its own in `ends`. */
export const tellsEnd = ({ def }, name) =>
  name === 'state' || name === 'out' || (!!def.ends && Object.hasOwn(def.ends, name));

/** Whether this prop of a part says with this value that the part is ended. */
export function saysEnd({ def }, name, value) {
  if (name === 'state') return ENDS.has(value);
  if (name === 'out') return value > 0.5;
  return !!def.ends && Object.hasOwn(def.ends, name) && value === def.ends[name];
}
