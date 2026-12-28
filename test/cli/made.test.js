// look at an mp4: its frames by their seconds, its sentences, and where two of them differ.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { before, test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { command } from '../support/in-process.js';
import { cache } from '../support/own-cache.js';
import { expectText } from '../support/problems.js';

const { assemble } = await import('../../src/render/index.js');
const { ffmpeg } = await import('../../src/system/index.js');
const { lastPictures } = await import('../../src/cli/made/greys.js');
const { picturesAt, readMade, saidAt } = await import('../../src/cli/made/made-film.js');

const FPS = 60;
const BITS = 10;
const BIT_PX = 32;
const subs = [
  { from: 0.5, to: 2.25, text: 'The first sentence.' },
  { from: 4, to: 6.25, text: 'The second.' },
  { from: 8, to: 9.25, text: 'And the third.' },
];
const at = (name) => path.join(cache, name);

/** A picture of its own number: the columns are its bits, the lowest at the left, white for 1. */
const NUMBERED = `geq=lum='if(mod(floor(N/pow(2,floor(X/${BIT_PX}))),2),235,16)':cb=128:cr=128`;
/** Boxes that are there from one second to another, on a grey ground. */
const boxes = (list) =>
  list
    .map(
      ([from, to, x]) =>
        `drawbox=x=${x}:y=40:w=40:h=40:c=black:t=fill:enable='between(t,${from},${to})'`,
    )
    .join(',') || 'null';

/** Writes a film of 12 s with these pictures. */
async function film(name, filter, { said = subs, hum = '' } = {}) {
  const [picture, sound] = [at(`picture-${name}`), at(`${name}.m4a`)];
  const source = `color=c=gray:s=${BITS * BIT_PX}x180:r=${FPS}:d=12,format=yuv420p,${filter}`;
  await ffmpeg(['-f', 'lavfi', '-i', source, '-video_track_timescale', '15360', picture]);
  if (hum) await ffmpeg(['-f', 'lavfi', '-i', hum, '-ac', '1', '-c:a', 'aac', sound]);
  await assemble({ picture, sound: hum ? sound : undefined, subs: said, title: name }, at(name));
  return at(name);
}
const SOUND = 'sine=f=300:r=48000:d=12';
const LATER_SOUND = "sine=f=300:r=48000:d=12,volume='if(between(t,5,6),0,1)':eval=frame";

let numbered;
before(async () => {
  numbered = await film('numbered.mp4', NUMBERED, { hum: SOUND });
});

/** The number that a picture of NUMBERED shows. */
function numberOf(picture, width) {
  let number = 0;
  for (let bit = 0; bit < BITS; bit++) {
    const x = Math.round(((bit + 0.5) * width) / BITS);
    if (picture[4 * (10 * width + x)] > 128) number += 2 ** bit;
  }
  return number;
}

test('made: the frame of a second is the one that is on the screen then, wherever the film is entered', async () => {
  const made = await readMade(numbered);
  same([made.fps, made.count, made.duration, made.isHeard], [FPS, 720, 12, true]);
  const times = [11.99, 0, 2, 2.01, 2.016, 6.1, 6.1, 11.5, 12];
  for (const width of [320, 200]) {
    const { pictures } = await picturesAt(made, times, width);
    same(
      pictures.map((picture) => numberOf(picture, width)),
      [719, 0, 120, 120, 120, 366, 366, 690, 719],
    );
  }
});

test('made: the subtitles are its sentences, from their first second to their last', async () => {
  const made = await readMade(numbered);
  same(
    [0.4, 0.5, 2.25, 3, 5].map((t) => saidAt(made, t)?.n),
    [undefined, 1, 1, undefined, 2],
  );
  same(made.said[1], { n: 2, ...subs[1] });
});

test('made: the last picture of a sentence is there when what it began is over, and before the next picture', async () => {
  // the first ends in a movement, a new picture comes long before the second, something moves on behind the third
  const moving = [2.1, 2.2, 2.3, 2.4].map((t, i) => [t, 3.2, 40 * i]);
  const signs = Array.from({ length: 28 }, (_, i) => [9.1 + i / 10, 9.19 + i / 10, 8 * i]);
  const file = await film('last.mp4', boxes([...moving, [6.9, 12, 200], ...signs]));
  const times = (await lastPictures(await readMade(file))).map(({ t }) => Number(t.toFixed(1)));
  ok(times[0] >= 2.5 && times[0] < 3.2, `the first one is at ${times[0]}`);
  ok(times[1] >= 6 && times[1] < 6.9, `the second one is at ${times[1]}`);
  same(times[2], 9);
});

/** Width and height of a png. */
const sizeOf = (file) => [16, 20].map((offset) => readFileSync(file).readUInt32BE(offset));
const picturesIn = (out) => out.split('\n').filter((line) => line.endsWith('.png'));
const namesOf = (out) => picturesIn(out).map((file) => path.basename(file));

test('look film.mp4: sheets of a frame each so many seconds, that are seen without being made smaller', async () => {
  const { code, out } = await command('look', numbered, '--every', '0.5');
  same(code, 0, out);
  expectText(out, /^0:12\.0 long, 3 sentences in its subtitles\n/);
  same(namesOf(out), ['every-0.5-1.png', 'every-0.5-2.png']);
  const sizes = picturesIn(out).map(sizeOf);
  ok(
    sizes.flat().every((px) => px > 600 && px <= 1900),
    JSON.stringify(sizes),
  );

  const fewer = await command('look', numbered, '--every', '0.5', '--from', '0:02', '--to', '4');
  same(namesOf(fewer.out), ['every-0.5-002.00-004.00-1.png']);
  same((await command('look', numbered, '--every', '1')).code, 0);
  ok(picturesIn(out).every(existsSync), 'a sheet of another look is gone');
});

test('look film.mp4: sentences, a stretch and single seconds, each also as a phone shows it', async () => {
  const names = async (...words) => {
    const { code, out } = await command('look', numbered, ...words);
    same(code, 0, out);
    return [namesOf(out), sizeOf(picturesIn(out)[0])[0]];
  };
  same(await names('--words'), [['words-1.png'], 3 * 628 + 8]);
  same(await names('--words', '--phone'), [['words-phone-1.png'], 3 * 398 + 8]);
  same(await names('--from', '2', '--to', '3'), [['002.00-003.00.png'], 3 * 628 + 8]);
  same(await names('0:06.1'), [['006.10.png'], BITS * BIT_PX]);
  same((await names('2', '6.1'))[0], ['002.00.png', '006.10.png', 'look-002.00-006.10.png']);
});

test('look film.mp4: --says takes sentences by their numbers', async () => {
  const two = await command('look', numbered, '--says', '2');
  same([two.code, namesOf(two.out)], [0, ['says-2.png']], two.out);
  const many = await command('look', numbered, '--says', '1,3');
  same(namesOf(many.out), ['says-1,3-1.png', 'says-1,3-2.png'], many.out);
  const phone = await command('look', numbered, '--says', '2', '--phone');
  same(namesOf(phone.out), ['says-2-phone.png'], phone.out);
});

test('look film.mp4: what it cannot give is told, with what helps', async () => {
  for (const [words, told] of [
    [[], /^give --every 2/],
    [['--every', '0.001'], /at least the 0\.017 of a frame/],
    [['--every', 'x'], /give seconds/],
    [['--every', '0.02', '--strips'], /--strips needs the film file/],
    [['--every', '2', '--night'], /has its theme already/],
    [['--every', '2', '--voice', 'none'], /has its voice already/],
    [['--every', '2', '--words'], /not both/],
    [['13'], /^"13" is not a second of the film, which lasts 0:12\.0/],
    [['--from', '4', '--to', '2'], /the later one last/],
    [['--from', '4'], /belong together/],
    [['--says', '4'], /the film has 3$/],
    [['--says', '2', '--every', '2'], /give no seconds with it/],
    [['--says', '2', '7'], /give no seconds with it/],
    [['--against', numbered, '--every', '2'], /nothing more/],
  ]) {
    const { code, out } = await command('look', numbered, ...words);
    same(code, 2, out);
    expectText(out, told);
  }
  const film = new URL('../fixtures/small.js', import.meta.url).pathname;
  const { code, out } = await command('look', film, '--every', '2');
  same([code, out], [2, '--every 2 is for a film that is made: look film.mp4']);
});

test('look film.mp4: a film without subtitles has sheets with the seconds, and no sentences', async () => {
  const file = await film('silent.mp4', boxes([]), { said: [] });
  const { code, out } = await command('look', file, '--every', '2');
  same(code, 0, out);
  expectText(out, /^0:12\.0 long, no sentences in its subtitles\n/);
  const words = await command('look', file, '--words');
  same([words.code, words.out], [2, 'the mp4 has no subtitles, so there is no sentence']);
});

test('look --against: 0 for the same film twice; 1 and the seconds for a picture and a sound that differ', async () => {
  const old = await film('old.mp4', boxes([[1, 3, 40]]), { hum: SOUND });
  const twice = await command('look', old, '--against', old);
  same(twice.code, 0, twice.out);
  same(twice.out.split('\n'), [
    'both are 0:12.0 long',
    'the pictures are the same, of 120 pictures, ten a second up to 0:12.0',
    'the subtitles are the same, 3',
    'the sound is the same, to the byte',
  ]);

  const changed = boxes([
    [1, 3, 40],
    [4.45, 4.75, 200],
    [7, 7.95, 100],
  ]);
  const said = subs.with(1, { ...subs[1], text: 'The second one.' });
  const fresh = await film('new.mp4', changed, { said, hum: LATER_SOUND });
  const { code, out } = await command('look', fresh, '--against', old);
  same(code, 1, out);
  expectText(
    out,
    /\nthe pictures differ in 2 stretches, .*:\n {2}0:04\.5 to 0:04\.8 .*\n {2}0:07\.0 to 0:08\.0 /,
  );
  expectText(
    out,
    /\n1 sentence of the subtitles differs:\n {2}2, 0:04\.0: "The second\." is now "The second one\."/,
  );
  expectText(out, /\nthe sound differs in \d stretch(es)?:\n {2}0:0(4\.9|5\.0) to 0:06\.[0-2] /);
  same(namesOf(out), ['against-1.png']);
});

test('look --against: an old sheet does not stay, and other shapes are refused', async () => {
  const [old, fresh] = [at('old.mp4'), at('new.mp4')];
  const { out } = await command('look', fresh, '--against', old);
  const folder = path.dirname(picturesIn(out)[0]);
  await command('look', fresh, '--against', fresh);
  same(
    readdirSync(folder).filter((name) => name.startsWith('against')),
    [],
  );
  const tall = at('tall.mp4');
  await ffmpeg(['-i', old, '-vf', 'scale=320:320', '-an', '-sn', tall]);
  const refused = await command('look', tall, '--against', old);
  same(refused.code, 2, refused.out);
  expectText(refused.out, /other shapes, 320 × 320 and 320 × 180/);
});

test('look --against: behind a sentence that is new the last picture of each sentence is compared', async () => {
  const later = 2;
  const more = { from: 3, to: 4.25, text: 'Something new is said here.' };
  const moved = subs.slice(1).map((s) => ({ ...s, from: s.from + later, to: s.to + later }));
  const old = await film('short.mp4', boxes([[7.5, 12, 200]]));
  const fresh = await film(
    'long.mp4',
    boxes([
      [7.4 + later, 12, 200],
      [10, 12, 40],
    ]),
    {
      said: [subs[0], more, ...moved],
      hum: '',
    },
  );
  const { code, out } = await command('look', fresh, '--against', old);
  same(code, 1, out);
  expectText(out, /\nthe pictures are the same, of 41 pictures, ten a second up to 0:04\.0\n/);
  expectText(
    out,
    /compared, of 2 sentences: 1 differs\n {2}4, 0:11\.\d, in the old one 0:09\.\d\n/,
  );
  expectText(out, /\n {2}2, 0:03\.0, only in the new one: "Something new/);
  expectText(
    out,
    /\nfrom sentence 3 on, at 0:06\.0, the new one is at other seconds: .* 2\.00 s later/,
  );
});

test('look --against: --says holds the same sentences side by side, at whatever seconds they are', async () => {
  const later = 2;
  const more = { from: 3, to: 4.25, text: 'Something new is said here.' };
  const moved = subs.slice(1).map((s) => ({ ...s, from: s.from + later, to: s.to + later }));
  const old = await film('before.mp4', boxes([[7.5, 12, 200]]));
  const pictures = boxes([
    [7.4 + later, 12, 200],
    [10, 12, 40],
  ]);
  const fresh = await film('after.mp4', pictures, { said: [subs[0], more, ...moved] });

  const same2 = await command('look', fresh, '--against', old, '--says', '1,3');
  same(same2.code, 0, same2.out);
  expectText(
    same2.out,
    /^of 2 sentences:\n {2}1, 0:00\.5, in the old one 1, 0:00\.5: the last picture is the same/,
  );
  expectText(
    same2.out,
    /\n {2}3, 0:06\.0, in the old one 2, 0:04\.0: the last picture is the same/,
  );
  same(namesOf(same2.out), ['against-says-1,3-1.png']);

  const other = await command('look', fresh, '--against', old, '--says', '2-4');
  same(other.code, 1, other.out);
  expectText(
    other.out,
    /\n {2}2, 0:03\.0: the old one does not say it: "Something new is said here\."/,
  );
  expectText(other.out, /\n {2}4, 0:10\.0, in the old one 3, 0:08\.0: the last picture differs/);

  const refused = await command('look', fresh, '--against', old, '--says', '9');
  same(refused.code, 2, refused.out);
  expectText(refused.out, /the film has 4$/);
});
