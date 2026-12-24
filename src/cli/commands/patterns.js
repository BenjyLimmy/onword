// onword patterns: short films to start from, each showing how one kind of idea becomes a picture that moves.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { COMMAND } from '../../project.js';
import { CACHE, ROOT, Stop } from '../../system/index.js';
import { inPage } from '../film-file.js';
import { savePicture } from '../pictures.js';

const FOLDER = path.join(ROOT, 'examples', 'patterns');

/** The first line of a pattern says when to use it. */
function list(all) {
  const width = Math.max(...all.map((pattern) => pattern.name.length)) + 2;
  for (const { name, code } of all) {
    console.log(`${name.padEnd(width)}${code.split('\n')[0].replace(/^\/\/ /, '')}`);
  }
  console.log(
    `\n${COMMAND} patterns <name>: its code and its picture. Take the nearest one and change the words and the names`,
  );
}

export async function patterns([name], { theme }) {
  const all = readdirSync(FOLDER)
    .filter((file) => file.endsWith('.js'))
    .sort()
    .map((file) => {
      const full = path.join(FOLDER, file);
      return { name: path.basename(file, '.js'), full, code: readFileSync(full, 'utf8') };
    });
  if (!name) {
    list(all);
    return;
  }
  const pattern = all.find((p) => p.name === name);
  if (!pattern) {
    throw new Stop(`there is no pattern "${name}"; there is ${all.map((p) => p.name).join(', ')}`);
  }
  console.log(`${pattern.code}\nfile: ${pattern.full}`);
  await inPage(async (view) => {
    const film = await view.open(pattern.full);
    if (film.failed) throw new Error(`the pattern ${name} has a problem: ${film.problems[0].what}`);
    const out = path.join(CACHE, 'parts', `pattern-${name}.png`);
    await savePicture(out, await view.call('sheet', { theme }));
    console.log(`picture: ${out}`);
  });
}
