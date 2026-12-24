// Every verb of bars and histogram, and what cells do with a hundred, the way a film uses them.
import { bars, cells, film, histogram, number, row, say, show, value } from 'onword';

export default film(
  'Bars, a histogram and cells',
  { colours: { quick: 'blue', slow: 'red', done: 'green' } },
  () => {
    const wait = bars(
      { disk: 12, network: 30, waiting: null },
      { unit: 'ms', label: 'where the time goes' },
    );
    show(wait);
    say`The disk is quick, and ${() => wait.at('network').mark()}so is the network.`;
    say`But ${() => {
      wait.at('waiting').as('slow');
      wait.at('waiting').to(190);
    }}most of the time a request is standing in line.`;
    say`Sorted by size, ${() => wait.sort((a, b) => b - a)}it is plain where to begin: at the tall red bar, the time spent waiting. ${() => wait.to({ waiting: 45, network: 30, disk: 12, retries: 8 })}After the repair it looks like this, and far less time is lost in the line.`;

    const numbers = bars([5, 2, 8, 1, 6]);
    say`A simple sort ${() => show(numbers)}compares two neighbours at a time. ${() => numbers.swap(1, 2)}If the larger one stands first, it swaps them. ${() => numbers.swap(3, 4)}Eight and one have to change places too.`;
    say`It goes on ${() => numbers.sort()}until all of them are in order.`;

    const times = histogram({
      from: 0,
      to: 1000,
      unit: 'ms',
      label: 'answers from one server',
      as: 'quick',
      counts: true,
    });
    say`Take a hundred ${() => show(times)}answers from one server. Ninety-nine ${() => times.drop(10, 99)}come back almost at once. ${() => times.drop(1000, 1)}One takes a whole second.`;
    say`That rare slow end is ${() => times.span(700, 1000, 'the tail', { as: 'slow' })}called the tail.`;
    const heap = Array.from(
      { length: 160 },
      (_, i) =>
        40 + 22 * Math.sin(i * 2.4) * Math.sin(i * 1.7) + (i % 9 === 0 ? i / 3 : 0) + (i % 7) * 3,
    );
    const spread = histogram({ from: 0, to: 120, unit: 'ms', step: 5 });
    say`Real answers ${() => show(spread)}pile up ${() => spread.drop(heap)}in a heap with a long side to the right. ${() => spread.at([85, 120]).as('slow').mark()}There is the tail again, and somebody is always in it.`;

    const copies = cells(4, { icon: 'server', label: 'copies' });
    say`A service ${() => show(copies)}runs in four copies. ${() => copies.to(6)}More visitors come, and it gets six of them. ${() => copies.at(2).empty()}Then one is lost.`;

    const page = cells(100, { columns: 10, label: 'one page' });
    const clock = number(10, { unit: 'ms' });
    const load = row(page);
    say`Now one page ${() => show(load)}asks a hundred servers. ${() => {
      page.fill(100, { as: 'quick', order: 'scatter', except: 47 });
      load.add(clock);
    }}Ninety-nine of them are back, ${() => {
      page.at(47).as('slow').mark();
      clock.to(1000);
    }}but one is not, and the whole page waits for it.`;
    const k = value(2);
    say`${() => {
      page.reset();
      clock.to(0);
    }}Load it again. ${() => {
      page.empty();
      page.fill(k, { as: 'done' });
      k.to(100);
      clock.to(10);
    }}This time all of them answer, from the first to the last.`;
  },
);
