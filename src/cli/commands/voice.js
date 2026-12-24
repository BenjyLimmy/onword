// onword voice: what `check` starts beside itself. With a film it speaks its lines, without one those of all films that wait.
import { chooseSpeaker } from '../../voice/index.js';
import { speakFilm } from '../make/voice.js';
import { speakWaiting } from '../waiting.js';

export const voice = ([file], { voice: asked }) =>
  file ? speakFilm(file, chooseSpeaker(asked)) : speakWaiting();
