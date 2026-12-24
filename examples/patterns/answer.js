// The last ten seconds: the opening picture comes back, and what changes in it answers the question of the title.
import { add, ask, axes, brace, film, list, say, show, value } from 'onword';

export default film(
  'Why does the lift always come from above?',
  { colours: { you: 'yellow', above: 'red', below: 'blue' } },
  () => {
    const ax = axes({
      x: [0, 54],
      y: [0, 11],
      yLabel: 'floor',
      xLabel: 'time',
      xTicks: false,
      yTicks: [1, 2, 5, 10],
    });
    const lift = ax.curve(
      [
        [0, 10],
        [9, 1],
        [18, 10],
        [27, 1],
        [36, 10],
        [45, 1],
        [54, 10],
      ],
      { label: 'lift' },
    );
    const you = ax.curve(() => 2, { as: 'you', label: 'you' });
    show(ax, you);
    say`You wait on the second floor. ${() => add(lift)}The lift goes up and down all day, and yet it nearly always comes to you from above.`;
    ask`Why is that?`;

    const floors = list(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'], {
      up: true,
      size: 'm',
    });
    const count = (which, words, as) => {
      floors.at(which).as(as);
      add(brace(floors.at(which), words, { side: 'right', as }));
    };
    show(floors);
    say`This is ${() => floors.at('2').as('you')}your floor. Below you ${() => count('1', 'one below', 'below')}there is one, and above you ${() => count([3, 10], 'eight above', 'above')}there are eight.`;

    show(ax);
    const t = value(18);
    const car = ax.dot(t, { on: lift, as: 'above' });
    const comes = () => {
      add(car);
      t.run(26);
    };
    const high = [
      [0, 8],
      [10, 26],
      [28, 44],
      [46, 54],
    ].map(([a, b]) => ax.area(a, b, { under: lift, over: you, as: 'above' }));
    const low = [
      [8, 10],
      [26, 28],
      [44, 46],
    ].map(([a, b]) => ax.area(a, b, { under: you, over: lift, as: 'below' }));
    say`So nearly all the time ${() => add(...high)}the lift is above you, and only for these moments ${() => add(...low)}below. From above, ${comes}it can only come down to you.`;
  },
);
