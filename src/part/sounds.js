// The sounds that an author may give to a movement of a drawing or of a value.
import { quote } from '../problems.js';
import { known } from './options.js';
import { problem, rig } from './rig.js';

/** The effects that src/sound/ makes; it stands apart from the parts, and a test keeps the two lists the same. */
export const SOUNDS = ['arrive', 'leave', 'send', 'ok', 'no', 'write', 'count', 'tick'];

/** What sets out is heard as it does; all else when it is there. */
export const HEARD_FIRST = ['leave', 'send'];
/** Between two strokes of a pen that writes. */
const STROKE_EVERY_S = 0.2;

/** The sound if there is one of that name, or `false`, none at all; otherwise the author is told which there are. */
export function knownSound(name) {
  if (name === undefined || name === false || SOUNDS.includes(name)) return name;
  problem(
    `there is no sound ${quote(name)}`,
    `use one of ${SOUNDS.join(', ')}, or false for no sound`,
  );
  return undefined;
}

/** What is written with { sound: false } is not heard at all, also not what fails. `work`: what happens then. */
export function soundedAs(sound, work) {
  const { film } = rig;
  if (sound !== false || !film) return work();
  film.mute++;
  try {
    return work();
  } finally {
    film.mute--;
  }
}

/** The same for a verb that has a sound of its own or none: `options`, given with it, take only { sound: false }. */
export function quietly(options, verb, work) {
  const { sound } = known(options, ['sound'], verb);
  if (sound !== undefined && sound !== false)
    problem(
      `${verb} takes no sound ${quote(sound)}`,
      'it has the sound of what changes; { sound: false } takes that away',
    );
  return soundedAs(sound, work);
}

/** The seconds at which this sound of a movement from t on, `d` seconds long, is heard. */
export function heardAt(sound, t, d) {
  if (!sound) return [];
  if (sound === 'write') {
    const strokes = Math.max(1, Math.ceil(d / STROKE_EVERY_S - 1e-6));
    return Array.from({ length: strokes }, (_, i) => t + i * STROKE_EVERY_S);
  }
  return [HEARD_FIRST.includes(sound) ? t : t + d];
}
