// What the picture could do at a word, and with which verbs.
import { bare } from '../problems.js';
import { drawingMove, otherMove } from './drawing-repairs.js';
import { bareWord, isLittle, spokenPart, wordsOf } from './spoken-names.js';

/** What a word asks the picture to do, and with which verbs: the first that fits is proposed. */
const MOVES = [
  [
    /^(drop(s|ped)?|los(es|t|ing)|fail\w*|refus\w*|reject\w*|block\w*|den(y|ies|ied)|crash\w*|breaks?|broken?)$/,
    'what fails is cut or crossed',
    "link.cut(), then what is sent is lost; .set({ state: 'no' })",
  ],
  [
    /^(forgets?|forgot|delet\w*|kill\w*|dies|died|dead|gone|empt\w*|discard\w*|remov\w*|erase\w*|stops?|stopped|throws?|thrown)$/,
    'what is gone goes',
    '.out(), .empty(), remove(x)',
  ],
  [
    /^(asks?|asked|asking|tells?|told|sends?|sent|answer\w*|repl(y|ies|ied)|requests?|push\w*|pull\w*|fetch\w*|deliver\w*|arrives?|returns?|passes|cross(es)?|travels?|calls)$/,
    'it travels',
    'link(a, b).send(x), .reply(x)',
  ],
  [
    /^(grows?|grew|rises?|climbs?|doubl\w*|increas\w*|adds?|added|fills?|longer|bigger|larger|spreads?)$/,
    'it grows',
    '.to(n), .push(x), .fill(k), .add(x)',
  ],
  [
    /^(falls?|fell|shrinks?|hal(f|ves?|ved|ving)|cuts?|splits?|slices?|divid\w*|less|fewer|shorter|smaller)$/,
    'it comes apart or shrinks',
    '.split(i), .keep([a, b]), .to(n)',
  ],
  [
    /^(waits?|waited|waiting|seconds|minutes?|hours?|later|until|slow\w*)$/,
    'time is seen',
    'a value() that runs, on a ruler, a clock or a number',
  ],
  [
    /^(keeps?|kept|holds?|held|remembers?|stor(es?|ed)|saves?|saved|owns?|carr(y|ies)|contains?|belongs?|records?)$/,
    'who has it holds it',
    'a.hold(x), list.push(x)',
  ],
  [
    /^(starts?|begins?|recover\w*|chang\w*|becomes?|turns?|replac\w*|runs?)$/,
    'its state changes',
    ".as('...'), .set({ sub, state }), .to(new)",
  ],
  [
    /^(same|differ\w*|other|instead|than|equal)$/,
    'the two are compared',
    'both side by side, or one colour on what is the same: .as()',
  ],
  [
    /^(reads?|looks?|looked|check(s|ed)?|compar\w*|search\w*|finds?|found|sees?|counts?|counted)$/,
    'what is looked at lights up in turn, what is found keeps its colour',
    ".walk(i, j), .at(x).as('...')",
  ],
  [
    /^(cop(y|ies|ied)|makes?|made|creates?|created|builds?|built)$/,
    'it comes out of what it is made of',
    'add(x, { from: a, copy: true })',
  ],
  [
    /^(sort\w*|puts?|moves?|moved|orders?|ordered|swaps?|first|last|next|before|after|behind)$/,
    'it goes to its place',
    '.sort(), .insert(i, x), .swap(i, j), show(row(...)) in the new order',
  ],
  [
    /^(writes?|wrote|written|types?|typed|prints?)$/,
    'it is written there',
    '.type(), .run(command, output), .to(new)',
  ],
  [
    /^(whole|complete|full|ready|done|finished|right|correct|works?|wrong|bad|good|safe|open|busy)$/,
    'it is so from now on',
    ".as('...'), .set({ state: 'ok' })",
  ],
  [
    /^(called|named?|means)$/,
    'its name comes at the word',
    '.set({ label }), add(text(...)), brace(x, ...)',
  ],
];
const ANY_MOVE = ['what the words say becomes so', '.to, .as, .out, .fill, add, send'];

/** The word in the middle that says something. */
function middleWord(words) {
  const full = words.filter(({ text }) => text.length > 3 && !isLittle(wordsOf(text)[0]));
  const from = full.length ? full : words;
  return from[Math.floor(from.length / 2)];
}

/** The first word that asks for a move, and what it asks for. */
function askedMove(words) {
  for (const [test, ...move] of MOVES) {
    const word = words.find((w) => test.test(bareWord(w).toLowerCase()));
    if (word) return { word, move };
  }
  return { word: middleWord(words), move: ANY_MOVE };
}

/** The verbs that something in this picture has: a drawing has its states, and only what stands there can send. */
function fitting(move, film, spoken, t) {
  const drawn = drawingMove(film, spoken, t);
  if (drawn) return [move[0], drawn];
  const other = move[1].startsWith('link(') && otherMove(film, t);
  return other ? ['something moves', other] : move;
}

/** Where in these words something could happen, to what, and with which verbs. */
export function repairIdea(film, words, t) {
  const { word, move } = askedMove(words);
  const spoken = spokenPart(film, words, t);
  const [what, verbs] = fitting(move, film, spoken, t);
  const part = spoken && bare(spoken, film, t);
  const at = word ? `at "${bareWord(word)}"` : 'here';
  return `${at}${part ? ` on ${part}` : ''} ${what}: ${verbs}`;
}
