import { axes, film, say, show, value } from 'onword';

export default film('A queue under load', () => {
  const load = value(0.1);
  const plot = axes({ x: [0, 1], y: [0, 20], xLabel: 'load', yLabel: 'waiting time' });
  const curve = plot.curve((x) => 1 / (1 - x), { to: 0.95 });
  show(plot, curve, plot.dot(load, { on: curve }));

  say`A half full queue is quick. ${() => load.to(0.93)}Close to full, the wait explodes.`;
});
