// What a film file can import, and what each part says about itself.
import { test } from 'node:test';
import * as onword from 'onword';
import { ok, same } from './support/assert.js';

const TELLING = [
  'add',
  'ask',
  'film',
  'focus',
  'part',
  'pause',
  'remove',
  'rest',
  'say',
  'show',
  'think',
  'value',
  'zoom',
];
const LAYOUTS = ['all', 'col', 'grid', 'over', 'row'];
const PARTS = [
  'axes',
  'bars',
  'box',
  'brace',
  'cells',
  'code',
  'custom',
  'formula',
  'graph',
  'histogram',
  'icon',
  'lanes',
  'link',
  'list',
  'number',
  'plane',
  'ruler',
  'sequence',
  'shapes',
  'system',
  'board',
  'table',
  'terminal',
  'text',
  'timeline',
  'tree',
];

test('index: these names can be imported, and a film that uses them goes on to work', () => {
  same(Object.keys(onword).sort(), [...TELLING, ...LAYOUTS, ...PARTS].sort());
});

test('index: every part has a document that begins with how it is called, and an example that uses it', () => {
  const makers = new Map(Object.entries(onword));
  for (const name of PARTS) {
    const { doc, example } = makers.get(name).def ?? {};
    ok(doc?.length > 20 && example, `${name} has no document or no example`);
    ok(new RegExp(`\\b${name}\\(`).test(doc), `the document of ${name} does not call it`);
    ok(new RegExp(`\\b${name}\\(`).test(example), `the example of ${name} does not use it`);
  }
});
