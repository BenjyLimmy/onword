// When something that others keep using is stopped, and begins anew: who is turned away meanwhile, and what is different after it.
import { add, box, cells, col, film, link, row, say, show } from 'onword';

export default film(
  'Why switching it off and on again helps',
  { colours: { guest: 'blue', works: 'green', trouble: 'red' } },
  () => {
    const guests = box('guests', { icon: 'users' });
    const clerk = box('clerk', { icon: 'user' });
    const machine = box('ticket machine', { as: 'works' });
    const memory = cells(6, { label: 'its memory' }).empty();
    const buys = link(guests, machine);
    const button = link(clerk, machine);
    const shop = col(machine);
    const stage = row(guests, shop);
    show(stage, buys);
    buys.flow(1.5, { as: 'guest', served: 2 });
    say`Guests buy tickets from a machine. For each one ${() => shop.add(memory)}it keeps a note in its memory. ${() => memory.fill(4)}It never throws one away.`;
    say`When the memory ${() => {
      memory.fill(6, { as: 'trouble' });
      machine.set({ sub: 'searches' });
      buys.flow({ served: 0.5 });
    }}is full, every ticket takes long. The guests wait in a line.`;
    say`Here ${() => {
      stage.add(clerk);
      add(button);
    }}comes a clerk, who ${() => {
      button.send('off', { as: 'trouble' });
      machine.set({ state: 'ghost', sub: 'off' });
      memory.reset();
      buys.flow({ refused: true });
    }}switches it off. The notes are gone with it, and whoever comes now is turned away.`;
    say`And the clerk ${() => {
      button.send('on');
      machine.reset();
      buys.flow({ served: 2 });
    }}switches it on again. Nothing was repaired. But its memory is empty, and so it is as fast as on the first day.`;
  },
);
