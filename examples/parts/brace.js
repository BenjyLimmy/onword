import { add, box, brace, film, list, row, say, show } from 'onword';

export default film(
  'One name for several things',
  { colours: { part: 'blue', copy: 'green' } },
  () => {
    const word = list([...'unbreakable'], { across: true });
    const name = brace(word.at([1, 2]), 'not', { as: 'part' });
    show(word);
    say`Take ${() => add(name)}the beginning of the word: it says not.`;
    say`Then ${() => {
      name.over(word.at([3, 7]));
      name.to('what you do');
    }}the middle, ${() => add(brace(word.at([8, 11]), 'can be done', { side: 'top' }))}and the end says that it can be done.`;
    const [a, b, c] = ['one', 'two', 'three'].map((x) => box(x, { icon: 'server', as: 'copy' }));
    const all = row(a, b);
    say`Two servers ${() => show(all)}do the same work, ${() => add(brace(all, 'copies'))}so they are copies. ${() => all.add(c)}A third one belongs to them at once.`;
    const queue = list(['mail', 'invoice', 'report'], { label: 'waiting' });
    const rest = brace(queue.at([2, 3]), 'can wait', { side: 'right' });
    say`Or a list: ${() => show(queue)}one job is next, ${() => add(rest)}the others can wait. ${() => queue.shift()}The first is done, ${() => {
      rest.over(queue.at(2));
      rest.to('last');
    }}and one is the last.`;
  },
);
