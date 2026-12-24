// A proof by moving: four equal triangles in one square, and what they leave free.
import { add, all, ask, film, formula, say, shapes, show } from 'onword';

export default film(
  'Why a squared plus b squared is c squared',
  { colours: { free: 'yellow', triangle: 'blue' } },
  () => {
    const g = shapes();
    const a = 3;
    const b = 4;
    const whole = g.square(a + b, { corner: [0, 0], as: 'free' });
    const one = g.polygon(
      [
        [0, 0],
        [b, 0],
        [0, a],
      ],
      { as: 'triangle', fill: 0.8 },
    );
    const areaB = g.square(b, { corner: [0, a], as: 'free', label: 'b^2' });
    const areaA = g.square(a, { corner: [b, b], as: 'free', label: 'a^2' });
    const rule = formula(String.raw`\free{c^2}`, { size: 'xl' });
    let two;
    let three;
    let four;
    all(areaB.at('top'), areaB.at('left')).to('b');
    all(areaA.at('top'), areaA.at('right')).to('a');
    show(g, one);
    say`Take a triangle with a right angle: ${() => {
      one.label(1, 'b');
      one.label(3, 'a');
    }}its short sides are a and b, ${() => one.label(2, 'c')}the long one is c.`;
    say`Put it into the corner ${() => {
      whole.label('top', 'a + b');
      add(whole);
    }}of a square whose side is a plus b. ${() => {
      [two, three, four] = one.copy(3, { turn: 90, round: whole });
    }}Three more just like it fit into the other corners.`;
    say`They leave a square free, ${() => all(two, three, four).label(2, 'c')}each side of it is c, ${() => whole.label('c^2')}so its area ${() => add(rule, { from: whole.at('center'), copy: true })}is c squared.`;
    ask`And what has that ${() => all(one, two, three, four).label(2, '')}to do with a and b?`;
    say`${() => {
      whole.label('');
      three.move(-b + 1, -a - 1);
    }}Slide this one down to the first. And ${() => four.move(b, -a)}this one to the right.`;
    say`The free area is the same as before. ${() => {
      whole.label('top', '');
      add(areaB);
    }}Now it is b squared ${() => add(areaA)}and a squared.`;
    say`${() => rule.to(String.raw`\free{a^2} + \free{b^2} = \free{c^2}`, { from: [areaA.at('center'), areaB.at('center')] })}In every such triangle, a squared plus b squared is c squared.`;
  },
);
