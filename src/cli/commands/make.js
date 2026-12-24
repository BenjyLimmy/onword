// onword make: a film file becomes an mp4.
import { chooseSpeaker } from '../../voice/index.js';
import { makeFilm } from '../make/make.js';

export const make = ([file], { out, theme, captions, voice }) =>
  makeFilm(file, { out, theme, captions, speaker: chooseSpeaker(voice) });
