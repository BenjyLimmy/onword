// look: frames of a film as pictures.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword, SMALL_FILM } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

const namesOf = ({ lines }) => lines.map((file) => path.basename(file));

test('look: a picture for each second, and one of all side by side, which the next look leaves there', () =>
  withTempFolder(async (cache) => {
    const first = await onword(['look', SMALL_FILM, '1', '2'], { cache });
    same(first.code, 0, first.out);
    same(namesOf(first), ['001.00.png', '002.00.png', 'look-001.00-002.00.png']);
    await onword(['look', SMALL_FILM, '3', '4'], { cache });
    ok(first.lines.every(existsSync), 'a picture of the first look is gone');
  }));

test('look: a stretch gives one picture; half a stretch, a stretch backwards and no second at all are refused', () =>
  withTempFolder(async (cache) => {
    const stretch = await onword(['look', SMALL_FILM, '--from', '2', '--to', '3'], { cache });
    same(namesOf(stretch), ['002.00-003.00.png']);
    ok(existsSync(stretch.lines[0]), stretch.out);

    const refused = async (...words) => {
      const { code, out } = await onword(['look', SMALL_FILM, ...words], { cache });
      same(code, 2, out);
      return out;
    };
    ok(/belong together/.test(await refused('--from', '2')));
    ok(/the later one last/.test(await refused('--from', '3', '--to', '2')));
    ok(/the later one last/.test(await refused('--from', 'x', '--to', '3')));
    ok(/give seconds, or --from a --to b/.test(await refused()));
    ok(/give seconds, or --from a --to b/.test(await refused('abc')));
    ok(/^"abc" is not a second/.test(await refused('12', 'abc', '--from', '1', '--to', '2')));
    ok(/^"abc" is not a second/.test(await refused('1', 'abc')));
  }));

test('look: the picture of more than six frames has only the first, the last and their number in its name', () =>
  withTempFolder(async (cache) => {
    const seconds = ['1', '2', '3', '4', '5', '6', '7'];
    const { lines } = await onword(['look', SMALL_FILM, ...seconds], { cache });
    same(path.basename(lines.at(-1)), 'look-001.00-007.00-7.png');
  }));

test('look: with --night the frame has the dark theme', () =>
  withTempFolder(async (cache) => {
    const bright = await onword(['look', SMALL_FILM, '1'], { cache });
    const pictureOfDay = readFileSync(bright.lines[0]);
    const dark = await onword(['look', SMALL_FILM, '1', '--night'], { cache });
    ok(!readFileSync(dark.lines[0]).equals(pictureOfDay), 'both are the same');
  }));

test('look: a film has the theme that it gives itself, unless a flag asks for another', () =>
  withTempFolder(async (cache) => {
    const own = path.join(cache, 'dark.js');
    const small = readFileSync(SMALL_FILM, 'utf8');
    writeFileSync(own, small.replace('{ colours', "{ theme: 'night', colours"));
    const pictureOf = async (...words) => {
      const { lines } = await onword(['look', ...words, '1'], { cache });
      return readFileSync(lines[0]);
    };
    const [day, night] = [await pictureOf(SMALL_FILM), await pictureOf(SMALL_FILM, '--night')];
    ok((await pictureOf(own)).equals(night), 'its own theme is not drawn');
    ok((await pictureOf(own, '--paper')).equals(day), '--paper does not win');
  }));
