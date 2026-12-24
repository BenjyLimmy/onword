// When the question is how fast something changes: measure one step on its curve, and its height writes a second curve below.
import { add, axes, col, film, remove, say, show, value } from 'onword';

export default film('How fast was the walk?', { colours: { pace: 'teal' } }, () => {
  const walked = (x) => 300 + 100 * Math.min(x, 4) + 200 * Math.max(0, x - 7);
  const above = axes({ x: [0, 10], y: [0, 1400], yLabel: 'metres walked today' });
  const below = axes({
    x: [0, 10],
    y: [0, 400],
    xLabel: 'minutes',
    yLabel: 'metres in the last two minutes',
  });
  const now = value(2);
  const way = above.curve(walked);
  const start = above.dot(() => now.now - 2, { on: way });
  const end = above.dot(now, { on: way });
  const step = above.step(start, end, { across: '2 min' });
  const pace = below.curve((x) => walked(x) - walked(x - 2), { from: 2, upTo: now, as: 'pace' });
  const tip = below.dot(now, { on: pace, as: 'pace' });

  show(col(above, below), way);
  say`This line climbs with every metre. How fast was the walk? Take two minutes ${() => add(start, end, step)}of it, and look how far it climbs.`;
  say`Write that height ${() => add(pace, tip, { from: step.at('up'), copy: true })}down here. Now do the same ${() => now.run(10)}for every moment of the walk.`;
  say`Four minutes on foot, a rest on a bench, and then a run for the bus. The metres ${() => remove(above)}can go now, and the pace stays.`;
});
