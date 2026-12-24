// What check says about names: spoken of and never seen, seen too late, borne by two things.
import { test } from 'node:test';
import { add, box, code, col, link, row, ruler, say, show } from 'onword';
import { same } from '../support/assert.js';
import { build, everyProblem } from '../support/build.js';
import { expectText } from '../support/problems.js';

/** What check says of names that are spoken before they are seen, or never seen. */
const unseenNames = (body) =>
  everyProblem(build(body)).filter((problem) => /nowhere|spoken of at/.test(problem));

/** What check says of a thing that makes way for another one of the same name. */
const vanishingNames = (body) =>
  everyProblem(build(body)).filter((problem) => /vanish/.test(problem));

test('names: a thing that is spoken of and nowhere to be seen is named, once for the whole film', () => {
  const [once, ...more] = unseenNames(() => {
    show(box('CoreDNS'));
    say`Ask CoreDNS for web.shop now.`;
    say`Yes, web.shop it is.`;
  });

  expectText(once, /^"web\.shop" is spoken at \d, \d s and is nowhere in the picture$/);
  same(more, []);
});

test('names: a longer name in the picture is another one, and an abbreviation or a word with a capital is a name', () => {
  const longerName = unseenNames(() => {
    show(box('web.shop.svc'));
    say`Ask for web.shop now.`;
  });
  const abbreviation = unseenNames(() => {
    show(box('x'));
    say`This is called TCP.`;
  });
  const capital = unseenNames(() => {
    show(box('x'));
    say`It asks a Service there.`;
  });

  same(longerName.length, 1, 'a longer name is another one:');
  same(abbreviation.length, 1);
  same(capital.length, 1);
});

test('names: one that comes at its word, on a message or in a source is seen; days, sizes and numbers are no names', () => {
  const atItsWord = unseenNames(() => {
    const x = box('x');
    show(x);
    say`This is ${() => x.set({ sub: 'TCP' })}called TCP.`;
  });
  const onItsWay = unseenNames(() => {
    const line = link(box('shop'), box('bank'));
    show(row(...line.ends));
    say`It ${() => line.send('A7')}sends A7 there.`;
  });
  const inSource = unseenNames(() => {
    show(code('yaml', 'kind: Deployment\nname: web-1'));
    say`A Deployment makes web-1 here.`;
  });
  const noNames = unseenNames(() => {
    show(box('shop'));
    say`A shop on Monday, Kubernetes, 200ms, the 1st, OK and I.`;
  });

  same(atItsWord, [], 'it comes at its word:');
  same(onItsWay, [], 'seen on its way:');
  same(inSource, [], 'in a source:');
  same(noNames, [], 'no names of things:');
});

test('names: a thing that is spoken of before it comes is named', () => {
  const [late] = unseenNames(() => {
    const kubelet = box('kubelet');
    show(box('pod'));
    say`The kubelet looks at it.`;
    say`Then after that ${() => add(kubelet)}it acts.`;
  });

  expectText(late, /^"kubelet" is spoken of at 0\.9 s and comes at/);
});

test('names: a word that only counts names nothing by itself, a name with such a word in it does', () => {
  const spanCalled = (label) =>
    unseenNames(() => {
      const scale = ruler({ from: 0, to: 9 });
      show(scale);
      say`Between the start and the first alarm there is time.`;
      say`Then one two three ${() => scale.span(0, 1, label)}it goes on.`;
    });

  same(spanCalled('the first'), []);
  expectText(spanCalled('first alarm')[0], /"first alarm" is spoken of/);
});

test('names: a box that goes when another one of its name comes is named, unless it is started again on purpose', () => {
  const [once, ...more] = vanishingNames(() => {
    show(box('server'));
    say`One two.`;
    show(row(box('server'), box('you')));
    say`Three four.`;
  });
  const sameBox = vanishingNames(() => {
    const server = box('server');
    show(server);
    say`One two.`;
    show(row(server, box('you')));
    say`Three four.`;
  });
  const startedAgain = vanishingNames(() => {
    const web = box('web', { as: 'bad' });
    const all = col(web, box('x'));
    show(all);
    say`One ${() => all.remove(web)}two ${() => all.add(box('web'))}three four.`;
  });

  expectText(
    once,
    /^box "server" leaves at 1\.\d s and another of the same name comes: the viewer sees it vanish and come back$/,
  );
  same(more, []);
  same(sameBox, []);
  same(startedAgain, [], 'one that is started again on purpose:');
});
