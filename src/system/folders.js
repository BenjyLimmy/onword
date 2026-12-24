// Where this project lies, and where it keeps what it makes.
import os from 'node:os';
import path from 'node:path';
import { NAME } from '../project.js';

export const ROOT = path.resolve(import.meta.dirname, '../..');

/** The folder in which programs of this system keep what they can make again. */
function cachesOf({ XDG_CACHE_HOME: chosen = '' }) {
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library/Caches');
  return path.isAbsolute(chosen) ? chosen : path.join(os.homedir(), '.cache');
}

const { ONWORD_HOME: home } = process.env;
/** Speech, drawn chunks, sheets and scratch files. */
export const CACHE = home ? path.resolve(home) : path.join(cachesOf(process.env), NAME);
