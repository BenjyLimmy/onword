import { film, formula, say, show } from 'onword';

export default film('The middle term', () => {
  const square = formula('(x + 1)^2');
  show(square);

  say`Multiply it out, ${() => square.to('x^2 + 2x + 1')}and a middle term appears.`;
});
