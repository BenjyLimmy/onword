// The contract with the program that speaks: what it is given, what it may answer, and how it ends. docs/voices.md
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { cache } from '../support/own-cache.js';
import { TEST_VOICE } from '../support/settings.js';
import { withEnv } from '../support/with-env.js';

const voice = await import('../../src/voice/index.js');
const { builtIn, chooseSpeaker, VoiceMissing } = voice;
const speaker = chooseSpeaker(TEST_VOICE);
const speak = (said, terms, options) => voice.speak(said, terms, { speaker, ...options });

const lines = [
  { who: 'narrator', text: 'Three copies are running.', line: 12, start: 0.6 },
  { who: 'learner', text: 'Who made them?', line: 13, start: 3 },
];
const terms = { kubectl: 'cube control' };

/** What a call fails with. */
async function failure(settings, options) {
  try {
    await withEnv(settings, () => speak(lines, terms, options));
  } catch (error) {
    return error;
  }
  throw new Error('it did not fail');
}

test('voice: it is given who speaks, the text, the line of the film file and the terms, and nothing else of a line', async () => {
  const asked = path.join(cache, 'asked.json');
  await withEnv({ TEST_VOICE_ASKED: asked }, () => speak(lines, terms, { cached: true }));
  same(JSON.parse(readFileSync(asked, 'utf8')), {
    terms,
    lines: [
      { who: 'narrator', text: 'Three copies are running.', line: 12 },
      { who: 'learner', text: 'Who made them?', line: 13 },
    ],
  });
});

test('voice: a job that may wait also tells its film and when it began', async () => {
  const asked = path.join(cache, 'job.json');
  const job = { film: '/films/a.js', kind: 'make', again: ['node', 'again.js'] };
  await withEnv({ TEST_VOICE_ASKED: asked }, () => speak(lines, terms, { job }));
  const { since, ...told } = JSON.parse(readFileSync(asked, 'utf8'));
  same([told.film, told.kind, told.again], [job.film, job.kind, job.again]);
  ok(
    Math.abs(since - performance.timeOrigin / 1000) < 1,
    `${since} is not when this process began`,
  );
});

test('voice: with cached: true nothing is spoken, and a line that is not there comes back as null', async () => {
  const fresh = [{ who: 'narrator', text: 'Nobody has said this yet.', line: 1 }];
  const { lines: spoken, spoken: count } = await speak(fresh, {}, { cached: true });
  same([spoken, count], [[null], 0]);
});

test('voice: a spoken line has its wav, its length and a time for every word', async () => {
  const { lines: spoken } = await speak(lines, terms);
  spoken.forEach((line, i) => {
    same([line.who, line.text], [lines[i].who, lines[i].text]);
    same(line.words.length, lines[i].text.split(' ').length, 'words:');
    ok(
      line.words.every(([from, to]) => from < to && to <= line.duration),
      JSON.stringify(line),
    );
    same(readFileSync(line.wav).toString('latin1', 0, 4), 'RIFF');
  });
});

test('voice: no lines, nothing is started', async () => {
  const result = await withEnv({ TEST_VOICE_FAILS: '1' }, () => speak([]));
  same([result.lines, result.spoken], [[], 0]);
});

test('voice: 4 means that a newer job has its place, and the command ends with 4', async () => {
  const error = await failure({ TEST_VOICE_FAILS: '4' });
  same(error.code, 4);
  ok(/^nothing was spoken here: a newer job/.test(error.message), error.message);
});

test('voice: any other code is an error with the last lines of what it said', async () => {
  const says = 'one\ntwo\nthree\nfour\nfive';
  const { message } = await failure({ TEST_VOICE_FAILS: '1', TEST_VOICE_SAYS: says });
  same(message, `the voice "${TEST_VOICE}" ended with 1: two\nthree\nfour\nfive`);
});

/** A line as the voice should give it back, with one thing changed. */
async function answerWith(change) {
  const [good] = (await speak(lines, terms)).lines;
  return JSON.stringify({ lines: [{ ...good, ...change }, null] });
}

test('voice: an answer that is no JSON, or has not every line, is an error, not a film without a voice', async () => {
  for (const answer of ['rubbish', '{}', '{"lines": []}', '{"lines": [null, null]}']) {
    const { message } = await failure({ TEST_VOICE_ANSWER: answer });
    ok(message.includes('does not answer as it should'), `${answer}: ${message}`);
    ok(message.includes('docs/voices.md'), message);
  }
});

test('voice: a line whose sound or times cannot be used is named with what is wrong', async () => {
  const wrong = [
    [{ wav: '/nowhere/a.wav' }, /line 12 .* its wav is not there: \/nowhere\/a.wav/],
    [{ duration: 'long' }, /no duration in seconds/],
    [{ words: [[0, 1]] }, /it has times for 1 words, not 4/],
    [{ words: undefined }, /it has times for 0 words, not 4/],
    [
      {
        words: [
          [0, 1],
          [1, 2],
          ['x', 3],
          [3, 4],
        ],
      },
      /the times of its word 3 are not/,
    ],
    [
      {
        words: [
          [0, 1],
          [2, 3],
          [1, 2],
          [3, 4],
        ],
      },
      /go back in time/,
    ],
  ];
  for (const [change, told] of wrong) {
    const { message } = await failure({ TEST_VOICE_ANSWER: await answerWith(change) });
    ok(told.test(message), message);
  }
});

test('voice: what a simple voice leaves out has a default', async () => {
  const { lines: spoken } = await speak(lines, terms);
  const simple = spoken.map(({ wav, duration, words }) => ({ wav, duration, words }));
  const answer = { TEST_VOICE_ANSWER: JSON.stringify({ lines: simple }) };
  const result = await withEnv(answer, () => speak(lines, terms));
  same(
    result.lines.map(({ faults, takes }) => [faults, takes]),
    [
      [[], 1],
      [[], 1],
    ],
  );
  same([result.guessed, result.ways, result.waited, result.rounds], [[], [], 0, undefined]);
});

test('voice: a question that sounds like a statement is told, not refused, once every line is there', async () => {
  const flat = ['Who made them?'];
  const { lines: spoken } = await speak(lines, terms);
  const answer = (...last) => ({
    TEST_VOICE_ANSWER: JSON.stringify({ lines: [spoken[0], ...last] }),
  });
  const heard = [];
  const say = (line) => heard.push(line);
  const all = answer({ ...spoken[1], flat });
  const result = await withEnv(all, () => speak(lines, terms, { say }));
  same([result.lines[1].flat, result.lines[1].faults], [flat, []]);
  same(voice.unsaid(result, lines), []);
  same(heard.filter((line) => line.includes('sounds like a statement')).length, 1);

  heard.length = 0;
  const part = { TEST_VOICE_ANSWER: JSON.stringify({ lines: [{ ...spoken[0], flat }, null] }) };
  await withEnv(part, () => speak(lines, terms, { cached: true, say }));
  same(heard, []);
});

test('voice: of a program that ends with a trace the line that names the error is told', async () => {
  const { message } = await failure({}, { speaker: chooseSpeaker('node /nowhere/voice.js') });
  same(message.split('\n').length, 1, message);
  ok(/ended with 1: Error: Cannot find module '\/nowhere\/voice.js'/.test(message), message);
});

test('voice: a command that does not exist is told with what can stand behind --voice', async () => {
  const { message } = await failure({}, { speaker: chooseSpeaker('nosuchvoice --fast') });
  ok(/^the voice "nosuchvoice --fast" ended with 127: /.test(message), message);
  ok(/none, qwen, or the command that starts your own program/.test(message), message);
});

test('built-in voice: when its packages, or uv, are not on this computer, both ways out are told', async () => {
  const says = 'error: network was disabled, and mlx is not in the cache';
  const failing = { TEST_VOICE_FAILS: '2', TEST_VOICE_SAYS: says };
  for (const settings of [failing, { PATH: cache }]) {
    const error = await failure(settings, { speaker: builtIn });
    ok(error instanceof VoiceMissing, String(error));
    ok(/onword setup --voice\n.*--voice none/.test(error.message), error.message);
  }
});

test('built-in voice: any other error is told with its last lines', async () => {
  const failing = { TEST_VOICE_FAILS: '1', TEST_VOICE_SAYS: 'one\ntwo\nthree\nfour\nfive' };
  const { message } = await failure(failing, { speaker: builtIn });
  same(message, 'the voice stopped: two\nthree\nfour\nfive');
});
