import path from 'node:path';
import { fileURLToPath } from 'node:url';

const STAND_INS = fileURLToPath(new URL('../fixtures/bin', import.meta.url));

/** Speaks without a model. It is given as ONWORD_VOICE. */
export const TEST_VOICE = `'${process.execPath}' '${fileURLToPath(new URL('../fixtures/voice.js', import.meta.url))}'`;

/** The settings with which the program keeps everything in `cache` and nobody speaks. The built-in voice, where a test asks for it, is a stand-in. */
export const settingsFor = (cache) => ({
  PATH: [STAND_INS, path.dirname(process.execPath), process.env.PATH].join(path.delimiter),
  ONWORD_VOICE: 'none',
  ONWORD_HOME: cache,
});
