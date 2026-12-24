// Every example ends `onword check` with "no problems left": what that refuses, the pace too, is refused here, but for the exact width of letters.
import { test } from 'node:test';
import { moments } from '../../src/check/moments.js';
import { ok, same } from '../support/assert.js';
import { problemsOf, refusalsOf } from '../support/build.js';
import { filmNames, loadExample, RULES } from '../support/examples.js';

for (const name of filmNames())
  test(`examples: check finds nothing in ${name}, and all that is there has a place`, async () => {
    const film = (await loadExample(name)).build();
    // the film of the rules hurries on purpose
    same(name === RULES ? problemsOf(film) : refusalsOf(film), []);
    const things = film.nodes.filter((node) => !node.nodes && node.homes.length);
    for (const { t } of moments(film))
      for (const thing of things) {
        const hasPlace = film.at(t, () => film.presence(thing) < 0.5 || film.place(thing).k > 0);
        ok(hasPlace, `${thing.title} is there at ${t.toFixed(1)} s and stands nowhere`);
      }
  });
