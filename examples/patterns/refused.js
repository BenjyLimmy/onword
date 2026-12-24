// When something is looked at and refused, and the reason must be seen at the place that refuses it.
import { box, col, film, link, list, row, say, show, table } from 'onword';

export default film(
  'Why a copied ticket does not get you in',
  { colours: { ticket: 'blue', used: 'yellow', refused: 'red' } },
  () => {
    const ann = box('Ann', { icon: 'person', sub: 'A7' });
    const bob = box('Bob', { icon: 'person', sub: 'no ticket' });
    const hall = list([], { label: 'in the hall', capacity: 3 });
    const door = table(
      ['ticket', 'came in'],
      [
        ['A5', '-'],
        ['A6', '-'],
        ['A7', '-'],
        ['A8', '-'],
      ],
      { label: 'the list at the door' },
    );
    const annShows = link(ann, door.at(3));
    const bobShows = link(bob, door.at(3));
    const looks = () => door.walk(1, 3);
    const copy = () => {
      link(ann, bob).send('A7', { as: 'ticket' });
      bob.set({ sub: 'A7' });
    };
    const letIn = () => {
      stage.add(hall);
      link(door, hall).send('Ann');
      hall.push('Ann');
    };
    const refuse = () => {
      bobShows.reply('A7', { as: 'refused' });
      bob.set({ state: 'no' });
    };
    const people = col(ann);
    const stage = row(people);
    show(stage);
    say`Ann has ticket A7. ${() => people.add(bob)}Here is Bob, and he ${copy}gets a perfect copy of it.`;
    say`At the door ${() => stage.add(door)}lies a list of all tickets.`;
    say`Ann is first. ${() => annShows.send('A7', { as: 'ticket' })}The door looks ${looks}for A7 in its list. Nobody came in with it, so ${() => door.at([3, 'came in']).to('19:02').as('used')}the time is written down, ${letIn}and Ann may go into the hall.`;
    say`Now Bob ${() => bobShows.send('A7', { as: 'ticket' })}shows A7. ${looks}The door looks again. The copy is perfect, ${() => door.at(3).as('refused')}but A7 is in already, ${refuse}and the ticket comes back.`;
  },
);
