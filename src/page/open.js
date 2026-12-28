// Opens the headless page in which films are built and drawn.
import path from 'node:path';
import { knowPlaces } from '../problems.js';
import { adopt, remove, scratch, stop } from '../system/index.js';
import { BrowserMissing, driver } from './driver.js';
import { loadFaults, whyNotLoaded } from './load-faults.js';
import { serve } from './server.js';

const START_MS = 10000;

/** What an author is told when the browser does not start. */
function inWords(error, install) {
  if (/Executable doesn't exist/.test(error.message)) return new BrowserMissing();
  if (!/missing dependencies|shared librar/.test(error.message)) return error;
  const [program, words] = install('install-deps');
  return new Error(
    `the browser needs libraries that this system lacks; bring them once with: sudo ${program} ${words.join(' ')}`,
  );
}

async function launch({ chromium, install }, profile) {
  try {
    return await chromium.launchPersistentContext(profile, {
      headless: true,
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
      args: ['--force-color-profile=srgb'],
    });
  } catch (error) {
    throw inWords(error, install);
  }
}

async function processOf(browser) {
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');
  return processInfo.find((p) => p.type === 'browser').id;
}

/** Loads page.js and waits until it has said that it is ready, or until it is known why it never will. */
async function startPage(context, base) {
  const page = context.pages()[0] ?? (await context.newPage());
  const faults = await loadFaults(page, base);
  const refuse = (why) => {
    throw new Error(`the page did not start: ${why}`);
  };
  await page.goto(`${base}/rig/src/page/index.html`);
  if (faults.found.length) refuse(faults.found.join('; '));
  await page
    .waitForFunction(() => window.ready, null, { timeout: START_MS })
    .catch(() =>
      refuse(
        faults.found.join('; ') ||
          `it was not ready after ${START_MS / 1000} s, and the browser gives no reason`,
      ),
    );
  await faults.end();
  return page;
}

/**
 * @param {{ files?: Map }} [how] files: keeps the files of the film as they are read first, see `serve`
 * @returns {Promise<{ page, base, extra, profile, version, revision, url(file), call(name, ...args), open(file, voice), whyNotLoaded(script), close() }>}
 * `call` runs window.rig[name] in the page; `whyNotLoaded` says what is wrong with a script of a worker; `extra` is what the server hands out beside files; `close` ends the browser at once
 */
export async function openPage({ files } = {}) {
  const playwright = driver();
  const profile = path.join(scratch(), 'browser');
  const context = await launch(playwright, profile);
  const pid = await processOf(context.browser());
  adopt(pid);
  const { server, extra, base } = await serve(files);

  const end = async () => {
    const ended = new Promise((done) => context.once('close', done));
    stop(pid);
    await ended;
    server.closeAllConnections();
    server.close();
    remove(profile);
  };
  let closed = null;
  const close = () => {
    closed ??= end();
    return closed;
  };

  try {
    const page = await startPage(context, base);
    const call = async (name, ...args) => {
      const { answer, places } = await page.evaluate(
        async ([name, args]) => ({
          answer: await window.rig[name](...args),
          places: window.rig.placesTold(),
        }),
        [name, args],
      );
      knowPlaces(places);
      return answer;
    };
    const url = (file) =>
      `${base}/film${path.resolve(file).split('/').map(encodeURIComponent).join('/')}`;
    return {
      page,
      base,
      extra,
      profile,
      version: context.browser().version(),
      revision: playwright.revision,
      url,
      call,
      open: (file, voice) => call('open', url(file), voice),
      whyNotLoaded: (script) => whyNotLoaded({ page, base }, script),
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
