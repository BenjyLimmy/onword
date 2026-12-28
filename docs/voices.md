# Voices

A film has two speakers: the narrator (`` say`...` ``) and the learner (`` ask`...` ``). A **voice** is a program that turns their lines into sound and tells when each word is heard. onword has one built in, and you can bring another.

```
onword make film.js                               the built-in voice on Apple silicon, else none
onword make film.js --voice none                  no speech
onword check film.js --voice none                 speaks nothing, but tells which words the built-in voice would spell or guess
onword make film.js --voice 'node my-voice.js'    your own program
export ONWORD_VOICE='node /full/path/my-voice.js' the same for every command
```

`check`, `look` and `say` take the same setting: they use the times of lines that were spoken before. A voice that was asked for and fails is an error. onword never changes to another voice by itself. The built-in voice has the name `qwen`: `--voice qwen` asks for it where `ONWORD_VOICE` names another.

## No voice

Without a voice, onword estimates when each word would be said. The film has its full quality, with effects and subtitles, and with captions if you ask for them, and nobody speaks; the first line that `make` prints says so. This is what happens on every computer without Apple silicon unless you name a voice.

## The built-in voice

It speaks English and runs on the computer itself, on a Mac with Apple silicon. It needs [`uv`](https://docs.astral.sh/uv/), which fetches its Python packages, about 1.4 GB, and 8.7 GB of models. Fetch them once:

```
onword setup --voice
```

Nothing is fetched at any other time. If the models are not there, `make` stops and names this command and `--voice none`.

The speech comes from Qwen3-TTS. Both voices are synthetic: they were made from a written description, and no person was recorded. The descriptions are in `src/voice/qwen/voices.json`.

Every line is listened to by speech recognition before it is used. A line with a wrong word, a wrong pace or a pitch far from the usual one is spoken again. A line may have 450 characters; `check` and `make` refuse a longer one before anything is spoken. When no attempt is right, the voice spells the word as it was said right in other films (`or` in `src/voice/qwen/lexicon.json`), one spelling after the other, and speaks the line anew. What is still wrong then, `check` and `make` name in one run: every such word, with what was heard, all its lines, and spellings to try. Then write how the word sounds into the film:

```js
film('Two copies', { terms: { kubectl: 'cube control' } }, () => { ... });
```

`onword say 'When is the clock wrong?' 'How do you know that the clock is wrong?'` speaks a sentence without a film, in one wording or in several. Of each it tells whether every word was understood, or what was heard instead, how far its pitch lies from that of the voice, and where the sound lies. `--ask` takes the voice of the learner.

Words that belong together are one term: `{ 'been read': 'been red' }` changes "read" there and leaves "you can read it" as it is. With enough words beside it a term is for one line only.

A short form and the words it stands for count as the same: `you're` may be heard as "you are".

Write names, ids such as `4e2` and quantities as they are usually written, not letter by letter with spaces: the built-in voice knows how to say them. Those of Kubernetes too: `512Mi` is "512 mebibytes", `100m` is "100 millicores", and `5m` is "5 millicores" only in a line that names CPU or cores. Do not begin a sentence with a letter and a figure, such as `S3`: there the voice loses the letter and says "three". With words before it, "The event from S3 ...", it says both.

A question that expects yes or no, or has no question word, has to rise at its end, or it sounds like a statement. When it does not rise, the line is spoken eight more times, and of the right attempts that rise the one nearest to the usual voice is used. When none rises, the film is made all the same, with the best one, and `make` names the question. Then word it as a question: "Is web doing everything correctly?" rises more often than "So web does everything right?". Do not end it on "right", which is heard as "..., right?".

What was spoken is kept, so a line that did not change is not spoken again. Two of the programs that the built-in voice fetches are under the GPL; see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Bring your own

onword calls your program like this:

```
<your command> lines.json out.json
<your command> lines.json out.json --cached
```

The command is read by `sh`, so quotes work as in a terminal, and it runs in the folder in which onword was started. The names of the two files come behind it.

With `--cached` it must speak nothing: it gives what it already has, and `null` for every other line. `check` and `look` call it this way each time, so it has to answer quickly.

**What it reads**, `lines.json`:

```json
{
  "lines": [{ "who": "narrator", "text": "Three copies are running.", "line": 12 }],
  "terms": { "kubectl": "cube control" }
}
```

`who` is `narrator` or `learner`. `line` is the line of the film file, for your messages. `terms` says how the author wants words to be said; a key may be several words with a space between them, which are said so only together. There may be more fields; ignore them.

**What it writes**, `out.json`, with one entry for each line, in the same order:

```json
{
  "lines": [
    {
      "wav": "/full/path/3f9c.wav",
      "duration": 1.62,
      "words": [[0.05, 0.31], [0.31, 0.7], [0.7, 0.86], [0.86, 1.4]],
      "faults": [],
      "takes": 1
    }
  ]
}
```

| Field | Holds |
|---|---|
| `wav`, needed | the full path of a wav file: PCM or float, any sample rate, any number of channels |
| `duration`, needed | its length in seconds |
| `words`, needed | start and end of each word, in seconds from the start of the file. One pair for each piece of `text` between spaces, also when it is said as several words |
| `faults` | words that came out wrong, each as `[word, what was heard, in how many takes]`; a fault refuses the film. Left out: all is right |
| `takes` | how often the line was spoken. Left out: once |
| `spelled` | the words that were refused in one spelling and then spoken in another: `{ "PostgreSQL": ["Postgres", "post gress"] }`, the last one is heard; `make` does not propose these again. Left out: none |
| `flat` | the questions of the line, as text, that sound like a statement; `make` tells of them and refuses nothing. Left out: none |
| `pitch` | how high the line was said and how high this voice usually is, in Hz: `[118, 121]`; `onword say` tells it. Left out: not measured |

**How it ends**, its exit code:

| Code | Means |
|---|---|
| 0 | every line is there and right |
| 2 | written, but a line has a fault |
| 3 | with `--cached`: a line is `null` |
| 4 | nothing was spoken, because a newer job for this film has taken its place. Only a voice with a queue needs it |
| any other | it failed. onword shows the last lines it wrote to standard error |

What it prints to standard output is shown as progress.

An answer in which something needed is missing or cannot be right is an error that names the line.

These rules follow from how onword uses the files:

- Name a wav after its content, or after everything that decides how it sounds. The mixed sound of a film is kept under the names of its files, so new sound under an old name would not be heard.
- Give the same `who` and `text` the same file and times each time.
- Expect to run twice at once: `check` speaks in the background, and `make` may come while it does. Write a file under another name first and rename it when it is whole.
- Leave the files where they are. A film that is made again reads them again.

A service can be used when it returns the times of the words, or when you find them with a speech recogniser that gives word times. onword puts each picture change at its word: with wrong times the picture comes too early or too late.

### A complete example

This program fulfils the contract. It writes a soft tone for each word in place of speech. To use a real service, change `synthesise`.

```js
// my-voice.js: node my-voice.js lines.json out.json [--cached]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RATE = 24000;
const KEPT = path.join(os.homedir(), '.cache', 'my-voice');

/** Returns the samples of a line, from -1 to 1, and the start and end of each word in seconds. */
function synthesise({ who, text }) {
  const pitch = who === 'narrator' ? 110 : 220;
  const words = text.split(/\s+/).map((_, i) => [0.1 + i * 0.35, 0.4 + i * 0.35]);
  const samples = new Float32Array(Math.ceil((words.at(-1)[1] + 0.2) * RATE));
  for (const [from, to] of words)
    for (let i = Math.round(from * RATE); i < to * RATE; i++) {
      const loud = Math.sin((Math.PI * (i / RATE - from)) / (to - from));
      samples[i] = 0.1 * loud * Math.sin((2 * Math.PI * pitch * i) / RATE);
    }
  return { samples, words };
}

/** A wav file: one channel, 32-bit float. */
function wav(samples) {
  const head = Buffer.alloc(44);
  const bytes = samples.length * 4;
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + bytes, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20); // float
  head.writeUInt16LE(1, 22); // one channel
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(32, 34);
  head.write('data', 36);
  head.writeUInt32LE(bytes, 40);
  return Buffer.concat([head, Buffer.from(samples.buffer)]);
}

/** Under its name a file is there only when it is whole. */
function keep(file, content) {
  writeFileSync(`${file}.${process.pid}`, content);
  renameSync(`${file}.${process.pid}`, file);
}

const [input, output, cached] = process.argv.slice(2);
const { lines, terms = {} } = JSON.parse(readFileSync(input, 'utf8'));
mkdirSync(KEPT, { recursive: true });

const spoken = lines.map((line) => {
  const key = createHash('sha256')
    .update(JSON.stringify([line.who, line.text, terms]))
    .digest('hex');
  const file = path.join(KEPT, `${key}.json`);
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  if (cached) return null;
  console.log(`line ${line.line}: ${line.text}`);
  const { samples, words } = synthesise(line);
  const sound = path.join(KEPT, `${key}.wav`);
  keep(sound, wav(samples));
  const made = { wav: sound, duration: samples.length / RATE, words };
  keep(file, JSON.stringify(made));
  return made;
});

writeFileSync(output, JSON.stringify({ lines: spoken }));
process.exit(spoken.includes(null) ? 3 : 0);
```
