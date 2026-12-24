// playwright-core, and the browser whose pixels the films are made of.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { COMMAND } from '../project.js';
import { ROOT, run, Stop } from '../system/index.js';

const require = createRequire(import.meta.url);
/** Chromium without a window. */
const BROWSER = 'chromium-headless-shell';

function folder() {
  try {
    return path.dirname(require.resolve('playwright-core/package.json'));
  } catch {
    throw new Error(`playwright-core is not installed; run this once in ${ROOT}: npm install`);
  }
}

/** The browser was not fetched yet. */
export class BrowserMissing extends Stop {
  constructor() {
    super(`the browser is not on this computer yet; fetch it once with: ${COMMAND} setup`);
  }
}

/**
 * The revision is part of the name of every drawn chunk: another browser draws some edges differently.
 * @returns {{ chromium: object, revision: string, install: (what: string) => [string, string[]] }}
 *   install: the program and its arguments that bring the browser ("install") or the libraries it needs of the system ("install-deps")
 */
export function driver() {
  const at = folder();
  const { browsers } = JSON.parse(readFileSync(path.join(at, 'browsers.json'), 'utf8'));
  return {
    chromium: require(at).chromium,
    revision: browsers.find(({ name }) => name === BROWSER).revision,
    install: (what) => [process.execPath, [path.join(at, 'cli.js'), what, BROWSER]],
  };
}

/** Fetches the browser into the folder where every playwright looks for it. What that prints goes to the terminal. @returns {Promise<boolean>} whether it is there now */
export async function fetchBrowser() {
  const [program, words] = driver().install('install');
  const { code } = await run(program, words, { stdio: ['ignore', 'inherit', 'inherit'] });
  return code === 0;
}
