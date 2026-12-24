// When nearly everything is thrown away in a few steps: searching, guessing, looking for the bad change.
import { bars, cells, col, film, row, say, show } from 'onword';

export default film(
  'Six questions for sixty-four numbers',
  { colours: { left: 'blue', asked: 'yellow', found: 'green' } },
  () => {
    const numbers = cells(64, { columns: 8, size: 's', as: 'left' });
    const more = cells(64, { columns: 8, size: 's', as: 'left' });
    const all = col(numbers);
    const left = bars([64], { label: 'numbers left, question after question', as: 'left' });
    const stage = row(all);
    const out = (from, to, still) => {
      numbers.at([from, to]).out();
      left.push(still);
    };
    const asked = (from, to) => numbers.at([from, to]).as('asked');
    show(stage);
    say`Guess one of sixty-four numbers. ${() => asked(33, 64)}Over thirty-two? ${() => {
      stage.add(left);
      out(1, 32, 32);
      numbers.at([33, 64]).as('left');
    }}Yes, so half of them are out.`;
    say`More ${() => asked(49, 64)}than forty-eight? ${() => out(49, 64, 16)}No, and half of the rest is gone.`;
    say`Every answer ${() => out(41, 48, 8)}does the same. Eight are left, ${() => out(33, 36, 4)}four, ${() => out(39, 40, 2)}two, ${() => out(38, 38, 1)}one.`;
    say`Six questions, ${() => {
      numbers.at(37).as('found');
      left.at(-1).as('found');
    }}and it is thirty-seven.`;
    say`Now take ${() => all.add(more)}twice as many numbers. ${() => {
      more.out();
      left.insert(1, 128);
    }}One more question, and the new half is gone as well.`;
  },
);
