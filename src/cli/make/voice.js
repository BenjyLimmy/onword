// The voice of a film: speaks what is not there yet, and shows how far it is.
import { fileURLToPath } from 'node:url';
import { Stop } from '../../system/index.js';
import { speak, unsaid, unsure } from '../../voice/index.js';
import { filmFile, inPage, open } from '../film-file.js';
import { refuseFor } from './refuse.js';
import { count } from './stages.js';

/** Reads the film file once more, for a voice that had to wait while the file was changed. */
const AGAIN = fileURLToPath(new URL('../again.js', import.meta.url));

function takesOf({ lines, rounds, spoken }) {
  // a simple voice does not say how often it spoke
  if (rounds === undefined) return `${count(lines.length, 'line')} spoken`;
  if (!rounds) return 'all spoken before';
  return `${spoken.toFixed(0)} s of takes in ${count(rounds, 'round')}, all checked`;
}

/** What the voice did, in words. */
export function spokenIn(voice) {
  const takes = takesOf(voice);
  return voice.waited >= 1 ? `${takes}; waited ${voice.waited.toFixed(0)} s for others` : takes;
}

/**
 * @param before the lines that were spoken before
 * @param job { film, kind }: who asks, for those who wait behind it
 */
export function speakRest(film, before, speaker, job) {
  for (const doubt of unsure(before, film.lines)) console.log(doubt);
  return speak(film.lines, film.terms, {
    speaker,
    say: (line) => console.log(line),
    job: { ...job, again: [process.execPath, AGAIN, job.film] },
  });
}

/** Speaks the lines and nothing else, so that it can run beside the work on the picture. */
export async function speakFilm(file, speaker) {
  if (!speaker.call) throw new Stop('--voice none: there is nobody who could speak');
  const from = performance.now();
  const { full } = await filmFile(file);
  const film = await inPage((view) => open(view, full));
  if (film.failed) await refuseFor(film, full, 'the film file cannot be read');
  const before = await speak(film.lines, film.terms, { speaker, cached: true });
  const voice = await speakRest(film, before, speaker, { film: full, kind: 'voice' });
  await refuseFor(
    { problems: unsaid(voice, film.lines, film.terms) },
    full,
    'these lines need another word or a spelling; the others are ready',
  );
  const seconds = (performance.now() - from) / 1000 - voice.waited;
  console.log(
    `${count(film.lines.length, 'line')} ready: ${spokenIn(voice)}, ${seconds.toFixed(1)} s without the waiting`,
  );
}
