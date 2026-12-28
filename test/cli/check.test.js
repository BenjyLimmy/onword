// check: what it prints about a film, and that it has the lines spoken meanwhile.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { filesUnder, onword, SMALL_FILM, until } from '../support/command.js';
import { TEST_VOICE } from '../support/settings.js';
import { withTempFolder } from '../support/temp-folder.js';

/** The small film with a mistake on line 7. */
const withMistake = () =>
  readFileSync(SMALL_FILM, 'utf8').replace('pods.at(2).empty()', 'nobody.at(2).empty()');

/** Checks a film while the voice of the tests may speak, and waits until no film waits for it. */
async function checkAloud(file, cache) {
  const log = path.join(cache, 'voice.log');
  const run = await onword(['check', file], {
    cache,
    env: { ONWORD_VOICE: TEST_VOICE, TEST_VOICE_LOG: log },
  });
  if (/the voice has begun/.test(run.out)) await until(() => existsSync(log), 'the voice speaks');
  await until(() => !filesUnder(path.join(cache, 'waiting')).length, 'no film waits');
  return { ...run, spoken: existsSync(log) ? readFileSync(log, 'utf8') : '' };
}

test('check: a film without a problem ends with the command that makes it, and is spoken meanwhile', () =>
  withTempFolder(async (cache) => {
    const { code, lines, out, spoken } = await checkAloud(SMALL_FILM, cache);
    const judged =
      'with estimated times. Check again when the voice is there; make waits for it and judges again with its times';
    same([code, lines.at(-1)], [0, `no problems left ${judged}: onword make ${SMALL_FILM}`], out);
    ok(/the voice has begun to speak it in the background, and goes on/.test(out), out);
    ok(/^\d+ sounds: \w+ at [\d.]+.* s\nsheet: /m.test(out), out);
    same(spoken, '()');
    const again = await onword(['check', SMALL_FILM, '--voice', TEST_VOICE], { cache });
    ok(/\(real voice\)/.test(again.out), `the times of the voice are not used: ${again.out}`);
    same(again.lines.at(-1), `no problems left: onword make ${SMALL_FILM}`);
  }));

test('check: with --voice none nothing is spoken, whatever ONWORD_VOICE says', () =>
  withTempFolder(async (cache) => {
    const env = { ONWORD_VOICE: TEST_VOICE };
    const { out } = await onword(['check', SMALL_FILM, '--voice', 'none'], { cache, env });
    ok(/\(no speech, estimated times\)/.test(out) && !/has begun/.test(out), out);
    same(filesUnder(path.join(cache, 'waiting')), []);
  }));

test('check: the last line says how many problems are left and on which lines', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    writeFileSync(file, withMistake());
    const wrong = await onword(['check', file], { cache });
    same([wrong.code, wrong.lines.at(-1)], [1, '1 problem left, on line 7'], wrong.out);
  }));

test('check: a file that cannot be read is told with its line, and nothing of it is spoken', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    writeFileSync(file, 'export default film(');
    const { code, lines, out, spoken } = await checkAloud(file, cache);
    same([code, lines.at(-1)], [1, '1 problem left, on line 1'], out);
    ok(/^the film stopped there, so nothing else of it was checked$/m.test(out), out);
    same(spoken, '');
  }));

test('check: a file of onword that does not load is told at once, with its line and what is wrong', () =>
  withTempFolder(async (cache) => {
    const place = 'line 1 of src/parts/cells/cell.js: ';
    for (const [line, what] of [
      ['const x = = 1;', "SyntaxError: Unexpected token '='"],
      [
        "import { nobody } from '../../time/index.js';",
        "does not provide an export named 'nobody'",
      ],
      ["import './nowhere.js';", 'there is no file src/parts/cells/nowhere.js'],
      ['nothing.at.all();', 'ReferenceError: nothing is not defined'],
    ]) {
      const { code, out } = await onword(['check', SMALL_FILM, '--voice', 'none'], {
        cache,
        breaking: 'broken-module.js',
        env: { BROKEN_FILE: 'src/parts/cells/cell.js', BROKEN_LINE: line },
      });
      same(code, 2, out);
      ok(out.includes(`the page did not start: ${place}`) && out.includes(what), out);
    }
  }));

test('check: --story adds what each sentence changes, --night draws the sheet in the dark theme', () =>
  withTempFolder(async (cache) => {
    const sheetOf = ({ out }) => readFileSync(/^sheet: (.+)$/m.exec(out)[1]);
    const plain = await onword(['check', SMALL_FILM], { cache });
    const bright = sheetOf(plain);
    ok(!/storyboard/.test(plain.out), plain.out);
    const more = await onword(['check', SMALL_FILM, '--story', '--night'], { cache });
    ok(/^storyboard: what each sentence changes/m.test(more.out), more.out);
    ok(!sheetOf(more).equals(bright), 'both sheets are the same');
  }));

/** Checks a film with one drawing, 900 by 600, whose radius `s.r` goes from 0 to 1. */
const checkDrawing = (draw, { isOutside = false } = {}) =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    const drawing = `const p = custom({ w: 900, h: 600, name: 'pond', state: { r: 0 }, draw(pen, s) { ${draw} } });`;
    writeFileSync(
      file,
      [
        "import { custom, film, say, show } from 'onword';",
        isOutside ? drawing : '',
        "export default film('Drawing', { colours: { water: 'blue' } }, () => {",
        isOutside ? '' : drawing,
        '  show(p);',
        `  say\`A stone falls into the pond. \${() => p.to({ r: 1 })}A ring starts as a point, and it grows and grows.\`;`,
        '});',
      ].join('\n'),
    );
    return onword(['check', file, '--voice', 'none'], { cache });
  });

test('check: a ring may grow from nothing, thinner than its own line at first', async () => {
  const { code, out } = await checkDrawing("pen.circle(450, 300, 280 * s.r, { stroke: 'blue' });");
  same(code, 0, out);
});

test('check: a drawing that would stop make in the middle is told at its line, with no stack', async () => {
  const wrong = "pen.circle(450, 300, 280, { fill: s.r > 0.3 && s.r < 0.7 ? 'water' : 'blue' });";
  const { code, out, lines } = await checkDrawing(wrong);
  same([code, lines.at(-1)], [1, '1 problem left, on line 4'], out);
  ok(/custom "pond" cannot be drawn at \d+\.\d s: the pen has no colour 'water'/.test(out), out);
  ok(/water is blue in this film: give the pen 'blue'/.test(out), out);
  ok(!/\n {4}at /.test(out), out);
});

test('check: a part made outside the film is one line and its repair, whatever it would draw', async () => {
  const { code, out, lines } = await checkDrawing("pen.circle(450, 300, 280, { fill: 'water' });", {
    isOutside: true,
  });
  same([code, lines.at(-1)], [1, '1 problem left, on line 2'], out);
  ok(/line 2: custom "pond" is made outside the film/.test(out), out);
  ok(!/unknown colour|\n {4}at /.test(out), out);
});

/** The small film with its drawing in a file beside it, which has a mistake on its line 5 as long as `style` is wrong. */
const roadWith = (style) => `import { custom } from 'onword';

export const road = () =>
  custom({ w: 900, h: 400, name: 'the road', state: { sent: 0 }, draw(pen, s) {
    pen.text('a parcel', 100 + 600 * s.sent, 200, { size: 60, ${style}: 'red' });
  } });
`;

test('check, words and look follow a film into the files beside it, and see that these have changed', () =>
  withTempFolder(async (cache) => {
    const file = path.join(cache, 'film.js');
    const beside = path.join(cache, 'road.js');
    const none = ['--voice', 'none'];
    writeFileSync(
      file,
      `import { film, say, show } from 'onword';
import { road } from './road.js';
export default film('Where does it go?', () => {
  const pic = road();
  show(pic);
  say\`A parcel \${() => pic.to({ sent: 1 }, { d: 2 })}goes along the road to the other end of it.\`;
});
`,
    );
    writeFileSync(beside, roadWith('colour'));
    const wrong = await onword(['check', file, ...none], { cache });
    same(wrong.code, 1, wrong.out);
    ok(
      /line 4 \(through road\.js:4, road\.js:5\): .*has no style 'colour'/.test(wrong.out),
      wrong.out,
    );
    writeFileSync(beside, roadWith('fill'));
    const right = await onword(['check', file, ...none], { cache });
    same(right.code, 0, right.out);
    const words = await onword(['words', file], { cache });
    ok(/^about 0:0\d long, estimated: 1 sentence, 12 words$/m.test(words.out), words.out);
    const picture = async () => {
      const { lines } = await onword(['look', file, '2'], { cache });
      return readFileSync(lines.at(-1));
    };
    const before = await picture();
    writeFileSync(beside, roadWith('fill').replace('a parcel', 'a letter'));
    ok(!before.equals(await picture()), 'the picture is that of the file as it was');
  }));
