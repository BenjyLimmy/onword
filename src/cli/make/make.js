// From a film file to its mp4: voice, check, frames beside sound, one file, and the proof of that file.
import { stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { COMMAND } from '../../project.js';
import { assemble, chaptersOf, FULL, proveFile, subtitles, WIDTH } from '../../render/index.js';
import { schedule, track } from '../../sound/index.js';
import { Stop, whole } from '../../system/index.js';
import { toldOfSilence, unsaid } from '../../voice/index.js';
import { filmFile, open, openSpoken } from '../film-file.js';
import { saveSheet } from '../pictures.js';
import { reportSounds, reportTooShort } from '../report.js';
import { refuseFor } from './refuse.js';
import { count, printStage, stopwatch, timer } from './stages.js';
import { changeText, drawFilm, openStudio } from './studio.js';
import { speakRest, spokenIn } from './voice.js';

/** Of what is wrong with an mp4. */
const MOST_TOLD = 5;

/** A film with captions has another shape, for another place, so it lies beside the one without. */
async function targetOf({ full, base }, { out, captions }) {
  const name = captions ? `${base}.captions.mp4` : `${base}.mp4`;
  const target = path.resolve(out ?? path.join(path.dirname(full), name));
  const folder = path.dirname(target);
  await stat(folder).catch(() => {
    throw new Stop(`there is no folder ${folder}`);
  });
  return target;
}

/** Opens the film and has the lines spoken that are not there yet. @returns {Promise<object | null>} the voice, with every line; null when nobody speaks */
async function spokenFilm(view, full, speaker, lap) {
  const { film, first, voice, times } = await openSpoken(view, full, speaker);
  if (film.failed) await refuseFor(film, full, 'the film file cannot be read');
  if (!film.lines.length) {
    throw new Stop('nobody says anything in this film: it needs at least one say`...`', 1);
  }
  const lines = count(film.lines.length, 'line');
  printStage('film', `${lines}, ${count(film.cues.length, 'cue')}, ${times}`, lap());

  if (!speaker.call) return null;

  const refuseUnsaid = (spoken) =>
    refuseFor({ problems: unsaid(spoken, first.lines, first.terms) }, full, 'no film was made');
  let all = voice;
  if (voice.refused?.length) await refuseUnsaid(voice);
  if (voice.lines.includes(null)) {
    // what `check` says; its limits are such that the real times pass as well
    const found = await view.call('check');
    await refuseFor(found, full, 'nothing was spoken or drawn');
    if (voice.notHere) throw voice.notHere;
    all = await speakRest(first, voice, speaker, { film: full, kind: 'make' });
    printStage('voice', spokenIn(all), lap());
  }
  await refuseUnsaid(all);
  return all;
}

/** The voice of the film as it is when it is there: a film that was changed meanwhile, in one of its files, is read again. */
async function voiceOf(studio, full, speaker, lap) {
  for (;;) {
    const voice = await spokenFilm(studio.view, full, speaker, lap);
    const changed = await studio.changed();
    if (!changed.length) return voice;
    console.log(`${changeText(changed, full)}, before anything was drawn: the film is read again`);
    await studio.anew();
  }
}

/** Opens the film with its real voice and checks it. */
async function checkedFilm(view, { full, folder, voice, theme }, lap) {
  const film = await open(view, full, voice);
  const found = await view.call('check');
  const sheet = await saveSheet(view, folder, theme);
  await refuseFor(found, full, `no film was made\nsheet: ${sheet}`);
  printStage('check', 'no problems', lap());
  return { film, sheet, found };
}

/** What cannot be drawn in one of the frames is told as `check` tells it, which looks at fewer of them. */
async function refuseUndrawn(error, view, full) {
  if (error.undrawnAt === undefined) throw error;
  await refuseFor(await view.call('problemsAt', [error.undrawnAt]), full, 'no film was made');
  throw error;
}

const soundOf = (film, voice, frames) =>
  track({
    duration: frames / FULL.fps,
    sounds: film.sounds,
    lines: voice
      ? film.lines.map(({ start, rests }, i) => ({ wav: voice.lines[i].wav, start, rests }))
      : [],
  });

/** What is wrong with the pictures, each with the line of the film and what moves there. */
const withLines = (view, wrong) =>
  Promise.all(
    wrong.slice(0, MOST_TOLD).map(async ({ t, text }) => {
      const what = await view.call('goingOn', t);
      return what ? `${text}: ${what}` : text;
    }),
  );

/** Puts picture, sound, subtitles and chapters into one file and proves it. It is not kept when anything in it is wrong. */
function assembled(target, { view, film, voice, made, sound, timed }) {
  const { picture, rows, frames, seen } = made;
  const subs = subtitles(film.lines);
  const { title } = film;
  const chapters = chaptersOf(film, frames / FULL.fps);
  return whole(target, async (part) => {
    await timed('assemble', assemble({ picture, sound: sound.file, subs, chapters, title }, part));
    const expected = {
      picture,
      width: WIDTH,
      height: rows,
      frames,
      fps: FULL.fps,
      title,
      subs,
      chapters,
      sound: { voice: Boolean(voice) },
    };
    const proof = await timed('prove file', proveFile(part, expected));
    const wrong = [...(await withLines(view, seen.wrong)), ...proof.wrong];
    if (wrong.length) {
      const told = wrong.slice(0, MOST_TOLD).join('; ');
      throw new Error(`the mp4 is not the film, and was not kept: ${told}`);
    }
    return { lufs: proof.lufs, peak: proof.peak, compared: seen.count, worst: seen.worst };
  });
}

const changedAt = async (file) => (await stat(file).catch(() => null))?.mtime;

/** What is said beside an error when an mp4 made before is still in its place. */
async function stillThere(target, before) {
  if (!before || Number(await changedAt(target)) !== Number(before)) return null;
  return `${target} is still the one made before, on ${before.toLocaleString('sv-SE').slice(0, 16)}`;
}

/** @param {{ out?: string, theme?: string, captions?: boolean, speaker: object }} how */
export async function makeFilm(file, { out, theme: asked, captions = false, speaker }) {
  const from = performance.now();
  const lap = stopwatch();
  const { took, timed } = timer();
  const own = await filmFile(file);
  const { full, folder } = own;
  const target = await targetOf(own, { out, captions });
  const before = await changedAt(target);
  if (!speaker.call) console.log(toldOfSilence(speaker));
  const studio = await openStudio();
  try {
    const voice = await voiceOf(studio, full, speaker, lap);
    const job = { full, folder, voice, theme: asked };
    const { film, sheet, found } = await checkedFilm(studio.view, job, lap);
    const theme = asked ?? film.theme;

    const frames = Math.round(film.duration * FULL.fps);
    const [made, sound] = await Promise.all([
      drawFilm(studio, { film, full, voice: voice?.lines, theme, captions, frames, timed }).catch(
        (error) => refuseUndrawn(error, studio.view, full),
      ),
      timed('sound', soundOf(film, voice, frames)),
    ]);
    const { rows, drawn, chunks, hashes } = made;
    const drawnNow = `${frames} frames, ${drawn} drawn; ${made.made} of ${chunks.length} chunks new`;
    printStage('picture', `${drawnNow}; and the sound`, lap());

    const facts = await assembled(target, {
      ...{ view: studio.view, film, voice, made },
      ...{ sound, timed },
    });
    const { size } = await stat(target);
    const loudness = voice ? `${facts.lufs} LUFS` : 'effects';
    const chapters = film.chapters.length ? 'chapters, ' : '';
    const proven = `${facts.compared} pictures, ${loudness}, subtitles, ${chapters}lengths`;
    printStage('proof', proven, lap());

    const seconds = (performance.now() - from) / 1000;
    const record = {
      out: target,
      theme,
      seconds,
      took,
      size,
      ...facts,
      frames,
      drawn,
      made: made.made,
      hashes,
      captions: captions ? made.captions : undefined,
      film,
    };
    await writeFile(path.join(folder, 'make.json'), JSON.stringify(record, null, 1));
    const megabytes = `${(size / 1e6).toFixed(1)} MB${captions ? `, ${WIDTH} × ${rows}` : ''}`;
    console.log(
      `${target}  ${film.duration.toFixed(1)} s, ${megabytes}, made in ${seconds.toFixed(1)} s`,
    );
    reportSounds(schedule(film.sounds, film.duration));
    console.log(`sheet${voice ? ', with the real voice' : ''}: ${sheet}`);
    reportTooShort(found, { isSpoken: Boolean(voice), check: `${COMMAND} check ${file}` });
    const changed = await studio.changed();
    if (changed.length) {
      console.log(
        `${changeText(changed, full)}, while the film was made: the mp4 shows it as it was before, so make it again`,
      );
    }
  } catch (error) {
    error.beside = await stillThere(target, before);
    throw error;
  } finally {
    await studio.close();
  }
}
