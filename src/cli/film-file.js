// A film file as the commands use it: where its things are kept, and the film in the page, with the times of its voice where they are known.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openPage } from '../page/index.js';
import { COMMAND, NAME } from '../project.js';
import { CACHE, Stop } from '../system/index.js';
import { speak, VoiceMissing } from '../voice/index.js';

/** Whether this folder keeps the things of this film. It does when no other film has taken it. */
async function takes(folder, full) {
  await mkdir(folder, { recursive: true });
  const owner = path.join(folder, 'film.txt');
  await writeFile(owner, full, { flag: 'wx' }).catch(() => {});
  return (await readFile(owner, 'utf8')) === full;
}

/** @returns {Promise<{ full: string, base: string, folder: string }>} the whole path, the name without its ending, and the folder that keeps what is made of this file */
export async function filmFile(file) {
  if (!file) {
    throw new Stop(`which film? give a file: ${COMMAND} patterns shows some to start from`);
  }
  const found = await stat(file).catch(() => {
    throw new Stop(`there is no file ${file}`);
  });
  if (found.isDirectory()) throw new Stop(`${file} is a folder: give the film file in it`);
  const full = path.resolve(file);
  const base = path.basename(file).replace(/\.m?js$/, '');
  const name = `${path.basename(path.dirname(full))}-${base}`;
  const hash = createHash('sha256').update(full).digest('hex').slice(0, 6);
  for (const own of [name, `${name}-${hash}`]) {
    const folder = path.join(CACHE, 'films', own);
    if (await takes(folder, full)) return { full, base, folder };
  }
  throw new Stop('two films want one folder');
}

/** Opens the page for `work` and closes it, however that ends. */
export async function inPage(work) {
  const view = await openPage();
  try {
    return await work(view);
  } finally {
    await view.close();
  }
}

/** The browser does not say where a file that cannot be read breaks; node and the import line do. */
async function brokenLine(full, what) {
  const source = await readFile(full, 'utf8');
  const name = what.match(new RegExp(`${NAME} has no "(\\w+)"`))?.[1];
  if (name) return source.split('\n').findIndex((l) => new RegExp(`\\b${name}\\b`).test(l)) + 1;
  const { stderr } = spawnSync(process.execPath, ['--input-type=module', '--check'], {
    input: source,
    encoding: 'utf8',
  });
  return Number(stderr.match(/^\[stdin\]:(\d+)/m)?.[1] ?? 0);
}

/** Opens the film in the page. Lines that are not among those spoken have estimated times. */
export async function open(view, full, voice) {
  const film = await view.open(full, voice?.lines.filter(Boolean));
  if (film.failed && !film.problems[0].line) {
    film.problems[0].line = await brokenLine(full, film.problems[0].what);
  }
  return film;
}

/** The lines that were spoken before, null for each other one. A voice that was asked for and fails is an error; the one that was not is only told of. */
async function spokenBefore(film, speaker) {
  const nothing = film.lines.map(() => null);
  if (!speaker.call) return { lines: nothing };
  try {
    const voice = await speak(film.lines, film.terms, { speaker, cached: true });
    if (!voice.missing.length) return voice;
    const notHere = new VoiceMissing(voice.missing.join(', '));
    if (speaker.isAsked) throw notHere;
    return { ...voice, notHere };
  } catch (error) {
    if (speaker.isAsked || !(error instanceof VoiceMissing)) throw error;
    return { lines: nothing, notHere: error };
  }
}

function timesOf(known, all, speaker) {
  if (!speaker.call) return 'no speech, estimated times';
  if (!known) return 'estimated voice';
  if (known === all) return 'real voice';
  return `real voice for ${known} of ${all} lines, the rest estimated`;
}

/**
 * Opens the film with the real word times of every line that was spoken before.
 * @returns {Promise<{ film, first, voice, times: string }>} first: the film with estimated times only; times: which of the two it has, in words;
 *   voice: what `speak` gives. Its `notHere` is an error when the built-in voice was not fetched yet
 */
export async function openSpoken(view, full, speaker) {
  const first = await open(view, full);
  if (first.failed) return { film: first, voice: null, times: '' };
  const voice = await spokenBefore(first, speaker);
  const known = voice.lines.filter(Boolean).length;
  const film = known ? await open(view, full, voice) : first;
  return { film, first, voice, times: timesOf(known, voice.lines.length, speaker) };
}
