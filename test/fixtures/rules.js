// Every rule of time and layout once. It is made for the tests, hurries on purpose, and is no example to copy.
import {
  add,
  ask,
  box,
  cells,
  col,
  film,
  focus,
  icon,
  link,
  number,
  pause,
  remove,
  row,
  say,
  show,
  text,
  value,
} from 'onword';

export default film(
  'Every rule once',
  { colours: { order: 'blue', done: ['green', 'paid'], late: 'red' } },
  () => {
    const shop = box('shop', { icon: 'package' });
    const bank = box('bank', { icon: 'database' });
    const total = number(0, { unit: 'order|orders', size: 'l' });
    const shelf = cells(12, { columns: 4, label: 'orders today' });
    shelf.empty();
    const asks = link(shop, bank);
    show(row(shop, bank));

    say`A shop sends ${() => {
      asks.send('paid?', { as: 'order' });
      bank.set({ sub: 'looks it up' });
    }}one question to its bank. ${() => {
      asks.reply('paid');
      shop.set({ state: 'ok' });
    }}The answer comes back.`;
    say`Now ${() => show(row(col(shop, bank), shelf, total))}count a whole day of them.`;
    say`${() => {
      shelf.fill(12, { as: 'done' });
      total.to(12);
    }}Twelve orders arrive one after the other, and each of them has to be paid.`;
    ask`What happens when one is late?`;
    say`Its ${() => shelf.at(7).as('late')}square turns red, ${() => shelf.mark(7)}and somebody has to look at it.`;

    const key = icon('key', { label: 'the key', as: 'order' });
    say`${() => {
      shelf.at(7).as('done');
      remove(total);
    }}Paid at last. ${() => add(key)}The shop also has a key, ${() => shop.hold(key)}and it keeps it.`;

    const load = value(1);
    const half = text('one server');
    const rest = number(() => 100 / load.now, { unit: '%', as: 'order' });
    say`Last, ${() => show(col(half, rest))}one thing that depends on another. ${() => load.to(4)}Four servers share the work of one, and each gets a quarter of it.`;
    pause(0.5);
    say`${() => half.to('four servers')}So the number and the words ${() => focus(rest)}say the same.`;
  },
);
