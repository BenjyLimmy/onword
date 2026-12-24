// When the same thing happens again and one change makes it end differently: name the change, then run the scene once more.
import { all, box, col, film, link, list, row, ruler, say, show, value } from 'onword';

export default film(
  'How do you order one pizza, and not two?',
  { colours: { order: 'blue', lost: 'red', works: 'green' } },
  () => {
    const minutes = value(0);
    const you = box('you', { icon: 'person' });
    const oven = list([], { label: 'pizzeria', capacity: 2, size: 'l' });
    const phone = link(you, oven);
    const clock = ruler({ from: 0, to: 15, unit: 'min', now: minutes });
    const fix = list([], { across: true, capacity: 2, label: 'the fix' });
    const order = (words) => {
      phone.send(words, { as: 'order' });
      oven.push(words, { as: 'order' });
      phone.reply('yes', { as: 'lost', lost: true });
    };
    const back = () => {
      all(you, oven, phone).reset();
      minutes.to(0);
    };
    const scene = row(you, oven);
    const stage = col(scene);
    show(stage, phone);
    say`You order a pizza. ${() => order('pizza')}It goes into the oven, but the answer gets lost.`;
    say`You ${() => {
      stage.add(clock);
      minutes.run(10);
    }}wait ten minutes, and you do not know whether it comes.`;
    say`Part one ${() => {
      stage.add(fix, { before: scene });
      fix.push('1. ask again');
    }}of the fix: you ask again.`;
    say`Once more ${back}from the start. ${() => order('pizza')}The same order, the same lost answer, ${() => minutes.run(10)}ten minutes.`;
    say`You ${() => {
      fix.at(1).as('works');
      phone.send('pizza', { as: 'order' });
      oven.push('pizza', { as: 'order' });
    }}ask again. Now there are two pizzas.`;
    say`Part two ${() => fix.push('2. same number')}is the same number on both orders.`;
    say`Once more ${back}from the start. ${() => order('no. 7')}Number seven, the lost answer, ${() => minutes.run(10)}ten minutes.`;
    say`You ${() => phone.send('no. 7', { as: 'order' })}ask again. The pizzeria ${() => {
      fix.at(2).as('works');
      oven.at(1).mark();
    }}has seven already, and ${() => phone.reply('yes')}only says yes. One pizza.`;
  },
);
