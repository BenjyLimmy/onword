# Contributing

Bug reports and pull requests are welcome. For a bug, add the smallest film file that shows it and what `onword check` printed.

## Set up

You need Node 22.15 or later and `ffmpeg` 5.1 or later with `libx264`.

```
npm install
node bin/onword.js setup
```

## Before a pull request

| Command | Needs |
|---|---|
| `npm run lint` | nothing more |
| `npm test` | nothing more |
| `npm run test:make` | the browser and `ffmpeg` |
| `npm run test:voice` | `uv` and the packages of the built-in voice, so a Mac with Apple silicon |
| `npm run test:budget` | a computer that does nothing else: it measures how long a film takes to build and to mix |

Run those that your change touches: `test:make` when you changed drawing, sound, voices or the command itself. A change of behaviour comes with a test that fails without it.

The pictures in the README and in `docs/reference.md` are drawn from the examples: run `node scripts/pictures.js` after you changed an example or a part, and with `--all` after a change of how everything looks. It needs `cwebp` and `img2webp`, which Homebrew and apt have in the package `webp`.

Keep one subject to a pull request. Commit titles look like `fix(layout): keep a list in its frame`.

[docs/architecture.md](docs/architecture.md) explains the code, [docs/making-a-part.md](docs/making-a-part.md) how to add a part. Your contribution is under the MIT licence of this project.
