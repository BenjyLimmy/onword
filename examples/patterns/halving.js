// When nearly everything is thrown away in a few steps: searching, guessing, looking for the bad change.
import { cells, film, number, row, say, show } from 'onword';

const settings = { colours: { left: 'blue', asked: 'yellow', found: 'green' } };

export default film('Six questions for sixty-four numbers', settings, () => {
  const numbers = cells(64, { columns: 8, as: 'left' });
  const count = number(1, { unit: 'question|questions', size: 'xl' });
  const stage = row(numbers);
  const asks = (from, to) => numbers.at([from, to]).as('asked');
  const keeps = (from, to, questions) => {
    numbers.keep([from, to]);
    numbers.at([1, to - from + 1]).as('left');
    count.to(questions);
  };
  show(stage);
  say`Think of one of these sixty-four numbers. Is it ${() => asks(33, 64)}over thirty-two?`;
  say`Yes, ${() => {
    stage.add(count);
    keeps(33, 64, 1);
  }}so half of them are gone.`;
  say`Over ${() => asks(17, 32)}forty-eight? No, ${() => keeps(1, 16, 2)}and half of the rest is gone.`;
  say.quick`Every answer ${() => keeps(1, 8, 3)}does the same. Eight are left, ${() => keeps(5, 8, 4)}four, ${() => keeps(1, 2, 5)}two, ${() => keeps(1, 1, 6)}one.`;
  say`Six questions, ${() => numbers.at(1).as('found')}and it is thirty-seven.`;
  say`Now take ${() => {
    numbers.to(128);
    numbers.at([1, 128]).as('left');
    count.to(0);
  }}twice as many numbers.`;
  say`One question, ${() => keeps(65, 128, 1)}and you are back at sixty-four. So ${() => count.to(7)}seven are enough.`;
});
