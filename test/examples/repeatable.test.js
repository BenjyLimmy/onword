// The same second gives the same frame, whatever was asked before: frames are drawn by several processes, each with some of them.
import { test } from 'node:test';
import { hash } from '../../src/draw/index.js';
import { same } from '../support/assert.js';
import { problemsOf } from '../support/build.js';
import { filmNames, loadExample } from '../support/examples.js';

const FRAMES = 150;
/** Has no divisor in common with FRAMES, so that i * STRIDE meets every frame once, in a mixed order. */
const STRIDE = 67;

for (const name of filmNames())
  test(`examples: every frame of ${name} is the same in any order and in a second build`, async () => {
    const example = await loadExample(name);
    const film = example.build();
    const moments = Array.from({ length: FRAMES }, (_, i) => (i * film.duration) / FRAMES);
    const inOrder = moments.map((t) => hash(film.frame(t)));

    problemsOf(film); // looks at many moments itself
    const mixed = [];
    for (let i = 0; i < FRAMES; i++) {
      const frame = (i * STRIDE) % FRAMES;
      mixed[frame] = hash(film.frame(moments[frame]));
    }
    same(mixed, inOrder, 'in another order:');

    const again = example.build();
    same(
      moments.map((t) => hash(again.frame(t))),
      inOrder,
      'a second build:',
    );
    const list = film.frame(film.duration / 2);
    same(JSON.parse(JSON.stringify(list)), list, 'the list goes to another process as JSON:');
  });
