// Sheets of the frames of an mp4: drawn in the page, and written into the folder of the film.
import { readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { sideBySide } from '../../system/index.js';
import { savePicture } from '../pictures.js';
import { clock } from './clock.js';
import { picturesAt, saidAt } from './made-film.js';

/** Sheets that are drawn at the same time. */
const AT_ONCE = 4;

/** Removes the sheets that an earlier look of this name left: there may have been more. */
export async function removeSheets(folder, name) {
  const isOld = (file) =>
    file.startsWith(`${name}-`) && /^\d+\.png$/.test(file.slice(name.length + 1));
  const old = (await readdir(folder)).filter(isOld);
  await Promise.all(old.map((file) => rm(path.join(folder, file))));
}

/** Writes a picture into the folder and tells its file. */
export async function save(folder, name, data) {
  const file = path.join(folder, `${name}.png`);
  await savePicture(file, data);
  console.log(file);
}

/** The frames at these seconds in the page's own form. */
export async function framesAt(view, made, times, { width, said, as = '' }) {
  const { height, pictures } = await picturesAt(made, times, width);
  return pictures.map((picture, i) => {
    const name = `made-${as}-${times[i]}-${width}`;
    view.extra.set(name, async () => picture);
    const sentence = said ? said[i] : saidAt(made, times[i]);
    const silent = made.said.length ? 'nobody speaks' : '';
    return {
      ...{ name, url: `${view.base}/extra/${name}`, width, height },
      note: `${as && `${as}   `}${clock(times[i])}   ${times[i].toFixed(1)} s`,
      text: sentence ? `${sentence.n}  ${sentence.text}` : silent,
    };
  });
}

/** Draws frames into one picture and forgets them. */
export async function drawn(view, frames, columns) {
  const data = await view.call(
    'framesOfMade',
    frames.map(({ name, ...frame }) => frame),
    columns,
  );
  for (const { name } of frames) view.extra.delete(name);
  return data;
}

/** Each group by `work`, some at once; what they give comes in their order as soon as it is there. */
export async function* inOrder(groups, work) {
  const most = sideBySide(AT_ONCE);
  const waiting = [];
  for (const group of groups) {
    const sheet = work(group);
    sheet.catch(() => {}); // it is told when its turn comes
    waiting.push(sheet);
    if (waiting.length >= most) yield await waiting.shift();
  }
  for (const next of waiting) yield await next;
}
