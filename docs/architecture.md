# Architecture

onword is plain JavaScript modules without a build step. Commands run in Node. Films are built and drawn in a headless browser, a browser without a window, because letters must be measured and drawn by the same program.

## The way of a film

1. **Open.** A command starts the browser and a small server on `127.0.0.1` with a random path. The page loads the film file from that server, which turns `from 'onword'` into the address of `src/index.js`.
2. **Record.** The function given to `film()` runs. Nothing is drawn. Each verb, such as `box.as('red')`, writes down which value changes, when, for how long and to what. Changes are kept in *tracks*: a track is one value over the time of the film. The function runs two to five times, because some times depend on distances ([timing.md](timing.md)).
3. **Lay out.** When the whole film is recorded, places are worked out for all of it at once. So it is known from the first frame what comes into a picture later. A picture that is nearly complete has room for that from its start; one that opens with a single thing shows that thing large in the middle, and makes the room for all others in one move (`src/layout/make-room.js`, the limits and their reasons in [timing](timing.md)).
4. **Ask for a frame.** `film.frame(t)` gives what is to be seen at second `t`, as a list of shapes and texts: the *display list*. It depends on the record and on `t` only, so frames can be asked for in any order.
5. **Check.** The checks read the built film and its display lists. They find words that overlap, things that go too fast, silence, and more. Each problem has a line of the film file and a repair.
6. **Speak.** Unless the film is to have no speech, the voice gives a sound file for each line and the time of each word ([voices.md](voices.md)). The film is then built again with these times and checked again.
7. **Draw.** Several workers in the page each build the film for themselves. They split it into pieces of about one second, paint the display lists on a canvas and write the pictures into files, which `ffmpeg` encodes. The canvas is drawn without the graphics card, so the same list gives the same pixels each time. How large a film is depends on how much of it moves: one of 70 s took 5 MB where most of it stood still, and 78 MB where everything moved all the time. With `--captions` a strip of 360 px is drawn on a canvas of its own and set below the picture, which stays the same in every pixel. `src/render/captions.js` cuts the sentences by the times of their words, and `src/render/line-breaks.js` knows where a line may break.
8. **Mix.** Meanwhile the sound is made: speech, and soft effects for what happens in the picture, lowered while someone speaks. The whole mix is brought to a loudness of -16 LUFS; LUFS measures how loud sound seems to a listener.
9. **Join and prove.** Picture, sound and subtitles go into one mp4. The subtitles are a track that starts off. Then the finished file is read back: its size, its length, its sound, its subtitles, and frames of it that are compared with the film. A file that fails is not kept.

`check` does steps 1 to 5, with the times of lines that were spoken before, and has the rest of the lines spoken in the background. `make` does all.

## Folders

| Folder in `src/` | Holds |
|---|---|
| `time/` | the clock, how long things last, tracks |
| `draw/` | the pen, which records a display list; the painter, which draws one; theme, fonts, icons |
| `part/` | what every part has: values, kids, states, verbs |
| `layout/` | sizes and places over the whole film |
| `stage/` | what is in the picture; how things enter, leave and travel |
| `frame/` | the display list of a film at a second |
| `film/` | lines, cues, journeys, and the functions an author calls: `say`, `show`, `add` and others |
| `parts/` | `box`, `link`, `list` and all other parts; `parts/shared/` is for what several of them use |
| `check/` | problems, what comes when, remarks on the pace, the storyboard, what still stands |
| `page/` | the browser page and its server |
| `render/` | drawing in pieces, encoding, the mp4 and its proof |
| `sound/` | effects, mixing, loudness |
| `voice/` | the contract with a voice; the built-in one in `voice/qwen/` |
| `system/` | child processes, cache folders, the error that ends a command |
| `cli/` | the commands and what they print; `setup`, which looks for what they need |

Three files stand beside them. `index.js` is what a film imports. `problems.js` finds the line that caused a problem, in the film file or in a file that it imports: the line that speaks or draws, not that of a function which it calls. `project.js` holds the name of the project.

## Who may import whom

Imports go in one direction. A folder uses only folders to the left of it:

```
time, problems.js → draw → part → layout → stage → frame → film → check → page → render → cli
```

- `parts/` uses the folders up to `stage/`. Only `src/index.js` imports from it.
- `sound/` and `voice/` use only `system/`. So do `page/` and `render/`, beside the row above.
- `cli/` may use any of them. Only `bin/` and tests use `cli/`.

Each folder has an `index.js` with everything that others may use. No file imports an inner file of another folder. There are two exceptions: `src/index.js` imports each part from its own file, and the files of `parts/shared/` are imported by name. A test may import the inner file that it is about.

## The display list

A display list is an array of small arrays. The first entry of each says what it is:

| First entry | Is |
|---|---|
| `r` | a rectangle, with or without round corners |
| `c` | a circle |
| `p` | a path of lines and curves |
| `t` | a piece of text |
| `h` | an outline behind a text that keeps lines off its letters |
| `i` | an icon |
| `g` | a group: its place, scale, turn, how much of it is seen, and a list of its own |
| `k` | a window: only what lies inside is seen, and a list of its own |

Places are in px of a frame of 1920 × 1080, rounded to a hundredth. Colours are names of the theme, such as `blue.soft`, never values, so the same list can be painted in both themes. The pen in `src/draw/` writes the fields and the painter beside it reads them.

A display list can be compared, which much is built on:

- Tests and checks read positions and texts from it, without looking at pixels.
- A hash, a short number computed from the list, tells whether two frames are equal. An equal frame is not drawn twice.
- The pieces of about one second are kept under the hashes of their frames. After a change in a film, only the pieces that look different are drawn again.

## What is kept

onword keeps what it made in one folder: on macOS `~/Library/Caches/onword`, elsewhere `$XDG_CACHE_HOME/onword` or `~/.cache/onword`. The setting `ONWORD_HOME` names another one. In it are spoken lines, drawn pieces, mixed sound, and for each film its last contact sheet, one picture with a frame for each change. `onword clean` removes what was not used for 30 days. Everything in it can be made again.

## Rules that hold everywhere

- The same film file with the same voice gives the same frames. Nothing in a picture depends on the time of day or on a random number.
- A mistake in a film file is reported with its line, what is wrong and a repair, not with a stack trace.
- Lengths of time that several parts share stand in `src/time/`.
- A folder's `index.js` stays small. What no other folder uses is not in it.

[making-a-part.md](making-a-part.md) shows how to add a part.
