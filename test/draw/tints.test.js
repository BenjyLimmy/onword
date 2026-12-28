// The words that a film gave a colour, in the texts of a drawing.
import { test } from 'node:test';
import { box, custom, say, show, text } from 'onword';
import { deniedColours } from '../../src/check/denied.js';
import { inspect, tintFinder } from '../../src/draw/index.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { expectText } from '../support/problems.js';

const coloursOf = (colours, words) =>
  tintFinder(new Map(Object.entries(colours)))(words).map(
    ({ from, to, hue }) => `${words.slice(from, to)} ${hue}`,
  );

test('tints: words together win over one of them, and a word behind "not" or "no" has no colour', () => {
  const colours = { sent: 'green', job: 'blue' };
  same(coloursOf(colours, 'the job is sent'), ['job blue', 'sent green']);
  same(coloursOf(colours, 'not sent, no job; Not  sent'), []);
  same(coloursOf(colours, 'sent, not read'), ['sent green']);
  same(coloursOf(colours, 'knot sent'), ['sent green']);
  same(coloursOf(colours, 'unsent resent'), []);
  same(coloursOf({ ...colours, 'not sent': 'red' }, 'not sent, sent'), [
    'not sent red',
    'sent green',
  ]);
});

const colours = { done: ['green', 'sent'] };
const inksOf = (thing) => {
  const film = build(
    () => {
      show(thing());
      say`One two three four.`;
    },
    { colours },
  );
  const inks = inspect(film.frame(1)).map(
    ({ text: words, fill }) => words && `${words.trim()} ${fill}`,
  );
  return { film, inks: inks.filter(Boolean) };
};

test('tints: so it is in the words of a part and of a drawing', () => {
  same(inksOf(() => box('sent')).inks, ['sent green.ink']);
  same(inksOf(() => box('not sent')).inks, ['not sent ink']);
  const draw = (pen) => pen.text('not sent', 100, 50, { size: 60 });
  same(inksOf(() => custom({ w: 400, h: 100, draw })).inks, ['not sent ink']);
});

test('tints: a denied word that has its colour all the same gets a note', () => {
  const runs = [
    ['not ', 'ink'],
    ['sent', 'green.ink'],
  ];
  const draw = (pen) => pen.text(runs, 100, 50, { size: 60 });
  const [note, ...more] = deniedColours(inksOf(() => custom({ w: 400, h: 100, draw })).film);
  expectText(
    note.text,
    /^"not sent" has "sent" in the colour of that word: .*open: \['red', 'not sent'\]/,
  );
  same(more, []);
  same(deniedColours(inksOf(() => box('not sent')).film), []);
  same(deniedColours(inksOf(() => text('it is sent')).film), []);
});
