// The kinds of what check remarks on, and their order.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { remarksByKind } from '../../src/check/index.js';
import { ok, same } from '../support/assert.js';

const some = (kind, count) =>
  Array.from({ length: count }, (_, i) => ({ kind, line: i + 1, t: i, text: `${kind} ${i}` }));

test('remarks: first what changes the meaning of a picture, then the rare kinds, and last those that come often', () => {
  const kinds = remarksByKind([
    ...some('back', 12),
    ...some('names', 1),
    ...some('pictures', 29),
    ...some('touch', 2),
    ...some('stands', 1),
  ]);
  same(
    kinds.map(({ kind, isOften }) => (isOften ? `${kind}, often` : kind)),
    ['stands', 'touch', 'names', 'back, often', 'pictures, often'],
  );
});

test('remarks: of what has a weight ten are told in full, and of more than that the five worst', () => {
  const heavy = (count) =>
    some('soon', count).map((remark, i) => ({ ...remark, weight: (i * 7) % count }));
  const [ten] = remarksByKind(heavy(10));
  same([ten.isOften, ten.all.length], [false, 10]);
  const [more] = remarksByKind(heavy(11));
  same([more.isOften, more.worst.map(({ weight }) => weight)], [true, [10, 9, 8, 7, 6]]);
  same(remarksByKind(some('pictures', 29))[0].worst, []);
});

test('remarks: every kind that check gives has a name for many of them', () => {
  const read = (file) => readFileSync(new URL(`../../src/check/${file}`, import.meta.url), 'utf8');
  const notes = read('notes.js').match(/const NOTES = \{([^}]*)\}/)[1];
  const kinds = [
    ...[...notes.matchAll(/^ {2}(\w+)[:,]/gm)].map(([, kind]) => kind),
    ...['pace-findings.js', 'step-findings.js', 'fast-findings.js', 'examine.js'].flatMap((file) =>
      [...read(file).matchAll(/kind: '(\w+)'/g)].map(([, kind]) => kind),
    ),
  ].filter((kind) => !['fast', 'silence'].includes(kind)); // these refuse the film
  ok(kinds.length > 25, kinds.join());
  for (const kind of new Set(kinds)) {
    const [{ often }] = remarksByKind(some(kind, 1));
    ok(!often.startsWith(`${kind} 0`), `${kind} has no line in remarks.js`);
  }
});
