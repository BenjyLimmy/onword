// What each sentence of a film changes, points at and shows, and what check says when a picture stands still too long.
import { test } from 'node:test';
import { ask, box, focus, link, list, number, row, say, show, text, value } from 'onword';
import { story } from '../../src/check/index.js';
import { MOST_STILL_S } from '../../src/check/story.js';
import { estimate } from '../../src/film/spoken-length.js';
import { ok, same } from '../support/assert.js';
import { build, everyProblem } from '../support/build.js';
import {
  expectNoProblem,
  expectNoProblemAtAll,
  expectProblem,
  expectText,
} from '../support/problems.js';

const NINE_WORDS = 'one two three four five six seven eight nine.'; // 3.6 s
const NINETEEN_WORDS =
  'one two three four five six seven eight nine, and one two three four five six seven eight nine.';

/** Shows three names, one beside the other. */
function showNames() {
  const names = list(['Lou', 'Nora', 'Oz'], { across: true });
  show(names);
  return names;
}

test('story: what changes for good, what moves and what is only pointed at, per sentence', () => {
  const film = build(() => {
    const shop = box('shop');
    const bank = box('bank');
    const line = link(shop, bank);
    const count = number(0, { unit: 'look|looks' });
    const answer = () => {
      bank.as('good');
      count.to(3);
    };
    show(row(shop, bank, count), line);
    say`First sentence here. ${() => shop.mark()}The shop is seen. ${() => line.send('paid?')}It asks for money. ${answer}The answer is yes.`;
    ask`Really now?`;
    say`Yes it is.`;
  });
  const rows = story(film);
  const [, pointing, asking, answering] = rows;

  same(
    rows.map((sentence) => sentence.who),
    ['narrator', 'narrator', 'narrator', 'narrator', 'learner', 'narrator'],
  );
  same(pointing.lasting, []);
  same(pointing.points, ['"shop"']);
  same(asking.moving, ['"paid?" goes from "shop" to "bank"']);
  same(answering.lasting, ['"bank" turns good', '0 → 3 looks']);
  same(answering.points, ['still "shop"']);
});

test('story: a change at the first word of a line counts, and one after a journey counts for its own sentence', () => {
  const film = build(() => {
    const shop = box('shop');
    const bank = box('bank');
    const line = link(shop, bank);
    show(row(shop, bank), line);
    say`One two three.`;
    say`${() => shop.as('good')}Four five six.`;
    say`${() => {
      line.send('x');
      bank.as('good');
    }}Seven.`;
    say`Eight nine ten.`;
  });
  const [before, changing] = story(film);

  same(changing.lasting, ['"shop" turns good']);
  ok(!before.lasting.some((change) => /good/.test(change)), JSON.stringify(before.lasting));
});

test('story: what goes out and comes back is said so', () => {
  const film = build(() => {
    const shop = box('shop');
    show(row(shop, box('bank')));
    say`One two three. ${() => shop.out()}Four five six. ${() => shop.back()}Seven eight.`;
  });
  const [, goingOut, comingBack] = story(film);

  same(goingOut.lasting, ['"shop" is out']);
  same(comingBack.lasting, ['"shop" is back']);
});

test('story: too much of the narrator over a still picture is a problem, a mark or a focus does not help', () => {
  const standsStill =
    /the picture stands still for \d+\.\d s of speech, from "\w+" to "nine" \(sentences 1 to 2\); 8 s is the most/;

  expectProblem(() => {
    show(box('a'));
    say`${NINE_WORDS} ${NINE_WORDS} ${NINE_WORDS}`;
  }, /the picture stands still for/);
  expectProblem(() => {
    const a = box('a');
    show(a);
    say`${NINETEEN_WORDS} ${() => a.mark()}${NINETEEN_WORDS}`;
  }, standsStill);
  expectProblem(() => {
    const a = box('a');
    show(a);
    say`${NINETEEN_WORDS} ${() => focus(a)}${NINETEEN_WORDS}`;
  }, standsStill);
});

test('story: a picture may stand still for two short sentences', () => {
  expectNoProblemAtAll(() => {
    const a = box('a');
    show(a);
    say`${NINE_WORDS} ${() => a.mark()}${NINE_WORDS}`;
  });
});

test('story: a change, a run and a new picture between two lines end a still picture', () => {
  expectNoProblemAtAll(() => {
    const a = box('a');
    show(a);
    say`${NINE_WORDS} ${() => a.as('good')}${NINE_WORDS}`;
  });
  expectNoProblemAtAll(() => {
    const level = value(0);
    show(number(level));
    say`${() => level.run(10)}One two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen.`;
  });
  expectNoProblemAtAll(() => {
    show(box('a'));
    say`${NINE_WORDS}`;
    show(box('b'));
    say`${NINE_WORDS}`;
  });
});

test('story: with estimated times the limit is lower, so that what passes check passes make', () => {
  const body = () => {
    const a = box('a');
    show(a);
    say`${() => a.as('good')}Water runs down over the old stones and into the garden ${() => a.as(null)}today.`;
  };
  const spokenTimes = (who, line) => estimate(line.split(' '), who);
  const [estimated] = story(build(body, { times: () => undefined })).still;
  const [spoken] = story(build(body, { times: spokenTimes })).still;

  same([estimated.limit, spoken.limit], [MOST_STILL_S.estimated, MOST_STILL_S.spoken]);
  ok(
    MOST_STILL_S.spoken / MOST_STILL_S.estimated > 1.15,
    'no room for a voice that is slower than the estimate',
  );
});

test('story: the repair of a still picture names a word of that stretch and the kind of change it asks for', () => {
  const FIFTEEN_WORDS =
    'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen';
  const repairOf = (body) => {
    const film = build(body);
    everyProblem(film);
    return film.problems.find((problem) => /^still/.test(problem.key)).fix;
  };
  const refusing = repairOf(() => {
    show(row(box('server'), box('you')));
    say`${FIFTEEN_WORDS}. Every single time you come with this the server refuses it at once.`;
  });
  const describing = repairOf(() => {
    show(box('x'));
    say`${FIFTEEN_WORDS}. And so it is with all of the water that is in the garden of the king.`;
  });
  const waiting = repairOf(() => {
    show(box('x'));
    say`${FIFTEEN_WORDS}. And so it is that everybody just waits here in the cold.`;
  });

  expectText(refusing, /^at "refuses" on "server" what fails is cut or crossed: link\.cut\(\)/);
  expectText(describing, /^at "\w+" what the words say becomes so/);
  expectText(waiting, /^at "waits" time is seen/);
});

test('story: a sentence that names one thing while only another is pointed at', () => {
  expectProblem(() => {
    const names = showNames();
    say`${() => names.at('Lou').mark()}That is still before Nora.`;
  }, /sentence 1 speaks of "Nora" while only "Lou" is pointed at/);

  // what is pointed at is the one that is named
  expectNoProblem(() => {
    const names = showNames();
    say`${() => names.at('Nora').mark()}That is still before Nora.`;
  });
  // both are named
  expectNoProblem(() => {
    const names = showNames();
    say`${() => names.at('Lou').mark()}Nora comes after Lou.`;
  });
  // it changes for good
  expectNoProblem(() => {
    const names = showNames();
    say`${() => names.at('Lou').as('good')}That is still before Nora.`;
  });
  // "you" is too small a word to be a name
  expectNoProblem(() => {
    const server = box('server');
    show(row(box('you'), server));
    say`${() => server.mark()}And you wait.`;
  });
});

test('story: what is pointed at may have the named word on it, or hold what is named', () => {
  expectNoProblem(() => {
    const server = box('server', { sub: '4e2, 8d1' });
    show(row(server, box('other')));
    say`${() => server.mark()}It has 4e2 already.`;
  });
  expectNoProblem(() => {
    const c = box('C');
    const other = box('F');
    const name = text('main');
    show(row(c, other));
    c.hold(name);
    say`${() => c.mark()}Here main is only a name.`;
    say`${() => {
      c.drop(name);
      other.hold(name);
    }}Now it goes on to the next.`;
  });
});
