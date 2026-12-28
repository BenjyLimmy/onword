// The narration, its cues, and the functions an author calls.
export {
  add,
  ask,
  focus,
  part,
  pause,
  remove,
  rest,
  say,
  show,
  think,
  value,
  zoom,
} from './author.js';
export { film } from './build.js';
export { LATE } from './cues.js';
export { isNamed, names, ownName } from './names.js';
export { sentences } from './sentences.js';
export { estimate } from './spoken-length.js';
export { unsayable } from './unsayable.js';
