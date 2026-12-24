import { add, ask, box, cells, film, link, pause, row, say, show } from 'onword';

// The viewer can say afterwards: a controller compares what is wanted with what is there, and makes what is missing.
export default film(
  'Why a deleted pod comes back',
  { colours: { running: 'green', order: 'blue' } },
  () => {
    const pods = cells(3, {
      columns: 1,
      label: 'pods of web',
      as: 'running',
      icon: 'cube',
      size: 'xl',
    });
    const you = box('you', { icon: 'person' });
    const order = link(you, pods);
    const line = row(pods);
    show(line);

    say`Three copies of web are running. ${() => {
      line.add(you);
      add(order);
      order.send('delete', { as: 'order' });
      pods.at(2).empty();
    }}Now you delete one of them.`;
    say`A few seconds later, ${() => pods.at(2).fill()}a new one is there.`;
    ask`I only deleted. So who ${() => pods.at(2).mark()}made that one?`;

    const ctl = box('controller', { icon: 'loop', sub: 'wants 3' });
    const makes = link(ctl, pods);
    say`A program that never stops looking: ${() => {
      line.add(ctl, { before: pods });
      add(makes);
    }}the controller.`;
    say`It counts the pods, and it knows how many ${() => ctl.mark('wants 3')}you want.`;
    say`Delete one again, ${() => {
      order.send('delete', { as: 'order' });
      pods.at(2).empty();
    }}and only two are left.`;
    say`The controller ${() => ctl.set({ sub: 'wants 3, sees 2' })}sees the difference.`;
    say`So it ${() => {
      makes.send('create', { as: 'order' });
      pods.at(2).fill();
    }}creates a new one.`;
    pause(1);
    say`Now there are three again, ${() => ctl.set({ sub: 'wants 3, sees 3' })}and it has nothing to do.`;
  },
);
