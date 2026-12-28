// One mp4 of picture, sound and subtitles, and the proof that finds a file that is not right.
import path from 'node:path';
import { before, test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { cache } from '../support/own-cache.js';

const { assemble, chaptersOf, proveFile } = await import('../../src/render/index.js');
const { ffmpeg, run } = await import('../../src/system/index.js');

const FPS = 60;
const SECONDS = 2;
const TITLE = 'A "small" film: 100 %';
const subs = [
  { from: 0.1, to: 0.9, text: 'The first sentence.' },
  { from: 1, to: 1.9, text: 'The second.' },
];
const picture = path.join(cache, 'picture.mp4');
const sound = path.join(cache, 'sound.m4a');
const film = path.join(cache, 'film.mp4');
const facts = {
  picture,
  width: 320,
  height: 180,
  frames: FPS * SECONDS,
  fps: FPS,
  title: TITLE,
  subs,
  sound: { voice: false },
};

before(async () => {
  const colours = 'range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709';
  const source = `testsrc2=s=320x180:r=${FPS}:d=${SECONDS},format=yuv420p,setparams=${colours}`;
  await ffmpeg(['-f', 'lavfi', '-i', source, '-video_track_timescale', '15360', picture]);
  const hum = `sine=f=300:r=48000:d=${SECONDS}`;
  await ffmpeg(['-f', 'lavfi', '-i', hum, '-af', 'volume=0.5', '-c:a', 'aac', sound]);
  await assemble({ picture, sound, subs, title: TITLE }, film);
});

async function probe(file) {
  const { out } = await run('ffprobe', [
    '-v',
    'error',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    file,
  ]);
  return JSON.parse(out);
}

test('mp4: it holds the picture, the sound and the subtitles, the last two in English', async () => {
  const { streams } = await probe(film);
  same(
    streams.map((stream) => [stream.codec_type, stream.tags.language]),
    [
      ['video', 'und'],
      ['audio', 'eng'],
      ['subtitle', 'eng'],
    ],
  );
});

test('mp4: subtitles are there and off, so that a viewer turns them on', async () => {
  const { streams } = await probe(film);
  same(streams[2].disposition.default, 0);
});

test('mp4: it tells its title and nothing about who made it, when, or with what', async () => {
  const { format } = await probe(film);
  same(format.tags.title, TITLE);
  const rest = Object.keys(format.tags).filter(
    (tag) => !/^(title|.*_brands?|minor_version)$/.test(tag),
  );
  same(rest, []);
});

const PARTS = [
  { t: 0.7, title: 'What; does = it # cost \\?' },
  { t: 1.4, title: 'Where else?' },
];

test('mp4: the parts of a film are its chapters, the first from the first second', async () => {
  const chapters = chaptersOf({ title: TITLE, chapters: PARTS }, SECONDS);
  same(
    chapters.map(({ from, to, title }) => [from, to, title]),
    [
      [0, 0.7, TITLE],
      [0.7, 1.4, PARTS[0].title],
      [1.4, SECONDS, PARTS[1].title],
    ],
  );
  const parted = path.join(cache, 'parted.mp4');
  await assemble({ picture, sound, subs, chapters, title: TITLE }, parted);
  same((await proveFile(parted, { ...facts, chapters })).wrong, []);
  const { format } = await probe(parted);
  same(format.tags.title, TITLE);
  const { wrong } = await proveFile(parted, { ...facts, chapters: chapters.slice(1) });
  same(wrong, ['it has 3 chapters, and the film 2']);
});

test('mp4: a film without parts has no chapters', () => {
  same(chaptersOf({ title: TITLE, chapters: [] }, SECONDS), []);
});

test('mp4: without sound and subtitles it is a picture alone', async () => {
  const silent = path.join(cache, 'silent.mp4');
  await assemble({ picture, title: TITLE }, silent);
  const { streams } = await probe(silent);
  same(
    streams.map((stream) => stream.codec_type),
    ['video'],
  );
});

test('proof: a file that is right has no fault', async () => {
  const { wrong } = await proveFile(film, facts);
  same(wrong, []);
});

test('proof: what is not as the film has it is told', async () => {
  const other = path.join(cache, 'other.mp4');
  await ffmpeg(['-i', film, '-map', '0', '-c', 'copy', '-c:s', 'mov_text', '-t', '1', other]);
  const expected = {
    ...facts,
    height: 240,
    title: 'Another',
    subs: [{ ...subs[0], text: 'Not this.' }],
  };
  const { wrong } = await proveFile(other, expected);
  const says = wrong.join('\n');
  for (const what of [
    /the index is at the end/,
    /its picture is not the one that was compared/,
    /it is 320 × 180 px, and not 320 × 240/,
    /it has \d+ frames, and the film 120/,
    /its title is "A "small" film/,
    /its subtitle 1 is "The first sentence\.", and the script says "Not this\."/,
  ])
    ok(what.test(says), `${what} is not in\n${says}`);
});

test('proof: speech has to be as loud as in every other film', async () => {
  const { wrong } = await proveFile(film, { ...facts, sound: { voice: true } });
  ok(/^its loudness is -[\d.]+ LUFS, not -16$/.test(wrong.join('\n')), wrong.join('\n'));
});

test('ffmpeg: when it fails it says why', async () => {
  const { message } = await ffmpeg(['-i', 'nowhere.mp4', 'a.mp4']).catch((error) => error);
  ok(/^ffmpeg failed: .*No such file/.test(message), message);
});
