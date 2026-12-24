// The states of a frame and of what is in it: folded into one box, a ghost, out.
import { test } from 'node:test';
import { box, col, link, row, say, show } from 'onword';
import { near, ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { bottom, cueAt, momentsBetween, placeAt, propAt, textsAt } from '../support/probe.js';

const NAME_PX = 46; // from the top of a frame to the middle of its name

const foundProblems = (film) => film.problems.map((problem) => problem.what);

const textAt = (film, words, t) => textsAt(film, t).find((item) => item.text === words);

const presenceAt = (film, thing, t) => film.at(t, () => film.presence(thing));

/** Where a group and a clip hold the list of what is in them; see src/draw/display-list.js. */
const LIST_AT = { g: 11, k: 6 };

const commandsIn = (list) =>
  list.flatMap((command) => {
    const inner = command[LIST_AT[command[0]]];
    return inner ? commandsIn(inner) : [command];
  });

/** The rectangles with a dashed line and no fill. */
const dashedOutlines = (list) =>
  commandsIn(list).filter(([kind, , , , , , fill, , , dash]) => kind === 'r' && dash && !fill);

test('fold: a frame with a name folds into one box and opens again', () => {
  let cards;
  let inside;
  let neighbour;
  const film = build(() => {
    inside = box('a');
    neighbour = box('b');
    cards = row(inside, box('c'), { label: 'cluster' });
    show(row(cards, neighbour));
    say`One ${() => cards.fold()}two three four. ${() => cards.unfold()}Five six seven eight.`;
  });
  const folded = cueAt(film, 0, 'Five') - 0.01;
  const [open, shut, again] = [0, folded, film.duration].map((t) => placeAt(film, cards, t));

  ok(shut.w < open.w * 0.8, `it is ${shut.w} px wide, open ${open.w}`);
  near(placeAt(film, inside, folded).here, 0);
  ok(
    placeAt(film, neighbour, folded).x < placeAt(film, neighbour, 0).x,
    'the neighbour did not follow',
  );
  near(again.w, open.w, 0.01);
  near(placeAt(film, inside, film.duration).here, 1);
});

test('fold: what a folded frame holds is seen, what is in it is not', () => {
  let inside;
  let held;
  let cards;
  const film = build(() => {
    inside = box('inside');
    held = box('kept');
    cards = row(inside, box('b'), { label: 'site' });
    show(cards);
    say`one ${() => {
      cards.fold();
      cards.hold(held);
    }}two three four.`;
  });

  same(foundProblems(film), []);
  near(placeAt(film, held, film.duration).here, 1);
  near(placeAt(film, inside, film.duration).here, 0);
  const seen = momentsBetween(film.cues[0].t, film.duration, 0.03).filter(
    (t) => placeAt(film, held, t).here > 0.02,
  );
  for (const t of seen)
    ok(
      placeAt(film, held, t).y > bottom(placeAt(film, cards, t)),
      `it lies on the frame at ${t.toFixed(2)}`,
    );
});

test('fold: it is a box as large as the largest in it and as high as its neighbours', () => {
  let you;
  let website;
  const film = build(() => {
    you = box('you', { icon: 'person', size: 'l' });
    website = row(box('a', { size: 'l' }), box('b'), { label: 'website' });
    website.fold();
    show(row(you, website));
    say`one two three.`;
  });

  near(placeAt(film, website, 0.2).h, placeAt(film, you, 0.2).h, 0.5, 'as high as its neighbour');
  near(textAt(film, 'website', 0.2).size, textAt(film, 'you', 0.2).size, 0.1, 'letters');
});

test('fold: the name of a frame that opens is in the corner before the things come', () => {
  let website;
  const film = build(() => {
    website = row(box('a', { size: 'l' }), box('b'), { label: 'website' });
    website.fold();
    show(row(box('you', { icon: 'person', size: 'l' }), website));
    say`one two ${() => website.unfold()}three four five.`;
  });

  const opened = momentsBetween(film.cues[0].t, film.duration).filter((t) => textAt(film, 'a', t));
  ok(opened.length > 0, 'it does not open');
  for (const t of opened) {
    const { y0, y1 } = textAt(film, 'website', t);
    const { y, k } = placeAt(film, website, t);
    near((y0 + y1) / 2, y + NAME_PX * k, 5, `the name at ${t.toFixed(2)}`);
  }
});

test('fold: a line to a thing in a folded frame ends at the frame, and what is sent on it is seen; open, it ends at the thing', () => {
  let line;
  const film = build(() => {
    const you = box('you');
    const inside = box('a');
    const site = row(inside, box('b'), { label: 'site' });
    site.fold();
    line = link(you, inside);
    show(row(you, site), line);
    say`one ${() => line.send('word')}two three. ${() => site.unfold()}Four five six.`;
  });
  const [sent, opens] = film.cues.map((cue) => cue.t);

  same(foundProblems(film), []);
  near(presenceAt(film, line, sent + 0.5), 1);
  ok(textAt(film, 'word', sent + 0.5)?.alpha > 0.9, 'the word is not seen');
  for (const t of momentsBetween(opens, film.duration, 0.05))
    near(presenceAt(film, line, t), 1, 0.01, `the line at ${t.toFixed(2)}`);
});

test('layout: a frame can be a ghost: an outline without a fill, its name muted, and back', () => {
  const film = build(() => {
    const pod = col(box('web'), { label: 'pod' });
    show(pod);
    say`One ${() => pod.set({ state: 'ghost' })}two three four five six ${() => pod.set({ state: null })}seven eight nine ten.`;
  });
  const beforeAsGhostAndAfter = [0.3, 1.9, film.duration - 0.05];

  same(
    beforeAsGhostAndAfter.map((t) => dashedOutlines(film.frame(t)).length),
    [0, 1, 0],
  );
  same(
    beforeAsGhostAndAfter.map((t) => textAt(film, 'pod', t)?.fill),
    ['ink', 'muted', 'ink'],
  );
});

test('out: a line between two things that are out is out with them, one to a third is not', () => {
  let outLine;
  let toThird;
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    outLine = link(a, b);
    toThird = link(b, c);
    show(row(a, b, c), outLine, toThird);
    say`one ${() => {
      a.out();
      b.out();
    }}two three.`;
  });

  same(
    [outLine, toThird].map((line) => propAt(film, line, 'out', film.duration)),
    [1, 0],
  );
});
