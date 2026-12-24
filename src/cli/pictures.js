// The pictures that the commands write.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Writes a picture of the page, which comes as base64. */
export async function savePicture(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(data, 'base64'));
}

/** Draws the contact sheet of the film in the page. @returns {Promise<string>} its file */
export async function saveSheet(view, folder, theme) {
  const file = path.join(folder, 'sheet.png');
  await savePicture(file, await view.call('sheet', { theme }));
  return file;
}
