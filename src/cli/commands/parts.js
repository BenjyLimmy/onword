// onword parts: what a film can show.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { quote, writeInstead } from '../../problems.js';
import { COMMAND } from '../../project.js';
import { CACHE, Stop, scratch } from '../../system/index.js';
import { coloursOf, exampleFilm } from '../example-film.js';
import { inPage } from '../film-file.js';
import { HELP, MORE } from '../parts-help.js';
import { savePicture } from '../pictures.js';

const LETTERS = 150; // of the first line of a document in the list

function shortened(line) {
  if (line.length <= LETTERS) return line;
  return `${line.slice(0, LETTERS - 1).replace(/\s+\S*$/, '')} ...`;
}

function list(all) {
  const width = Math.max(...all.map((part) => part.name.length)) + 2;
  for (const { name, doc } of all) {
    console.log(`${name.padEnd(width)}${shortened(doc.split('\n')[0])}`);
  }
  console.log(`\n${COMMAND} parts <name>: its arguments, verbs, an example and its picture`);
}

/** The line that an example needs in the film around it; none when it has no colours. */
export function declared(part) {
  const colours = Object.entries(coloursOf(part));
  if (!colours.length) return '';
  const inWords = (hue) => (Array.isArray(hue) ? `[${hue.map(quote).join(', ')}]` : quote(hue));
  const list = colours.map(([name, hue]) => `${name}: ${inWords(hue)}`).join(', ');
  return `its film declares the colours: film('...', { colours: { ${list} } }, () => { ... })\n`;
}

function describe(part) {
  const { name, doc, example } = part;
  const more = Object.hasOwn(MORE, name) ? `\n\n${MORE[name]()}` : '';
  console.log(`${doc}${more}\n\nexample:\n${example}\n${declared(part)}`);
}

/** Draws the example of a part. @returns {Promise<string>} the file of the picture */
async function drawExample(view, part, theme) {
  const file = path.join(scratch(), `${part.name}.js`);
  await writeFile(file, exampleFilm(part, await view.call('names')));
  const film = await view.open(file);
  if (film.failed || film.problems.length) {
    throw new Error(`the example of ${part.name} has a problem: ${film.problems[0].what}`);
  }
  const picture = film.lines.length
    ? await view.call('sheet', { theme })
    : await view.call('look', 0, theme);
  const out = path.join(CACHE, 'parts', `${part.name}.png`);
  await savePicture(out, picture);
  return out;
}

export async function parts([name], { theme }) {
  await inPage(async (view) => {
    const all = [...(await view.call('parts')), ...HELP];
    if (!name) {
      list(all);
      return;
    }
    const part = all.find((p) => p.name === name);
    if (!part) {
      const instead = writeInstead(name) ?? `there is ${all.map((p) => p.name).join(', ')}`;
      throw new Stop(`there is no part "${name}"; ${instead}`);
    }
    describe(part);
    console.log(`picture: ${await drawExample(view, part, theme)}`);
  });
}
