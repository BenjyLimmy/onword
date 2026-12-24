// When something feeds itself: each round makes the next one bigger until it breaks, and one change turns it round.
import { bars, box, film, graph, row, say, show } from 'onword';

export default film(
  'Why a loudspeaker howls',
  { colours: { sound: 'blue', howl: 'red', turned: 'green' } },
  () => {
    const microphone = box('microphone', { sub: 'hears' });
    const amplifier = box('amplifier', { sub: 'times 2' });
    const loudspeaker = box('loudspeaker', { sub: 'plays' });
    const way = graph({ microphone: [] }, { direction: 'round', nodes: { microphone } });
    const loud = bars([1, 2, 4], { label: 'how loud, round after round', max: 16, as: 'sound' });
    const stage = row(way);
    const goes = (k, as = 'sound') =>
      way.send(`${k}`, ['amplifier', 'loudspeaker', 'microphone'], { as });
    const round = (k, as) => {
      goes(k, as);
      loud.push(k, { as });
    };
    const howl = () => {
      round(16, 'howl');
      loudspeaker.set({ state: 'no', sub: 'howls' });
    };
    const fade = () => {
      for (const k of [4, 2, 1]) loud.push(k);
    };
    const turn = () => {
      amplifier.set({ sub: 'times ½' });
      amplifier.as('turned');
      loudspeaker.set({ state: null, sub: 'plays' });
    };
    show(stage);
    say`A microphone hears a whisper. ${() => {
      way.add(amplifier, { from: 'microphone' });
      way.send('1', ['microphone', 'amplifier'], { as: 'sound' });
    }}The amplifier makes it twice as loud.`;
    say`The loudspeaker ${() => {
      way.add(loudspeaker, { from: 'amplifier' });
      way.send('2', ['amplifier', 'loudspeaker'], { as: 'sound' });
    }}plays it. ${() => {
      way.connect('loudspeaker', 'microphone');
      way.send('2', ['loudspeaker', 'microphone'], { as: 'sound' });
    }}And the microphone hears that as well.`;
    say`So ${() => goes(4)}it goes round again, and comes back four times as loud.`;
    say`Every round ${() => stage.add(loud)}is twice as loud as the one before.`;
    say`The next round ${() => loud.push(8)}makes it eight times as loud.`;
    say`And again, ${howl}until the loudspeaker can do no more.`;
    say`Turn the amplifier down, ${turn}so that each round gives back only half.`;
    say`The same loop ${() => round(8)}now makes the sound smaller, every time it goes round.`;
    say`Half of it is left, ${fade}then half of that, until nobody can hear it any more.`;
  },
);
