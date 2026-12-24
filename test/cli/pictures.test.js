// parts and patterns: the list of what there is, and the picture of one of them.
import { statSync } from 'node:fs';
import { test } from 'node:test';
import { ok, same } from '../support/assert.js';
import { onword } from '../support/command.js';
import { withTempFolder } from '../support/temp-folder.js';

/** An empty sheet has less than this. */
const LEAST_BYTES = 5000;

for (const words of [
  ['parts', 'box'],
  ['patterns', 'halving'],
])
  test(`${words[0]}: with a name it prints the code and draws a picture that shows something`, () =>
    withTempFolder(async (cache) => {
      const { code, out } = await onword(words, { cache });
      same(code, 0, out);
      const picture = /^picture: (.+\.png)$/m.exec(out)?.[1];
      ok(picture, `no picture is named: ${out}`);
      ok(statSync(picture).size > LEAST_BYTES, `${picture} is nearly empty`);
    }));

test('parts: without a name each has one line that says what it is, cut when it is long', () =>
  withTempFolder(async (cache) => {
    const { code, lines, out } = await onword(['parts'], { cache });
    same(code, 0, out);
    for (const name of ['box', 'link', 'value']) {
      const line = lines.find((text) => text.startsWith(`${name} `));
      ok(line?.length > 40, `${name} is not told: ${line}`);
    }
    ok(
      lines.every((line) => line.length < 180),
      'a line is too long',
    );
    same(lines.at(-1), 'onword parts <name>: its arguments, verbs, an example and its picture');
  }));

test('parts: a name that does not exist is told together with those that do', () =>
  withTempFolder(async (cache) => {
    const { code, out } = await onword(['parts', 'nothing'], { cache });
    same(code, 2, out);
    ok(/^there is no part "nothing"; there is .*\bbox\b/.test(out), out);
  }));
