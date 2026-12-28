// What is wrong with a film as an author reads it: one item for one cause, the worst first, each with a repair that can be pasted.
import { lineText } from '../problems.js';

/** What each problem is about, and how much it hurts who watches. */
const KINDS = [
  {
    kind: 'large',
    harm: 95,
    says: /^(with .*, )?this picture is (taller|wider) than the frame|^this picture (is drawn at|uses)/,
  },
  {
    kind: 'absent',
    harm: 88,
    says: /not in the picture|already in the picture|in this picture twice/,
  },
  {
    kind: 'time',
    harm: 86,
    says: /^the change at .* (begins|comes just)|^what is sent at|is spoken of at .* and comes at|lands: true cannot/,
  },
  {
    kind: 'voice',
    harm: 84,
    says: /^a sentence of \d+ words|the voice cannot say|too long to be listened to/,
  },
  { kind: 'edge', harm: 80, says: /past the edge/ },
  { kind: 'run', harm: 72, says: /^\.run\(/ },
  { kind: 'over', harm: 70, says: /overlap by|lie on each other|lies over/ },
  {
    kind: 'small',
    harm: 65,
    says: /wider than the shape|past the shape|px high at|asks for size|cannot be told apart|px long:/,
  },
  {
    kind: 'cross',
    harm: 60,
    says: /passes over|is crossed by|pass over each other|runs through|goes round|goes past it|crosses |is partly under/,
  },
  { kind: 'still', harm: 55, says: /^the picture stands still/ },
  { kind: 'unseen', harm: 50, says: /nowhere in the picture/ },
  { kind: 'twin', harm: 48, says: /another of the same name/ },
  { kind: 'beside', harm: 45, says: /^sentence \d+ speaks of/ },
  { kind: 'unused', harm: 20, says: /made and never shown/ },
];
/** Something the film file asks for that cannot be. */
const WRONG = { kind: 'wrong', harm: 90 };
const STOPPED_HARM = 100;
const PACE = { fast: { kind: 'fast', harm: 87 }, silence: { kind: 'time', harm: 85 } };
/** What a picture that is too large pushes over the edge and onto each other. */
const PUSHED = ['large', 'edge', 'over', 'small', 'cross'];

/** What the problem is about: the words before what is wrong with it. */
const subjectOf = ({ what }) =>
  what.match(
    /^(.*?) (?:is made|are made|is spoken|reaches|is not in|is already|is crossed|passes over|leaves? at|is partly|overlap|asks for|lies over|are \d|is \d|, \d+ words)/,
  )?.[1];

/** What goes too far, or too fast. */
const goerOf = ({ what }) => what.match(/("[^"]+"|\w+) goes [\d,]+ px (?!past)/)?.[1];

/** A problem with its kind, its second and the picture it is in. */
function sorted(problem, pictures) {
  const { what, line } = problem;
  const { kind, harm } = KINDS.find(({ says }) => says.test(what)) ?? WRONG;
  const second = what.match(/(?:comes )?at (\d+\.\d) s/)?.[1];
  const t = second === undefined ? null : Number(second);
  const pictureAt = () => {
    if (t !== null) return pictures.findLastIndex((p) => p.t <= t + 0.05);
    return kind === 'large' ? pictures.findIndex((p) => p.line === line) : -1;
  };
  return { ...problem, kind, harm, t, picture: pictureAt() };
}

const paceProblem = ({ kind, line, t, text, fix, split, goer }) => ({
  line,
  t,
  goer,
  what: text,
  fix,
  split,
  isPace: true,
  ...(PACE[kind] ?? PACE.silence),
});

/** The cause of a problem: those with the same one are told as one. @param large the pictures that are too large */
function causeOf(problem, large) {
  const { kind, picture, line, what, fix } = problem;
  if (PUSHED.includes(kind) && large.has(picture)) return `large ${picture}`;
  switch (kind) {
    case 'edge':
      return `edge ${picture}`;
    case 'cross':
    case 'over':
      return `cross ${picture} ${line}`;
    case 'small':
      return `small ${subjectOf(problem) ?? what.match(/ in (.*?) (?:is|at)/)?.[1] ?? line}`;
    case 'time':
      return `time ${line}`;
    case 'unused':
    case 'unseen':
      return kind;
    case 'wrong':
      return `wrong ${fix}${what}`;
    default:
      return `${kind} ${fix}`;
  }
}

/** The same way at several lines is one cause, unless a line has a problem of its own. */
function paceCause(problem, problems) {
  const goer = problem.goer ?? goerOf(problem);
  if (problem.kind === 'fast') return `fast ${goer}`;
  if (goer && !problems.some((p) => p.line === problem.line)) return `far ${goer}`;
  return `time ${problem.line}`;
}

/** The other things with the same problem. */
function sameWith(first, more) {
  const subjects = more.filter((p) => p.kind === first.kind).map(subjectOf);
  const names = [...new Set(subjects.filter(Boolean))].filter(
    (name) => !first.what.startsWith(name),
  );
  if (!names.length) return '';
  const rest = names.length > 5 ? ` and ${names.length - 5} more` : '';
  return `; so ${names.length > 1 ? 'are' : 'is'} ${names.slice(0, 5).join(', ')}${rest}`;
}

/** The other lines on which the pace is wrong in the same way, or the voice gets the same word wrong. */
function sameOnLines(first, more) {
  const lines = more
    .filter((p) => (p.isPace || p.kind === 'voice') && p.line !== first.line)
    .map((p) => p.line);
  if (!lines.length) return '';
  const list = [...new Set(lines)].sort((a, b) => a - b);
  return `; the same on line${list.length > 1 ? 's' : ''} ${list.map((line) => lineText(line)).join(', ')}`;
}

/** Problems of one cause as one: the worst, with what the others add to it. */
function asOne(problems) {
  const [first, ...more] = problems.sort((a, b) => b.harm - a.harm);
  const same = sameWith(first, more);
  const facts = first.kind === 'time' && more.find((p) => p.split && p.what !== first.what);
  const others = first.kind === 'large' ? more : more.filter((p) => p.kind !== first.kind);
  return {
    line: first.line,
    t: first.t ?? problems.find((p) => p.t !== null && p.t !== undefined)?.t ?? null,
    what: `${first.what}${same}${facts ? `; ${facts.what}` : ''}${same ? '' : sameOnLines(first, more)}`,
    fix: first.fix,
    split: problems.find((p) => p.split)?.split,
    harm: first.harm,
    count: problems.length,
    other: facts ? 0 : others.length,
  };
}

/** The problems of the film file, sorted; where the film stopped, the last one is the reason. */
function fileProblems({ problems, pictures = [], broken }) {
  const all = problems.map((problem) => sorted(problem, pictures));
  const last = all.at(-1);
  if (broken && last) {
    last.harm = STOPPED_HARM;
    last.what += ': the film file stopped here, and the rest is checked when this is mended';
  }
  addResults(all);
  return all;
}

/** What is not in the picture because it, or what it stands in, is never shown: a result, told with its cause. */
function addResults(problems) {
  for (const problem of problems.filter(({ kind }) => kind === 'absent')) {
    const name = problem.what.match(/(\w+ "[^"]+") is not in (?:the|this) picture/)?.[1];
    const cause = name && problems.find((p) => p.kind === 'unused' && p.what.includes(name));
    if (!cause) continue;
    problem.cause = 'unused';
    cause.harm = problem.harm + 1;
  }
}

/**
 * @param {{ problems: { line, what, fix, key }[], findings?: object[], pictures?: { t, line }[], broken?: boolean }} found  what `examine` gives
 * @returns {{ problems: { line, t, what, fix, split, harm, count, other }[], remarks: object[] }}  problems: each refuses the film; remarks: what is said on the pace beside them
 */
export function verdict(found) {
  const { problems, findings = [] } = found;
  const own = fileProblems(found);
  const pace = findings.filter((f) => f.refuses).map(paceProblem);
  const large = new Set(
    own.filter((p) => p.kind === 'large' && p.picture >= 0).map((p) => p.picture),
  );

  const groups = new Map();
  const put = (cause, problem) => groups.set(cause, [...(groups.get(cause) ?? []), problem]);
  for (const problem of own) put(problem.cause ?? causeOf(problem, large), problem);
  for (const problem of pace) put(paceCause(problem, problems), problem);

  const told = [...own, ...pace].filter(({ kind }) => kind === 'time' || kind === 'fast');
  const lines = new Set(told.map((p) => p.line));
  return {
    problems: [...groups.values()]
      .map(asOne)
      .sort((a, b) => b.harm - a.harm || (a.t ?? 0) - (b.t ?? 0) || a.line - b.line),
    remarks: findings.filter((f) => !f.refuses && !lines.has(f.line)),
  };
}
