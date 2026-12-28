// The voice in qwen/: how it is called, fetched and looked for.
import path from 'node:path';
import { COMMAND } from '../project.js';
import { CACHE, run, Stop } from '../system/index.js';

const SCRIPT = path.join(import.meta.dirname, 'qwen/voice.py');
/** What `setup --voice` fetches: the models. */
export const SIZE = '8.7 GB';

export const runsHere = () => process.platform === 'darwin' && process.arch === 'arm64';

/** The built-in voice was not fetched yet, or not all of it. */
export class VoiceMissing extends Stop {
  constructor(what) {
    super(
      `the built-in voice is not on this computer yet: ${what}\nfetch it once, ${SIZE}: ${COMMAND} setup --voice\nor make the film without speech: --voice none`,
    );
  }
}

/** uv ends like this when it may not fetch what is missing. */
const PACKAGES_MISSING = /network (was|is) disabled|registry/;

export const builtIn = {
  name: 'qwen',
  call: (files, isCached) => {
    const options = [`--folder=${path.join(CACHE, 'voice')}`, `--parent=${process.pid}`];
    if (isCached) options.push('--cached');
    // offline: what is missing is told, never fetched
    return ['uv', ['run', '--offline', '--quiet', SCRIPT, ...files, ...options]];
  },
  /** What its lists say of the words of a film: loads no model. */
  wordsOf: (files) => ['uv', ['run', '--offline', '--quiet', SCRIPT, '--words', ...files]],
  failure({ out, err, notInstalled }) {
    if (notInstalled) return new VoiceMissing('uv, which runs it, is not installed');
    if (PACKAGES_MISSING.test(err)) return new VoiceMissing('its Python packages are missing');
    const said = (err.trim() || out.trim()).split('\n').slice(-4).join('\n');
    return new Error(`the voice stopped: ${said}`);
  },
};

/** What is missing of the built-in voice, in words; nothing when it can speak. */
export async function lookForVoice() {
  const looked = await run('uv', ['run', '--offline', '--quiet', SCRIPT, '--look']).catch(
    () => null,
  );
  if (!looked) return 'uv is not installed';
  if (looked.code === 0) return '';
  return looked.out.trim() || 'its Python packages are missing';
}

/** Fetches the packages and the models; what they print goes to the terminal. @returns {Promise<boolean>} whether all is there */
export async function fetchVoice() {
  const { code } = await run('uv', ['run', SCRIPT, '--fetch'], {
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  return code === 0;
}
