# onword

[![Tests](https://github.com/BenjyLimmy/onword/actions/workflows/test.yml/badge.svg)](https://github.com/BenjyLimmy/onword/actions/workflows/test.yml)

onword turns a narration, written in one JavaScript file with each picture change at the word that explains it, into an animated mp4.

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/pod.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/pod-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/pod-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/pod-dark.webp">
  <img src="docs/media/previews/pod-light.webp" alt="A controller makes a new pod after one of three was deleted. Below the picture, the narration runs along as text, and the words at which the picture changes are underlined.">
</picture>
</a>
</p>

<sub>From [`examples/pod.js`](examples/pod.js). Click the picture for the film with its voice. This preview is silent, so it shows the narration as text, and underlines each word at which the picture changes.</sub>

It is for developers who want to explain how something works: a protocol, an algorithm, a proof. You write what is said and what changes. onword finds the places, the seconds and the motion, speaks the lines, adds subtitles and quiet sound effects, and gives you one mp4.

## A film is one file

<!-- examples/snippets/message.js -->
```js
import { add, box, film, link, say, show } from 'onword';

export default film('A page', { colours: { request: 'blue', page: 'green' } }, () => {
  const browser = box('browser', { icon: 'browser' });
  const server = box('server', { icon: 'server' });
  const wire = link(browser, server);
  show(browser);

  say`Your browser needs a page. ${() => add(server, wire)}A server has it.`;
  say`The browser ${() => wire.send('GET /', { as: 'request' })}asks for the page.`;
  say`The server ${() => wire.reply('200 OK', { as: 'page' })}sends it back.`;
});
```

<p>
<a href="examples/snippets/message.js">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/message-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/message-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/message-dark.webp">
  <img src="docs/media/previews/message-light.webp" alt="A message with the words GET / travels from a browser to a server, and the answer 200 OK comes back.">
</picture>
</a>
</p>

A function inside a sentence runs at the word after it: `send` starts at "asks". The file holds no second, no coordinate and no font size. A colour has a meaning, which the film declares once.

## Your first film

You need macOS or Linux, [Node](https://nodejs.org) 22.15 or later, and [`ffmpeg`](https://ffmpeg.org) 5.1 or later.

```sh
git clone https://github.com/BenjyLimmy/onword && cd onword
npm install && npm link
onword setup
onword make examples/pod.js --voice none
```

`setup` fetches a headless browser (about 200 MB) and names what else is missing. The last command writes `examples/pod.mp4`, with effects and subtitles and without speech.

**With speech**, on a Mac with Apple silicon and [`uv`](https://docs.astral.sh/uv/): `onword setup --voice` fetches 8.7 GB of speech models and the Python packages that run them, once. They run on the computer itself. Then leave out `--voice none`. On any other computer, or for another voice, [bring your own program](docs/voices.md) that speaks a line and tells when each word is heard.

Then take one of the files below, or a pattern from `onword patterns`, and change the words.

## Commands

| Command | Does |
|---|---|
| `onword check film.js` | Names the problems of a film, each with its line and a repair, and what is on the stage before it is spoken of |
| `onword look film.js 12 14.5` | Draws the frames at these seconds |
| `onword make film.js` | Speaks, checks, draws and mixes: one mp4 beside the file |
| `onword parts [name]` | What a film can show; with a name, how to use it |
| `onword patterns [name]` | Short films to start from |
| `onword setup` | Fetches the browser, with `--voice` the speech models |
| `onword clean` | Removes what no film has used for 30 days |

`film(title, { theme: 'night' }, ...)` is a film in the dark theme. `--night` or `--paper` gives `check`, `look` and `make` the dark or the light one, whatever the film says. `--voice none | qwen | '<command>'` says for the same three who speaks: nobody, the built-in voice, or [a program of your own](docs/voices.md).

`--captions` is for places where people watch without sound, such as a feed on a phone:

```sh
onword make film.js --captions
```

It writes `film.captions.mp4` beside the usual film. The words being said stand in a strip below the picture, two lines at most, large enough for a phone, and those of the second voice on a ground of their own. The picture stays as it is, so the frame is higher: 1920 × 1440, which is 4 to 3. The usual film, 1920 × 1080, has its words as subtitles that a viewer turns on.

These settings are read from the environment, and there are no others:

| Setting | Holds |
|---|---|
| `ONWORD_VOICE` | What `--voice` is when it is left out |
| `ONWORD_HOME` | The folder for speech, drawn pieces and sound. Else `~/Library/Caches/onword` on macOS, `~/.cache/onword` on Linux |
| `ONWORD_WORKERS` | How many processes of one kind may run side by side. Else as many as the computer has cores, within limits |
| `ONWORD_DEBUG` | `1` shows where in the code an error came from |

## How it works

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/how-it-works-dark.webp">
  <img src="docs/media/how-it-works-light.webp" alt="film.js gives its words to the voice and its changes to a headless browser. The voice tells the browser the times of the words. The sound of the voice and the frames of the browser become film.mp4.">
</picture>
</p>

1. The voice speaks each line and tells when each word is heard. The built-in one listens to what it said, and says a line again when a word came out wrong.
2. The film file runs in a headless browser and writes down what changes at which word. Then the whole film is laid out at once. So what opens a picture stands large in the middle, and makes room in one move for all that comes later.
3. The checks refuse a film in which words overlap, something moves too fast to follow, or nobody speaks for too long.
4. The browser draws 60 frames for each second. `ffmpeg` joins them with speech, effects and subtitles, and the finished file is compared with the film.

A problem comes with its line and a repair:

```
line 13, 1.4 s: nobody speaks for 3.1 s before "It has the": 2 messages one after
the other at "asks." take 3.4 s, with 2 words left to say
  mend: give each message its own sentence, or send them together over different
  links. A silence on purpose is pause(), or { d: 4 } for what is to be watched in it
```

[Architecture](docs/architecture.md) follows a film through the code. [Timing](docs/timing.md) explains how words become seconds.

## Examples

### Whole films

Click a picture for its film with sound.

**Why a squared plus b squared is c squared**, a proof by moving. [`examples/pythagoras.js`](examples/pythagoras.js)

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/pythagoras.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/pythagoras-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/pythagoras-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/pythagoras-dark.webp">
  <img src="docs/media/previews/pythagoras-light.webp" alt="Two of four equal triangles slide inside a square, and the free area becomes b squared and a squared.">
</picture>
</a>
</p>

**What does the lock protect?** What a stranger on the same Wi-Fi sees of an https connection, and what not. [`examples/https.js`](examples/https.js)

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/https.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/https-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/https-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/https-dark.webp">
  <img src="docs/media/previews/https-light.webp" alt="An order travels sealed from a browser over an open Wi-Fi to a bank. The stranger who gets a copy sees only noise.">
</picture>
</a>
</p>

**Why binary search is fast**, with fifteen numbers and then with a million. [`examples/binary-search.js`](examples/binary-search.js)

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/binary-search.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/binary-search-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/binary-search-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/binary-search-dark.webp">
  <img src="docs/media/previews/binary-search-light.webp" alt="A histogram shows how many of a million numbers are left after each look at the middle.">
</picture>
</a>
</p>

### Code and picture

Each block is a whole file from [`examples/snippets/`](examples/snippets), and below it is one frame of its film, cut to what is in it. [The reference](docs/reference.md) shows every part in the same way.

#### Terminal

<!-- examples/snippets/terminal.js -->
```js
import { film, say, show, terminal } from 'onword';

export default film('A command', () => {
  const shell = terminal('shell');
  show(shell);

  say`Ask git ${() => shell.run('git status -s', ' M notes.md\n?? draft.md')}what changed.`;
  say`One file is new, ${() => shell.mark('?? draft.md')}and git does not track it yet.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/terminal-dark.webp">
  <img src="docs/media/snippets/terminal-light.webp" alt="A terminal window with git status -s and its output. The line of the new file has a ring.">
</picture>
</p>

#### Code

<!-- examples/snippets/code.js -->
```js
import { code, film, say, show } from 'onword';

export default film('A slow loop', () => {
  const loop = 'for (const user of users) {\n  await save(user);\n}';
  const together = 'await Promise.all(\n  users.map((user) => save(user)),\n);';
  const file = code('js', loop);
  show(file);

  say`This loop ${() => file.mark('await')}waits for every single user.`;
  say`${() => file.to(together)}Now all of them are saved at once.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/code-dark.webp">
  <img src="docs/media/snippets/code-light.webp" alt="A loop over users with a ring round the word await.">
</picture>
</p>

#### List

<!-- examples/snippets/list.js -->
```js
import { film, list, say, show } from 'onword';

export default film('A sorted list', { colours: { found: 'yellow' } }, () => {
  const names = list(['mia', 'cho', 'gus', 'ivy', 'ada'], { label: 'names' });
  show(names);

  say`Five names, in the order in which they came.`;
  say`${() => names.sort()}Sorted, ${() => names.at('ivy').as('found')}Ivy is easy to find.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/list-dark.webp">
  <img src="docs/media/snippets/list-light.webp" alt="A sorted list of five names. Ivy has a yellow ground.">
</picture>
</p>

#### Sequence

<!-- examples/snippets/sequence.js -->
```js
import { film, say, sequence, show } from 'onword';

export default film('A handshake', () => {
  const talk = sequence(['you', 'server']);
  show(talk);

  say`You ${() => talk.message('you', 'server', 'SYN')}say hello to the server and wait for an answer.`;
  say`The server ${() => talk.message('server', 'you', 'SYN, ACK')}says hello as well.`;
  say`One more message ${() => talk.message('you', 'server', 'ACK')}opens the connection.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/sequence-dark.webp">
  <img src="docs/media/snippets/sequence-light.webp" alt="Two lanes, you and server, with the messages SYN, SYN and ACK, and ACK between them.">
</picture>
</p>

#### Curve

<!-- examples/snippets/curve.js -->
```js
import { axes, film, say, show, value } from 'onword';

export default film('A queue under load', () => {
  const load = value(0.1);
  const plot = axes({ x: [0, 1], y: [0, 20], xLabel: 'load', yLabel: 'waiting time' });
  const curve = plot.curve((x) => 1 / (1 - x), { to: 0.95 });
  show(plot, curve, plot.dot(load, { on: curve }));

  say`A half full queue is quick. ${() => load.to(0.93)}Close to full, the wait explodes.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/curve-dark.webp">
  <img src="docs/media/snippets/curve-light.webp" alt="A curve of waiting time over load that rises steeply near full load, with a dot on it.">
</picture>
</p>

#### Formula

<!-- examples/snippets/formula.js -->
```js
import { film, formula, say, show } from 'onword';

export default film('The middle term', () => {
  const square = formula('(x + 1)^2');
  show(square);

  say`Multiply it out, ${() => square.to('x^2 + 2x + 1')}and a middle term appears.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/formula-dark.webp">
  <img src="docs/media/snippets/formula-light.webp" alt="The formula x squared plus 2x plus 1.">
</picture>
</p>

#### Tree

<!-- examples/snippets/tree.js -->
```js
import { film, say, show, tree } from 'onword';

export default film('A folder', { colours: { folder: 'yellow' } }, () => {
  const files = tree('src', ['index.js', tree('parts', ['box.js', 'link.js'])]);
  show(files);

  say`A folder holds files, ${() => files.at('parts').as('folder')}and other folders.`;
});
```

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/snippets/tree-dark.webp">
  <img src="docs/media/snippets/tree-light.webp" alt="A folder tree. The folder parts is yellow.">
</picture>
</p>

## With a coding agent

[`skills/`](skills) holds three skills for Claude Code and other agents that read `SKILL.md` files:

- `onword` teaches the agent to write, check and make a film.
- `explainer-video` goes from a question to a film whose facts were checked against their sources.
- `teach` teaches a subject over several sessions, and can use films for it.

```sh
npx skills add BenjyLimmy/onword
```

Or copy the folders to `~/.claude/skills/`. Then ask for a film: "make a video about how DNS finds an address".

## Limits

- There is one style: two themes, two typefaces, six colours, 1920 × 1080 at 60 frames a second. None of it is a setting.
- The built-in voice speaks English and needs a Mac with Apple silicon.
- Windows is not supported.
- The checks find overlaps, haste and silence. They do not find a wrong fact, and they cannot tell whether a film is good. Watch it before you show it.

## Licence and credits

[MIT](LICENSE). Bug reports and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

Formulas are set by [KaTeX](https://katex.org). The typefaces are [Figtree](https://github.com/erikdkennedy/figtree) and [DM Mono](https://github.com/googlefonts/dm-mono). The built-in voice is [Qwen3-TTS](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-Base-bf16); its two speakers were made from written descriptions, and no person was recorded. It also fetches a library under the GPL. The `teach` skill is adapted from [Matt Pocock's](https://github.com/mattpocock/skills). [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) names everything with its licence.
