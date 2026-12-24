// When a copy is made of an original, one after the other, and the point is what stays the same and what differs.
import { add, code, film, grid, link, say, show } from 'onword';

const terms = {
  b71: 'bee seven one',
  c09: 'see zero nine',
  '4e2': 'four ee two',
  '7c5': 'seven see five',
  '8d1': 'eight dee one',
  '2fa': 'two eff ay',
};
export default film(
  'Why a copied commit gets a new name',
  { colours: { fresh: ['green', '7c5', '2fa'], same: 'blue' }, terms },
  () => {
    const mine = [
      { name: '4e2', after: 'b71', change: 'try three times' },
      { name: '8d1', after: '4e2', change: 'a test for it' },
    ];
    const card = ({ name, after, change }) =>
      code('text', `after ${after}\n+ ${change}`, { label: name, size: 'l' });
    const old = mine.map(card);
    const order = link(old[1], old[0]);
    const all = grid(2, old[0]);
    const copies = [];
    const copy = (i) => {
      copies[i] = all.add(card(mine[i]), { from: old[i], copy: true });
    };
    const follow = (i, after) => {
      copies[i].to(`after ${after}\n+ ${mine[i].change}`);
      if (i) add(link(copies[i], copies[i - 1]));
    };
    show(all);
    say`Each commit holds a change, ${() => {
      all.add(old[1]);
      add(order);
    }}and the name of the one before it. ${() => copy(0)}To move them, git copies the first one.`;
    say`The change ${() => {
      for (const commit of [old[0], copies[0]]) commit.at('+ try three times').as('same');
    }}stays the same. ${() => follow(0, 'c09')}But it now comes after another commit, ${() => copies[0].set({ label: '7c5' })}and that gives it another name.`;
    say`Then ${() => copy(1)}the second one. ${() => follow(1, '7c5')}It has to name the new first one, ${() => copies[1].set({ label: '2fa' })}so its own name changes too.`;
    say`Same work, new names, ${() => {
      for (const commit of old) commit.out();
    }}and the old ones are left behind.`;
  },
);
