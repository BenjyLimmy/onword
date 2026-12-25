// When things come at one rate and are done at another: what waits grows by itself, and shrinks by itself.
import { box, film, link, row, say, show } from 'onword';

export default film(
  'Why a line is still there when the trouble is over',
  { colours: { order: 'blue', slow: 'red' } },
  () => {
    const guests = box('guests', { icon: 'users', size: 'l' });
    const cook = box('cook', { icon: 'user', size: 'l', sub: '3 a second' });
    const orders = link(guests, cook);
    const does = (served, as = null) => {
      cook.set({ sub: `${served} a second` }).as(as);
      orders.flow({ served });
    };
    const kitchen = row(guests, cook);
    show(kitchen, orders);
    orders.flow(2, { as: 'order', served: 3 });
    say`The guests send the cook two orders every second. The cook could do three, so nothing has to wait.`;
    say`Then the cook ${() => does(1, 'slow')}gets slow, and does only one a second. Still two come in.`;
    say`So one more is left over every second, and the line grows, though nobody orders more than before.`;
    say`Now the cook ${() => does(3)}is as fast as at the start. But the line is still there, and it goes away slowly, because new orders keep coming.`;
  },
);
