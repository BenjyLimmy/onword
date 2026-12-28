# onword

[![Tests](https://github.com/BenjyLimmy/onword/actions/workflows/test.yml/badge.svg)](https://github.com/BenjyLimmy/onword/actions/workflows/test.yml)

onword turns one JavaScript file into a narrated, animated mp4. Each picture change stands inside the sentence, at the word that explains it.

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/scene.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/scene-still.webp">
  <img src="docs/media/previews/scene.webp" alt="A red kettle stands in a lit window, with the words 3,000 watts. The camera goes back until forty dark houses are seen, and window after window lights up. Below the picture, the narration runs along as text, and the words at which the picture changes are underlined.">
</picture>
</a>
</p>

<sub>From [`examples/patterns/scene.js`](examples/patterns/scene.js). Click the picture for the film with its voice. This preview is silent, so it shows the narration as text, and underlines each word at which the picture changes.</sub>

It is for developers who want to explain how something works: a protocol, an algorithm, a proof. You write what is said and what changes. onword finds the places, the seconds and the motion, speaks the lines, adds subtitles and quiet sound effects, and gives you one mp4.

## A film is one file

<!-- examples/message.js -->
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
<a href="examples/message.js">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/message-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/message-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/message-dark.webp">
  <img src="docs/media/previews/message-light.webp" alt="A message with the words GET / travels from a browser to a server, and the answer 200 OK comes back.">
</picture>
</a>
</p>

A function inside a sentence runs at the word after it: `send` starts at "asks". Change the sentence, and the picture still changes at its word. The file holds no second, no coordinate and no font size. A colour has a meaning, which the film declares once.

## The film is checked before it is drawn

`onword check` answers in seconds. If `send` stood behind the last word of its sentence, it would say:

```
1 problem, the worst first
  1  line 10, 7.1 s: nobody speaks for 2.3 s before "The server sends" (line 11):
       "GET /" goes 1,090 px in 1.9 s at the end of the line, and no word is left for it
       mend: put the two it goes between beside each other, or let it begin some words
       earlier, at a word of the sentence before. A silence on purpose is pause(), or
       { d: 4 } for what is to be watched in it
```

It refuses a film in which words overlap or are too small to read, something moves too fast to follow, the picture stands still for too long, or nobody speaks for too long. It also draws one picture with a frame for each sentence, so that you see the whole film at a glance.

## Examples

Click a picture for its film with sound.

**Why a line is still there when the trouble is over.** The orders keep coming by themselves, and the line grows because fewer are done than come in. [`examples/patterns/queue.js`](examples/patterns/queue.js)

<p>
<a href="https://github.com/BenjyLimmy/onword/releases/latest/download/queue.mp4">
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/media/previews/queue-still-dark.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/previews/queue-still-light.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/previews/queue-dark.webp">
  <img src="docs/media/previews/queue-light.webp" alt="Orders run along a band from the guests to a cook. The cook turns red and does one a second, and the waiting orders fill the band from the cook back to the guests.">
</picture>
</a>
</p>

**Why a squared plus b squared is c squared.** A proof by moving. [`examples/pythagoras.js`](examples/pythagoras.js)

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

[`examples/`](examples) has longer ones, such as [the area of a circle](examples/circle.js) and [how an index finds one row in a million](examples/index.js). `onword patterns` lists short films to start from, each for one kind of explanation: what waits, what feeds itself, what is refused, what is halved again and again.

## What a film can show

<p>
<a href="docs/reference.md#graph"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/graph-dark.webp"><img src="docs/media/parts/graph-light.webp" width="400" align="top" alt="A graph: a browser, a balancer, three web servers and a database. The way to the first server is crossed out."></picture></a>
<a href="docs/reference.md#table"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/table-dark.webp"><img src="docs/media/parts/table-light.webp" width="400" align="top" alt="An index beside a table of users, with the row of Ivy coloured in both."></picture></a>
<a href="docs/reference.md#sequence"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/sequence-dark.webp"><img src="docs/media/parts/sequence-light.webp" width="400" align="top" alt="Three lanes, browser, proxy and server, with the messages between them."></picture></a>
<a href="docs/reference.md#axes"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/axes-dark.webp"><img src="docs/media/parts/axes-light.webp" width="400" align="top" alt="A curve of metres over seconds with two dots on it."></picture></a>
<a href="docs/reference.md#terminal"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/terminal-dark.webp"><img src="docs/media/parts/terminal-light.webp" width="400" align="top" alt="A terminal with a command and its output. One line has a ring."></picture></a>
<a href="docs/reference.md#bars"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/media/parts/bars-dark.webp"><img src="docs/media/parts/bars-light.webp" width="400" align="top" alt="Three bars: disk 12 ms, network 30 ms, waiting 190 ms. The last one is red."></picture></a>
</p>

Boxes, links, lists, code, formulas, shapes, timelines and more: [the reference](docs/reference.md) shows every part with its code and a picture. What no part shows, a film draws itself. [`custom()`](docs/reference.md#custom) gives it a pen, and what is drawn moves by the same words; the town at the top is such a drawing. One [`value()`](docs/reference.md#value) moves a curve, a number and a hundred squares together, and [`zoom()`](docs/reference.md#zoom) takes the camera to any place.

## Your first film

You need macOS or Linux, [Node](https://nodejs.org) 22.15 or later, and [`ffmpeg`](https://ffmpeg.org) 5.1 or later.

```sh
git clone https://github.com/BenjyLimmy/onword && cd onword
npm install && npm link
onword setup
onword make examples/message.js --voice none
```

`setup` fetches a headless browser (about 200 MB) and names what else is missing. The last command writes `examples/message.mp4`, with effects and subtitles and without speech.

**With speech**, on a Mac with Apple silicon and [`uv`](https://docs.astral.sh/uv/): `onword setup --voice` fetches 8.7 GB of speech models and the Python packages that run them, once. They run on the computer itself. Then leave out `--voice none`. On any other computer, or for another voice, [bring your own program](docs/voices.md) that speaks a line and tells when each word is heard.

Then change the words, or take the nearest film from `onword patterns`. [The guide](skills/onword/SKILL.md) tells what makes a film good: first the one movement that shows the answer, then the sentences.

## Commands

| Command | Does |
|---|---|
| `onword words film.js` | Before the drawing: how long each part of the narration is, and which sentences are too long, hard to hear or allow no exception; also of a table of sentences in a `.md` file. `onword words WORDS.md --against film.js` tells whether the film says every sentence of that table, each with its voice |
| `onword check film.js` | Names the problems of a film, each with its line and a repair, and lists the pace of every step |
| `onword look film.js 12 14.5` | Draws the frames at these seconds; `--from 18 --to 21`, or `18-21`, draws twelve frames of a stretch in one picture; `83-89 120-124` of several stretches ten frames each, with their seconds and what is said, four stretches to a sheet; `--says 98-101`, or `13,19`, the same of sentences by their numbers, which stay when a rest moves the seconds; `--words` of every sentence the frame in its middle and the one at its end, with the sentence under them; `--strips` of every sentence in which something goes or changes five frames across that, first those in which something leaves and comes back or turns red and back |
| `onword look film.mp4 --every 2` | Shows a film that is made, without its file: a frame each 2 s on sheets of 12, each with its second and the sentence spoken then, large enough to read. `--words`: each sentence with its last picture; `--from 8:20 --to 8:32`: a stretch; `--says 98-101`: these sentences; `8:26.4`: this frame in full size; `--phone`: as wide as on a phone held upright |
| `onword look new.mp4 --against old.mp4` | Tells where two of them differ: the stretches with their seconds, both side by side at each, and whether subtitles and sound are the same. `--says 13,19`: these sentences alone, side by side at whatever seconds they are in each. It ends with 1 when anything differs |
| `onword say 'Is it right?' 'Or wrong?'` | Speaks a sentence without a film, in one wording or several: what was understood of each, its pitch, and where the sound lies |
| `onword make film.js` | Speaks, checks, draws and mixes: one mp4 beside the file. At its end it names the words that stand too short with the real voice, and each file of the film that was changed while it was drawn: the mp4 is of one state of them |
| `onword parts [name]` | What a film can show; with a name, how to use it |
| `onword patterns [name]` | Short films to start from |
| `onword setup` | Fetches the browser, with `--voice` the speech models |
| `onword clean` | Removes what no film has used for 30 days |

`film(title, { theme: 'night' }, ...)` is a film in the dark theme. `--night` and `--paper` draw any film in the dark or the light one, whatever the film says. `--voice none | qwen | '<command>'` says for `check`, `look` and `make` who speaks: nobody, the built-in voice, or [a program of your own](docs/voices.md).

`onword make film.js --captions` is for places where people watch without sound, such as a feed on a phone. It writes `film.captions.mp4`, with the words being said in a strip below the picture, large enough for a phone. The frame is then 1920 × 1440. The usual film is 1920 × 1080 and has subtitles that a viewer turns on.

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
3. The film is checked with the times of the spoken words.
4. The browser draws 60 frames for each second. `ffmpeg` joins them with speech, effects and subtitles, and the finished file is compared with the film.

[Architecture](docs/architecture.md) follows a film through the code. [Timing](docs/timing.md) explains how words become seconds.

## With a coding agent

[`skills/`](skills) holds three skills for Claude Code and other agents that read `SKILL.md` files:

- `onword` teaches the agent to write, check and make a film.
- `explainer-video` goes from a question to a film to learn from, or to one that explains a single case. The words are examined before anything is drawn, and the facts are checked against their sources.
- `teach` teaches a subject over several sessions, with lessons and films. Each is built from the questions that you can answer afterwards, and these come back.

```sh
npx skills add BenjyLimmy/onword
```

Or copy the folders to `~/.claude/skills/`. Then ask for a film: "make a video about how DNS finds an address".

## Limits

- There is one style: a light and a dark theme, two typefaces, and six colours that a drawing may mix. A film chooses its theme; the rest is not a setting.
- The built-in voice speaks English and needs a Mac with Apple silicon.
- Windows is not supported.
- The checks find overlaps, haste and silence. They do not find a wrong fact, and they cannot tell whether a film is good. Watch it before you show it.

## Licence and credits

[MIT](LICENSE). Bug reports and pull requests are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

Formulas are set by [KaTeX](https://katex.org). The typefaces are [Figtree](https://github.com/erikdkennedy/figtree) and [DM Mono](https://github.com/googlefonts/dm-mono). The built-in voice is [Qwen3-TTS](https://huggingface.co/mlx-community/Qwen3-TTS-12Hz-1.7B-Base-bf16); its two speakers were made from written descriptions, and no person was recorded. It also fetches two programs under the GPL. The `teach` skill is adapted from [Matt Pocock's](https://github.com/mattpocock/skills). [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) names everything with its licence.
