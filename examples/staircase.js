// A sum seen at one glance: a staircase and its copy make a rectangle.
import { add, ask, col, film, formula, say, shapes, show } from 'onword';

export default film(
  'How to add the numbers from one to a hundred',
  { colours: { stairs: 'blue', copy: 'yellow' } },
  () => {
    const g = shapes();
    const n = 6;
    const stairs = g.tiles([1, 2, 3, 4, 5, 6], { as: 'stairs' });
    const sum = formula('1 + 2 + 3 + ... + n');
    const picture = col(g);
    let twin;
    show(picture, g.rect(n, n + 1, { corner: [0, 0], state: 'ghost', name: 'frame' }));
    say`${() => add(stairs)}One, two, three, four, five, six: beside each other, the numbers are a staircase.`;
    ask`And how many blocks is that, ${() => stairs.mark()}without counting?`;
    say`Take ${() => {
      twin = stairs.copy({ as: 'copy', by: [n + 1, 1] });
    }}a second one just like it. ${() => twin.turn(180)}Turn it over, ${() => twin.moveTo({ corner: [0, 1] })}and lay it on the first.`;
    say`Together they are a rectangle, ${() => stairs.label('bottom', 'n')}n blocks wide ${() => stairs.label('left', 'n + 1')}and n plus one high.`;
    say`We want ${() => {
      twin.out();
      picture.add(sum);
    }}only half of it: ${() => sum.to('1 + 2 + 3 + ... + n = (n (n + 1)) / 2')}n times n plus one, divided by two.`;
    say`For six ${() => sum.to('1 + 2 + 3 + ... + 6 = (6 (6 + 1)) / 2 = 21')}that is twenty-one. ${() => sum.to('1 + 2 + 3 + ... + 100 = (100 (100 + 1)) / 2 = 5050')}For a hundred it is five thousand and fifty.`;
  },
);
