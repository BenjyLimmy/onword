// Runs the program as an author does: in a process of its own, with a cache of its own and the voice of the tests.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { settingsFor } from './settings.js';

const PROGRAM = fileURLToPath(new URL('../../bin/onword.js', import.meta.url));
const FIXTURES = new URL('../fixtures/', import.meta.url);
const fixture = (name) => fileURLToPath(new URL(name, FIXTURES));

export const SMALL_FILM = fixture('small.js');

/**
 * @param {string[]} args the words of the command line
 * @param {object} options
 * @param {string} options.cache the folder for everything the program keeps
 * @param {object} [options.env] more settings
 * @param {string} [options.breaking] a module of test/fixtures that is loaded first and makes something fail
 * @param {(child: object, out: string) => void} [options.onOutput]
 * @returns {Promise<{ code: number, out: string, lines: string[], pid: number }>}
 */
export function onword(args, { cache, env = {}, breaking, onOutput }) {
  const before = breaking ? ['--import', pathToFileURL(fixture(breaking)).href] : [];
  return new Promise((done) => {
    const child = spawn(process.execPath, [...before, PROGRAM, ...args], {
      env: { ...process.env, ...settingsFor(cache), ...env },
      cwd: os.tmpdir(),
    });
    let out = '';
    const hear = (data) => {
      out += data;
      onOutput?.(child, out);
    };
    child.stdout.on('data', hear);
    child.stderr.on('data', hear);
    child.once('close', (code) =>
      done({ code, out, lines: out.trim().split('\n'), pid: child.pid }),
    );
  });
}

/** What `make` wrote down about the small film. */
export const recordOf = (cache) =>
  JSON.parse(readFileSync(path.join(cache, 'films/fixtures-small/make.json'), 'utf8'));

/** The names of all files under a folder, none when it is not there. */
export const filesUnder = (folder) =>
  existsSync(folder) ? readdirSync(folder, { recursive: true }).map(String).sort() : [];

/** What tells best what was left behind: the files, and the folders with nothing in them. */
export const leftUnder = (folder) =>
  filesUnder(folder).filter((name, _, all) => !all.some((other) => other.startsWith(`${name}/`)));

/** Waits for something to become true, however slow the machine is. */
export async function until(isTrue, what) {
  for (let waited = 0; !isTrue(); waited += 20) {
    if (waited > 60_000) throw new Error(`waited a minute in vain until ${what}`);
    await sleep(20);
  }
}
