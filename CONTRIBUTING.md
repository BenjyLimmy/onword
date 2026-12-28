# Contributing

Bug reports, ideas and pull requests are welcome.

## File an issue

One fault or one idea to an issue. Look first whether it is there already.

For a **bug**:

1. **Title**: the part or the command, then what is wrong. `bars: a bar of 0 shows no number`.
2. **How to see it**: the smallest film file that shows it, whole, so that it runs when it is pasted, and the command you ran.
3. **What happened**: what the command printed, as text.
4. **Proof**: a picture or a short video, dragged into the issue.
5. **What you expected** instead.
6. **Where**: the commit (`git log -1 --format=%h`), the system, the version of Node, and the voice if it is about sound.

For an **idea**: what you wanted to explain, what you tried and where that stopped, with a picture of it, and what you would like to write in the film file.

| To show | Use |
|---|---|
| something that stands still | `onword look film.js 4`, the frame at 4 s |
| something that moves | `onword make film.js --voice none --captions`, a video with the words below the picture. Ten seconds are enough |
| something that is heard | the video that `onword make film.js` writes |

If you know the cause, name the file and the function. Say what you ran and what you only suppose. Leave out names, paths and data that are not public.

## Set up

You need Node 22.15 or later and `ffmpeg` 5.1 or later with `libx264`.

```
npm install
node bin/onword.js setup
```

## Before a pull request

| Command | Needs |
|---|---|
| `npm run lint` | nothing more; `npm run format` mends what it can |
| `npm test` | nothing more |
| `npm run test:make` | the browser and `ffmpeg` |
| `npm run test:voice` | `uv` and the packages of the built-in voice, so a Mac with Apple silicon |
| `npm run test:budget` | a computer that does nothing else: it measures how long a film takes to build and to mix |

Run those that your change touches: `test:make` when you changed drawing, sound, voices or the command itself. A change of behaviour comes with a test that fails without it.

The pictures in the README, in `docs/reference.md` and in the guide in `skills/onword/` are drawn from the examples: run `node scripts/pictures.js` after you changed an example, a part or what draws them (`npm test` tells which pictures are old), with names (`node scripts/pictures.js link box`) to draw and mark only those, and with `--all` after a change of how everything is painted. It needs `cwebp` and `img2webp`, which Homebrew and apt have in the package `webp`.

Keep one subject to a pull request. Commit titles look like `fix(layout): keep a list in its frame`.

[docs/architecture.md](docs/architecture.md) explains the code, [docs/making-a-part.md](docs/making-a-part.md) how to add a part. Your contribution is under the MIT licence of this project.
