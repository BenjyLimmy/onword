// When several ways lead to the same thing, and one failure shows what each of them costs.
import {
  add,
  all,
  ask,
  box,
  col,
  film,
  link,
  list,
  row,
  say,
  show,
  table,
  text,
  think,
  zoom,
} from 'onword';

const colours = { order: 'blue', lost: 'red', late: 'yellow', good: 'green' };
export default film('Three ways to tell the baker', { colours }, () => {
  const [shop1, shop2, shop3] = [1, 2, 3].map(() => box('shop'));
  const bakers = [1, 2, 3].map(() => box('baker'));
  const second = box('second baker');
  const tray = list([], { label: 'tray', capacity: 1 });
  const call = link(shop1, bakers[0]);
  const note = link(shop2, tray);
  const both = link(shop3, second);
  const byCall = row(shop1, bakers[0], { label: 'a call' });
  const byTray = row(shop2, tray, bakers[1], { label: 'a tray' });
  const byTwo = row(shop3, second, bakers[2], { label: 'two bakers' });
  const ways = col(byCall, { align: 'start' });
  const bring = (way, line) => () => {
    ways.add(way);
    add(line);
  };
  const tell = (way, words, as) => () => way.add(text(words, { as }));
  const leave = () => {
    note.send('order', { as: 'order' });
    tray.push('order', { as: 'order' });
  };
  const bake = () => {
    both.send('order', { as: 'order' });
    second.as('good');
  };
  const costs = table(
    ['way', 'if the baker is out', 'price'],
    [
      ['a call', 'the order is lost', 'nothing'],
      ['a tray', 'the bread is late', 'a look now and then'],
      ['two bakers', 'it is on time', 'a second wage'],
    ],
  );
  show(ways, call);
  zoom(byCall);
  say`A shop can call its baker. ${bring(byTray, note)}${() => zoom()}It can leave a note in a tray. ${bring(byTwo, both)}Or pay two bakers.`;
  say`Now the baker ${() => all(...bakers).out()}is out for an hour.`;
  say`Nobody ${() => call.send('order', { as: 'order', lost: true })}takes the call, and the order ${tell(byCall, 'lost', 'lost')}is lost.`;
  say`The note ${leave}waits in the tray, and the bread ${tell(byTray, 'late', 'late')}is late.`;
  say`The second baker ${bake}starts at once, ${tell(byTwo, 'a second wage', 'late')}for a second wage.`;
  show(costs);
  ask`So which one do I take?`;
  think(5);
  say`That depends on what is late. For ${() => costs.at(2).mark()}bread, a tray will do. For ${() => costs.at(3).mark()}a wedding cake, pay two bakers.`;
});
