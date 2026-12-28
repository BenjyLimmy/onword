// { sound: false }: a change that is seen and not heard, also of what fails.
import { test } from 'node:test';
import { all, board, box, cells, custom, row, say, show, system } from 'onword';
import { same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAmong } from '../support/problems.js';

/** The sounds of a change to parts that `make` gives. */
function soundsOf(make, change) {
  const film = build(
    () => {
      const parts = make();
      show(parts);
      say`Now ${() => change(parts)}it fails, and it goes on for so many words more.`;
    },
    { sounds: 'named' },
  );
  same(problemsOf(film), []);
  return film.sounds.map(({ kind }) => kind);
}

const map = () => board({ a: { at: [1, 1] }, b: { at: [2, 1] }, 'a -> b': {} });
const shop = () => system('a to b', { a: { runs: ['one'] }, b: { holds: { place: 'x' } } });
const no = { state: 'no' };

test('sound: false: what fails is not heard, in every part and with every verb that takes a state', () => {
  const tries = {
    'box.set()': [() => box('a'), (x, how) => x.set(no, how)],
    'all().set()': [() => row(box('a'), box('b')), (x, how) => all(...x.kids).set(no, how)],
    'cells.set()': [() => cells(3), (x, how) => x.at(1).set(no, how)],
    'system thing.set()': [shop, (x, how) => x.at('a').set(no, how)],
    'board.to()': [map, (x, how) => x.to({ a: no }, how)],
    'board.jump()': [map, (x, how) => x.jump({ a: no }, how)],
    'board way': [map, (x, how) => x.to({ 'a -> b': no }, how)],
    'custom.to()': [() => custom({ w: 9, h: 9, draw() {} }), (x, how) => x.to(no, how)],
    'custom.jump()': [() => custom({ w: 9, h: 9, draw() {} }), (x, how) => x.jump(no, how)],
  };
  for (const [name, [make, change]] of Object.entries(tries)) {
    const loud = new Set(soundsOf(make, (x) => change(x)));
    same([...loud], ['no'], name);
    same(
      soundsOf(make, (x) => change(x, { sound: false })),
      [],
      `${name}, without its sound`,
    );
  }
});

test('sound: false is for one change: the next one is heard again', () => {
  const twice = (x) => {
    x.at('a').set(no, { sound: false });
    x.at('b').set(no);
  };
  same(soundsOf(map, twice), ['no']);
});

test('set() takes only { sound: false }: a name of a sound is told', () => {
  const film = build(() => {
    const a = box('a');
    show(a);
    say`Now ${() => a.set(no, { sound: 'ok' })}it fails.`;
  });
  expectAmong(problemsOf(film), /box\.set\(\) takes no sound 'ok'/);
});
