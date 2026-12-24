// What check says about things that lie on each other or pass over each other.
import { test } from 'node:test';
import {
  axes,
  box,
  cells,
  col,
  custom,
  link,
  list,
  over,
  row,
  ruler,
  say,
  show,
  text,
} from 'onword';
import { touches } from '../../src/check/touch.js';
import { createPen } from '../../src/draw/index.js';
import { same } from '../support/assert.js';
import { build, problemsOf } from '../support/build.js';
import { expectAmong, expectNoProblem, expectProblem, expectText } from '../support/problems.js';

/** A part as touches() sees it: only its label counts. */
const partCalled = (label) => ({ tracks: { label: { target: () => label } } });

const words = partCalled();
const other = partCalled();

/** What is drawn for a part at one moment. */
function drawnFor(node, draw) {
  const pen = createPen();
  pen.start();
  pen.group({}, () => draw(pen));
  return { node, op: pen.finish()[0], alpha: 1 };
}

const drawWords = (pen, options) =>
  pen.text('one core', 100, 100, { size: 40, align: 'left', ...options });
const drawLine = (pen, y) => pen.line(0, y, 600, y, { stroke: 'line' });

const theWords = drawnFor(words, drawWords);
const lineAt = (y) => drawnFor(other, (pen) => drawLine(pen, y));

/** In which ways words are touched, in the order in which things are drawn. */
const waysTouched = (drawn, rings) => touches(drawn, rings).map((touch) => touch.how);

/** What check says of things that pass over the words of others on their way. */
const passings = (film) => problemsOf(film).filter((problem) => /passes over/.test(problem));

test('check: two parts that overlap are named', () => {
  const film = build(() => {
    const widerThanItSays = custom({
      w: 200,
      h: 200,
      draw(pen) {
        pen.rect(0, 0, 700, 200, { fill: 'blue' });
      },
    });
    show(row(widerThanItSays, box('b')));
    say`One.`;
  });

  expectAmong(problemsOf(film), /overlap/);
});

test('check: rows that pass each other in a sort do not overlap', () => {
  expectNoProblem(() => {
    const names = list(['cho', 'ivy', 'ada', 'ben', 'eli', 'dev']);
    show(names);
    say`Now it ${() => names.sort()}sorts them all by name.`;
  });
});

test('check: words that a line runs through are crossed, those that it runs above or below are not', () => {
  const itself = partCalled('one core');
  const lineAndWords = drawnFor(itself, (pen) => {
    pen.line(0, 100, 600, 100, { stroke: 'blue' });
    drawWords(pen);
  });

  same(waysTouched([lineAt(100), theWords]), ['crossed'], 'a line behind:');
  same(waysTouched([theWords, lineAt(100)]), ['crossed'], 'a line before:');
  same(waysTouched([lineAndWords]), ['crossed'], 'its own label:');
  same(waysTouched([lineAt(60), theWords]), [], 'above:');
  same(waysTouched([lineAt(118), theWords]), [], 'underlined:');
});

test('check: words are not crossed by a line that is hidden where they stand', () => {
  const onCard = drawnFor(words, (pen) => {
    pen.rect(90, 70, 220, 60, { fill: 'surface' });
    drawWords(pen);
  });
  const withRim = drawnFor(words, (pen) => drawWords(pen, { halo: 'ground' }));
  const seenElsewhere = drawnFor(other, (pen) =>
    pen.clip(400, 0, 200, 200, () => drawLine(pen, 100)),
  );

  same(waysTouched([lineAt(100), onCard]), [], 'a card hides the line:');
  same(waysTouched([lineAt(100), withRim]), [], 'a rim keeps it off:');
  same(waysTouched([seenElsewhere, theWords]), [], 'only seen elsewhere:');
});

test('check: words under a part are covered, words on it are not', () => {
  const part = drawnFor(other, (pen) => pen.rect(80, 60, 90, 90, { fill: 'blue' }));

  same(waysTouched([theWords, part]), ['covered'], 'a part over it:');
  same(waysTouched([part, theWords]), [], 'a part under it:');
});

test('check: words that the ring of another part runs through are named, those in their own ring are not', () => {
  const ringOfOther = { node: other, box: [150, 0, 400, 300] };
  const ownRing = { node: words, box: [95, 80, 300, 120] };

  same(waysTouched([theWords], [ringOfOther]), ['ringed']);
  same(waysTouched([theWords], [ownRing]), [], 'its own ring:');
});

test('check: a part on a ruler that lies over the words of another one is named', () => {
  expectProblem(() => {
    const scale = ruler({ from: 0, to: 20 });
    show(scale);
    scale.put(text('1 s', { size: 's' }), 1);
    scale.put(cells(1), 1.6);
    say`One two three.`;
  }, /"1 s"/);
});

test('check: a mark that runs through the words of a neighbour is named, one that has room is not', () => {
  expectProblem(() => {
    const named = box('a name');
    show(row(named, text('close by'), { gap: 'none' }));
    say`One ${() => named.mark()}two three.`;
  }, /the mark on box "a name" runs through "close by"/);

  expectNoProblem(() => {
    const names = list(['Lou', 'Nora', 'Oz'], { across: true });
    show(names);
    say`One ${() => names.at('Nora').mark()}two three.`;
  });
});

test('check: a copy that flies down into a titled frame may pass its title, not that of a frame on its way', () => {
  const passingsWith = (...between) => {
    const film = build(() => {
      const original = box('a long name');
      const target = col(box('old'), { label: 'Helm and more' });
      const frames = between.map((label) => col(box('x'), { label }));
      show(col(original, ...frames, target));
      const copyInto = () =>
        target.swap(target.kids[0], box('a long name', { as: 'good' }), {
          from: original,
          copy: true,
        });
      say`One ${copyInto}two three four five six seven.`;
    });
    return passings(film);
  };
  const overFrame = passingsWith('in between');

  same(passingsWith(), []);
  expectAmong(overFrame, /"in between"/);
  same(
    overFrame.filter((problem) => /Helm/.test(problem)),
    [],
  );
});

test('check: a message from one list to another may pass over their items', () => {
  const film = build(() => {
    const from = list(['1', '2'], { across: true });
    const to = list(['1', '2', '3'], { across: true });
    const line = link(from, to);
    show(row(from, to), line);
    say`One ${() => line.send('7')}two three four five six seven eight.`;
  });

  same(passings(film), []);
});

test('check: an item that flies over the words of another list is named, one that flies into the next list is not', () => {
  const filmWith = (move) =>
    build(() => {
      const lists = ['a', 'b', 'c'].map((name) =>
        list([`${name} first`, `${name} second`, `${name} third`]),
      );
      lists[1].push('b fourth'); // stands as high as the place that comes in the third list
      show(row(...lists));
      say`One ${() => move(...lists)}two three four five six seven eight.`;
    });
  const overTheMiddle = filmWith((a, _b, c) => c.push(a.shift()));
  const intoTheNext = filmWith((a, b) => b.push(a.shift()));

  expectAmong(passings(overTheMiddle), /^"a first" passes over "b \w+" of list/);
  same(passings(intoTheNext), []);
});

test('layout: two texts that lie on each other in an over() are reported', () => {
  const film = build(() => {
    show(over(box('zone', { size: 'l' }), text('on top')));
    say`One two three four.`;
  });

  expectText(problemsOf(film)[0], /"zone" and "on top" lie on each other/);
});

test('what a part holds or carries lies on it on purpose, in a column too', () => {
  const pair = () => col(box('one'), box('two'));
  for (const put of [(place) => place.put(pair()), (place) => place.hold(pair())])
    expectNoProblem(() => {
      const plot = axes({ x: [0, 4], y: [0, 4] });
      show(plot);
      say`Now ${() => put(plot.at(2, 2))}the two stand in the middle of the plot.`;
    });
});
