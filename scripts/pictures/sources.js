// Everything that is drawn, each with the text it is made from. Needs no browser, so a test can read it too.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { exampleFilm } from '../../src/cli/example-film.js';
import { HELP } from '../../src/cli/parts-help.js';
import * as library from '../../src/index.js';
import { DRAWINGS, PARTS, PREVIEWS } from './shots.js';

export const ROOT = path.resolve(import.meta.dirname, '../..');
export const MEDIA = path.join(ROOT, 'docs', 'media');
/** What GitHub shows on a light page and on a dark one, and the theme of a film for each. */
const THEMES = { light: 'paper', dark: 'night' };

const documented = Object.entries(library)
  .filter(([, value]) => value.def?.doc)
  .map(([name, { def }]) => ({ name, ...def }));

/** Every part with its document and example, under its name. */
export const parts = new Map([...documented, ...HELP].map((part) => [part.name, part]));

const fromFile = (name, file, seconds) => ({
  name,
  file,
  text: readFileSync(path.join(ROOT, file), 'utf8'),
  ...seconds,
});

const fromPart = (name, at) => ({
  name: `parts/${name}`,
  text: exampleFilm(parts.get(name), Object.keys(library)),
  at,
});

/** What is drawn: `at` is the second of a still, `clip` the stretch of a moving preview. */
export const shots = [
  ...Object.entries(PREVIEWS).map(([name, { file, ...clip }]) =>
    fromFile(`previews/${name}`, file, { clip }),
  ),
  ...Object.entries(DRAWINGS).map(([name, file]) => fromFile(name, file, { at: 0 })),
  ...Object.values(PARTS).flatMap((group) =>
    Object.entries(group).map(([name, at]) => fromPart(name, at)),
  ),
];

/** The themes in which one shot is drawn, each with the end of its file names: a page that is light and one that is dark, or one for both. */
export const looksOf = ({ clip }) =>
  clip?.theme
    ? [{ theme: clip.theme, end: '' }]
    : Object.entries(THEMES).map(([page, theme]) => ({ theme, end: `-${page}` }));

/** The files of one shot, from docs/media/. */
export function filesOf(shot) {
  const kinds = shot.clip ? ['', '-still'] : [''];
  return kinds.flatMap((kind) => looksOf(shot).map(({ end }) => `${shot.name}${kind}${end}.webp`));
}

/** Changes when the source of a picture or its second does. */
export const stamp = ({ text, at, clip }) =>
  createHash('sha256')
    .update(JSON.stringify([text, at, clip]))
    .digest('hex')
    .slice(0, 16);
