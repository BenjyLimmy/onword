import { all, ask, col, film, histogram, list, number, pause, row, say, show, text } from 'onword';

// The viewer can say afterwards: every look at the middle throws away half of what is left,
// so a million sorted numbers are down to the last one after about twenty looks.

const SMALL = [3, 8, 12, 17, 21, 26, 34, 39, 45, 52, 58, 63, 71, 80, 94];
const MILLION = 1_000_000;

/** How many of a million numbers are still possible, at most, after so many looks at the middle. The last one is the one we want. */
const leftAfter = (looks) => Math.max(1, Math.floor(MILLION / 2 ** looks));

export default film(
  'Why binary search is fast',
  { colours: { looked: 'yellow', left: 'blue', found: 'green' } },
  () => {
    const counter = (way) => number(0, { unit: `look, ${way}|looks, ${way}`, size: 'l' });

    // Fifteen numbers, one after the other.
    const wanted = text('Where is 58?', { size: 'l' });
    const front = list(SMALL, { across: true });
    const page = col(front);
    const slow = counter('one after the other');
    show(page);
    say`Here are fifteen numbers, sorted from small to large. Where is ${() => page.add(wanted, { before: front })}fifty-eight?`;
    say`A program can look at only ${() => page.add(slow)}one number at a time.`;
    const takeEach = (n) => {
      slow.to(n);
      if (n > 1) front.at(n - 1).out();
    };
    say`The simple way starts at the front ${() => front.walk(1, 11, takeEach)}and looks at one after the other.`;
    say`Eleven looks, ${() => front.at(11).as('found')}and there it is.`;
    ask`But the numbers ${() => front.mark()}are sorted. Does that not help?`;

    // The same fifteen, always the middle.
    const middle = list(SMALL, { across: true, as: 'left' });
    const fast = counter('always the middle');
    const look = (place, count) => {
      middle.at(place).as('looked');
      fast.to(count);
    };
    say`It does. Here are ${() => page.add(middle, fast)}the same numbers again.`;
    say`This time, the first look goes ${() => look(8, 1)}to the middle: thirty-nine.`;
    say`Fifty-eight is larger. So everything ${() => middle.at([1, 8]).out()}up to here is out, eight numbers with one look.`;
    say`Seven are left, ${() => look(12, 2)}and their middle is sixty-three.`;
    say`That is too large, ${() => middle.at([12, 15]).out()}so this end goes as well.`;
    say`Three are left, ${() => look(10, 3)}and their middle is fifty-two.`;
    say`Too small, ${() => middle.at([9, 10]).out()}so two more are out.`;
    say`Only one is left, ${() => {
      fast.to(4);
      middle.at(11).as('found');
    }}and it is fifty-eight.`;
    ask`Eleven looks or four. ${() => all(slow, fast).mark()}Does that matter?`;

    // A million: one bar for the start and one after each look, as high as what is left then.
    const heights = (looks) =>
      Array.from({ length: 20 }, (_, i) => (i <= looks ? leftAfter(i) : 0));
    const halves = histogram({
      from: 0,
      to: 20,
      step: 1,
      label: 'looks at the middle',
      as: 'left',
    });
    const slowMillion = counter('one after the other');
    const fastMillion = counter('always the middle');
    const left = number(MILLION, { unit: 'number left|numbers left', size: 'l', as: 'left' });
    const lookTo = (looks) => {
      fastMillion.to(looks);
      left.to(leftAfter(looks));
      halves.to(heights(looks));
    };
    const counters = row(fastMillion);
    const million = col(left);
    say`Not for fifteen numbers. ${() => show(million)}So take a million.`;
    say`One look at the middle, ${() => {
      million.add(counters);
      lookTo(1);
    }}and half of them are out.`;
    say`The second look ${() => {
      million.add(halves, { before: counters });
      lookTo(2);
    }}throws away half of the rest.`;
    say`The third ${() => lookTo(3)}does it again.`;
    say`After ten looks, ${() => lookTo(10)}fewer than a thousand are left.`;
    say`After sixteen, ${() => lookTo(16)}only fifteen are left.`;
    say`That is our small list, ${() => {
      lookTo(20);
      left.as('found');
    }}and it needs four more looks.`;
    say`So for a million numbers, ${() => fastMillion.mark()}twenty looks are always enough.`;
    say`One after the other, ${() => {
      counters.add(slowMillion, { before: fastMillion });
      slowMillion.to(MILLION);
    }}each look throws away a single number. That can take a million looks.`;
    say`In the middle, ${() => halves.mark()}each look throws away half of what is left.`;
    say`That is why ${() => fastMillion.mark()}twenty are enough.`;
    pause(1);
  },
);
