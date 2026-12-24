// setup: what it says of each tool, what it fetches, and how it ends. Nothing here reaches the network.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { runsHere } from '../../src/voice/index.js';
import { ok, same } from '../support/assert.js';
import { onword } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

/** Runs setup with these programs, each a few lines of shell, before all others in the PATH. */
async function setupWith(folder, programs, { words = [], env = {} } = {}) {
  const bin = path.join(folder, 'bin');
  mkdirSync(bin, { recursive: true });
  for (const [name, script] of Object.entries(programs)) {
    writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`);
    chmodSync(path.join(bin, name), 0o755);
  }
  const run = await onword(['setup', ...words], {
    cache: path.join(folder, 'cache'),
    env: { ONWORD_VOICE: '', PATH: `${bin}:/usr/bin:/bin`, ...env },
  });
  const told = (name) => run.lines.find((line) => line.startsWith(`${name} `)) ?? '';
  return { ...run, told };
}

const FFMPEG = `case "$2" in
  -version) echo "ffmpeg version 7.1 Copyright" ;;
  -encoders) echo " V....D libx264  H.264" ;;
esac`;
const TOOLS = { ffmpeg: FFMPEG, ffprobe: 'exit 0', uv: 'exit 1' };

test('setup: with every tool there, each has one line, and it ends with 0 also without a voice', () =>
  withTempFolder(async (folder) => {
    const { code, lines, told, out } = await setupWith(folder, TOOLS);
    same([code, lines.length], [0, 4], out);
    for (const name of ['node', 'browser', 'ffmpeg']) ok(/ ready/.test(told(name)), out);
    ok(/ none/.test(told('voice')) && told('voice').includes('docs/voices.md'), out);
  }));

test('setup: an ffmpeg that is missing, too old or without H.264 is told with what helps, and it ends with 1', () =>
  withTempFolder(async (folder) => {
    const cases = [
      [{ ...TOOLS, ffmpeg: 'exit 127' }, /missing: .*install ffmpeg/],
      [{ ...TOOLS, ffprobe: 'exit 127' }, /missing: .*install ffmpeg/],
      [{ ...TOOLS, ffmpeg: FFMPEG.replace('7.1', 'n4.4.2') }, /4\.4 is too old: .* 5\.1 or later/],
      [{ ...TOOLS, ffmpeg: FFMPEG.replace('libx264', 'libvpx') }, /lacks libx264/],
    ];
    for (const [i, [programs, right]] of cases.entries()) {
      const { code, told, out } = await setupWith(path.join(folder, String(i)), programs);
      same(code, 1, out);
      ok(right.test(told('ffmpeg')), out);
    }
  }));

test('setup: a browser that is missing and cannot be fetched is told, and every other command names setup', () =>
  withTempFolder(async (folder) => {
    const env = {
      PLAYWRIGHT_BROWSERS_PATH: path.join(folder, 'browsers'),
      PLAYWRIGHT_DOWNLOAD_HOST: 'http://127.0.0.1:9', // nobody listens there
    };
    const { code, told, out } = await setupWith(folder, TOOLS, { env });
    same(code, 1, out);
    ok(/could not be fetched/.test(told('browser')), out);
    ok(/ ready/.test(told('ffmpeg')), out);
    const parts = await onword(['parts'], { cache: path.join(folder, 'cache'), env });
    same(
      [parts.code, parts.out.trim()],
      [2, 'the browser is not on this computer yet; fetch it once with: onword setup'],
    );
  }));

test(
  'setup: the voice is only looked for, and is fetched with --voice',
  { skip: !runsHere() },
  () =>
    withTempFolder(async (folder) => {
      const asked = path.join(folder, 'asked');
      const uv = `echo "$*" >> '${asked}'
case "$*" in
  *--look*) [ -f '${folder}/model' ] || { echo 'a/model'; exit 1; } ;;
  *--fetch*) touch '${folder}/model' ;;
esac`;
      const fetches = () => /--fetch/.test(readFileSync(asked, 'utf8'));
      const looked = await setupWith(folder, { ...TOOLS, uv });
      ok(/none yet: onword setup --voice fetches it, /.test(looked.told('voice')), looked.out);
      same([looked.code, fetches()], [0, false], looked.out);

      const fetched = await setupWith(folder, { ...TOOLS, uv }, { words: ['--voice'] });
      ok(/ ready, fetched now/.test(fetched.told('voice')), fetched.out);
      same([fetched.code, existsSync(`${folder}/model`)], [0, true], fetched.out);
      ok(!/--fetch.*--offline|--offline.*--fetch/.test(readFileSync(asked, 'utf8')), 'offline');

      const noUv = await setupWith(folder, { ...TOOLS, uv: 'exit 127' }, { words: ['--voice'] });
      same(noUv.code, 1, noUv.out);
      ok(/ it needs uv: brew install uv/.test(noUv.told('voice')), noUv.out);
    }),
);

test('setup: a voice that was chosen with ONWORD_VOICE is named', () =>
  withTempFolder(async (folder) => {
    const env = { ONWORD_VOICE: 'node my-voice.js' };
    const { told, out } = await setupWith(folder, TOOLS, { env });
    ok(/ node my-voice.js, as ONWORD_VOICE says/.test(told('voice')), out);
  }));
