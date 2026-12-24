// When three things you can follow stand for hundreds: they stay in sight while the others gather round them.
import { add, axes, cells, col, film, number, row, say, show, value } from 'onword';

export default film(
  'Why the hotel changes a battery every day',
  { colours: { empty: 'red', first: 'blue' } },
  () => {
    const n = value(1);
    const doors = cells(1, { size: 'xl', icon: 'lock', label: 'door locks' });
    const days = number(() => 365 / n.now, {
      unit: 'day to the next empty one|days to the next empty one',
      digits: 0,
      size: 'l',
    });
    const ax = axes({
      x: [0, 365],
      y: [0, 380],
      xLabel: 'doors',
      yLabel: 'days',
      xTicks: [100, 200, 365],
      yTicks: [122, 365],
    });
    const curve = ax.curve((x) => 365 / x, { from: 1, upTo: n });
    const here = ax.dot(n, { on: curve, as: 'empty' });
    const flat = (k) => doors.at(k).as('empty');
    const many = () => {
      doors.at(2).as('first');
      doors.to(365);
      n.run(365);
    };
    const three = () => {
      doors.to(3);
      doors.at([1, 3]).as('first');
      n.to(3);
    };
    const all = row(doors);
    doors.at(1).as('first');
    show(all);
    say`The battery of a door lock ${() => {
      all.add(col(days, ax));
      add(curve, here);
    }}lasts a year. ${three}With three doors, ${() => flat(2)}one goes flat every four months.`;
    say`A hotel ${many}has three hundred and sixty-five of the same locks. Your three are still there, no worse than before.`;
    say`But somewhere ${() => flat(142)}in the house one goes flat today, ${() => flat(260)}one tomorrow, ${() => flat(91)}one the day after, ${() => flat(306)}and so on, every single day.`;
  },
);
