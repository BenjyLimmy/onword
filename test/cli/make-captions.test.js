// make --captions: a second film beside the usual one, higher by the strip in which the words stand.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword, recordOf, SMALL_FILM } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

const { run } = await import('../../src/system/index.js');

async function streamsOf(file) {
  const { out } = await run('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', file]);
  const { streams } = JSON.parse(out);
  return Object.fromEntries(streams.map((stream) => [stream.codec_type, stream]));
}

async function subtitlesOf(file) {
  const command = ['-v', 'error', '-i', file, '-map', '0:s', '-f', 'srt', '-'];
  return (await run('ffmpeg', command)).out;
}

test('make: with --captions there is a film of its own, 4 to 3, beside the usual one, which stays as it is', () =>
  withTempFolder(async (folder) => {
    const cache = path.join(folder, 'cache');
    const place = path.join(folder, 'fixtures');
    mkdirSync(place);
    const film = path.join(place, 'small.js');
    copyFileSync(SMALL_FILM, film);
    const [usual, captioned] = ['small.mp4', 'small.captions.mp4'].map((n) => path.join(place, n));

    const first = await onword(['make', film, '--captions', '--voice', TEST_VOICE], { cache });
    same(first.code, 0, first.out);
    ok(first.out.includes('1920 × 1440'), first.out);
    ok(!existsSync(usual), 'the usual film was written as well');
    const { captions, film: made } = recordOf(cache);
    const words = made.lines.flatMap((line) => line.words);
    same(captions.flatMap(({ lines }) => lines).join(' '), words.map(({ text }) => text).join(' '));
    // the times of the voice, not those estimated
    same(captions[1].from, words[7].start, `"${captions[1].lines[0]}" begins with its first word:`);

    const second = await onword(['make', film, '--voice', TEST_VOICE], { cache });
    same(second.code, 0, second.out);
    same(recordOf(cache).captions, undefined);

    const [plain, tall] = [await streamsOf(usual), await streamsOf(captioned)];
    same([plain.video.width, plain.video.height], [1920, 1080]);
    same([tall.video.width, tall.video.height], [1920, 1440]);
    same(tall.video.nb_frames, plain.video.nb_frames);
    same(tall.subtitle.disposition.default, 0, 'the subtitles start:');
    same(await subtitlesOf(captioned), await subtitlesOf(usual));
  }));

test('make: without speech the captions come at the estimated times, in a film that asks for the dark theme too', () =>
  withTempFolder(async (folder) => {
    const cache = path.join(folder, 'cache');
    const out = path.join(folder, 'night.mp4');
    // of the same name as the small film, so that its record is found
    const film = path.join(folder, 'fixtures', 'small.js');
    mkdirSync(path.dirname(film));
    const small = readFileSync(SMALL_FILM, 'utf8');
    writeFileSync(film, small.replace('{ colours', "{ theme: 'night', colours"));
    const made = await onword(['make', film, '--captions', '--out', out], { cache });
    same(made.code, 0, made.out);
    const { captions, compared, worst, theme } = recordOf(cache);
    same(theme, 'night');
    ok(compared > captions.length, `${compared} pictures compared, ${captions.length} captions`);
    ok(worst > 40, `the picture least like its frame has ${worst} dB`);
    same((await streamsOf(out)).video.height, 1440);
  }));
