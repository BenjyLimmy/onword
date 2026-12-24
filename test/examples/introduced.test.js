// Authors copy the examples, so each of them brings a thing with the sentence that needs it.
import { test } from 'node:test';
import { exampleNames, loadExample } from '../support/examples.js';
import { expectNothingTooEarly } from '../support/problems.js';

for (const name of exampleNames())
  test(`examples: in ${name} nothing comes too early or with too much`, async () =>
    expectNothingTooEarly((await loadExample(name)).build()));
