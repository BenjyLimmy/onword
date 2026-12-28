// What check remarks on and does not refuse a film for, by kind: first what the picture says that is not so, then what can hardly be seen, then the pace. A kind that comes often is one line, so that a rare remark is not looked for among forty.
import { short } from '../problems.js';

/** What the picture says is not what is meant, or what is meant is not to be seen. */
const SAYS = 'says';
const SEEN = 'seen';
const PACE = 'pace';

/** Of each kind: what it is about, and what many of them are called. The heaviest first. */
const KINDS = {
  unseen: [
    SAYS,
    'movements that are over before their picture comes, so that nobody sees them: write each after show(), or leave { d } out where it only has to be so from the start',
  ],
  stands: [
    SAYS,
    'results that the next step takes away before anybody has taken them in: a sentence for each step, or rest(1) between two',
  ],
  passed: [
    SAYS,
    'words that a drawing shows only on the way from one state to another: .jump() to the new one',
  ],
  flash: [
    SAYS,
    'texts that are there for a moment only: .jump() leaves out what lies between two states',
  ],
  soon: [
    SAYS,
    'pictures that go before anybody has taken in what came last, mostly the result: let it come earlier in its sentence; film(title, { rest: 1.4 }, ...) lets every picture stand so long by itself, and rest(3) one that needs longer',
  ],
  brief: [
    SAYS,
    'new texts that go before they can be read: let each come at an earlier word or stay longer, or write fewer words',
  ],
  pale: [SAYS, 'words that lie on others while one text gives way to another'],
  old: [SAYS, 'things that come back as they were when they left, and change only then'],
  empty: [SAYS, 'stretches with nothing on the stage'],
  denied: [SAYS, 'words behind "not" in the colour of what they mean'],
  clock: [SAYS, 'messages that seem to take the time that passes on a ruler'],
  number: [SAYS, 'numbers that begin to change when the words about them are over'],
  nothing: [SAYS, 'changes that nothing in the picture follows, and states that no drawing reads'],
  kept: [SAYS, 'drawings that start again and keep something from before'],
  busy: [SAYS, 'parts that are still at work, though nothing has to do with them any more'],
  unasked: [SAYS, 'questions at which nothing changes and nothing is ringed'],
  unsaid: [SAYS, 'words on the screen that the voice does not say'],
  unfound: [SAYS, 'findings that no card shows'],
  comesCut: [SEEN, 'pictures that come cut off'],
  edge: [SEEN, 'things that the edge cuts'],
  window: [SEEN, 'things that a window cuts'],
  sign: [SEEN, 'signs of think() on something'],
  struck: [SEEN, 'words with a line through them'],
  touch: [SEEN, 'words that touch each other'],
  shrunk: [SEEN, 'pictures that were made smaller'],
  filled: [SEEN, 'drawings that leave most of the screen empty'],
  low: [
    SEEN,
    'drawings that leave the lower part of the screen empty for long: draw them larger, or bring below them what the sentence speaks of',
  ],
  small: [SEEN, 'pictures with small words'],
  silent: [PACE, 'films that are silent for long'],
  series: [PACE, 'messages in a row, too fast to follow each of them'],
  steps: [PACE, 'sentences with several steps'],
  late: [PACE, 'changes that begin some time after their word'],
  crowd: [PACE, 'moments at which things go several ways at once'],
  near: [PACE, 'ways that are nearly too fast'],
  back: [
    PACE,
    'things that leave and are back soon: let each stay in its place, pale if need be; where it comes back on purpose, show(pic, { again: true })',
  ],
  rings: [PACE, 'stretches with nothing but rings'],
  pictures: [
    PACE,
    'new pictures less than 6 s after the one before: keep the first and change it in its place, or say more about it',
  ],
  end: [PACE, 'last sentences that bring something new'],
  share: [PACE, 'films in which much is on its way'],
  many: [PACE, 'pictures with many named things'],
  names: [PACE, 'sentences with several new names'],
  pauses: [PACE, 'pauses that add nothing'],
  lists: [PACE, 'lists of parts that stand there while nobody speaks'],
};
const ORDER = Object.keys(KINDS);
/** So many of one kind are told in full. */
const IN_FULL = { [SAYS]: 8, [SEEN]: 3, [PACE]: 3 };
/** The same of what has a `weight`; and of more than that so many, the worst. */
const WEIGHED = { inFull: 10, worst: 5 };

const inFull = ([{ weight }], about) => (weight === undefined ? IN_FULL[about] : WEIGHED.inFull);
const worstOf = (all) =>
  all[0].weight === undefined
    ? []
    : all.toSorted((a, b) => b.weight - a.weight).slice(0, WEIGHED.worst);
const ABOUT = [SAYS, SEEN, PACE];

/**
 * @param {{ kind, line, t, text, fix?, weight? }[]} list
 * @returns {{ kind, about: 'says' | 'seen' | 'pace', often: string, isOften: boolean, all: object[], worst: object[] }[]} the kinds, those first that say something else than is meant, and of the others the rare ones first; `often`: what many of them are called; `worst`: of those that have a `weight` the heaviest, the heaviest first
 */
export function remarksByKind(list) {
  const groups = [...Map.groupBy(list, ({ kind }) => kind)].map(([kind, all]) => {
    const [about, often] = KINDS[kind] ?? [PACE, short(all[0].text)];
    return {
      kind,
      about,
      often,
      isOften: all.length > inFull(all, about),
      all,
      worst: worstOf(all),
    };
  });
  const isLast = ({ about, isOften }) => about !== SAYS && isOften;
  const rank = ({ about }) => ABOUT.indexOf(about);
  return groups.sort(
    (a, b) =>
      isLast(a) - isLast(b) || rank(a) - rank(b) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind),
  );
}
