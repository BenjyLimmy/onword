// Every verb of a list, the way a film uses them.
import { add, box, col, film, focus, link, list, remove, row, say, show } from 'onword';

export default film(
  'Lines, stacks and arrays',
  { colours: { next: 'yellow', done: 'green', wrong: 'red' } },
  () => {
    const queue = list(['job 1', 'job 2', 'job 3'], { across: true, capacity: 5, label: 'queue' });
    const done = list([], { label: 'done', as: 'done' });
    const both = col(queue, { align: 'start' });
    show(both);
    say`A new job joins ${() => queue.push('job 4')}at the end of the line. ${() => queue.at(1).as('next')}The first one has waited longest.`;
    say`So the worker takes ${() => {
      both.add(done);
      done.push(queue.shift());
    }}that one, and everybody moves up. ${() => {
      queue.at(1).as('next');
      done.at('job 1').as(null);
    }}Now the next one is first.`;
    say`An urgent job ${() => {
      queue.insert(1, 'urgent', { as: 'next' });
      queue.at('job 2').as(null);
    }}may jump the line. A job ${() => remove(queue.at('job 3'))}that nobody wants is dropped, and the line closes up.`;

    const calls = list(['main()'], { up: true, label: 'stack' });
    const worker = box('worker', { icon: 'gear' });
    say`A stack ${() => show(row(worker, calls))}grows at one end only. ${() => calls.push('render()')}One call starts another, ${() => calls.push('draw()')}and that one a third. The last one in ${() => calls.pop()}is the first one out. ${() => calls.pop()}Then the one below it goes.`;

    const numbers = list([7, 3, 9, 1, 4], { across: true, index: 1, label: 'to be sorted' });
    say`An array ${() => show(numbers)}has numbered places. ${() => numbers.walk((n, x) => n === 3 && x.as('next'))}Walk along it to find the largest.`;
    say`Swap ${() => numbers.swap(3, 5)}it with the last one, ${() => numbers.at(5).as('done')}and its place is right. ${() => numbers.sort()}Do that often enough and all of them are sorted.`;

    const names = list(['ada', 'ben', 'cho', '...', 'mia', 'zoe'], { label: 'names' });
    say`A long list ${() => show(names)}shows its ends. ${() => names.mark([1, 3])}Look at the first half, ${() => names.mark([5, 6])}or the second.`;
    let rest;
    say`${() => {
      rest = names.split(3);
    }}Cut it in two. ${() => names.to(['ben', 'cho', 'dan'])}Change what the first part holds. ${() => add(link(rest.at('mia'), names.at(1), { from: 'left', to: 'left' }))}Point from one item to another. ${() => {
      focus(rest.at('zoe'));
      rest.at('zoe').as('done');
    }}Or pick a single one.`;
  },
);
