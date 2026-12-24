// onword setup: looks for what a film needs, and fetches the browser. With --voice it fetches the built-in voice too.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { BrowserMissing, fetchBrowser, openPage } from '../../page/index.js';
import { COMMAND, NAME } from '../../project.js';
import { ROOT, run } from '../../system/index.js';
import {
  chooseSpeaker,
  DOCS,
  fetchVoice,
  lookForVoice,
  runsHere,
  SIZE,
} from '../../voice/index.js';

const NAME_WIDTH = 12;
const FAILED = 1; // exit code
/** The first ffmpeg that knows every option that is used here. */
const FFMPEG = '5.1';
const isMac = process.platform === 'darwin';

const ready = (what = 'ready') => ({ what, isReady: true });
const missing = (what) => ({ what, isReady: false });

/** Whether version `a` is `b` or a later one. */
function isAtLeast(a, b) {
  const [[major, minor], [needsMajor, needsMinor]] = [a, b].map((v) => v.split('.').map(Number));
  return major > needsMajor || (major === needsMajor && minor >= needsMinor);
}

function lookForNode() {
  const { engines } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const needed = engines.node.replace('>=', '');
  const { node } = process.versions;
  if (isAtLeast(node, needed)) return ready(`ready, ${node}`);
  return missing(`${node} is too old: ${NAME} needs ${needed} or later, https://nodejs.org`);
}

/** Starts the browser and ends it: nothing less shows that it runs here. */
async function tryBrowser() {
  const page = await openPage();
  await page.close();
}

const firstLine = (error) => error.message.split('\n')[0];

async function prepareBrowser() {
  try {
    await tryBrowser();
    return ready();
  } catch (error) {
    if (!(error instanceof BrowserMissing)) return missing(error.message);
  }
  console.log('fetching the browser, about 200 MB on disk');
  if (!(await fetchBrowser())) return missing('it could not be fetched, for the reason above');
  try {
    await tryBrowser();
    return ready('ready, fetched now');
  } catch (error) {
    return missing(error instanceof BrowserMissing ? firstLine(error) : error.message);
  }
}

async function lookForFfmpeg() {
  const install = isMac ? 'brew install ffmpeg' : 'sudo apt install ffmpeg, or as your system does';
  const ask = async (program, option) => {
    const answer = await run(program, ['-hide_banner', option]).catch(() => null);
    return answer?.code === 0 ? answer.out : null;
  };
  const [version, encoders, probe] = await Promise.all([
    ask('ffmpeg', '-version'),
    ask('ffmpeg', '-encoders'),
    ask('ffprobe', '-version'),
  ]);
  if (version === null || probe === null) return missing(`missing: ${install}`);
  const number = version.match(/^ffmpeg version \D?(\d+\.\d+)/)?.[1]; // a build of the day has none
  if (number && !isAtLeast(number, FFMPEG)) {
    return missing(`${number} is too old: ${NAME} needs ${FFMPEG} or later`);
  }
  if (!/ libx264 /.test(encoders)) {
    return missing(`this one cannot write H.264, it lacks libx264: ${install}`);
  }
  return ready(number ? `ready, ${number}` : 'ready');
}

/** Says who would speak. Nobody is needed for a film, so this is never a reason to fail. */
async function lookAtVoice() {
  const { name, isAsked } = chooseSpeaker();
  if (isAsked) return `${name}, as ONWORD_VOICE says`;
  if (!runsHere()) {
    return `none: the built-in one needs a Mac with Apple silicon. Films are made without speech, or bring your own: ${DOCS}`;
  }
  if (!(await lookForVoice())) return 'ready';
  return `none yet: ${COMMAND} setup --voice fetches it, ${SIZE}, or bring your own: ${DOCS}`;
}

async function prepareVoice() {
  if (!runsHere()) {
    return missing(`the built-in one needs a Mac with Apple silicon; bring your own: ${DOCS}`);
  }
  const uv = await run('uv', ['--version']).catch(() => null);
  if (uv?.code !== 0) return missing('it needs uv: brew install uv');
  if (!(await lookForVoice())) return ready();
  console.log(`fetching the voice, ${SIZE} of models and the Python packages that run them`);
  if (!(await fetchVoice())) return missing('it could not be fetched, for the reason above');
  return ready('ready, fetched now');
}

/** @returns {Promise<number>} the exit code: 1 when `make` could not run, or when a voice was asked for and is not there */
export async function setup(_words, { voice: withVoice }) {
  let failed = false;
  const tell = (name, { what, isReady }) => {
    failed ||= !isReady;
    console.log(`${name.padEnd(NAME_WIDTH)}${what}`);
  };
  tell('node', lookForNode());
  tell('browser', await prepareBrowser());
  tell('ffmpeg', await lookForFfmpeg());
  tell('voice', withVoice ? await prepareVoice() : ready(await lookAtVoice()));
  return failed ? FAILED : 0;
}
