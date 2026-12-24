// Every verb of formula, the way a film uses them.
import {
  add,
  ask,
  box,
  cells,
  col,
  film,
  focus,
  formula,
  number,
  row,
  say,
  show,
  value,
} from 'onword';

export default film(
  'Where six comes from',
  { colours: { gap: 'yellow', speed: 'green', quick: 'blue' } },
  () => {
    const early = box('3 s, 9 m');
    const late = box('5 s, 25 m');
    show(col(early, late));
    const work = formula('(25 - 9) / (5 - 3)');
    say`Two moments of a car. ${() => add(work, { from: [early, late], copy: true })}Distance over time gives its speed.`;
    say`Sixteen metres in two seconds ${() => work.to('(25 - 9) / (5 - 3) = \\speed{8}')}is eight metres per second.`;

    const h = value(2);
    say`${() => work.to('(up - 9) / (at - 3) = \\speed{slope}', { up: () => (3 + h.now) ** 2, at: () => 3 + h.now, slope: () => 6 + h.now })}Bring the second moment closer, ${() => {
      late.to('4 s, 16 m');
      h.to(1);
    }}and the speed becomes seven.`;
    say`Closer still, ${() => {
      late.to('3.1 s, 9.61 m');
      h.to(0.1);
    }}a tenth of a second apart, it is six point one.`;

    show(work);
    say`Now give the gap a name ${() => work.to('((3 + \\gap{h})^2 - 3^2) / \\gap{h}')}and call it h.`;
    say`Multiply ${() => work.to('(9 + 6\\gap{h} + \\gap{h}^2 - 9) / \\gap{h}')}out the square. The nines ${() => work.cancel('9')}cancel.`;
    say`What is left ${() => work.to('(6\\gap{h} + \\gap{h}^2) / \\gap{h}')}can be divided by h, ${() => work.to('6 + \\gap{h}')}and six plus h remains.`;
    say`When the gap is nothing, ${() => work.to('\\speed{6}')}that is six.`;

    const page = cells(100, { columns: 10, label: 'one page' });
    const one = formula('0.99 * 0.99');
    const left = value(1);
    const chance = number(() => 100 * 0.99 ** left.now, { unit: '%' });
    page.empty();
    const odds = col();
    show(row(odds, page));
    say`A page waits for every server that it asks. One server ${() => {
      page.at(1).fill({ as: 'quick' });
      odds.add(chance);
    }}is quick ninety-nine times in a hundred.`;
    say`Two are both quick ${() => {
      page.at(2).fill({ as: 'quick' });
      odds.add(one, { before: chance });
      left.set(2);
    }}a little less often.`;
    say`Every extra server ${() => {
      one.to('0.99^k', { k: left });
      page.fill(left, { as: 'quick' });
      left.to(100);
    }}multiplies by the same number, and the chance keeps shrinking.`;
    ask`And what is ${() => chance.mark()}the rest, up to a hundred?`;
    say`The rest ${() => one.to('1 - 0.99^100 ~= 0.63')}is sixty-three in a hundred. ${() => {
      one.mark('0.63');
      focus(one.at('0.63'));
    }}So most pages wait for a slow one.`;
  },
);
