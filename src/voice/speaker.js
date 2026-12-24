// Who speaks a film: nobody, the built-in voice, or a program that somebody brought.
import path from 'node:path';
import { ROOT, Stop } from '../system/index.js';
import { builtIn, runsHere } from './built-in.js';

/** Says how to give a film a voice. */
export const DOCS = path.join(ROOT, 'docs/voices.md');
const NOT_FOUND = 127; // exit code of a shell
const LAST_LINES = 4;

const nobody = { name: 'none' };

/** The end of what a program wrote; or the line that names its error, when a trace put it above that. */
function endOf(text) {
  const lines = text.trim().split('\n');
  const above = lines.slice(0, -LAST_LINES);
  const named = above.findLast((line) => /^\w*(Error|Exception)\b/.test(line));
  return named ?? lines.slice(-LAST_LINES).join('\n');
}

/** A command line of the author, which a shell starts with the two files behind it. */
const ownProgram = (command) => ({
  name: command,
  call: (files, isCached) => {
    const words = isCached ? [...files, '--cached'] : files;
    return ['/bin/sh', ['-c', `${command} "$@"`, 'sh', ...words]];
  },
  failure({ code, signal, out, err }) {
    const said = endOf(err.trim() || out);
    const how = signal ? `was ended by ${signal}` : `ended with ${code}`;
    const help = `--voice takes none, qwen, or the command that starts your own program: ${DOCS}`;
    return new Error(
      `the voice "${command}" ${how}${said ? `: ${said}` : ''}${code === NOT_FOUND ? `\n${help}` : ''}`,
    );
  },
});

function speakerNamed(name) {
  if (name === nobody.name) return nobody;
  if (name !== builtIn.name) return ownProgram(name);
  if (runsHere()) return builtIn;
  throw new Stop(
    `the built-in voice needs a Mac with Apple silicon\nwithout speech: --voice none; your own program: ${DOCS}`,
  );
}

/**
 * The voice that was asked for, or else the built-in one where it can run, or else nobody.
 * @param {string} [asked] what stands behind --voice, or in ONWORD_VOICE
 * @returns {{ name: string, isAsked: boolean, call?: Function, failure?: Function }}
 *   call: the program and its arguments, given the two files; without it nobody speaks.
 *   failure: the error that tells how a run of it ended
 */
export function chooseSpeaker(asked = process.env.ONWORD_VOICE) {
  if (asked) return { ...speakerNamed(asked), isAsked: true };
  return { ...(runsHere() ? builtIn : nobody), isAsked: false };
}

/** The first line of a film that nobody speaks. */
export function toldOfSilence({ isAsked }) {
  const why = isAsked ? '' : ', because the built-in voice needs a Mac with Apple silicon';
  return `no speech${why}: the film gets estimated times, effects and subtitles. How to give it a voice: ${DOCS}`;
}
