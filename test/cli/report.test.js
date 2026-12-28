// What the commands print about a film.
import { test } from 'node:test';
import { ask, box, cells, custom, row, say, show, zoom } from 'onword';
import { examine } from '../../src/check/index.js';
import {
  reportComes,
  reportLeft,
  reportOtherPaces,
  reportPace,
  reportProblems,
  reportRemarks,
  reportSounds,
  reportStands,
  reportStory,
  reportStrip,
  reportTooMany,
  wrap,
} from '../../src/cli/report.js';
import { COMMAND } from '../../src/project.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';

/** The lines that a report prints. */
function printed(report) {
  const lines = [];
  report((line) => lines.push(line));
  return lines;
}

/** Three cells, one goes and comes back, and a question at which nothing is ringed. */
function smallFilm() {
  let pods;
  return build(() => {
    pods = cells(3, { label: 'web', as: 'good' });
    show(pods);
    say`One of the three is ${() => pods.at(2).empty()}gone now. Soon it ${() => pods.at(2).fill()}is there again.`;
    ask`Who put it back, and how did it know?`;
  });
}

const remark = (line) => ({
  kind: 'back',
  line,
  t: line,
  text: `goes back at line ${line}`,
  fix: 'keep it',
  refuses: false,
  at: [],
});

test('report: a problem has its line, its second, what is wrong and the repair', () => {
  const what = 'box "a" and list "b" overlap by 12 px at 3.2 s';
  const problem = { line: 12, what, fix: 'move it' };
  const lines = printed((say) =>
    reportProblems({ problems: [problem], findings: [] }, '', { say }),
  );
  same(lines, [
    '1 problem, the worst first',
    `  1  line 12, 3.2 s: ${what}`,
    '       mend: move it',
  ]);
});

test('report: the sounds are counted, each with its second, and a kind is named where it begins', () => {
  const heard = [
    { kind: 'tick', t: 3.12 },
    { kind: 'tick', t: 3.5 },
    { kind: 'arrive', t: 14 },
    { kind: 'tick', t: 20.96 },
  ];
  const lineOf = (some) => printed((say) => reportSounds(some, say));
  same(lineOf(heard), ['4 sounds: tick at 3.1, 3.5, arrive at 14.0, tick at 21.0 s']);
  same(lineOf(heard.slice(2, 3)), ['1 sound: arrive at 14.0 s']);
  same(lineOf([]), ['no sounds']);
});

test('report: too many sounds are told with the option that leaves the named ones', () => {
  const told = (found, isNamedOnly) =>
    printed((say) => reportTooMany({ aMinute: null, close: [], ...found }, isNamedOnly, say));
  same(told({}), []);
  ok(/^ {2}21 sounds a minute, five .*sounds: 'named'/.test(told({ aMinute: 21.3 })[0]));
  ok(/take sound: from what explains nothing$/.test(told({ aMinute: 21.3 }, true)[0]));
  const close = Array.from({ length: 8 }, (_, i) => [i, i + 0.5]);
  ok(/^ {2}8 within a second .*: 0\.0 and 0\.5, .*, and 2 more s/.test(told({ close })[0]));
});

test('report: one event that is heard twice is told with both lines and with what leaves one sound', () => {
  const told = (...twice) =>
    printed((say) => reportTooMany({ aMinute: null, close: [], twice }, true, say))
      .map((text) => text.trim())
      .join(' ');
  const sound = (t, line, kind = 'no') => ({ kind, t, line });
  const apart = told([sound(401.43, 38), sound(401.73, 588)]);
  ok(
    /"no" at 401\.4 and 401\.7 s, on lines 38 and 588\. state: 'no' is heard by itself/.test(apart),
  );
  const inOne = told([sound(3, 7, 'ok'), sound(3.8, 7, 'ok')]);
  ok(
    /"ok" at 3\.0 and 3\.8 s, both on line 7\. .*\.to\(\{\}, \{ d: 2, sound: 'ok' \}\)$/.test(
      inOne,
    ),
  );
  ok(!/by itself/.test(inOne), inOne);
});

/** What check found, with so many things that come back, and what else is given. */
const foundWith = (count, findings = [], small = []) => ({
  problems: [],
  findings: [...Array.from({ length: count }, (_, i) => remark(i + 1)), ...findings],
  small,
});
const HURRIED = { ...remark(40), kind: 'stands', t: 9, text: 'it stands for only 0.0 s' };

test('report: the one remark that matters stands first and in full, and a kind that comes often is one line with its lines', () => {
  const small = [{ kind: 'touch', line: 7, t: 3, text: 'two words touch' }];
  const found = foundWith(9, [HURRIED], small);
  const short = printed((say) => reportRemarks(found, { say }));
  same(short.slice(0, 4), [
    '1 remark on what the picture says, or does not let anybody see: the first to mend',
    '  line 40, 9.0 s: it stands for only 0.0 s: keep it',
    '10 remarks more, on what can be read and on the pace; a kind that comes often is one line (--all: each)',
    '  line 7, 3.0 s: two words touch',
  ]);
  const often = short.slice(4).join(' ');
  ok(/^ {2}9 things that leave .* lines 1, 2, 3, 4, 5, 6, 7, 8, 9$/.test(often), often);

  const long = printed((say) => reportRemarks(found, { say, all: true }));
  same(long.filter((line) => /goes back at line \d/.test(line)).length, 9, long.join('\n'));
});

test('report: a kind that comes seldom is told in full, and many that change what a picture says too', () => {
  const few = printed((say) => reportRemarks(foundWith(3), { say }));
  same(few.length, 4, few.join('\n'));
  same(few[0], '3 remarks on what can be read and on the pace');
  const hurried = Array.from({ length: 6 }, (_, i) => ({ ...HURRIED, line: i + 1 }));
  same(printed((say) => reportRemarks(foundWith(0, hurried), { say })).length, 7);
  same(
    printed((say) => reportRemarks(foundWith(0), { say })),
    [],
  );
});

test('report: the lines on which a picture may say something wrong stand at the end once more', () => {
  const says = reportRemarks(foundWith(9, [HURRIED]), { say() {} });
  const lines = printed((say) => reportLeft([], 'a.js', { say, says }));
  same(lines, [
    'first look at line 40: what is remarked there changes what the picture says',
    `no problems left: ${COMMAND} make a.js`,
  ]);
});

test('report: what comes when names the sentence, how much comes, and when it is first needed', () => {
  const early = {
    line: 8,
    t: 0,
    text: 'The program web is working.',
    things: [
      { name: 'Service', silentUntil: 20.64 },
      { name: 'web', silentUntil: null },
      { name: 'you', silentUntil: null },
    ],
    isStart: true,
    isMany: true,
    isNoted: true,
  };
  const things = [{ name: 'kubelet', silentUntil: null }];
  const fine = {
    ...early,
    line: 9,
    t: 12.34,
    things,
    isStart: false,
    isMany: false,
    isNoted: false,
  };
  const [heading, ...lines] = printed((say) =>
    reportComes({ comes: [early, fine] }, { say }),
  ).filter((line) => !line.startsWith('thing'));
  ok(/^what comes when, a hint that refuses nothing: /.test(heading), heading);
  same(lines, [
    '  line 8, at the start: "The program web is working."',
    '       3 at once: Service (first needed at 20.6 s), web, you',
  ]);
  const all = printed((say) => reportComes({ comes: [early, fine] }, { say, all: true }));
  same(all.slice(-2), ['  line 9, 12.3 s: "The program web is working."', '       kubelet']);
  same(
    printed((say) => reportComes({ comes: [fine] }, { say })),
    [],
  );
});

test('report: the last line counts what is left and names the lines, or the command that makes the film', () => {
  const problems = [{ line: 12 }, { line: 7 }, { line: 7 }];
  same(
    printed((say) => reportLeft(problems, 'f.js', { say })),
    ['3 problems left, on lines 7, 12'],
  );
  same(
    printed((say) => reportLeft([], 'f.js', { say })),
    ['no problems left: onword make f.js'],
  );
  same(
    printed((say) => reportLeft([], 'f.js', { say, isEstimated: true })),
    [
      'no problems left with estimated times. Check again when the voice is there; make waits for it and judges again with its times: onword make f.js',
    ],
  );
});

test('report: the largest movement comes with the command that shows it, a film in which nothing goes anywhere has none', () => {
  const stripOf = (body) => printed((say) => reportStrip(examine(build(body)), 'f.js', say));
  const [flight, ...more] = stripOf(() => {
    const [a, b] = [box('a'), box('b')];
    show(row(a, b));
    say`One ${() => zoom(a, 2, { d: 3 })}two three four five six seven eight. ${() => a.set({ as: 'red' })}Nine.`;
  });
  same(more, []);
  const [, from, to] =
    /^the largest movement, the camera goes to "a" in 3\.0 s: onword look f\.js --from (\S+) --to (\S+)$/.exec(
      flight,
    );
  ok(Math.abs(to - from - 3.6) < 0.11, flight);
  same(
    stripOf(() => {
      show(box('a'));
      say`One two.`;
    }),
    [],
  );
});

test('report: the largest movement is what goes farthest, also a piece of a drawing, and not what takes longest', () => {
  const [line] = printed((print) =>
    reportStrip(
      examine(
        build(() => {
          const sky = custom({
            w: 1920,
            h: 1080,
            name: 'the sky',
            state: { slow: 0, far: 0 },
            draw(pen, s) {
              pen.circle(200 + 300 * s.slow, 300, 40, { fill: 'red' });
              pen.circle(200 + 1400 * s.far, 700, 40, { fill: 'blue' });
            },
          });
          show(sky);
          say`One ${() => sky.to({ slow: 1 }, { d: 4 })}two three four five six seven eight nine ten eleven twelve.`;
          say`One ${() => sky.to({ far: 1 }, { d: 2 })}two three four five six seven eight nine.`;
        }),
      ),
      'f.js',
      print,
    ),
  );
  ok(
    /^the largest movement, the blue circle in "the sky" goes 1,\d+ px in [12]\.\d s:/.test(line),
    line,
  );
});

test('report: the storyboard has a row for each sentence, with its second and what it changes', () => {
  const lines = printed((say) => reportStory(examine(smallFilm()), say));
  same(lines[0], 'storyboard: what each sentence changes; > is only pointed at; - nothing');
  const rows = [
    /^ {2}1 {3}0\.\d {2}One of the three is gone now\. +cell empties$/,
    /^ {2}2 {3}\d\.\d {2}Soon it is there again\. +cell fills$/,
    /^ {2}3 {3}\d\.\d {2}\? Who put it back, and how did it know\?$/,
  ];
  rows.forEach((row, i) => {
    ok(row.test(lines[i + 1]), `row ${i + 1}: ${lines[i + 1]}`);
  });
  ok(/^the picture stands still for \d+ % of the film$/.test(lines.at(-1)), lines.at(-1));
});

test('report: the pace has a row for each step', () => {
  const lines = printed((say) => reportPace(examine(smallFilm()), say));
  const steps = lines.filter((line) => /cell (empties|fills)/.test(line));
  same(steps.length, 2, lines.join('\n'));
});

test('report: of a kind with a weight that comes often the number is told and the five worst, with --all each', () => {
  const small = Array.from({ length: 12 }, (_, i) => ({
    ...{ kind: 'soon', line: i + 1, t: i, text: `picture ${i} goes`, fix: 'pause(2)', weight: i },
  }));
  const report = (options) => {
    let left;
    const lines = printed((say) => {
      left = reportRemarks({ problems: [], findings: [], small }, { say, ...options });
    });
    return { text: lines.join('\n'), left: left.map(({ line }) => line) };
  };
  const { text: told, left } = report({});
  ok(/^ {2}12 pictures that go before/m.test(told), told);
  ok(/The worst 5 \(--all: each\):/.test(told.replace(/\s+/g, ' ')), told);
  same(
    told.match(/picture \d+ goes/g),
    [11, 10, 9, 8, 7].map((i) => `picture ${i} goes`),
  );
  same(left, [12, 11, 10, 9, 8]); // the last line of check leads to these
  same(report({ all: true }).text.match(/picture \d+ goes: pause/g).length, 12);
});

test('report: what the author has to judge stands among the remarks', () => {
  const lines = printed((say) => reportRemarks(examine(smallFilm()), { say }));
  ok(/nothing is ringed/.test(lines.join(' ')), lines.join('\n'));
});

test('report: a film without a cue has no pace and no storyboard', () => {
  const empty = { story: [], still: [], share: 0, pace: [] };
  same(
    printed((say) => reportStory(empty, say)),
    [],
  );
  same(
    printed((say) => reportPace(empty, say)),
    [],
  );
});

test('report: long texts are broken between words', () => {
  same(wrap('one two three', 7), ['one two', 'three']);
  same(wrap('one two', 6), ['one', 'two']);
  same(wrap('a-word-that-is-too-long b', 7), ['a-word-that-is-too-long', 'b']);
});

// biome-ignore-start lint/suspicious/noTemplateCurlyInString: text of a film file
test('report: two sentences are proposed as text to paste', () => {
  const source = 'say`It ${() => a.open()}opens, and the lid ${() => b.fall()}falls off.`;';
  const finding = {
    ...remark(1),
    kind: 'silence',
    refuses: true,
    split: { line: 1, word: 'falls' },
  };
  const lines = printed((say) =>
    reportProblems({ problems: [], findings: [finding] }, source, { say }),
  );
  same(lines.slice(-4), [
    '       mend: two sentences, one for each step: replace',
    '         opens, and the lid ${() => b.fall()}',
    '       by',
    '         opens. And the lid ${() => b.fall()}',
  ]);
});
// biome-ignore-end lint/suspicious/noTemplateCurlyInString: text of a film file

test('report: a box that is never shown is told with the line where it is made', () => {
  const made = build(() => {
    show(box('a'));
    box('b');
    say`One two three.`;
  });
  const lines = printed((say) => reportProblems(examine(made), '', { say }));
  ok(
    lines.some((line) => /line \d+.*"b" is made and never shown/.test(line)),
    lines.join('\n'),
  );
});

test('report: what still stands, each with the sentence since which it is so', () => {
  const film = build(() => {
    const [web, mail] = [box('web'), box('mail', { state: 'busy' })];
    show(row(web, mail));
    say`Here ${() => web.as('bad').set({ sub: 'stuck' })}something breaks.`;
    say`But mail and web are fine.`;
    say`Nobody looks.`;
  });
  const lines = printed((say) => reportStands(examine(film), say));
  same(lines.length, 2);
  ok(lines[0].startsWith('what still stands from before'), lines[0]);
  same(lines[1].trim().split(/ {2,}/), [
    '2',
    '2.5',
    'But mail and web are fine.',
    '"web": bad (1), "stuck" (1); "mail": at work',
  ]);
});

test('report: nothing is said where nothing still stands', () => {
  const film = build(() => {
    show(box('web'));
    say`This is web.`;
  });
  same(
    printed((say) => reportStands(examine(film), say)),
    [],
  );
});

test('report: what a voice of another pace would have refused is told with that pace and its repair', () => {
  const found = { line: 7, t: 3.21, pace: 'faster', what: '"a" goes too fast', fix: 'give it 2 s' };
  const lines = printed((say) => reportOtherPaces([found], say));
  ok(/^to judge before there is a voice: .*\(1\):$/.test(lines.slice(0, -1).join(' ')), lines[0]);
  same(lines.at(-1), '  line 7, 3.2 s, faster: "a" goes too fast: give it 2 s');
  same(
    printed((say) => reportOtherPaces([], say)),
    [],
  );
});
