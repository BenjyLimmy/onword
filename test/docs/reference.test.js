// docs/reference.md: what it tells an author to write exists.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as onword from 'onword';
import { Node } from '../../src/part/index.js';
import { TAKEN_NAMES } from '../../src/parts/custom/custom.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { exampleNames, loadExample } from '../support/examples.js';

const reference = readFileSync(new URL('../../docs/reference.md', import.meta.url), 'utf8');
const snippets = [...reference.matchAll(/```js\n([\s\S]*?)```|`` (.+?) ``|`([^`]+)`/g)].map(
  ([, block, long, short]) => block ?? long ?? short,
);

/** Films in which there is every kind of piece. */
const FILMS = ['circle', ...exampleNames('parts').map((name) => `parts/${name}`)];

/** What a drawing of the film's own has: its verbs, the pen, and what goes with its state. */
function namesOfDrawings() {
  const names = new Set();
  const film = build(() => {
    onword.show(
      onword.custom({
        w: 9,
        h: 9,
        draw(pen, s) {
          for (const name in pen) names.add(name);
          for (const name in s) names.add(name);
          pen.circle(4, 4, 4, { fill: 'red' });
        },
      }),
    );
    onword.say`One.`;
  });
  film.frame(0);
  for (const { def } of film.nodes) for (const verb in def.verbs) names.add(verb);
  return names;
}

/** The verbs of all parts, of their pieces, of a value, of a drawing and of a list of JavaScript. */
async function allVerbs() {
  const films = await Promise.all(FILMS.map(loadExample));
  const pieces = films.flatMap((film) => film.build().nodes);
  const parts = Object.values(onword);
  const verbs = [...parts, ...pieces].flatMap(({ def }) => Object.keys(def?.verbs ?? {}));
  let ofValue;
  build(() => {
    ofValue = Object.getPrototypeOf(onword.value(0));
  });
  const others = [Node.prototype, ofValue, Array.prototype].flatMap(Object.getOwnPropertyNames);
  return new Set([...verbs, ...others, ...namesOfDrawings()]);
}

test('reference: every verb that it names exists', async () => {
  const known = await allVerbs();
  const named = snippets.flatMap((code) => [
    ...code.matchAll(/(?<![\w.])[\w)`'\]]*\.([a-z]\w*)\(/g),
  ]);
  const unknown = named.map(([, verb]) => verb).filter((verb) => !known.has(verb));
  same([...new Set(unknown)], []);
});

test('reference: every name that it imports can be imported', () => {
  const imported = [...reference.matchAll(/import \{([^}]+)\} from 'onword'/g)].flatMap(
    ([, list]) => list.split(',').map((name) => name.trim()),
  );
  same(
    imported.filter((name) => name && !(name in onword)),
    [],
  );
});

test('reference: the names that a state of a drawing may not have are those of the code', () => {
  const [, names] = /^state: names that are taken: (.*)$/m.exec(reference);
  same(names, TAKEN_NAMES.join(' '));
});
