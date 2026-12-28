// What check remarks on the pace of a film: silences, results without time, what is too fast, what goes and comes back.
import { test } from 'node:test';
import {
  add,
  board,
  box,
  col,
  custom,
  grid,
  link,
  list,
  pause,
  row,
  say,
  show,
  value,
  zoom,
} from 'onword';
import { findings } from '../../src/check/pace-findings.js';
import { travels } from '../../src/check/travels.js';
import { beginFile } from '../../src/problems.js';
import { ok, same } from '../support/assert.js';
import { build } from '../support/build.js';
import { emptySpace, rollingDot } from '../support/drawings.js';
import { expectText } from '../support/problems.js';

const plateAt = (name, i) => ({ name, x: 300 + 660 * i, y: 500, w: 360, h: 300 });

const kindsIn = (film) => findings(film).map((finding) => finding.kind);

const findingIn = (film, kind) => findings(film).find((finding) => finding.kind === kind);

test('pace: a step that begins before the one before it is over is named, with the word at which to cut the sentence', () => {
  const film = build(() => {
    const turn = value(0);
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const boxes = row(a, b);
    show(col(rollingDot(turn, 900), boxes));
    say`Now ${() => turn.run(3)}it goes ${() => boxes.setKids([b, c, a])}and goes there now.`;
  });
  const found = findings(film).find(({ kind }) => ['stands', 'steps', 'silence'].includes(kind));

  expectText(found?.text, /^the step at "and" begins \d\.\d s before that of "it" is over/);
  same([found.split.word, found.at.length, found.refuses], ['and', 2, false]);
});

test('pace: a way that is too fast to follow is named', () => {
  const film = build(() => {
    const turn = value(0);
    show(rollingDot(turn, 1300));
    say`Now ${() => turn.run(3)}it runs.`;
  });

  ok(kindsIn(film).includes('fast'), JSON.stringify(findings(film)));
});

test('pace: a long silence between two lines is named, but not one with a pause()', () => {
  const filmWith = (between) =>
    build(() => {
      const a = box('a');
      const b = box('b');
      const line = link(a, b);
      show(row(a, emptySpace(900), b), line);
      say`Now it ${() => {
        line.send('one');
        line.reply('two');
      }}goes.`;
      between();
      say`There it is.`;
    });
  const silent = filmWith(() => {});
  const paused = filmWith(() => pause(1));

  ok(kindsIn(silent).includes('silence'), 'the silence is not named');
  ok(!kindsIn(paused).includes('silence'), 'a pause is on purpose');
});

/** Three sentences; a movement at the last word of the second goes on into the silence before the third. */
const lateMovement = () =>
  build(() => {
    const dot = custom({
      w: 1920,
      h: 1080,
      state: { u: 0 },
      draw: (pen, s) => pen.circle(200 + 1000 * s.u, 100, 20, { fill: 'ink' }),
    });
    show(dot);
    say`It stands here.`;
    say`Now it goes all the ${() => dot.to({ u: 1 }, { d: 9 })}way.`;
    say`There it is.`;
  });

test('pace: a silence is told at the line of the movement that makes it, with the line of the sentence that waits', () => {
  const film = lateMovement();
  const [, moves, waits] = film.lines.map(({ line }) => line);
  const { line, text } = findingIn(film, 'silence');
  same(line, moves);
  expectText(
    text,
    new RegExp(`^nobody speaks for \\d\\.\\d s before "There it is\\." \\(line ${waits}\\)`),
  );
});

test('pace: a silence that several steps fill names each of them, with its line, also one between two sentences', () => {
  const film = build(() => {
    const [n, m] = [value(0), value(0)];
    show(row(box(n), box(m)));
    say`One two three four ${() => n.run(1)}five.`;
    m.run(1);
    say`${() => show(box('two'))}Three four five.`;
  });
  const [before, after] = film.lines.map(({ line }) => line);
  const { line, text, fix } = findingIn(film, 'silence');
  same(line, before);
  const seconds = String.raw`\d\.\d s\)`;
  expectText(
    text,
    new RegExp(
      `^nobody speaks for \\d\\.\\d s before "Three four five\\." \\(line ${after}\\): 3 steps fill it, .*: at "five\\." \\(line ${before}, ${seconds}, then after the sentence \\(line ${before}, ${seconds}, then a new picture at "Three" \\(line ${after}, ${seconds}`,
    ),
  );
  expectText(fix, /^let the one after the sentence begin/);
});

test('pace: in a film of several files each line in a text is told with its file', () => {
  beginFile('http://127.0.0.1:1/film.js');
  try {
    const texts = findings(lateMovement()).map(({ text, fix }) => `${text}: ${fix}`);
    const told = texts.filter((text) => /line \d+ of .*pace-findings\.test\.js/.test(text));
    ok(told.length > 0, texts.join('\n'));
    same(
      texts.filter((text) => /\d{6}/.test(text)),
      [],
    );
  } finally {
    beginFile('');
  }
});

test('pace: a silence is on purpose while something goes on for the seconds that the author gave, up to 6 s', () => {
  const silenceWith = (move) =>
    findingIn(
      build(() => {
        const at = value(0);
        const corner = [300, 100, 200, 100];
        const dot = custom({
          w: 1920,
          h: 1080,
          state: { u: 0, at },
          places: { corner },
          draw: (pen, s) => pen.circle(200 + 1000 * (s.u + s.at), 100, 20, { fill: 'ink' }),
        });
        show(dot);
        say`Now it goes all the ${() => move(dot, at)}way.`;
        say`There it is.`;
      }),
      'silence',
    )?.text;

  const wanted = {
    'a state': (dot) => dot.to({ u: 1 }, { d: 5 }),
    'a value': (_, at) => at.to(1, { d: 5 }),
    'a value at one pace': (_, at) => at.run(1, { d: 5 }),
    'the camera': (dot) => zoom(dot.at('corner'), { d: 5 }),
    'steps in turn, each with its seconds': (dot) =>
      dot.to({ u: 0.3 }, { u: 1 }, { u: 0 }, { d: [0.8, 0.8, 2] }),
    'steps in turn that share them': (dot) => dot.to({ u: 0.3 }, { u: 1 }, { u: 0 }, { d: 2.7 }),
  };
  for (const [name, move] of Object.entries(wanted)) same(silenceWith(move), undefined, name);
  expectText(
    silenceWith((dot) => dot.to({ u: 1 }, { d: 9 })),
    /^nobody speaks for \d\.\d s before "There it is\."/,
  );
});

test('pace: a long silence after the last sentence is named, but not the rest at the end or a pause()', () => {
  const silenceWhen = (ending) => {
    const film = build(() => {
      const [a, b] = [box('a'), box('b')];
      const line = link(a, b);
      show(row(a, b), line);
      say`One two three four.`;
      ending({ a, line });
    });
    return { film, found: findingIn(film, 'silence') };
  };
  const send = (line, count) => () => {
    for (let i = 0; i < count; i++) line.send('ask');
  };

  const { film, found } = silenceWhen(({ line }) => say`They come ${send(line, 6)}all the time.`);
  const seconds = film.duration - film.lines.at(-1).words.at(-1).end;
  expectText(
    found?.text,
    /^nobody speaks for \d+\.\d s after the last sentence: 6 messages one after the other at "all"/,
  );
  ok(found.text.includes(` ${seconds.toFixed(1)} s after`), `${seconds} s: ${found.text}`);
  same([found.refuses, found.line], [true, film.lines.at(-1).line]);

  const allowed = {
    'the rest at the end': () => say`And that is all.`,
    'a change after the last word': ({ a }) => say`And it is good. ${() => a.as('good')}`,
    'one message after the last word': ({ line }) => say`And it goes. ${send(line, 1)}`,
    'new words to read': ({ a }) =>
      say`And these are ${() => a.hold(list(['one of the reasons', 'and another reason', 'and the last of the reasons']))}why.`,
    'a new picture': () => say`And that is all. ${() => show(row(box('c'), box('d')))}`,
    'a pause': () => {
      say`And that is all.`;
      pause(6);
    },
    'a pause after messages': ({ line }) => {
      say`They come ${send(line, 6)}all the time.`;
      pause();
    },
  };
  for (const [name, ending] of Object.entries(allowed))
    same(silenceWhen(ending).found?.text, undefined, name);
});

test('pace: a thing that goes away and comes back is named', () => {
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    show(row(a, b));
    say`One two three four five six.`;
    show(row(a, c));
    say`One two three four five six.`;
    show(row(a, b));
    say`One two three.`;
  });

  expectText(findingIn(film, 'back')?.text, /^"b" goes away at .* and is back/);
});

test('pace: a thing made anew with the same name comes back too', () => {
  const film = build(() => {
    const a = box('a');
    show(row(a, box('b')));
    say`One two three four five six.`;
    show(row(a));
    say`One two three four five six.`;
    show(row(a, box('b')));
    say`One two three.`;
  });

  expectText(findingIn(film, 'back')?.text, /^"b" goes away/);
});

test('pace: nothing is found in a film with one step a sentence', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`Now ${() => {
      line.send('one');
      b.as('good');
    }}it goes over there. And ${() => a.out()}that is all of it.`;
  });

  same(findings(film), []);
});

test('pace: what a message did, told at a later word, is no step of its own', () => {
  const film = build(() => {
    const a = box('a');
    const b = box('b');
    const line = link(a, b);
    show(row(a, b), line);
    say`Now ${() => line.send('one')}it goes over there ${() => b.as('good')}and that is good for all of us here.`;
  });

  same(findings(film), []);
});

test('pace: two messages may follow each other without a rest', () => {
  const film = build(() => {
    const [a, b, c] = ['a', 'b', 'c'].map((name) => box(name));
    const first = link(a, b);
    const second = link(b, c);
    show(row(a, b, c), first, second);
    say.quick`Now ${() => first.send('one')}it goes ${() => second.send('two')}from there to there as we said.`;
  });

  ok(!kindsIn(film).includes('stands'), JSON.stringify(findings(film)));
});

test('pace: a series of messages in one function is named, and said to be the cause of the silence it makes', () => {
  const filmWith = (sentence) =>
    build(() => {
      const a = box('a');
      const b = box('b');
      const line = link(a, b);
      const sendThree = () => {
        line.send('x');
        line.reply('y');
        line.send('z');
      };
      show(row(a, b), line);
      say`Now ${sendThree}${sentence}`;
      say`There it is.`;
    });
  const withWords = filmWith(
    'it goes there and it comes back and then it goes there again as we have said before.',
  );
  const withoutWords = filmWith('it goes there.');

  const [series, ...more] = findings(withWords);
  same([series.kind, more.length], ['series', 0]);
  expectText(series.text, /^3 messages one after the other at "it", 1\.\d s apart/);
  ok(!series.refuses, 'a series alone refuses the film');

  const [silence] = findings(withoutWords);
  same([silence.kind, silence.refuses], ['silence', true]);
  expectText(
    silence.text,
    /3 messages one after the other at "it" take \d\.\d s, with \d words left to say/,
  );
});

test('pace: a place that only marks where something is does not travel', () => {
  const film = build(() => {
    const strip = custom({
      w: 900,
      h: 90,
      name: 'strip',
      state: { x: 0 },
      places: { tip: (state) => [state.x, 0, 40, 40] },
      draw(pen) {
        pen.rect(0, 0, 900, 90, { fill: 'blue' });
      },
    });
    show(strip, link(strip.at('tip'), box('a')));
    say`Now ${() => strip.to({ x: 800 }, 0.3)}it is there and all is well.`;
  });

  ok(!travels(film).some((way) => way.node.def.name === 'place'), 'the place travels');
});

test('pace: more than twelve names in a picture are a remark', () => {
  const names = 'ant bee cat dog eel fox gnu hen ibis jay kea lynx mole'.split(' ');
  const filmWith = (count) =>
    build(() => {
      const boxes = names.slice(0, count).map((name) => box(name));
      show(grid(5, ...boxes));
      say`Here ${() => boxes[0].mark()}are all of them in one picture for you.`;
    });

  ok(kindsIn(filmWith(13)).includes('many'), 'thirteen are not named');
  ok(!kindsIn(filmWith(12)).includes('many'), 'twelve are named');
});

test('pace: a new name in the last sentence is a remark', () => {
  const film = build(() => {
    const alpha = box('alpha');
    show(row(alpha, box('beta')));
    for (let i = 0; i < 6; i++) say`One two three ${() => alpha.mark()}four five six.`;
    say`And the last is ${() => add(box('gamma'))}gamma, as you see here.`;
  });
  const found = findingIn(film, 'end');

  expectText(found?.text, /the new name "gamma"/);
  ok(!found.refuses, 'it refuses the film');
});

test('pace: what is sent in turn is told how to go together: over one link as one, over several with every send first', () => {
  const silenceOf = (sends) => {
    const film = build(() => {
      const from = [box('a'), box('b'), box('c')];
      const all = list(['first']);
      const lines = from.map((x) => link(x, all));
      show(row(col(...from), all), ...lines);
      say`One two three four five six.`;
      say`Now ${() => sends(lines, all)}they come.`;
    });
    return findingIn(film, 'silence');
  };
  const words = ['x', 'y', 'z'];
  const overOne = silenceOf(([line], all) => {
    for (const word of words) {
      line.send(word);
      all.push(word);
    }
  });
  expectText(overOne?.fix, /or send one that stands for all of them/);
  const overThree = silenceOf((lines, all) => {
    lines.forEach((line, i) => {
      line.send(words[i]);
      all.push(words[i]);
    });
  });
  expectText(overThree?.fix, /write all sends first/);
  const together = silenceOf((lines, all) => {
    for (const [i, line] of lines.entries()) line.send(words[i]);
    for (const word of words) all.push(word);
  });
  ok(!together?.text.includes('one after the other'), together?.text);
});

test('pace: when nothing but rings comes for 25 s, that is a remark', () => {
  const NINETEEN_WORDS =
    'one two three four five six seven eight nine, and one two three four five six seven eight nine.';
  const ringing = (sentences) =>
    build(() => {
      const a = box('a');
      const b = box('b');
      show(row(a, b));
      for (let i = 0; i < sentences; i++) {
        say`${() => (i % 2 ? b : a).mark()}${NINETEEN_WORDS}`;
      }
    });
  const found = findingIn(ringing(4), 'rings');

  expectText(found.text, /^nothing but rings for (2[5-9]|3\d)\.\d s, sentences 1 to 4$/);
  same(found.refuses, false);
  same(findingIn(ringing(2), 'rings'), undefined);
});

test('pace: what the code between two lines takes away at once is told with what it does, and pause() between the two mends it', () => {
  const filmWith = (between) =>
    build(() => {
      show(box('x'));
      say`One of them has it.`;
      const things = Object.fromEntries(['a', 'b', 'c'].map((name, i) => [name, plateAt(name, i)]));
      const map = board({ ...things, job: { card: 'job', in: 'a' } });
      show(map);
      map.to({ job: { in: 'b' } });
      between();
      map.to({ job: { in: 'c' } });
      map.to({ job: { in: 'a' } });
      pause(1);
      say`And now there are two again.`;
    });
  const texts = (film) =>
    findings(film)
      .filter(({ kind }) => kind === 'stands')
      .map(({ text }) => text);
  const [found, ...more] = texts(filmWith(() => {}));
  expectText(
    found,
    /^what the code before the line does first \(.*\) stands for only 0\.\d s before/,
  );
  same(more, []);
  same(texts(filmWith(() => pause(1))), []);
});

test('pace: a picture that comes back on purpose, { again: true }, is not remarked on', () => {
  const kindsWith = (options) => {
    const film = build(() => {
      const [first, second] = [box('a'), box('b')];
      show(first);
      say`One two three four five six seven eight nine ten eleven twelve ${() => show(second)}and a new one.`;
      say`Then ${() => show(first, ...options)}back to it.`;
    });
    same(film.problems, []);
    return kindsIn(film).filter((kind) => ['back', 'pictures'].includes(kind));
  };
  same(kindsWith([]).sort(), ['back', 'pictures']);
  same(kindsWith([{ again: true }]), []);
});
