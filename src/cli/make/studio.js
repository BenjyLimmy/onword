// The page and the workers that draw the frames of a film.
import { openPage } from '../../page/index.js';
import { FULL, joined, painters, provePictures, render } from '../../render/index.js';

/** The page and its workers start at once, so that they are ready when the voice is. */
async function open(studio) {
  studio.view = await openPage();
  studio.paint = painters(studio.view);
  studio.paint.catch(() => {}); // whoever waits for the workers hears of it
}

/** @returns {Promise<{ view, paint: Promise, close() }>} */
export async function openStudio() {
  const studio = { close: () => studio.view.close() };
  await open(studio);
  return studio;
}

/** The moments at which the picture in the mp4 is compared with the film: in each change, and when it is over. */
const changesOf = (film) =>
  film.cues.flatMap(({ t, settled }, i) => {
    const next = film.cues[i + 1]?.from ?? Infinity;
    return [t + 0.3 * (settled - t), Math.min(settled + 0.05, next - 0.02)];
  });

async function draw(studio, { film, full, voice, theme, captions, frames, timed }) {
  const { view } = studio;
  const cuts = film.lines.map((line) => line.start);
  const job = { file: full, voice, theme, captions, how: FULL, cuts };
  const made = await timed('render', render(view, await studio.paint, job));
  if (made.frames !== frames) {
    throw new Error(`the page counts ${frames} frames and the painters ${made.frames}`);
  }
  const picture = await timed('join', joined(made.chunks));
  // and on the first frame of every caption: the one before it is another picture
  const times = [
    0,
    ...changesOf(film),
    ...made.captions.map(({ from }) => Math.ceil(from * FULL.fps) / FULL.fps),
    film.duration,
  ];
  const seen = await timed(
    'prove pictures',
    provePictures(picture, view, await studio.paint, { ...made, fps: FULL.fps, times }),
  );
  return { ...made, picture, seen };
}

/**
 * Draws all frames and compares some of them with the film. On a busy computer the browser now and then does not get a file of this program:
 * then all goes on in a new page, and what is drawn is kept.
 * @returns {Promise<{ picture, seen, chunks, frames, rows, drawn, made, hashes }>} picture: the file; seen: what the comparison found
 */
export async function drawFilm(studio, job) {
  try {
    return await draw(studio, job);
  } catch (error) {
    if (!/Failed to fetch/.test(error.message)) throw error;
    console.log('the browser did not get a file: once more, in a new one');
    await studio.close();
    await open(studio);
    return draw(studio, job);
  }
}
