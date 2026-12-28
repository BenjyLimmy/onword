// timeline: what a storm costs three ways to bring in the hay. Rows on one axis are crossed by a line at one moment, and what came of each stands at its end.
import { film, focus, say, show, think, timeline } from 'onword';

export default film(
  'What a storm costs the hay',
  { colours: { dry: 'yellow', wet: 'red', safe: 'green', sent: 'blue' } },
  () => {
    const whole = [0, 12, { as: 'dry', ahead: true }];
    const farm = timeline(
      {
        meadow: { bars: whole, name: 'one large\nmeadow' },
        strips: { bars: [0, 12, { as: 'dry', pieces: 6 }], name: 'six strips,\none at a time' },
      },
      { to: 16, unit: 'days', ticks: [0, 6, 12], now: 0 },
    );
    say`${() => show(farm)}Two farmers make hay for twelve days: one mows all of it at once. The other one mows a strip every second day.`;
    say`On day nine ${() => farm.to({ now: 9, storm: { line: 9, state: 'no', name: 'storm' } })}a storm comes, and what lies on the ground gets wet.`;
    say`Who ${() => farm.to({ ask: { words: 'Who loses more?' } })}loses more?`;
    think(4);
    say`${() => farm.to({ ask: null, storm: { again: 'again' } })}What was not in the barn by then has to dry again.`;
    say`${() => focus(farm.at(['meadow', 'storm']), { hold: true })}The large meadow ${() => farm.to({ meadow: { now: 16, end: { lost: ['all', 'wet'] } } })}begins again, as on the first day.`;
    say`${() => focus(farm.at(['strips', 'storm']), { hold: true })}Of the six strips ${() => farm.to({ strips: { now: 16, end: { lost: 'one strip' } } })}only ${() => farm.mark(['strips', 5])}one lay outside.`;
    say`${() => focus()}Now both ${() => farm.jump({})}hear of the storm a day before, ${() => farm.to({ now: 8, storm: { line: 8, until: [9, 'a day', 'sent'], name: 'warning' } })}and carry in what is dry by then.`;
    say`The meadow ${() => farm.to({ storm: { again: 'again' }, meadow: { now: 16, end: { lost: ['all', 'wet'] } } })}needs four more days, so the warning does not help it.`;
    say`The strips ${() => farm.to({ strips: { now: 9, end: { lost: ['nothing', 'safe'] } } })}need one more day, and that is just enough.`;
    const order = timeline(
      {
        late: { bars: ['mow', 'turn', 'cover'], name: 'cover last' },
        early: { bars: ['mow', 'cover', 'turn'], name: 'cover first' },
      },
      { to: 3, now: 0 },
    );
    say`${() => show(order)}The order counts, too, ${() => order.to({ now: 2, rain: { line: 2, state: 'no' } })}when the rain comes after two steps.`;
    say`Only the hay ${() => order.to({ late: { end: ['wet', 'wet'] }, early: { end: ['dry', 'safe'] } })}that was covered first stays dry.`;
  },
);
