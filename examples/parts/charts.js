import { add, axes, film, row, say, show, value } from 'onword';
export default film(
  'Two limits',
  { colours: { memory: 'blue', processor: 'purple', limit: 'yellow' } },
  () => {
    const a = axes({
      x: [0, 10],
      y: [0, 1.4],
      xLabel: 'time since the start',
      yLabel: 'memory in use',
      xUnit: 's',
      yUnit: 'Gi',
    });
    const b = axes({
      x: [0, 10],
      y: [0, 1100],
      xLabel: 'time since the start',
      yLabel: 'processor time',
      xUnit: 's',
      yUnit: 'millicores',
    });
    const cap = a.level(1, 'limit 1 Gi', { as: 'limit' });
    const used = a.curve(
      [
        [0, 0.35],
        [3.5, 1.1],
        [3.6, 0],
        [5, 0],
        [5.1, 0.3],
        [10, 0.6],
      ],
      { as: 'memory', label: 'memory in use' },
    );
    const core = b.level(1000, '1 core');
    const half = b.level(500, 'limit 500 millicores', { as: 'limit' });
    const t = value(0);
    const wants = b.curve(
      [
        [0, 300],
        [4, 800],
        [10, 800],
      ],
      { upTo: t, label: 'what it wants' },
    );
    const gets = b.curve((x) => Math.min(500, 300 + 125 * x), {
      upTo: t,
      as: 'processor',
      label: 'what it gets',
    });
    const held = b.area(1.6, t, { under: wants, over: gets, as: 'processor' });
    show(row(a, b));
    say`Both have ${() => add(cap)}a limit. Memory climbs over it ${() => add(used)}and the container is killed at once, then started again.`;
    say`A processor ${() => add(core)}has a thousand millicores, ${() => add(half)}and the limit is half of that.`;
    say`Now ${() => {
      add(wants, gets);
      t.run(6);
    }}the container wants eight hundred, and it gets five hundred.`;
    say`The rest ${() => {
      add(held);
      t.run(10);
    }}is held back, for as long as it wants too much.`;
  },
);
