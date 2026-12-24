// docs/reference.md: what it tells an author to write exists.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as onword from 'onword';
import { Node } from '../../src/part/index.js';
import { same } from '../support/assert.js';
import { build } from '../support/build.js';
import { exampleNames, loadExample } from '../support/examples.js';

const reference = readFileSync(new URL('../../docs/reference.md', import.meta.url), 'utf8');
const snippets = [...reference.matchAll(/```js\n([\s\S]*?)```|`` (.+?) ``|`([^`]+)`/g)].map(
  ([, block, long, short]) => block ?? long ?? short,
);

/** Films in which there is every kind of piece. */
const FILMS = ['circle', ...exampleNames('parts').map((name) => `parts/${name}`)];

/** The verbs of all parts, of their pieces, of a value and of a list of JavaScript. */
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
  return new Set([...verbs, ...others]);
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
