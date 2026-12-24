// When something feeds itself: each round makes the next one bigger until it breaks, and one change turns it round.
import { bars, box, film, graph, row, say, show } from 'onword';

export default film(
  'Why a loudspeaker howls',
  { colours: { sound: 'blue', howl: 'red', turned: 'green' } },
  () => {
    const microphone = box('microphone', { sub: 'hears' });
    const amplifier = box('amplifier', { sub: 'times 2' });
    const loudspeaker = box('loudspeaker', { sub: 'plays' });
    const ring = { microphone: 'amplifier', amplifier: 'loudspeaker', loudspeaker: 'microphone' };
    const way = graph(ring, { direction: 'round', nodes: { microphone, amplifier, loudspeaker } });
    const loud = bars([1], { label: 'how loud, round after round', max: 16, as: 'sound' });
    const round = (k, as = 'sound') => {
      way.send(`${k}`, ['amplifier', 'loudspeaker', 'microphone'], { as });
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
    show(row(way, loud));
    say`A microphone hears a whisper. ${() => way.send('1', ['microphone', 'amplifier'], { as: 'sound' })}The amplifier makes it twice as loud. ${() => round(2)}And the microphone hears that as well, out of the loudspeaker.`;
    say`So ${() => round(4)}it goes round again, and comes back four times as loud.`;
    say`Each round doubles it: ${() => loud.push(8)}now it is eight times as loud.`;
    say`And again, ${howl}until the loudspeaker can do no more.`;
    say`Turn the amplifier down, ${turn}so that each round gives back only half.`;
    say`The same loop ${() => round(8)}now makes the sound smaller, every time it goes round.`;
    say`Half of it is left, ${fade}then half of that, until nobody can hear it any more.`;
  },
);
