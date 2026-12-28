// onword say: one sentence, in one wording or several, without a film.
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const wav = path.resolve(import.meta.dirname, '../fixtures/voice.js'); // it has to be there, nobody hears it
const answerOf = (...lines) => JSON.stringify({ lines });
const line = (count, more = {}) => ({
  ...{ wav, duration: 2, takes: 1, faults: [] },
  words: Array.from({ length: count }, (_, i) => [i / 4, i / 4 + 0.2]),
  ...more,
});

test('say: each wording is spoken, and told with what was understood, its pitch and its sound', () =>
  withTempFolder(async (cache) => {
    const good = line(5, { pitch: [118, 114] });
    const bad = line(5, { faults: [['clock', "heard 'cloth'", 7]], takes: 9, pitch: [160, 114] });
    const env = { TEST_VOICE_ANSWER: answerOf(bad, good) };
    const wordings = ['When is the clock wrong?', 'Is the  clock wrong now?'];
    const { code, out } = await onword(['say', ...wordings, '--voice', TEST_VOICE], { cache, env });
    same(code, 0, out);
    const [first, second] = out.split(/^2 {2}/m);
    ok(first.startsWith('1  When is the clock wrong?\n'), out);
    ok(/"clock": it is heard as "cloth", in 7 of 9 takes\n {5}mend: /.test(first), out);
    ok(
      /pitch: 160 Hz, 5\.9 half tones above its usual 114 Hz: it sounds like somebody else/.test(
        first,
      ),
      out,
    );
    ok(
      second.startsWith('Is the clock wrong now?\n   understood as it is written: all 5 words'),
      out,
    );
    ok(
      /pitch: 118 Hz, 0\.6 half tones above its usual 114 Hz: that of the voice/.test(second),
      out,
    );
    ok(second.includes(`sound: ${wav}  2.0 s`), out);
  }));

test('say: with no wording that can be used it ends with 1, and a simple voice tells no pitch', () =>
  withTempFolder(async (cache) => {
    const env = { TEST_VOICE_ANSWER: answerOf(line(2, { faults: [['two', 'not said', 3]] })) };
    const failed = await onword(['say', 'One two.', '--voice', TEST_VOICE], { cache, env });
    same(failed.code, 1, failed.out);
    const real = await onword(['say', 'One two.', '--ask', '--voice', TEST_VOICE], { cache });
    same(real.code, 0, real.out);
    ok(
      /understood as it is written: all 2 words\n {3}sound: .*\.wav {2}0\.8 s/.test(real.out),
      real.out,
    );
    ok(!/pitch/.test(real.out), real.out);
  }));

test('say: without a sentence, or without a voice, it says what is missing', () =>
  withTempFolder(async (cache) => {
    const nothing = await onword(['say', '--voice', TEST_VOICE], { cache });
    same(nothing.code, 2, nothing.out);
    ok(/say what\?/.test(nothing.out), nothing.out);
    const nobody = await onword(['say', 'One two.', '--voice', 'none'], { cache });
    same(nobody.code, 2, nobody.out);
    ok(/nobody who could speak/.test(nobody.out), nobody.out);
  }));
