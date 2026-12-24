import { all, ask, film, graph, list, say, show, tree } from 'onword';

const page = (...names) => list(names, { across: true });
export default film(
  'A page is full',
  { colours: { search: 'yellow', fresh: 'green', full: 'red' } },
  () => {
    const root = page('ada', 'fay', 'mia');
    const pages = [page('ada', 'ben', 'dev'), page('fay', 'gus', 'ivy'), page('mia', 'pia', 'zoe')];
    const t = tree(root, []);
    show(t);
    say`An index is a tree ${() => {
      for (const [i, p] of pages.entries()) t.add(p, { from: root.at(i + 1) });
    }}of pages: every page has its own signpost.`;
    say`Hal comes after Fay ${() => root.at('fay').as('search')}and before Mia, so he belongs ${() => t.send('hal', [root, pages[1]], { as: 'search' })}on the second page.`;
    say`There ${() => pages[1].insert(3, 'hal')}he goes in. But a page has room ${() => pages[1].as('full')}for only three.`;
    let fresh;
    say`So the page ${() => {
      pages[1].as(null);
      fresh = t.split(pages[1], 2);
    }}splits in two, and the page above ${() => {
      root.insert(3, 'hal');
      t.at(root, fresh).from(root.at('hal'));
    }}gets one more signpost.`;
    ask`Does the tree stay fast?`;
    const small = tree('50', [tree('30', ['20', '40']), tree('70', ['60'])]);
    say`Look ${() => show(small)}at a smaller one. Every step down ${() => small.walk(['50', '70', '60'], undefined, { as: 'search' })}leaves half of it ${() => all(small.at('30'), small.at('20'), small.at('40')).out()}behind. ${() => small.add('80', { from: '70', as: 'fresh' })}A new number goes to the right of its parent.`;
    const loop = graph(
      { observe: 'compare', compare: 'act', act: 'observe' },
      { direction: 'round' },
    );
    say`Some graphs ${() => show(loop)}have no end: this one ${() => loop.send('state', ['observe', 'compare', 'act', 'observe'])}goes round for as long as the program runs.`;
    const jobs = graph({
      idle: { running: 'start' },
      running: { done: 'finish', failed: 'crash' },
      failed: { running: 'retry', idle: 'give up' },
    });
    say`Or the lines have names: ${() => show(jobs)}here are the states of a job, ${() => jobs.at('failed', 'running').mark()}and the way back when it fails.`;
  },
);
