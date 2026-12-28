// make without speech, with a voice of one's own, and when the voice that is needed is not there.
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { runsHere } from '../../src/voice/index.js';
import { ok, same } from '../support/assert.js';
import { onword, recordOf, SMALL_FILM } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

/** The kinds of the tracks of an mp4. */
const tracksOf = (mp4) =>
  spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', mp4],
    {
      encoding: 'utf8',
    },
  )
    .stdout.trim()
    .split('\n');

test('make: without speech it says so first, and gives a whole film with effects and subtitles', () =>
  withTempFolder(async (cache) => {
    const mp4 = path.join(cache, 'small.mp4');
    const args = ['make', SMALL_FILM, '--out', mp4, '--voice', 'none'];
    const { code, out, lines } = await onword(args, { cache });
    same(code, 0, out);
    ok(/^no speech: the film gets estimated times, effects and subtitles/.test(lines[0]), out);
    ok(!/real voice|LUFS|too short/.test(out), out);
    ok(/^\d+ sounds: \w+ at [\d.]+.* s\nsheet: /m.test(out), out);
    same(tracksOf(mp4), ['video', 'audio', 'subtitle']);
    const { film, lufs, compared } = recordOf(cache);
    ok(film.sounds.length > 0 && lufs > -70, `its effects are not heard: ${lufs} LUFS`);
    ok(compared > 4, `only ${compared} pictures of the mp4 were compared with the film`);
  }));

test("make: a voice of one's own speaks the film, and one that fails refuses it", () =>
  withTempFolder(async (cache) => {
    const mp4 = path.join(cache, 'small.mp4');
    const make = (env) =>
      onword(['make', SMALL_FILM, '--out', mp4, '--voice', TEST_VOICE], { cache, env });
    const failed = await make({ TEST_VOICE_FAILS: '7', TEST_VOICE_SAYS: 'no more credit' });
    same([failed.code, existsSync(mp4)], [2, false], failed.out);
    ok(/ended with 7: no more credit/.test(failed.out), failed.out);
    const made = await make({});
    same(made.code, 0, made.out);
    same(recordOf(cache).lufs, -16, 'LUFS:');
  }));

test('make: at its end it says which words stand too short with the real voice, as check does', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    writeFileSync(
      file,
      `import { box, custom, film, say, show } from 'onword';
export default film('A', {}, () => {
  const sum = custom({
    ...{ w: 1920, h: 1080, name: 'the sum', state: { n: 0 } },
    draw(pen, s) {
      pen.text('there is', 600, 300, { size: 80 });
      pen.text('seven of twelve are left', 960, 700, { size: 120, alpha: s.n });
    },
  });
  show(sum);
  say\`One two three four \${() => sum.to({ n: 1 })}five six.\`;
  say\`\${() => show(box('next'))}Then it goes on for some time.\`;
});
`,
    );
    const how = ['--voice', TEST_VOICE];
    const made = await onword(['make', file, ...how], { cache });
    same(made.code, 0, made.out);
    const told =
      /^1 remark on what stands too short with the real voice:\n( {2}line 11, .*(\n {7}.*)*)\n?$/m;
    ok(told.test(made.out), made.out);
    const [, remark] = told.exec(made.out);
    ok(/"seven of twelve are left" comes last and stands for \d\.\d s/.test(remark), remark);
    ok(made.out.trimEnd().endsWith(remark), 'it is the last that make says');
    const checked = await onword(['check', file, ...how], { cache });
    ok(checked.out.includes(remark), checked.out);
  }));

test(
  'make: when the built-in voice was never fetched, it stops before it draws and names both ways out',
  {
    skip: !runsHere(),
  },
  () =>
    withTempFolder(async (cache) => {
      const answer = { lines: [null], missing: ['the model'] };
      const file = path.join(cache, 'film.js');
      writeFileSync(
        file,
        "import { box, film, say, show } from 'onword';\nexport default film('A', {}, () => {\n  show(box('a'));\n  say`One two.`;\n});\n",
      );
      const env = { ONWORD_VOICE: '', TEST_VOICE_ANSWER: JSON.stringify(answer) };
      const { code, out } = await onword(['make', file], { cache, env });
      same(code, 2, out);
      ok(/onword setup --voice\n.*--voice none/.test(out), out);
      ok(!/^picture/m.test(out), out);
      const checked = await onword(['check', file], { cache, env });
      same(checked.code, 0, checked.out);
      ok(/^no voice yet: onword setup --voice/m.test(checked.out), checked.out);
      const asked = await onword(['check', file, '--voice', 'qwen'], { cache, env });
      same(asked.code, 2, asked.out);
    }),
);
