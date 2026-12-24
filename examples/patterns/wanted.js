// When somebody wants a state, something always differs from it, and the difference is removed again and again.
import {
  add,
  box,
  brace,
  cells,
  col,
  film,
  formula,
  link,
  remove,
  row,
  say,
  show,
  value,
} from 'onword';

export default film(
  'How a shelf stays full',
  { colours: { wanted: 'yellow', there: 'green', missing: 'red' } },
  () => {
    const want = value(6);
    const there = value(6);
    const nine = { columns: 9 };
    const wish = cells(9, { ...nine, label: 'wanted' }).fill(want, { as: 'wanted' });
    const shelf = cells(9, { ...nine, label: 'on the shelf' }).fill(there, { as: 'there' });
    const sum = formula(String.raw`\wanted{w} - \there{t} = \missing{d}`, {
      w: want,
      t: there,
      d: () => want.now - there.now,
      size: 'xl',
    });
    const baker = box('baker', { icon: 'person' });
    const brings = link(baker, shelf);
    let gap;
    const lack = (from, to) => {
      gap = add(brace(shelf.at([from, to]), 'missing', { as: 'missing' }));
    };
    const bakes = (loaves) => {
      brings.send(loaves, { as: 'there' });
      remove(gap);
      there.to(want.now);
    };
    const stock = col(shelf);
    const shop = row(stock, { align: 'end' });
    const all = col(shop);
    show(all);
    say`Six loaves lie on the shelf, ${() => stock.add(wish, { before: shelf })}as many as the bakery wants.`;
    say`${() => there.to(4)}Somebody buys two. ${() => lack(5, 6)}Two are missing.`;
    say`So ${() => {
      shop.add(baker);
      bakes('2 loaves');
    }}the baker makes two more, and brings them.`;
    say`${() => there.to(1)}Five are sold at once. ${() => all.add(sum)}Six wanted, one there: ${() => lack(2, 6)}five are missing, ${() => bakes('5 loaves')}and five are brought.`;
    say`On Saturday ${() => want.to(9)}the bakery wants nine. Nobody bought anything, ${() => lack(7, 9)}and still three are missing, ${() => bakes('3 loaves')}so three are brought.`;
    say`The baker ${() => there.to(5)}never asks what happened, only ${() => lack(6, 9)}what is missing.${() => bakes('4 loaves')}`;
  },
);
