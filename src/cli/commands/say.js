// onword say: speaks a sentence without a film, in one wording or in several, and tells how each came out.
import { COMMAND } from '../../project.js';
import { Stop } from '../../system/index.js';
import { chooseSpeaker, DOCS, speak, unsaid } from '../../voice/index.js';

/** So many half tones from the usual pitch a line sounds like the same voice; the voice itself speaks a line anew that is farther off than the second. */
const SAME_VOICE = 2.5;
const OTHER_VOICE = 5;

function toldOfPitch([hertz, usual]) {
  const steps = 12 * Math.log2(hertz / usual);
  const far = `${Math.abs(steps).toFixed(1)} half tones ${steps < 0 ? 'below' : 'above'} its usual ${usual} Hz`;
  const sounds = [
    [SAME_VOICE, 'that of the voice'],
    [OTHER_VOICE, 'a little off, and good enough'],
    [Infinity, 'it sounds like somebody else'],
  ].find(([most]) => Math.abs(steps) <= most)[1];
  return `pitch: ${hertz} Hz, ${far}: ${sounds}`;
}

/** What is told of one wording. */
function toldOf({ words, takes, flat, faults, pitch, wav, duration }, problems) {
  const often = takes > 1 ? `, in the best of ${takes} takes` : '';
  const understood = faults.length
    ? problems.flatMap(({ what, fix }) => [what, `  mend: ${fix}`])
    : [`understood as it is written${often}: all ${words.length} words`];
  const question = flat.length ? ['its end does not rise: it sounds like a statement'] : [];
  return [
    ...understood,
    ...question,
    ...(pitch ? [toldOfPitch(pitch)] : []),
    `sound: ${wav}  ${duration.toFixed(1)} s`,
  ];
}

/** @returns {Promise<number>} 1 when no wording can be used */
export async function say(wordings, { voice: asked, ask = false }) {
  const texts = wordings.map((text) => text.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if (!texts.length)
    throw new Stop(`say what? ${COMMAND} say 'Is the clock right?' 'Or is it wrong?'`);
  const speaker = chooseSpeaker(asked);
  if (!speaker.call) throw new Stop(`there is nobody who could speak: ${DOCS}`);
  const who = ask ? 'learner' : 'narrator';
  const lines = texts.map((text, i) => ({ who, text, line: i + 1 }));
  const answer = await speak(lines, {}, { speaker, say: (line) => console.log(line) });
  // that two wordings say a name in two ways is no fault of either
  const problems = unsaid({ ...answer, ways: [] }, lines);
  for (const { text, line } of lines) {
    const own = problems.filter((problem) => problem.line === line);
    const spoken = answer.lines[line - 1];
    const told = spoken ? toldOf(spoken, own) : own.map(({ what, fix }) => `${what}: ${fix}`);
    console.log(`${line}  ${text}`);
    for (const one of told) console.log(`   ${one}`);
  }
  return answer.lines.some((spoken) => spoken && !spoken.faults.length) ? 0 : 1;
}
