// plane: a grid, vectors on it, and matrices that move all of it together.
import { add, ask, film, focus, formula, plane, say, show, text } from 'onword';

export default film(
  'What a matrix does',
  { colours: { first: 'green', second: 'red', both: 'yellow' } },
  () => {
    const p = plane(3.5);
    const i = p.vector(1, 0, { as: 'first', show: true });
    const j = p.vector(0, 1, { as: 'second', show: true });
    show(p);
    say`Two arrows are enough to find every place on this grid: ${() => add(i)}one step to the right ${() => add(j)}and one step up.`;
    const twice = p.vector(2, 0, { as: 'first' });
    const once = p.vector(0, 1, { as: 'second', from: twice });
    const v = p.vector(2, 1, { as: 'both', label: 'v' });
    say`Two of the first ${() => add(twice)}and one of the second ${() => add(once)}lead here, ${() => add(v)}to v.`;
    const m = formula(String.raw`\begin{pmatrix} a & b \\ c & d \end{pmatrix}`, {
      a: () => p.matrix[0][0],
      b: () => p.matrix[0][1],
      c: () => p.matrix[1][0],
      d: () => p.matrix[1][1],
    });
    say`${() => add(m)}Four numbers say where the two arrows land.`;
    say`${() =>
      p.apply([
        [1, 1],
        [0, 1],
      ])}Push the second one over, and the whole grid leans with it.`;
    ask`And v, ${() => v.mark()}did anyone move it?`;
    say`Nobody had to: ${() => v.set({ label: 'v = (3, 1)' })}it stands at three, one, and that is still ${() => {
      focus(twice, once);
      twice.set({ label: '2' });
    }}two of the first and one of the second.`;
    say`${() => {
      v.set({ label: 'v' });
      twice.set({ label: null });
      p.to([
        [0, -1],
        [1, 0],
      ]);
    }}A quarter turn: the squares stay squares.`;
    say`${() =>
      p.to([
        [2, 0],
        [0, 0.5],
      ])}Twice as wide and half as high: every square keeps its size.`;
    say`${() =>
      p.to([
        [1, 1],
        [0.5, 0.5],
      ])}Now both land on one line. The plane is flat, and there is no way back.`;
    say`${() => p.reset()}${() => p.at(-2, 2).put(text('start'))}From the start again.`;
  },
);
