// When the same crash hits two designs and only one of them loses something: one under the other, step by step.
import { ask, col, film, say, show, system } from 'onword';

export default film(
  'How does a shop never forget a bill?',
  {
    colours: {
      order: ['blue', 'new'],
      bill: 'yellow',
      lost: 'red',
      good: 'green',
    },
  },
  () => {
    const disk = { icon: 'database', holds: { orders: null } };
    const mail = { icon: 'mail', holds: 1 };
    const sends = system(
      'the shop sends the bill',
      { shop: { icon: 'server', runs: ['save(order)', 'send(bill)'] }, disk, mail },
      { ways: { 'save(order)': 'orders', 'send(bill)': 'mail' } },
    );
    const saves = system(
      'the shop saves the bill',
      {
        shop: { icon: 'server', runs: ['save(order)', 'save(bill)'] },
        disk: { ...disk, holds: { orders: null, bills: null } },
        mail,
      },
      { ways: { 'save(order)': 'orders', 'save(bill)': 'bills' } },
    );
    show(sends);
    say`A shop saves ${() => sends.run('save(order)', 'new')}your order. Next it would send you the bill.`;
    say`But here ${() => sends.at('shop').set({ state: 'no' })}it crashes. Nobody else knew of the bill, ${() => sends.set({ sub: 'no bill', as: 'lost' })}so you never get one.`;
    ask`And if ${() => show(col(sends, saves))}it does not send the bill itself?`;
    say`It saves the order, ${() => {
      sends.out();
      saves.run('save(order)', 'new');
    }}as before.`;
    say`And it saves the bill, ${() => saves.run('save(bill)', 'bill')}which is still to be sent.`;
    say`The same ${() => saves.at('shop').set({ state: 'no' })}crash. But the bill is on the disk.`;
    say`A postman ${() => saves.add('postman', { icon: 'person', between: ['bills', 'mail'] })}looks there every minute. He finds the bill ${() => saves.send('bill', ['bills', 'postman', 'mail'])}and sends it.`;
    say`One crash, two ends: ${() => {
      sends.back();
      saves.set({ sub: 'the bill arrives', as: 'good' });
    }}what must not get lost is written down first.`;
  },
);
