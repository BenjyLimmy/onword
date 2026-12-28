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
    ok(/give seconds, or --from a --to b, or --words/.test(await refused()));
    ok(/give no seconds with it/.test(await refused('--words', '12')));
    ok(/give no seconds with it, or --from/.test(await refused('--strips', '12')));
    ok(/not both/.test(await refused('--strips', '--words')));
    ok(/give seconds, or --from a --to b/.test(await refused('abc')));
    ok(/^"abc" is not a second/.test(await refused('12', 'abc', '--from', '1', '--to', '2')));
    ok(/^"abc" is not a second/.test(await refused('1', 'abc')));
  }));

test('look: several stretches come in one sheet, each with ten frames, and one of them is as --from and --to', () =>
  withTempFolder(async (cache) => {
    const run = (...more) => onword(['look', SMALL_FILM, ...more], { cache });
    const { code, lines, out } = await run('1-2', '0:03-0:03.5');
    same(code, 0, out);
    const files = lines.filter((line) => line.endsWith('.png'));
    same(namesOf({ lines: files }), ['stretches-001.00-002.00-003.00-003.50-1.png']);
    const [width, height] = sizeOf(files[0]);
    ok(width <= 1400 && height > 600, `${width} x ${height}`);
    same(namesOf(await run('2-3')), ['002.00-003.00.png']);

    for (const [words, told] of [
      [['3-2', '4-5'], /^3-2: give two seconds, the later one last/],
      [['1-2', '4'], /seconds or stretches, not both/],
      [['1-2', '3-4', '--strips'], /give no seconds with it/],
      [['1-2', '--from', '3', '--to', '4'], /not both/],
    ]) {
      const refused = await run(...words);
      same(refused.code, 2, refused.out);
      ok(told.test(refused.out), refused.out);
    }
  }));

test('look: --says takes sentences by their numbers: one stretch of them, several, or their strips', () =>
  withTempFolder(async (cache) => {
    const run = (...more) => onword(['look', SMALL_FILM, ...more], { cache });
    const pictures = ({ code, lines, out }) => {
      same(code, 0, out);
      return namesOf({ lines: lines.filter((line) => line.endsWith('.png')) });
    };
    same(pictures(await run('--says', '2-3')), ['says-2-3.png']);
    same(pictures(await run('--says', '2,4')), ['says-2,4-1.png']);
    same(pictures(await run('--strips', '--says', '1-3')), ['strips-says-1-3-1.png']);

    for (const [words, told] of [
      [['--says', '4-9'], /^--says 4-9: give the numbers of sentences, .*; the film has 5\n/],
      [['--says', '2', '12'], /^--says names sentences: give no seconds with it/],
      [['--says', '2', '--from', '3', '--to', '4'], /give no seconds with it/],
      [['--says', '2', '--words'], /and no --words/],
    ]) {
      const refused = await run(...words);
      same(refused.code, 2, refused.out);
      ok(told.test(refused.out), refused.out);
    }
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

test('look: the pictures of --night and of --paper have names of their own, and none replaces another', () =>
  withTempFolder(async (cache) => {
    const run = (...more) => onword(['look', SMALL_FILM, '1', '2', ...more], { cache });
    const [plain, dark, light] = [await run(), await run('--night'), await run('--paper')];
    const named = (end) => ['001.00', '002.00', 'look-001.00-002.00'].map((n) => `${n}${end}.png`);
    same(
      [namesOf(plain), namesOf(dark), namesOf(light)],
      [named(''), named('-night'), named('-paper')],
    );
    const stretch = await onword(['look', SMALL_FILM, '--from', '2', '--to', '3', '--night'], {
      cache,
    });
    same(namesOf(stretch), ['002.00-003.00-night.png']);
    const [sheet] = (await onword(['look', SMALL_FILM, '--words'], { cache })).lines;
    const [darkSheet] = (await onword(['look', SMALL_FILM, '--words', '--night'], { cache })).lines;
    same(
      [sheet, darkSheet].map((f) => path.basename(f)),
      ['words-1.png', 'words-1-night.png'],
    );
    ok(existsSync(sheet), 'the sheet of the day is gone');
  }));

/** A film of one drawing, or of whatever else is shown. */
const filmShowing = (thing) => `import { box, custom, film, say, show } from 'onword';
export default film('Pen', () => {
  show(${thing});
  say\`One two three four five.\`;
});`;
const drawing = (draw) => `custom({ w: 900, h: 600, name: 'pond', draw(pen) { ${draw} } })`;

test('look: a width, a colour or an icon that the pen does not have is told, and no picture is drawn', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'pen.js');
    for (const [draw, told] of [
      ["pen.line(0, 0, 500, 500, { width: 'huge' });", /unknown width 'huge'.*\n.*hair, thin/],
      ["pen.rect(0, 0, 500, 500, { fill: 'pink' });", /no colour 'pink'.*\n.*nearest/],
      ["pen.icon('nothing', 300, 300, 200);", /unknown icon 'nothing'.*\n.*server, database/],
    ]) {
      writeFileSync(file, filmShowing(drawing(draw)));
      for (const seconds of [['1'], ['--from', '1', '--to', '2'], ['--words']]) {
        const { code, lines, out } = await onword(['look', file, ...seconds], { cache });
        same(code, 1, out);
        ok(told.test(out), out);
        ok(/so nothing was drawn/.test(out), out);
        ok(!lines.some((line) => line.endsWith('.png')), out);
        ok(!/page\.evaluate|\n {4}at /.test(out), out);
      }
    }
  }));

test('look: a part that is given an icon that there is not is told, beside the pictures', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'box.js');
    writeFileSync(file, filmShowing("box('web', { icon: 'nothing' })"));
    const { code, out, lines } = await onword(['look', file, '1'], { cache });
    same(code, 0, out);
    ok(/there is no icon "nothing"/.test(out), out);
    same(path.basename(lines.at(-1)), '001.00.png', out);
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

/** A film with so many sentences. */
const filmOf = (count) => `import { box, film, say, show } from 'onword';
export default film('Sentences', () => {
  show(box('one'));
  for (let i = 0; i < ${count}; i++) say\`One two three.\`;
});`;

const sizeOf = (sheet) => [16, 20].map((at) => readFileSync(sheet).readUInt32BE(at));

test('look: --words gives two frames of every sentence, 9 to a sheet of at most 1400 px, and no old sheet stays', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'sentences.js');
    const sheetsOf = async (count) => {
      writeFileSync(file, filmOf(count));
      const { code, out, lines } = await onword(['look', file, '--words'], { cache });
      same(code, 0, out);
      return lines.filter((line) => line.endsWith('.png'));
    };
    const long = await sheetsOf(10);
    same(namesOf({ lines: long }), ['words-1.png', 'words-2.png']);
    const [[wide, high], [narrow, low]] = long.map(sizeOf);
    ok(wide <= 1400 && narrow < wide, `the sheets are ${wide} and ${narrow} px wide`);
    ok(high > 2 * low && low > 2 * 256, `the sheets are ${high} and ${low} px high`);
    const short = await sheetsOf(9);
    same(namesOf({ lines: short }), ['words-1.png']);
    ok(!existsSync(long[1]), 'the second sheet of the film as it was is still there');
  }));

/** Ten sentences; in every one but the first a letter goes. */
const FILM_WITH_WAYS = `import { box, film, link, row, say, show } from 'onword';
export default film('Ways', () => {
  const [a, b] = [box('a'), box('b')];
  const way = link(a, b);
  show(row(a, b), way);
  say\`One two three four five.\`;
  for (let i = 0; i < 9; i++) say\`One \${() => way.send('x')}two three four five six.\`;
});`;

test('look: --strips gives a row to every sentence in which something happens, 8 to a sheet of at most 1400 px', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'ways.js');
    writeFileSync(file, FILM_WITH_WAYS);
    const sheetsOf = async (...more) => {
      const { code, out, lines } = await onword(['look', file, '--strips', ...more], { cache });
      same(code, 0, out);
      return lines.filter((line) => line.endsWith('.png'));
    };
    const all = await sheetsOf();
    same(namesOf({ lines: all }), ['strips-1.png', 'strips-2.png']);
    const [[wide, high], [, low]] = all.map(sizeOf);
    ok(wide <= 1400, `the sheet is ${wide} px wide`);
    ok(high > 7 * low, `eight rows are ${high} px high, one is ${low}`);
    const stretch = await sheetsOf('--from', '1', '--to', '6');
    same(namesOf({ lines: stretch }), ['strips-001.00-006.00-1.png']);
    const other = await sheetsOf('--from', '6', '--to', '9');
    same(namesOf({ lines: other }), ['strips-006.00-009.00-1.png']);
    ok([...all, ...stretch].every(existsSync), 'the sheet of another stretch is gone');
    writeFileSync(file, FILM_WITH_WAYS.replace('i < 9', 'i < 3'));
    await sheetsOf();
    ok(!existsSync(all[1]), 'the second sheet of the film as it was is still there');
    const none = await onword(['look', SMALL_FILM, '--strips', '--from', '0', '--to', '0.2'], {
      cache,
    });
    same(none.code, 2, none.out);
    ok(/nothing goes anywhere/.test(none.out), none.out);
  }));

test('look: --strips tells of the rows in which something is so only for a moment', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'brief.js');
    const comes = `One \${() => pic.to({ key: 0 }, { key: 0 }, { key: 1 }, { d: 3 })}two three four five six seven eight nine.`;
    writeFileSync(
      file,
      `import { custom, film, say, show } from 'onword';
export default film('Brief', () => {
  const pic = custom({ w: 900, h: 500, name: 'sheet', state: { key: 1 },
    draw(pen, s) { pen.rect(0, 0, 900, 500, { fill: 'blue.soft' }); pen.text('key', 200, 200, { size: 80, alpha: s.key }); } });
  show(pic);
  say\`One two three.\`;
  say\`${comes}\`;
});`,
    );
    const { code, out } = await onword(['look', file, '--strips'], { cache });
    same(code, 0, out);
    ok(/read the first row: .*\n {2}2, \d+\.\d s: leaves and comes back: "key"/.test(out), out);
  }));
