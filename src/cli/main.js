// The command line: finds the command and says how it ended.
import { COMMAND } from '../project.js';
import { Stop } from '../system/index.js';
import { readArguments } from './arguments.js';

const USE = `${COMMAND} words <film.js | file.md>        the words before the drawing: the estimated length of each part, sentences that are too long, hard ones in a row,
       those that the voice says wrong, and the words that allow no exception. file.md: a table | n | voice | sentence |
${COMMAND} words <file.md> --against <film.js>  whether the film says every sentence of the table, word for word, each with its voice
${COMMAND} check <film.js>                    what comes too early or with too much; what refuses the film, the worst first, each with its repair; remarks, first those on what a picture says; the pace of every step; one picture with a frame per cue. Speaks the lines meanwhile
       --all  each remark also of a kind that comes often, all that comes   --story  what each sentence changes, and what still stands from before
${COMMAND} make <film.js> [--out x.mp4]      waits for the voice, checks, draws, sounds, proves: one mp4 beside the film file
       --captions  for places where people watch without sound: the words being said stand in a strip below the picture. film.captions.mp4, 1920 × 1440
${COMMAND} look <film.js> 12 14.5            full-size frames at these seconds, and all of them side by side
${COMMAND} look <film.js> --from 66 --to 68  one picture with 12 frames of this stretch, for what happens in a motion;
                                        look also prints what each value() and each state of a drawing is at these seconds
${COMMAND} look <film.js> 83-89 120-124    several stretches in one call: 10 frames of each with their seconds and what is said, 4 to a picture
${COMMAND} look <film.js> --says 98-101      the same of these sentences, by their numbers; 13,19: of several; with --strips: their strips. Also of a film.mp4
${COMMAND} look <film.js> --words            of every sentence the frame in its middle and the one at its end, with the sentence under them, 9 to a picture
${COMMAND} look <film.js> --strips           of every sentence in which something goes or changes 5 frames across that, cut to it, 8 to a picture, first those to read: something leaves and comes back, or turns red and back; where much happens while nobody speaks, rows of its own with a frame for each change; --from a --to b: of a stretch
${COMMAND} look <film.mp4> --every 2         a film that is made, without its film file: a frame each 2 s, 12 to a sheet, each with its second and the sentence spoken then. Letters of 52 px can be read on it
       --words  each sentence with its last picture   --from 8:20 --to 8:32  a stretch, also with one of the other two   --phone  390 px wide, as a phone held upright shows it
       12 8:26.4  frames in full size at these seconds
${COMMAND} look <new.mp4> --against <old.mp4>  where two of them differ, as stretches with their seconds, and both side by side at each; whether sound and subtitles are the same. 1 when anything differs
       --says 13,19  these sentences alone, at whatever seconds they are in each, side by side at their middle and their end
${COMMAND} say '<sentence>' '<or so>'         speaks one sentence, in one wording or several, without a film: how each was understood, its pitch, and where the sound lies. --ask: with the voice of the learner
${COMMAND} parts [name]                      what a film can show; with a name: its arguments, verbs, an example and its picture
${COMMAND} patterns [name]                   short films to start from, and when to use each; with a name: its code and its picture
${COMMAND} setup [--voice]                   looks for what is needed and fetches the browser; with --voice the built-in voice too
${COMMAND} clean                             removes what no film has used for 30 days
--night, --paper                         check, look, make, parts and patterns in the dark or the light theme, whatever theme the film gives itself
--voice none | qwen | '<command>'        check, look, make and say: who speaks. none: a film without speech; a command: a program of your own`;

const flag = { type: 'boolean' };
const text = { type: 'string' };
const THEME = { night: flag, paper: flag };
const FILM = { ...THEME, voice: text };

/** For each its options, how many words it takes at most, and what it does with them. A command is loaded when it is asked for; it may give back an exit code. */
const COMMANDS = {
  words: {
    options: { against: text },
    most: 1,
    run: async (...given) => (await import('./commands/words.js')).words(...given),
  },
  check: {
    options: { ...FILM, all: flag, story: flag },
    most: 1,
    run: async (...given) => (await import('./commands/check.js')).check(...given),
  },
  look: {
    options: {
      ...{ ...FILM, from: text, to: text, says: text, words: flag, strips: flag },
      ...{ every: text, phone: flag, against: text },
    },
    most: Infinity,
    run: async (...given) => (await import('./commands/look.js')).look(...given),
  },
  make: {
    options: { ...FILM, out: text, captions: flag },
    most: 1,
    run: async (...given) => (await import('./commands/make.js')).make(...given),
  },
  voice: {
    options: { voice: text },
    most: 1,
    run: async (...given) => (await import('./commands/voice.js')).voice(...given),
  },
  say: {
    options: { voice: text, ask: flag },
    most: Infinity,
    run: async (...given) => (await import('./commands/say.js')).say(...given),
  },
  parts: {
    options: THEME,
    most: 1,
    run: async (...given) => (await import('./commands/parts.js')).parts(...given),
  },
  patterns: {
    options: THEME,
    most: 1,
    run: async (...given) => (await import('./commands/patterns.js')).patterns(...given),
  },
  setup: {
    options: { voice: flag },
    most: 0,
    run: async (...given) => (await import('./commands/setup.js')).setup(...given),
  },
  clean: {
    options: {},
    most: 0,
    run: async () => (await import('./commands/clean.js')).clean(),
  },
};

const FAILED = 2;
const ASKS_FOR_HELP = ['help', '--help', '-h'];

/** What nobody expected, without the stack that the browser writes into its message. `beside`: what `make` adds about the old mp4. */
const inOneLine = (error) =>
  `${String(error?.message ?? error).split('\n')[0]} (ONWORD_DEBUG=1 shows where)`;

async function runCommand([name, ...rest]) {
  if (!name) throw new Stop(USE);
  if (!Object.hasOwn(COMMANDS, name)) {
    const what = name.startsWith('-')
      ? `the command comes first, before ${name}`
      : `there is no command "${name}"`;
    throw new Stop(`${what}\n\n${USE}`);
  }
  const { options, most, run } = COMMANDS[name];
  const { words, values } = readArguments(`${COMMAND} ${name}`, rest, options);
  if (words.length > most) {
    throw new Stop(`"${words[most]}" is one word too many for ${COMMAND} ${name}`);
  }
  const { night, paper, ...others } = values;
  if (night && paper) throw new Stop('--night or --paper, not both');
  return run(words, { ...others, theme: (night && 'night') || (paper && 'paper') || undefined });
}

/** Runs one command. @param {string[]} args what stands behind the name of the program @returns {Promise<number>} the exit code */
export async function main(args) {
  if (args.some((word, i) => ASKS_FOR_HELP.includes(word) && (i === 0 || word !== 'help'))) {
    console.log(USE);
    return 0;
  }
  try {
    return (await runCommand(args)) ?? 0;
  } catch (error) {
    const isKnown = error instanceof Stop;
    const unexpected = process.env.ONWORD_DEBUG ? error.stack : inOneLine(error);
    console.error([isKnown ? error.message : unexpected, error?.beside].filter(Boolean).join('\n'));
    return isKnown ? error.code : FAILED;
  }
}
