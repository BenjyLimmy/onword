// What the lists of the voice say of a film before anything is spoken: no model is loaded.
import { test } from 'node:test';
import { refusedAhead, runsHere, unsure, wordsAhead } from '../../../src/voice/index.js';
import { ok, same } from '../../support/assert.js';

const narrated = (...texts) => ({
  lines: texts.map((text, i) => ({ who: 'narrator', text, line: 4 + i })),
  terms: { GRANT: 'grant' },
});
const noneSpoken = ({ lines }) => lines.map(() => null);

test('voice: capitals that it would spell and names it does not know are told before it speaks', {
  skip: !runsHere(),
}, async () => {
  const film = narrated('It says SKIP and GRANT to Priya.', 'And that is all.');
  const told = unsure({ ...(await wordsAhead(film)), lines: noneSpoken(film) }, film.lines);
  ok(told[0].includes('SKIP: read letter by letter'), told.join('\n'));
  ok(told[1].includes("SKIP: 'S K I P', Priya: 'Priya'"), told.join('\n'));
  ok(!told.join().includes('GRANT'), 'a word of the terms is named');
});

test('voice: a line that is too long to be spoken is told before it speaks', {
  skip: !runsHere(),
}, async () => {
  const film = narrated('One two.', `${'and one more word '.repeat(60)}ends.`);
  const { guessed, refused } = await wordsAhead(film);
  same(guessed, []);
  const [told, ...more] = refusedAhead({ refused }, film.lines);
  ok(/^the voice will refuse line 5: this line has \d+ characters/.test(told), told);
  same(more, []);
});
