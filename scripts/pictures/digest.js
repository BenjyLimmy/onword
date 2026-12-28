// The stamp of each picture: its text, its seconds, and what the program of today builds of them.
// The frames are built in node, where the widths of letters are stood in for, so that a stamp is the same
// on every computer. What only paints a frame is not in it, the colours and the icons aside.
import '../../test/support/browser.js';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { icons } from '../../src/draw/icons.js';
import { themes } from '../../src/draw/theme.js';
import { ROOT } from './sources.js';

const PROGRAM = import.meta.resolve('onword');
/** Of a moving preview, so many frames a second are enough to see that it has changed. */
const FRAMES_A_SECOND = 10;

/** The example of a part is a text without a file. */
async function filmOf({ file, text }) {
  const url = file
    ? pathToFileURL(path.join(ROOT, file)).href
    : `data:text/javascript,${encodeURIComponent(text.replace("from 'onword'", `from '${PROGRAM}'`))}`;
  return (await import(url)).default.build();
}

function secondsOf({ at, clip }) {
  if (!clip) return [at];
  const count = Math.round((clip.to - clip.from) * FRAMES_A_SECOND);
  const moving = Array.from({ length: count }, (_, i) => clip.from + i / FRAMES_A_SECOND);
  return [...moving, clip.still];
}

/** Past the third digit two computers may differ, and nobody sees it. */
const rounded = (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

async function stampOf(shot) {
  const film = await filmOf(shot);
  const hash = createHash('sha256').update(
    JSON.stringify([shot.text, shot.at, shot.clip, themes, icons]),
  );
  for (const t of secondsOf(shot)) hash.update(JSON.stringify(film.frame(t), rounded));
  return hash.digest('hex').slice(0, 16);
}

/** @returns {Promise<Map<string, string>>} the stamp of each shot, under its name */
export async function stampsOf(shots) {
  const stamps = new Map();
  // one after the other: films are built in one place
  for (const shot of shots) stamps.set(shot.name, await stampOf(shot));
  return stamps;
}
