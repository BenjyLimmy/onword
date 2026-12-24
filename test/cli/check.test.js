// check: what it prints about a film, and that it has the lines spoken meanwhile.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, SMALL_FILM, until } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

/** The small film with a mistake on line 7. */
const withMistake = () =>
  readFileSync(SMALL_FILM, 'utf8').replace('pods.at(2).empty()', 'nobody.at(2).empty()');

/** Checks a film while the voice of the tests may speak, and waits until no film waits for it. */
async function checkAloud(file, cache) {
  const log = path.join(cache, 'voice.log');
  const run = await onword(['check', file], {
    cache,
    env: { ONWORD_VOICE: TEST_VOICE, TEST_VOICE_LOG: log },
  });
  if (/spoken meanwhile/.test(run.out)) await until(() => existsSync(log), 'the voice speaks');
  await until(() => !filesUnder(path.join(cache, 'waiting')).length, 'no film waits');
  return { ...run, spoken: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('check: a film without a problem ends with the command that makes it, and is spoken meanwhile', () =>
  withTempFolder(async (cache) => {
    const { code, lines, out, spoken } = await checkAloud(SMALL_FILM, cache);
    same([code, lines.at(-1)], [0, `no problems left: onword make ${SMALL_FILM}`], out);
    ok(/the voice is being spoken meanwhile/.test(out), out);
    same(spoken, '()');
    const again = await onword(['check', SMALL_FILM, '--voice', TEST_VOICE], { cache });
    ok(/\(real voice\)/.test(again.out), `the times of the voice are not used: ${again.out}`);
  }));

test('check: with --voice none nothing is spoken, whatever ONWORD_VOICE says', () =>
  withTempFolder(async (cache) => {
    const env = { ONWORD_VOICE: TEST_VOICE };
    const { out } = await onword(['check', SMALL_FILM, '--voice', 'none'], { cache, env });
    ok(/\(no speech, estimated times\)/.test(out) && !/meanwhile/.test(out), out);
    same(filesUnder(path.join(cache, 'waiting')), []);
  }));

test('check: the last line says how many problems are left and on which lines', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    writeFileSync(file, withMistake());
    const wrong = await onword(['check', file], { cache });
    same([wrong.code, wrong.lines.at(-1)], [1, '1 problem left, on line 7'], wrong.out);
  }));

test('check: a file that cannot be read is told with its line, and nothing of it is spoken', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    writeFileSync(file, 'export default film(');
    const { code, lines, out, spoken } = await checkAloud(file, cache);
    same([code, lines.at(-1)], [1, '1 problem left, on line 1'], out);
    ok(/^the film stopped there, so nothing else of it was checked$/m.test(out), out);
    same(spoken, '');
  }));

test('check: --story adds what each sentence changes, --night draws the sheet in the dark theme', () =>
  withTempFolder(async (cache) => {
    const sheetOf = ({ out }) => readFileSync(/^sheet: (.+)$/m.exec(out)[1]);
    const plain = await onword(['check', SMALL_FILM], { cache });
    const bright = sheetOf(plain);
    ok(!/storyboard/.test(plain.out), plain.out);
    const more = await onword(['check', SMALL_FILM, '--story', '--night'], { cache });
    ok(/^storyboard: what each sentence changes/m.test(more.out), more.out);
    ok(!sheetOf(more).equals(bright), 'both sheets are the same');
  }));
