// onword check: what refuses the film and how fast it goes, while the voice speaks.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { COMMAND } from '../../project.js';
import { schedule, tooMany } from '../../sound/index.js';
import {
  chooseSpeaker,
  refusedAhead,
  SIZE,
  unsaid,
  unsure,
  wordsAhead,
} from '../../voice/index.js';
import { filmFile, inPage, openSpoken } from '../film-file.js';
import { saveSheet } from '../pictures.js';
import {
  reportComes,
  reportLeft,
  reportOtherPaces,
  reportPace,
  reportProblems,
  reportRemarks,
  reportSounds,
  reportStands,
  reportStory,
  reportStrip,
  reportTooMany,
} from '../report.js';
import { speakLater } from '../waiting.js';

const PROBLEMS_LEFT = 1; // exit code

function headline(film, times) {
  const words = film.lines.reduce((n, line) => n + line.text.split(/\s+/).length, 0);
  return `"${film.title}": ${film.duration.toFixed(1)} s, ${words} words in ${film.lines.length} lines, ${film.cues.length} cues, ${film.pictures} pictures (${times})`;
}

/** Has the lines spoken that are not spoken yet, so that the voice is ready when the picture is. */
async function speakBeside(full, folder, speaker, voice) {
  const isLeft = voice.lines.includes(null) && !voice.refused?.length;
  if (!speaker.call || voice.notHere || !isLeft) return;
  await speakLater({ film: full, log: path.join(folder, 'voice.log'), voice: speaker.name });
  console.log(
    'the voice has begun to speak it in the background, and goes on when this command is over (check --voice none begins none)',
  );
}

/** What the voice will refuse or guess; of a film without speech from its lists alone. */
async function reportWords({ lines }, voice, ahead) {
  const told = await ahead;
  const script = told ? { ...voice, ...told } : voice;
  for (const line of [...(told ? refusedAhead(told, lines) : []), ...unsure(script, lines)]) {
    console.log(line);
  }
}

export async function check([file], { all, story, theme, voice: asked }) {
  const speaker = chooseSpeaker(asked);
  const { full, folder } = await filmFile(file);
  const source = await readFile(full, 'utf8');
  return inPage(async (view) => {
    const { film, voice, times } = await openSpoken(view, full, speaker);
    if (film.failed) {
      const problems = reportProblems(film, source);
      console.log('the film stopped there, so nothing else of it was checked');
      reportLeft(problems, file);
      return PROBLEMS_LEFT;
    }
    // of a film without speech the lists of the voice are asked: that takes no time beside this
    const ahead = speaker.call ? null : wordsAhead(film);
    const found = await view.call('check');
    found.problems.push(...unsaid(voice, film.lines, film.terms));
    const isEstimated = !!speaker.call && voice.lines.includes(null);
    if (!isEstimated) found.findings = found.findings.filter((finding) => !finding.untilSpoken);
    console.log(headline(film, times));
    if (voice.notHere) {
      console.log(`no voice yet: ${COMMAND} setup --voice fetches the built-in one, ${SIZE}`);
    }
    reportComes(found, { all });
    const problems = reportProblems(found, source);
    const says = reportRemarks(found, { all });
    reportPace(found);
    if (story) {
      reportStory(found);
      reportStands(found);
    }
    await reportWords(film, voice, ahead);
    const heard = schedule(film.sounds, film.duration);
    reportSounds(heard);
    reportTooMany(tooMany(heard, film.duration), film.hearsNamedOnly);
    if (!found.undrawable) {
      console.log(`sheet: ${await saveSheet(view, folder, theme)}`);
      reportStrip(found, file);
    }
    // last, because the film is built again for it
    if (!speaker.call && !problems.length) reportOtherPaces(await view.call('atOtherPaces'));
    if (!found.broken) await speakBeside(full, folder, speaker, voice);
    reportLeft(problems, file, { isEstimated, says });
    return problems.length ? PROBLEMS_LEFT : 0;
  });
}
