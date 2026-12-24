// What film() takes, and what is said of anything else.
import { test } from 'node:test';
import { box, film, say, show } from 'onword';
import { ok, same } from '../support/assert.js';
import { evenWords } from '../support/build.js';

const body = () => {
  show(box('web'));
  say`one two three four five.`;
};
const said = (options, content = body) =>
  film('a film', options, content)
    .build(evenWords)
    .problems.map((p) => p.what);

test('film: an option that it does not know is told, and the names that it knows are not', () => {
  same(said({ colours: {} }), []);
  const [what] = said({ colors: {} });
  ok(/^film\(\) has no option "colors"/.test(what), what);
});

test('film: options without a function are told, and do not end in an error of the language', () => {
  const [what] = said({}, null);
  ok(/film\(\) has no function/.test(what), what);
});
