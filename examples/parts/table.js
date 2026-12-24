// Every verb of a table, the way a film uses them.
import { ask, film, focus, link, number, row, say, show, table } from 'onword';

export default film(
  'A table and its index',
  { colours: { wanted: ['yellow', 'ivy'], index: 'blue', late: 'red', paid: 'green' } },
  () => {
    const users = table(
      ['row', 'name', 'city'],
      [
        [1, 'mia', 'Oslo'],
        [2, 'cho', 'Lima'],
        [3, 'gus', 'Rome'],
        [4, 'ivy', 'Cairo'],
        [5, 'ada', 'Paris'],
        [6, 'ben', 'Delhi'],
      ],
      { label: 'users' },
    );
    const read = number(0, { unit: 'row looked at|rows looked at' });
    show(row(users, read));
    say`To find Ivy, the database looks at ${() => users.walk(1, 4, (n) => read.to(n))}row after row, until ${() => users.at(4).as('wanted')}there she is.`;
    say`And then ${() => {
      users.at(4).as(null);
      users.walk(5, 6, (n) => read.to(n));
    }}it goes on, since there might be another.`;
    ask`Why not keep the names ${() => users.mark('name')}in order?`;
    const index = users.copy('name', 'row', { label: 'index', as: 'index' });
    say`So it takes ${() => show(row(index, users, read))}a copy of each name with its row number. ${() => index.sort()}Then it sorts the copy by name.`;
    const find = link(index.at('ivy → 4'), users.at(4), { as: 'wanted' });
    say`Look for Ivy ${() => read.to(0)}again. ${() => index.at('ivy → 4').as('wanted')}In the copy she is quick to find. ${() => {
      find.send('row 4');
      users.at(4).as('wanted');
      read.to(1);
    }}It goes straight to her row, the only one it has to look at.`;

    const orders = table(
      ['order', 'state', 'total'],
      [
        ['A-1', 'open', 40],
        ['A-2', 'open', 12500],
        ['A-3', 'open', 7],
      ],
      { label: 'orders' },
    );
    say`Tables change. ${() => show(orders)}Three orders are open. ${() => {
      orders.at(['A-2', 'state']).to('paid');
    }}One is paid. ${() => orders.push(['A-4', 'open', 85])}A new one comes in. ${() => orders.at([3, 'state']).to('late').as('late')}And one is late.`;
    say`Sort them ${() => orders.sort('total')}by what they are worth. ${() => orders.swap(1, 2)}Swap two rows by hand. ${() => orders.pop()}Drop the last one. ${() => orders.shift()}Drop the first one, and two are left.`;
    const visits = table(['visit', 'page'], [[1, 'home'], [2, 'cart'], '...', [1000000, 'help']], {
      label: 'visits',
    });
    say`Most tables ${() => show(visits)}are longer than a screen. ${() => focus(visits.at(4))}Only the end matters here. ${() => {
      focus();
      visits.to([[1, 'home'], '...', [1000000, 'help'], [1000001, 'home']]);
    }}New rows come in there, all the time.`;
  },
);
