// The part `shapes`: which figure lies on top, and that this does not change while it is seen.
import { test } from 'node:test';
import { add, say, shapes, show } from 'onword';
import { shapesMeet } from '../../src/parts/shapes/polygons.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { loadExample } from '../support/examples.js';
import { pairsOf } from '../support/pairs.js';
import { momentsBetween, wordStart } from '../support/probe.js';

const LOOK_EVERY_S = 0.1;

/** What is drawn at second t, from the lowest to the topmost. */
const layersAt = (film, t) => film.drawn(t).map((item) => item.node);

/** Every two shapes that change places while they are seen over each other. */
function layerChanges(film) {
  const changes = [];
  let lowerOf = new Map();
  for (const t of momentsBetween(0, film.duration, LOOK_EVERY_S)) {
    const seen = film
      .drawn(t)
      .filter((item) => item.node.geometry && item.alpha > 0.05)
      .map(({ node }) => ({ node, figure: film.at(t, () => node.geometry()) }));
    const lowerNow = new Map();
    for (const [lower, upper] of pairsOf(seen)) {
      if (!shapesMeet(lower.figure, upper.figure)) continue;
      const pair = [lower.node.id, upper.node.id].sort().join(' ');
      lowerNow.set(pair, lower.node);
      if ((lowerOf.get(pair) ?? lower.node) !== lower.node)
        changes.push(`${lower.node.title} and ${upper.node.title} at ${t.toFixed(1)} s`);
    }
    lowerOf = lowerNow;
  }
  return changes;
}

/** A small triangle, and four shapes that come after it. */
function shapesThatCome() {
  let small;
  let large;
  let copy;
  let tiny;
  let frame;
  const film = build(() => {
    const board = shapes();
    const triangle = [
      [0, 0],
      [4, 0],
      [0, 3],
    ];
    small = board.polygon(triangle, { label: 'small' });
    large = board.square(7, { corner: [0, 0], label: 'large' });
    show(board, small);
    const copySmall = () => {
      copy = small.copy({ by: [1, 1] });
    };
    const addTiny = () => {
      tiny = board.square(1, { corner: [1, 1] });
      add(tiny);
    };
    const addFrame = () => {
      frame = board.square(8, { corner: [-1, -1], state: 'ghost' });
      add(frame);
    };
    say`one ${() => add(large)}two o p q r three ${copySmall}four five six ${addTiny}seven ${addFrame}eight. ${() => large.move(1, 0)}Nine ten eleven twelve ${() => large.turn(90)}a b c d`;
  });
  return { film, small, large, copy, tiny, frame };
}

test('shapes: what comes later lies under what is smaller and over what is not', () => {
  const { film, ...made } = shapesThatCome();

  const nameOf = (shape) => Object.keys(made).find((name) => made[name] === shape);
  const order = (t) =>
    layersAt(film, t)
      .filter((node) => node.geometry)
      .map(nameOf);
  same(order(wordStart(film, 0, 'three')), ['large', 'small'], 'the larger one came later:');
  same(order(film.duration), ['large', 'small', 'copy', 'tiny', 'frame'], 'at the end:');
  same(layerChanges(film), []);
});

test('shapes: words lie over all shapes, but for one that passes over them on its way', () => {
  const { film, small, large, copy, tiny } = shapesThatCome();

  const isOnItsWay = (shape) => shape.movingShare(shape.read()) > 0;
  let hidden = 0;
  for (const t of momentsBetween(0, film.duration, LOOK_EVERY_S)) {
    const layers = layersAt(film, t);
    const topShape = layers.findLastIndex((node) => node.geometry);
    const words = new Set(layers.filter((node) => node.def.name === 'side'));
    for (const side of words) {
      if (layers.lastIndexOf(side) > topShape) continue;
      const passes = film.at(t, () => [small, large, copy, tiny].some(isOnItsWay));
      ok(passes, `words lie under a shape that rests at ${t.toFixed(1)} s`);
      hidden += 1;
    }
  }
  ok(hidden > 0, 'the copy goes out over the words of the first without hiding them');
});

test('shapes: the parts of a cut shape lie where it lay, and what moves changes no order that is seen', () => {
  let coin;
  let parts;
  let square;
  const film = build(() => {
    const board = shapes();
    const sheet = board.square(4);
    coin = board.circle(1.4);
    square = board.square(3, { at: [5, 0] });
    show(board, sheet, coin, square);
    const cut = () => {
      parts = sheet.cut(4);
    };
    say`one ${cut}two three four five ${() => square.move(-4, 0)}six seven eight nine ten. ${() => coin.move(3, 0)}a b c d e ${() => square.move(4, 0)}f g h i j`;
  });

  same(layerChanges(film), []);
  const layersAtWord = (word) => {
    const t = wordStart(film, 0, word);
    return layersAt(film, t).filter((node) => film.at(t, () => film.presence(node)) > 0);
  };
  const afterTheCut = layersAtWord('four');
  for (const part of parts)
    ok(afterTheCut.indexOf(part) < afterTheCut.indexOf(coin), 'a part of the sheet hides the coin');
  const afterTheMove = layersAtWord('ten');
  ok(
    afterTheMove.indexOf(square) < afterTheMove.indexOf(coin),
    'the larger square slides over the coin',
  );
});

test('shapes: in the proofs no two shapes that are seen over each other change places', async () => {
  for (const name of ['pythagoras', 'circle', 'staircase']) {
    const example = await loadExample(name);
    same(layerChanges(example.build()), [], name);
  }
});
