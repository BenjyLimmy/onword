// What an author is told about words the voice does not know or cannot say.
import { test } from 'node:test';
import { verdict } from '../../src/check/index.js';
import { plain, unsaid, unsure } from '../../src/voice/index.js';
import { soundsLikeStatement } from '../../src/voice/report.js';
import { spellingsOf } from '../../src/voice/spellings.js';
import { ok, same } from '../support/assert.js';

const lines = [
  { who: 'narrator', line: 4, text: 'Priya looks at 4e2.' },
  { who: 'narrator', line: 9, text: 'The TTL ends.' },
];
const RIGHT = { faults: [] };

test('voice: words it does not know are named before anything is spoken, with the line that changes them', () => {
  const guessed = [
    { word: 'Priya', say: 'Priya', why: 'guessed' },
    { word: '4e2', say: 'four E two', why: 'letters and digits' },
    { word: 'TTL', say: 'T T L', why: 'letters' },
  ];
  const text = unsure({ lines: [null, null], guessed }, lines).join('\n');
  ok(text.includes("{ terms: { Priya: 'Priya', '4e2': 'four E two', TTL: 'T T L' } }"), text);
  same(unsure({ lines: [RIGHT, RIGHT], guessed }, lines), [], 'of lines that are right:');
});

test('voice: a letter with a figure that the voice loses at the beginning of a sentence gets words before it', () => {
  const lost = (text, name = 'S3') => {
    const faults = [[name, `heard [θ ɹ iː] and 'three'`, 8]];
    const voice = { lines: [{ faults, takes: 8 }] };
    return unsaid(voice, [{ who: 'learner', line: 4, text }])[0];
  };
  const { what, fix } = lost('S3 reports every file.');
  same(what, 'the voice cannot say "S3": it is heard as "three", in 8 of 8 takes');
  ok(/^do not begin the sentence with it.*Put words before it: "The event from S3/.test(fix), fix);
  same(lost('It is there. S3 reports it.').fix, fix);
  ok(/write how it sounds/.test(lost('It is in S3.').fix));
  ok(/write how it sounds/.test(lost('TLS ends there.', 'TLS').fix));
});

test('voice: a word that cannot be said is a problem with its line, what was heard and a repair', () => {
  const voice = {
    lines: [{ takes: 8, faults: [['Priya', "heard [p l iː] and 'plea'", 7]] }, RIGHT],
  };
  const [problem] = unsaid(voice, lines);
  same(problem.line, 4);
  same(problem.what, 'the voice cannot say "Priya": it is heard as "plea", in 7 of 8 takes');
  ok(/in small letters/.test(problem.fix), problem.fix);
  ok(problem.fix.includes("terms: { Priya: '...' }"), problem.fix);
});

test('voice: of a sentence of short words that is too fast in every take it is told what makes it slower', () => {
  const fixOf = (why) =>
    unsaid({ lines: [{ takes: 8, faults: [[null, why, 8]] }] }, lines.slice(0, 1))[0].fix;
  ok(/words are all short/.test(fixOf('pace 5.2 words a second, usually 3.0')));
  same(fixOf('pace 1.4 words a second, usually 3.0'), 'word the sentence differently');
});

test('voice: a spelling that was tried is not proposed again', () => {
  const voice = { lines: [{ takes: 8, faults: [['Priya', "heard 'plea'", 7]] }, RIGHT] };
  const [problem] = unsaid(voice, lines, { priya: 'pree ya' });
  ok(problem.fix.startsWith('"pree ya" does not help; write another spelling'), problem.fix);
});

const narrated = (texts) => texts.map((text, i) => ({ who: 'narrator', line: 10 + i, text }));
const refusedAt = (word, more = {}) => ({
  takes: 8,
  faults: [[word, `heard 'pose gress'`, 8]],
  ...more,
});

test('voice: spellings to try are written out, one syllable after the other', () => {
  same(spellingsOf('debug'), ['de bug', 'dee bug']);
  same(spellingsOf('Postgres'), ['post gress']);
  same(spellingsOf('idempotent'), ['i dem po tent', 'eye dem po tent']);
  same(spellingsOf('read'), ['red', 'reed'], 'a word said in two ways:');
  same(spellingsOf('TLS', ['T L S']), [], 'letters that were refused:');
  same(spellingsOf('main.conf'), ['main dot conf']);
  same(spellingsOf('task'), [], 'one syllable:');
  const [{ fix }] = unsaid({ lines: [refusedAt('debug')] }, narrated(['Now debug it.']));
  ok(
    fix.includes("such as 'de bug' or 'dee bug': film(title, { terms: { debug: 'de bug' } }"),
    fix,
  );
});

test('voice: the spellings that the voice tried by itself are not proposed again', () => {
  const spelled = { PostgreSQL: ['Postgres', 'post gress'] };
  const voice = { lines: [refusedAt('PostgreSQL', { spelled })] };
  const [{ fix }] = unsaid(voice, narrated(['Into PostgreSQL itself.']));
  ok(fix.startsWith('"Postgres" and "post gress" do not help; write another spelling'), fix);
});

test('voice: every line on which a word is refused is told, and every other word that is', () => {
  const lines = narrated(['PostgreSQL waits.', 'It is fine.', 'PostgreSQL ends.', 'It has Zorp.']);
  const spoken = [refusedAt('PostgreSQL'), RIGHT, refusedAt('PostgreSQL'), refusedAt('Zorp')];
  const { problems } = verdict({ problems: unsaid({ lines: spoken }, lines) });
  same(problems.length, 2, JSON.stringify(problems));
  ok(/"PostgreSQL".*; the same on line 12$/.test(problems[0].what), problems[0].what);
  ok(/"Zorp"/.test(problems[1].what), problems[1].what);
});

test('voice: a word that is said right elsewhere is mended with the word beside it', () => {
  const lines = narrated(['They can read it.', 'It has not been read, so it stays.']);
  const voice = { lines: [RIGHT, refusedAt('read,')] };
  const [{ fix }] = unsaid(voice, lines);
  ok(fix.includes("terms: { 'been read': 'been red' }"), fix);
});

test('voice: for a short form, and for the words it stands for, the other form is the mend, not a spelling', () => {
  const heard = (text, word) => {
    const voice = { lines: [{ takes: 8, faults: [[word, "heard 'yore'", 7]] }] };
    return unsaid(voice, [{ who: 'narrator', line: 4, text }])[0].fix;
  };
  ok(heard("Now you're done.", "you're").startsWith('write the long form of "you\'re"'));
  ok(heard('Now you are done.', 'are').startsWith('write "you are" in its short form'));
  ok(heard('It does not end.', 'not').startsWith('write "does not" in its short form'));
  ok(heard('The pods are done.', 'are').startsWith('write how it sounds'));
});

test('voice: a line that is refused before anything is spoken is a problem of that line', () => {
  const refused = [{ index: 1, what: 'this line has 500 characters', fix: 'make two lines of it' }];
  const [problem, ...others] = unsaid({ lines: [null, null], refused }, lines);
  same(
    [problem.line, problem.what, problem.fix, others],
    [9, 'this line has 500 characters', 'make two lines of it', []],
  );
});

test('voice: a fault of the sentence is mended by other words, not by a spelling', () => {
  const voice = { lines: [RIGHT, { takes: 8, faults: [['ends.', 'the end is cut off', 8]] }] };
  const [problem] = unsaid(voice, lines);
  same([problem.line, problem.fix], [9, 'word the sentence differently']);
});

test('voice: a word that is said in two ways is told with both lines', () => {
  const ways = [{ word: 'TTL', lines: [0, 1], heard: ['tea tea ell', 'title'] }];
  const [problem] = unsaid({ lines: [RIGHT, RIGHT], ways }, lines);
  same(problem.line, 4);
  same(problem.what, 'the voice says "TTL" in two ways: "tea tea ell" here, "title" on line 9');
});

test('voice: a question that sounds like a statement in every take is told in one line, with what helps', () => {
  const told = (question, flat = [question]) =>
    soundsLikeStatement({
      script: [{ who: 'learner', line: 7, text: question }],
      lines: [{ takes: 9, faults: [], flat }],
    });
  same(told('So web does everything right?'), [
    'line 7: "So web does everything right?" sounds like a statement: its end does not rise in any of 9 takes. The best one is used. To mend it, word it as a question, "Is it ...?" or "Does it ...?", and do not end it on "right", which is heard as "..., right?"',
  ]);
  const [asked] = told('So is node 2 dead?');
  ok(asked.endsWith('To mend it, use other words'), asked);
  same(told('So both have to go?', []), []);
});

test('voice: when the film was read again, what is told goes by its lines of now', () => {
  const [now] = plain({
    lines: [{ who: 'narrator', line: 7, text: 'Zorp ends.', start: 1 }],
  }).lines;
  const voice = { script: [now], lines: [{ takes: 8, faults: [['Zorp', "heard 'saw'", 8]] }] };
  same(
    unsaid(voice, []).map((problem) => problem.line),
    [7],
  );
});
