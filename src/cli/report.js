// What a command prints about a film. It starts nothing and draws nothing, so that a test can read it.
import { remarksByKind, twoSentences, verdict } from '../check/index.js';
import { isInFilmFile, lineText, rowOf } from '../problems.js';
import { COMMAND } from '../project.js';

const WIDTH = 130; // letters of a printed line

const cut = (text, width) =>
  text.length > width ? `${text.slice(0, width - 3).trimEnd()}...` : text;

const plural = (n, word) => `${word}${n > 1 ? 's' : ''}`;

/** Lines of at most `width` letters. */
export function wrap(text, width) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const line = lines.at(-1);
    if (line && line.length + 1 + word.length > width) lines.push(word);
    else lines[lines.length - 1] = line ? `${line} ${word}` : word;
  }
  return lines;
}

const COMES =
  'what comes when, a hint that refuses nothing: a viewer reads all that is on the stage, also what nobody speaks of yet; add() each thing with the sentence that needs it';

/** The things that come, each with the second at which it is first needed, if that is later. */
function thingsThatCome({ things, isMany }) {
  const names = things.map(({ name, silentUntil }) =>
    silentUntil === null ? name : `${name} (first needed at ${silentUntil.toFixed(1)} s)`,
  );
  return `${isMany ? `${things.length} at once: ` : ''}${names.join(', ')}`;
}

/** The sentences with which too much comes, or something too early; with `all`, each with which something comes. */
export function reportComes({ comes = [] }, { all = false, say = console.log } = {}) {
  const shown = comes.filter(({ isNoted }) => all || isNoted);
  if (!shown.length) return;
  for (const text of wrap(COMES, WIDTH)) say(text);
  for (const row of shown) {
    const { line, t, isStart, text } = row;
    const when = isStart ? 'at the start' : `${t.toFixed(1)} s`;
    const head = `  line ${lineText(line)}, ${when}: `;
    say(`${head}"${cut(text, WIDTH - head.length - 2)}"`);
    for (const part of wrap(thingsThatCome(row), WIDTH - 7)) say(`       ${part}`);
  }
}

function repairOf(problem, cut) {
  if (cut) return 'two sentences, one for each step: replace';
  if (problem.split) {
    return `one sentence for each step: begin a new one at "${problem.split.word}"`;
  }
  return problem.fix;
}

function reportProblem(problem, i, source, say) {
  const { line, t, what, split, other } = problem;
  const at = t === null || t === undefined ? '' : `, ${t.toFixed(1)} s`;
  const head = `${String(i + 1).padStart(3)}  line ${lineText(line, { way: true })}${at}: `;
  const more = other ? ` (with ${other} more that come${other > 1 ? '' : 's'} of it)` : '';
  const [first, ...rest] = wrap(`${what}${more}`, WIDTH - head.length);
  say(`${head}${first}`);
  for (const text of rest) say(`       ${text}`);
  const cut =
    split &&
    isInFilmFile(split.line) &&
    twoSentences(source, { ...split, line: rowOf(split.line) });
  say(`       mend: ${repairOf(problem, cut)}`);
  if (!cut) return;
  say(`         ${cut.old}`);
  say('       by');
  say(`         ${cut.new}`);
}

/** The lines of several remarks, those of one file together: 12, 40; src/road.js 7, 9. */
function linesOf(remarks) {
  const lines = [...new Set(remarks.map(({ line }) => Math.floor(line)))].sort((a, b) => a - b);
  const byFile = Map.groupBy(lines.map(lineText), (text) => text.split(' of ')[1] ?? '');
  return [...byFile]
    .map(([file, texts]) => {
      const numbers = texts.map((text) => text.split(' of ')[0]).join(', ');
      return `${file || plural(texts.length, 'line')} ${numbers}`;
    })
    .join('; ');
}

function reportRemark({ line, t, text, fix }, say) {
  const said = `line ${lineText(line, { way: true })}, ${t.toFixed(1)} s: ${text}${fix ? `: ${fix}` : ''}`;
  for (const [i, part] of wrap(said, WIDTH - 7).entries()) say(`${i ? '       ' : '  '}${part}`);
}

/** The remarks of a kind that comes too often to be read one by one: how many, and where; or the worst of them. */
function reportOften({ often, all, worst }, say, how = '--all: each') {
  if (worst.length) {
    const told = wrap(`${all.length} ${often}. The worst ${worst.length} (${how}):`, WIDTH - 7);
    for (const [i, part] of told.entries()) say(`${i ? '       ' : '  '}${part}`);
    for (const remark of worst) reportRemark({ ...remark, fix: undefined }, say);
    return;
  }
  for (const [i, part] of wrap(`${all.length} ${often}: ${linesOf(all)}`, WIDTH - 7).entries()) {
    say(`${i ? '       ' : '  '}${part}`);
  }
}

/**
 * What does not refuse the film, by kind: first what changes the meaning of a picture, then what comes seldom, each remark in full; of a kind that comes often one line, unless `all` are asked for.
 * @returns {object[]} the remarks on what a picture says
 */
export function reportRemarks(found, { all = false, say = console.log } = {}) {
  const kinds = remarksByKind([...verdict(found).remarks, ...(found.small ?? [])]);
  const isShort = (kind) => kind.isOften && !all;
  const says = kinds.filter(({ about }) => about === 'says');
  const others = kinds.filter(({ about }) => about !== 'says');
  const list = (some, title) => {
    const count = some.reduce((n, kind) => n + kind.all.length, 0);
    if (count) say(`${count} ${plural(count, 'remark')} ${title}`);
    for (const kind of some) {
      if (isShort(kind)) reportOften(kind, say);
      else for (const remark of kind.all) reportRemark(remark, say);
    }
  };
  list(says, 'on what the picture says, or does not let anybody see: the first to mend');
  const rest = others.some(isShort) ? '; a kind that comes often is one line (--all: each)' : '';
  list(others, `${says.length ? 'more, ' : ''}on what can be read and on the pace${rest}`);
  return says.flatMap((kind) => (isShort(kind) && kind.worst.length ? kind.worst : kind.all));
}

/** Of the remarks the kinds that change with the voice: what comes and goes before anybody has read it. */
const TOO_SHORT = ['soon', 'brief', 'flash'];

/** What `make` says at its end: the texts that stand too short with the times that it has, in the words of check. `check`: the command that tells each. */
export function reportTooShort(found, { isSpoken, check, say = console.log }) {
  const kinds = remarksByKind((found.small ?? []).filter(({ kind }) => TOO_SHORT.includes(kind)));
  const count = kinds.reduce((n, { all }) => n + all.length, 0);
  if (!count) return;
  const times = isSpoken ? 'with the real voice' : 'with estimated times';
  say(`${count} ${plural(count, 'remark')} on what stands too short ${times}:`);
  for (const kind of kinds) {
    if (kind.isOften) reportOften(kind, say, `${check} --all: each`);
    else for (const remark of kind.all) reportRemark(remark, say);
  }
}

/**
 * What refuses the film, one item for one cause, the worst first, each with its repair.
 * @returns the problems
 */
export function reportProblems(found, source = '', { say = console.log } = {}) {
  const { problems } = verdict(found);
  if (problems.length) {
    say(`${problems.length} ${plural(problems.length, 'problem')}, the worst first`);
  }
  for (const [i, problem] of problems.entries()) reportProblem(problem, i, source, say);
  return problems;
}

const NUMBER_ROWS = 14;
const LONGEST_NAME = 36;

/** How the author calls a value: the name before its value() on that line of the file. */
function nameOfValue({ line, nth }, lines) {
  const made = [
    ...((isInFilmFile(line) && lines[rowOf(line) - 1]) || '').matchAll(/(\w+)\s*[=:]\s*value\(/g),
  ];
  return made[nth - 1]?.[1] ?? 'a value';
}

/** What the values of the film and the states of its drawings are at these seconds, a row for each; first those that change. */
export function reportNumbers(rows, times, source = '', say = console.log) {
  if (!rows.length) return;
  const lines = source.split('\n');
  const named = rows.map(({ texts, ...row }) => ({
    texts: texts.map((text) => text ?? '-'),
    name: `line ${lineText(row.line, { short: true })}  ${row.name ? `${row.of}: ${row.name}` : nameOfValue(row, lines)}`,
  }));
  const changes = ({ texts }) => texts.some((text) => text !== texts[0]);
  const all = [...named.filter(changes), ...named.filter((row) => !changes(row))];
  const shown = all.slice(0, NUMBER_ROWS);
  const head = { name: 'at s', texts: times.map((t) => t.toFixed(2)) };
  const wide = Math.min(LONGEST_NAME, Math.max(...shown.map(({ name }) => name.length)));
  const widths = times.map((_, i) =>
    Math.max(...[head, ...shown].map((row) => row.texts[i].length)),
  );
  for (const { name, texts } of [head, ...shown]) {
    say(`${column(name, wide)}  ${texts.map((text, i) => text.padStart(widths[i])).join('  ')}`);
  }
  if (all.length > shown.length) say(`and ${all.length - shown.length} more`);
}

/** What is heard beside the voice, in its order: how many, each with its second; a kind is named where it begins. */
export function reportSounds(heard, say = console.log) {
  const n = heard.length;
  const each = heard.map(
    ({ kind, t }, i) => `${kind === heard[i - 1]?.kind ? '' : `${kind} at `}${t.toFixed(1)}`,
  );
  say(n ? `${n} ${plural(n, 'sound')}: ${each.join(', ')} s` : 'no sounds');
}

const PAIRS = 6; // of sounds that are told of

/** One event that is heard twice: where both sounds are written, and what leaves one. */
function reportTwice(twice, say) {
  if (!twice.length) return;
  const shown = twice.slice(0, PAIRS).map(([a, b]) => {
    const [one, other] = [a, b].map(({ line }) => lineText(line));
    const where = one === other ? `, both on line ${one}` : `, on lines ${one} and ${other}`;
    return `"${a.kind}" at ${a.t.toFixed(1)} and ${b.t.toFixed(1)} s${where}`;
  });
  const more = twice.length > PAIRS ? `; and ${twice.length - PAIRS} more` : '';
  const [inOneCall] = twice.find(([a, b]) => a.line === b.line) ?? [];
  const mend = [
    twice.some(([a, b]) => a.line !== b.line) &&
      "state: 'no' is heard by itself, so what happens beside it needs no sound",
    inOneCall &&
      `.to(a, b, { d: 2, sound: '${inOneCall.kind}' }) is heard after a and after b; once, at the end: .to(a, b, { d: 2 }).to({}, { d: 2, sound: '${inOneCall.kind}' })`,
  ].filter(Boolean);
  const text = `the same sound twice within a second, where one thing happens: ${shown.join('; ')}${more}. ${mend.join('. ')}`;
  for (const [i, line] of wrap(text, WIDTH - 7).entries()) say(`${i ? '       ' : '  '}${line}`);
}

/** Effects that are too many, or too close to each other, to say anything. `isNamedOnly`: the film has sounds: 'named' already. */
export function reportTooMany({ aMinute, close, twice = [] }, isNamedOnly, say = console.log) {
  reportTwice(twice, say);
  if (aMinute) {
    const mend = isNamedOnly
      ? 'take sound: from what explains nothing'
      : "film(title, { sounds: 'named' }, ...) leaves only what has { sound: ... } in its cue, and what fails, state: 'no'";
    say(`  ${Math.round(aMinute)} sounds a minute, five are enough: ${mend}`);
  }
  if (!close.length) return;
  const shown = close.slice(0, PAIRS).map(([a, b]) => `${a.toFixed(1)} and ${b.toFixed(1)}`);
  const more = close.length > PAIRS ? `, and ${close.length - PAIRS} more` : '';
  say(
    `  ${close.length} within a second of one from another word: ${shown.join(', ')}${more} s: leave one of each two out`,
  );
}

/** The command that shows how the largest movement goes. */
export function reportStrip({ largest }, file, say = console.log) {
  if (!largest) return;
  const { what, d, from, to } = largest;
  const stretch = `--from ${from.toFixed(1)} --to ${to.toFixed(1)}`;
  say(`the largest movement, ${what} in ${d.toFixed(1)} s: ${COMMAND} look ${file} ${stretch}`);
}

/**
 * The last line of `check`, so that nothing that cuts the output can hide it.
 * `says`: the remarks on what a picture says, which nobody should pass over.
 * `isEstimated`: some line has no spoken times yet, and `make` judges the film again with them.
 */
export function reportLeft(
  problems,
  file,
  { say = console.log, isEstimated = false, says = [] } = {},
) {
  const n = problems.length;
  if (says.length) {
    say(`first look at ${linesOf(says)}: what is remarked there changes what the picture says`);
  }
  if (!n) {
    const until = isEstimated
      ? ' with estimated times. Check again when the voice is there; make waits for it and judges again with its times'
      : '';
    say(`no problems left${until}: ${COMMAND} make ${file}`);
    return;
  }
  const lines = [...new Set(problems.map((p) => Math.floor(p.line)))]
    .filter(Boolean)
    .sort((a, b) => a - b);
  say(
    `${n} ${plural(n, 'problem')} left, on ${plural(n, 'line')} ${lines.map((line) => lineText(line)).join(', ') || '?'}`,
  );
}

const STILL_SHARE = 0.75; // of the longest that is allowed: a stretch from there on is told of
const SAID_WIDTH = 56;
const DOES_WIDTH = 90;

/** What the picture does in a sentence. */
function doesIn({ told, running, who }) {
  if (told) return told;
  if (running) return '(goes on)';
  return who === 'learner' ? '' : '-';
}

function stillNote({ speech, n, over, limit }) {
  const since = n.length > 1 ? `, since ${n[0]}` : '';
  return `[still for ${speech.toFixed(1)} s of speech${since}${over ? `, ${limit} is the most` : ''}]`;
}

/** A sentence, and beside it lines about the picture. */
function reportBeside({ n, start, who, text }, picture, say) {
  const said = wrap(`${who === 'learner' ? '? ' : ''}${text}`, SAID_WIDTH);
  const does = picture.filter(Boolean).flatMap((what) => wrap(what, DOES_WIDTH));
  const head = `${String(n).padStart(3)} ${start.toFixed(1).padStart(5)}`;
  for (let i = 0; i < Math.max(said.length, does.length); i++) {
    const left = (said[i] ?? '').padEnd(SAID_WIDTH + 2);
    say(`${i ? ' '.repeat(head.length) : head}  ${left}${does[i] ?? ''}`.trimEnd());
  }
}

function reportSentence(row, still, say) {
  const { n, points } = row;
  const notes = still.filter((s) => s.n.at(-1) === n).map(stillNote);
  reportBeside(row, [doesIn(row), points.length ? `> ${points.join('; ')}` : '', ...notes], say);
}

/** One row per sentence: when, what is said, what changes for good, what moves, what is only pointed at, and where the picture stands still too long. */
export function reportStory({ story, still, share }, say = console.log) {
  if (!story.length) return;
  say('storyboard: what each sentence changes; > is only pointed at; - nothing');
  const long = still.filter((s) => s.speech > s.limit * STILL_SHARE);
  for (const row of story) reportSentence(row, long, say);
  say(`the picture stands still for ${Math.round(share * 100)} % of the film`);
}

const STANDS =
  'what still stands from before, on what a sentence names; (3): since sentence 3. Does it agree with the words?';

/** A thing with what is so with it, each with the sentence since which it is so. */
function standingThing({ name, since, count, facts, more }, n) {
  const from = (sentence) => (sentence && sentence < n ? ` (${sentence})` : '');
  const told = facts.map((fact) => `${fact.text}${from(fact.since)}`);
  if (more) told.push(`${more} more`);
  const called = `${count > 1 ? `${count} × ` : ''}${name}${from(since)}`;
  return told.length ? `${called}: ${told.join(', ')}` : called;
}

/** The sentences that name something which an earlier one changed: only there can the picture contradict the words without a change that the storyboard tells. */
export function reportStands({ stands = [] }, say = console.log) {
  if (!stands.length) return;
  say(STANDS);
  for (const row of stands) {
    const things = row.things.map((thing) => standingThing(thing, row.n));
    reportBeside({ ...row, start: row.t }, [things.join('; ')], say);
  }
}

const column = (text, width) => cut(text, width).padEnd(width);

/** `wide`: of the lines, which are longer when they stand in a file beside the film. */
const paceRow = ({ t, line, start, moves, leads, stands, more }, wide) =>
  `${t.padStart(6)} ${line.padStart(wide)}  ${column(start, 16)} ${column(moves, 46)} ${column(leads, 44)} ${stands.padStart(6)}  ${more}`.trimEnd();

const PACE_HEAD = {
  t: 's',
  line: 'line',
  start: 'at',
  moves: 'goes',
  leads: 'leads to',
  stands: 'stands',
  more: '',
};

const OTHER_PACES =
  'to judge before there is a voice: make would refuse this too if it speaks a fifth faster or slower than the estimate';

/** What refuses the film only with a voice of another pace. */
export function reportOtherPaces(found, say = console.log) {
  if (!found.length) return;
  for (const text of wrap(`${OTHER_PACES} (${found.length}):`, WIDTH)) say(text);
  for (const { line, t, pace, what, fix } of found) {
    const at = t === null || t === undefined ? '' : `, ${t.toFixed(1)} s`;
    const [first, ...rest] = wrap(`${pace}: ${what}: ${fix}`, WIDTH - 7);
    say(`  line ${lineText(line, { way: true })}${at}, ${first}`);
    for (const text of rest) say(`       ${text}`);
  }
}

/** One row per step: what starts it, what goes where and how fast, what that leads to, how long the result stands before the next step. */
export function reportPace({ pace }, say = console.log) {
  const lineOfStep = ({ line }) => (line ? lineText(line, { short: true }) : '');
  const wide = Math.max(4, ...pace.map((step) => lineOfStep(step).length));
  if (pace.length) {
    say('pace: a row for each step; stands: the seconds until the next one (! is told of above)');
    say(paceRow(PACE_HEAD, wide));
  }
  for (const step of pace) {
    const more = [
      step.atOnce > 1 && `${step.atOnce} ways at once`,
      step.names.length > 1 && `new names: ${step.names.join(', ')}`,
    ];
    say(
      paceRow(
        {
          t: step.t.toFixed(1),
          line: lineOfStep(step),
          start: step.start,
          moves: step.moves || '-',
          leads: step.leads,
          stands: `${step.short ? '! ' : ''}${step.stands?.toFixed(1) ?? ''}`,
          more: more.filter(Boolean).join('; '),
        },
        wide,
      ),
    );
  }
}
