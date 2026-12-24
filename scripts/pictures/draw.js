// Draws shots in the headless page and saves them under docs/media/.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { inPage } from '../../src/cli/film-file.js';
import { scratch } from '../../src/system/index.js';
import { MEDIA, ROOT, THEMES } from './sources.js';
import { saveClip, savePicture } from './webp.js';

const WIDTH = 1280;
const FPS = 60; // as in the films

/** The example of a part has no file of its own, so it gets one for as long as it is drawn. */
async function fileOf({ name, file, text }) {
  if (file) return path.join(ROOT, file);
  const own = path.join(scratch(), `${path.basename(name)}.js`);
  await writeFile(own, text);
  return own;
}

async function drawIn(call, view, shot) {
  const { problems } = await call('open', view.url(await fileOf(shot)));
  if (problems.length) throw new Error(`${shot.name} has a problem: ${problems[0]}`);
  for (const [page, theme] of Object.entries(THEMES)) {
    const look = { theme, width: WIDTH };
    const out = (kind) => path.join(MEDIA, `${shot.name}${kind}-${page}.webp`);
    if (shot.clip) {
      const { frames, still } = await call('clip', shot.clip, { ...look, fps: FPS });
      saveClip(out(''), frames);
      savePicture(out('-still'), still);
    } else {
      savePicture(out(''), await call('still', shot.at, look));
    }
  }
}

export async function draw(shots) {
  await inPage(async (view) => {
    const module = `${view.base}/rig/scripts/pictures/page.js`;
    const call = (name, ...args) =>
      view.page.evaluate(
        async ([module, name, args]) => (await import(module))[name](...args),
        [module, name, args],
      );
    for (const shot of shots) {
      await drawIn(call, view, shot);
      console.log(`drawn: ${shot.name}`);
    }
  });
}
