// Who speaks: what is asked for, else what this computer can do.
import { throws } from 'node:assert/strict';
import { test } from 'node:test';
import { chooseSpeaker, toldOfSilence } from '../../src/voice/index.js';
import { ok, same } from '../support/assert.js';

/** Runs `work` as if this were another computer. */
function on(platform, arch, work) {
  const real = ['platform', 'arch'].map((name) => [
    name,
    Object.getOwnPropertyDescriptor(process, name),
  ]);
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  Object.defineProperty(process, 'arch', { value: arch, configurable: true });
  try {
    return work();
  } finally {
    for (const [name, descriptor] of real) Object.defineProperty(process, name, descriptor);
  }
}

const chosen = (...asked) => {
  const { name, isAsked } = chooseSpeaker(...asked);
  return [name, isAsked];
};

test('voice: without a word about it the built-in one speaks where it can, and elsewhere nobody', () => {
  same(
    on('darwin', 'arm64', () => chosen('')),
    ['qwen', false],
  );
  same(
    on('darwin', 'x64', () => chosen('')),
    ['none', false],
  );
  same(
    on('linux', 'arm64', () => chosen('')),
    ['none', false],
  );
});

test('voice: what is asked for is taken, and is never changed for another', () => {
  same(
    on('darwin', 'arm64', () => chosen('none')),
    ['none', true],
  );
  same(
    on('linux', 'x64', () => chosen('node my-voice.js')),
    ['node my-voice.js', true],
  );
  throws(() => on('linux', 'x64', () => chosen('qwen')), /needs a Mac with Apple silicon/);
});

test('voice: the words of a command of its own reach the program as a shell reads them, with the files behind', () => {
  const [program, words] = chooseSpeaker("node 'my voice.js'").call(['a b.json', 'c.json'], true);
  same(program, '/bin/sh');
  same(words, ['-c', 'node \'my voice.js\' "$@"', 'sh', 'a b.json', 'c.json', '--cached']);
});

test('voice: a film without speech says so, why, and what gives it a voice', () => {
  for (const isAsked of [true, false]) {
    const told = toldOfSilence({ isAsked });
    ok(/^no speech\b/.test(told) && told.includes('docs/voices.md'), told);
    same(/Apple silicon/.test(told), !isAsked, told);
  }
});
