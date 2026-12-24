import { box, film, grid, icon, ruler, say, show, value } from 'onword';
export default film(
  'Waiting longer',
  { colours: { retry: 'red', request: 'blue', wait: 'yellow' } },
  () => {
    const even = [0, 1, 3, 7, 15];
    const random = {
      A: [0, 0.6, 2.1, 5.3, 9.8],
      B: [0, 0.9, 2.4, 3.9, 11.4],
      C: [0, 0.4, 2.2, 5.6, 12.9],
    };
    const j = value(0);
    const names = ['A', 'B', 'C'];
    const phones = names.map((n) => box(n, { icon: 'phone', size: 's' }));
    const lanes = names.map((n) =>
      ruler({ from: 0, to: 20, unit: 'seconds', ticks: n === 'C' ? undefined : false }),
    );
    const at = (n, k) => () => even[k] + j.now * (random[n][k] - even[k]);
    const go = (k) =>
      names.forEach((n, i) => {
        if (k) lanes[i].span(at(n, k - 1), at(n, k), `${2 ** (k - 1)} s`, { as: 'wait' });
        lanes[i].put(icon('mail', { size: 's', as: k ? 'retry' : 'request' }), at(n, k));
      });
    go(0);
    show(grid(2, ...lanes.flatMap((l, i) => [phones[i], l])));
    say`Three phones wait longer each time: ${() => go(1)}one second, ${() => go(2)}then two, ${() => go(3)}then four, ${() => go(4)}then eight. All of them come back together.`;
    say`So each one picks ${() => j.run(1)}a random moment within its wait, and the crowd is spread.`;
    const r = ruler({ from: 0, to: 20, unit: 's' });
    r.event(at('A', 4), 'last try of A', { as: 'request' });
    r.event(at('B', 4), 'last try of B', { as: 'retry' });
    show(r);
    say`Now back ${() => j.run(0)}they meet again at fifteen.`;
  },
);
