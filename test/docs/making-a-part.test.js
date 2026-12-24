// docs/making-a-part.md: its example works as it is written, with everything it claims.
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { add, box, focus, link, number, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { LEAD, placeAt, wordStart } from '../support/probe.js';

const page = readFileSync(new URL('../../docs/making-a-part.md', import.meta.url), 'utf8');

/** The module of the example, with its import from src/part made absolute. */
async function example() {
  const base = new URL('../../src/part/index.js', import.meta.url).href;
  const source = /```js\n([\s\S]*?)```/.exec(page)[1].replace("'../part/index.js'", `'${base}'`);
  return import(`data:text/javascript,${encodeURIComponent(source)}`);
}

test('making a part: the inbox of the example takes, puts, marks, holds, counts and resets', async () => {
  const { inbox } = await example();
  let first;
  let second;
  let taken;
  const made = build(() => {
    first = inbox(['invoice', 'reminder', 'advert'], { label: 'new' });
    second = inbox(['old']);
    const server = box('server');
    const count = number(0);
    const put = () => {
      taken = second.put(first.take(2));
    };
    const mark = () => {
      first.at('invoice').as('good');
      first.mark(2);
      focus(first.at(1));
    };
    const receive = () => {
      second.put('new', { from: server, copy: true });
      second.hold(box('key'));
    };
    show(row(first, second, server, count));
    say`One ${put}two three four. ${mark}Five six seven.`;
    say`One ${() => add(link(first.at(1), second))}two three four. ${receive}Five six seven eight.`;
    say`One ${() => first.readAll((i) => count.to(i))}two three four five. ${() => first.reset()}Six seven eight nine.`;
  });
  same(problemsOf(made), []);
  same([first.kids.length, second.kids.length], [3, 2], 'after the reset each letter is at home:');

  const start = wordStart(made, 0, 'two') - LEAD;
  const travelled = placeAt(made, taken, start + 0.4).x - placeAt(made, taken, start).x;
  ok(travelled > 50, `the letter went only ${travelled} px in 0.4 s`);
  near(placeAt(made, taken, start + 0.4).here, 1, 0.001, 'it is seen on its way:');
  near(placeAt(made, taken, made.duration).here, 1, 0.001, 'it is seen at the end:');
});
