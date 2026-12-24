// When a picture grows by the same step a few times, and a formula then says it for every number.
import { col, custom, film, formula, number, row, say, show, value } from 'onword';

export default film('How many handshakes', { colours: { fresh: 'blue' } }, () => {
  const n = value(1);
  const party = custom({
    w: 880,
    h: 880,
    state: { n, apart: 0, fresh: 1 }, // fresh: how much the newest guest stands out
    draw(pen, s) {
      const last = Math.ceil(s.n) - 1;
      const there = s.n - last;
      const dot = Math.min(1, there * 3);
      const reach = Math.max(0, there * 1.5 - 0.5); // the newest guest comes, then shakes hands
      const at = (i) => [
        440 + 380 * Math.sin((2 * Math.PI * i) / s.n),
        440 - 380 * Math.cos((2 * Math.PI * i) / s.n),
      ];
      const arm = (i, j, long) => {
        const line = { width: 'bold', upTo: long };
        pen.line(...at(i), ...at(j), { ...line, stroke: 'muted' });
        if (Math.max(i, j) < last) return;
        pen.line(...at(i), ...at(j), { ...line, stroke: 'blue', alpha: s.fresh });
      };
      const shake = (i, j) => {
        const half = 0.5 - 0.2 * s.apart;
        arm(i, j, half);
        arm(j, i, half);
      };
      const reachOut = (i, j) => arm(i, j, i === last ? reach : 1);
      const greet = reach < 1 ? reachOut : shake;
      for (let i = 1; i <= last; i++) for (let j = 0; j < i; j++) greet(i, j);
      for (let i = 0; i < last; i++) pen.circle(...at(i), 38, { fill: 'ink' });
      pen.circle(...at(last), 38 * dot, { fill: 'ink' });
      if (last) pen.circle(...at(last), 38 * dot, { fill: 'blue', alpha: s.fresh });
    },
  });
  const sum = formula('1 + 2', { size: 'xl' });
  const pairs = () => (Math.round(n.now) * (Math.round(n.now) - 1)) / 2;
  const count = number(pairs, { unit: 'handshake|handshakes', size: 'xl' });
  const says = col();
  const guest = (k, change) => {
    n.to(k);
    change();
  };
  show(row(party, says));
  say`One guest, nobody to greet. ${() => guest(2, () => says.add(count))}The second one shakes one hand. ${() => guest(3, () => says.add(sum))}The third shakes two, and that makes three. ${() => guest(4, () => sum.to('1 + 2 + 3'))}The fourth shakes three, and that makes six.`;
  say`Now ${() => party.to({ apart: 1, fresh: 0 })}let each of n guests hold out a hand to every other one. ${() => sum.to('n (n - 1)')}That makes n times n minus one hands.`;
  say`But it takes two hands ${() => {
    party.to({ apart: 0 });
    sum.to('(n (n - 1)) / 2');
  }}to make one handshake, so half of that.`;
  say`And now the party can be of any size. ${() => n.to(8)}Eight guests shake hands twenty-eight times. ${() => n.to(12)}Twelve guests, sixty-six times.`;
});
