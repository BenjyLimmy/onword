// Every verb of axes that the derivative film does not need: bending curves, areas, data, places, windows.
import {
  add,
  axes,
  box,
  film,
  link,
  number,
  remove,
  row,
  say,
  show,
  text,
  value,
  zoom,
} from 'onword';

export default film(
  'What curves can say',
  { colours: { supply: 'blue', demand: 'red', energy: 'yellow', measured: 'purple' } },
  () => {
    const ax = axes({ x: [0, 10], y: [0, 100], xLabel: 'pieces', yLabel: 'price' });
    const up = ax.curve((x) => 10 + 8 * x, { as: 'supply', label: 'supply' });
    const down = ax.curve((x) => 90 - 7 * x, { as: 'demand', label: 'demand' });
    const meet = ax.dot(16 / 3, 158 / 3, { label: 'the price', drop: 1 });
    show(ax);
    say`${() => add(up)}The more a thing costs, the more of it is made. ${() => add(down)}The more it costs, the fewer people want it.`;
    say`${() => add(meet)}Where the two lines cross, everything made is sold.`;
    say`${() => {
      down.to((x) => 110 - 7 * x);
      meet.set({ x: 20 / 3, y: 190 / 3 });
    }}Now everyone wants one. The old line stays behind, faint, and the price climbs.`;
    const why = box('a film made it famous', { size: 's' });
    say`${() => {
      show(row(ax, why));
      add(link(why, down.at(8.5)));
    }}Something moved it, ${() => down.mark()}and the whole line moved.`;

    const day = axes({
      x: [0, 24],
      y: [-2, 4],
      xLabel: 'hour',
      yLabel: 'kilowatt',
      xUnit: 'h',
      yUnit: 'kW',
    });
    const until = value(6);
    const sun = day.curve((t) => 3.2 * Math.sin((Math.PI * (t - 6)) / 12), { as: 'energy' });
    const sum = day.area(6, until, { as: 'energy' });
    const total = number(() => sum.total, { unit: 'kWh', digits: 1 });
    show(row(day, total));
    say`${() => add(sun)}This is the power of a roof over one day; below the line it would take instead of give.`;
    say`${() => {
      add(sum);
      until.run(18);
    }}Add up every moment from six to six, and the area is the energy.`;
    const sky = text('clear sky', { size: 's' });
    const seen = day.points(
      [
        [7, 1],
        [9, 2.1],
        [11, 3.3],
        [13, 2.9],
        [15, 2.4],
        [17, 0.6],
      ],
      { as: 'measured' },
    );
    say`${() => {
      remove(sum);
      add(seen);
    }}The meter gave these six numbers. ${() => {
      seen.at(3).mark();
    }}Eleven o'clock was better than the curve.`;
    say`${() => zoom(seen.at(3), 5)}Seen from close by, the gap is small. ${() => seen.at(3).hold(sky, { side: 'top' })}The sky was clear.`;
    say`${() => {
      remove(sky);
      zoom();
    }}${() =>
      seen.to([
        [7, 0.4],
        [9, 1.2],
        [11, 1.6],
        [13, 1.5],
        [15, 1.1],
        [17, 0.3],
        [18, 0.1],
      ])}The next day it rained, and every point sank.`;
  },
);
