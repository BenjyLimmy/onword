// docs/making-a-part.md: its example works as it is written, with everything it claims.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { add, box, focus, link, number, row, say, show } from 'onword';
import { part } from '../../src/part/index.js';
import { clock } from '../../src/time/index.js';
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

test('making a part: which kids there are while a frame is drawn is as the page says', () => {
  ok(page.includes('`this.members.target(clock.t)`') && page.includes('`this.pieces`'), 'not told');
  let counted;
  const shelf = part('shelf', {
    make() {
      this.setKids([box('a')]);
    },
    size: () => ({ w: 900, h: 400 }),
    arrange: (_pen, s) => s.kids.map((_, i) => ({ x: 300 * i, y: 100 })),
    draw() {
      counted = [this.kids, this.members.target(clock.t), this.pieces].map((list) => list.length);
    },
    verbs: {
      put(x) {
        return this.kid(x);
      },
    },
  });
  const film = build(() => {
    const it = shelf();
    show(it);
    say`One two three ${() => it.put(box('b'))}four five six.`;
  });
  const at = (t) => {
    film.frame(t);
    return counted;
  };
  same(
    [at(0.1), at(film.duration - 0.1)],
    [
      [2, 1, 2],
      [2, 2, 2],
    ],
  );
});

/** Some parts: a file that names all of them is a list of parts, in which a new one belongs too. */
const SOME_PARTS = ['brace', 'histogram', 'lanes', 'ruler', 'shapes', 'terminal'];
const ROOT = path.resolve(import.meta.dirname, '../..');

/** The files under these folders that hold such a list; tests of single parts, of calls and of this page aside. */
function listsOfParts(...folders) {
  return folders
    .flatMap((folder) =>
      readdirSync(path.join(ROOT, folder), { recursive: true }).map((file) =>
        path.join(folder, file),
      ),
    )
    .filter((file) => /\.(js|json|md)$/.test(file) && !/^test.(docs|parts|part)\b/.test(file))
    .filter((file) => {
      const text = readFileSync(path.join(ROOT, file), 'utf8');
      return SOME_PARTS.every((name) => new RegExp(`\\b${name}\\b`).test(text));
    })
    .map((file) => file.split(path.sep).join('/'));
}

/** The text under a heading. */
const sectionOf = (heading) => page.split(`\n## ${heading}\n`)[1]?.split('\n## ')[0] ?? '';

test('making a part: every file that lists the parts is named', () => {
  const lists = listsOfParts('src', 'scripts', 'skills', 'test', 'docs');
  ok(lists.includes('src/index.js'), lists);
  const named = sectionOf('Where a new part is named');
  same(
    lists.filter((file) => !named.includes(`\`${file}\``)),
    [],
  );
});

test('making a part: the strips between two steps and the night are the first step of the proof, not the last', () => {
  const [, first] = /^1\. (.*)$/m.exec(sectionOf('Prove it'));
  for (const word of ['--from', '--to', '--night', 'between two steps']) {
    ok(first.includes(word), `${word} is not in: ${first}`);
  }
});

test('making a part: it says what stands in for the fonts when a film is built in node', () => {
  const proof = sectionOf('Prove it');
  for (const word of ['test/support/build.js', 'test/support/browser.js', 'loadFonts()']) {
    ok(proof.includes(word), word);
  }
});
