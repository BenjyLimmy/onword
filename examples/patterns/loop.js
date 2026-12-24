// When something feeds itself: each round makes the next one bigger until it breaks, and one change turns it round.
import { box, custom, film, say, show, value } from 'onword';

const settings = { colours: { turned: 'green' } };
const ROUNDS_A_SECOND = 0.45;
/** The way of the sound: 0 is the microphone, 1/3 the amplifier, 2/3 the loudspeaker, 1 the microphone again. */
const spot = (laps, across, down) => [
  960 + across * Math.sin(2 * Math.PI * laps),
  600 - down * Math.cos(2 * Math.PI * laps),
];
/** How often the sound has gone through the amplifier; the last time counts softly. */
function passes(laps, ease) {
  const whole = Math.floor(laps + 2 / 3);
  return whole - 1 + ease(laps + 2 / 3 - whole, 0, 0.12);
}
/** How loud it is: up to 16 with each pass, and down again with each pass since it was turned down. */
function loudness(s, ease) {
  const before = passes(s.laps - s.since, ease);
  return 2 ** Math.max(0, Math.min(4, before) - (passes(s.laps, ease) - before));
}

export default film('Why a loudspeaker howls', settings, () => {
  const laps = value(0);
  const since = value(0); // rounds since the amplifier was turned down
  const room = custom({
    w: 1920,
    h: 1080,
    name: 'the room',
    state: { laps, since },
    places: {
      microphone: spot(0, 600, 420),
      amplifier: spot(1 / 3, 600, 420),
      loudspeaker: spot(2 / 3, 600, 420),
    },
    draw(pen, s, { ease }) {
      const loud = loudness(s, ease);
      const colour = loud < 12 ? 'blue' : 'red';
      const [x, y] = spot(s.laps, 270, 270);
      pen.circle(960, 600, 270, { stroke: 'line' });
      pen.circle(x, y, 30 + 6 * loud, { fill: colour });
      pen.text(`${2 ** Math.round(Math.log2(loud))}`, x, y, { size: 's', fill: `${colour}.on` });
    },
  });
  const amplifier = box('amplifier', { sub: 'times 2', size: 'l' });
  const loudspeaker = box('loudspeaker', { sub: 'plays', size: 'l' });
  const goes = (to) => laps.to(to, { d: 1.2 });
  room.at('microphone').put(box('microphone', { sub: 'hears', size: 'l' }));
  show(room);
  say`A microphone hears a whisper. ${() => {
    room.at('amplifier').put(amplifier);
    goes(1 / 3);
  }}An amplifier makes it twice as loud.`;
  say`A loudspeaker ${() => {
    room.at('loudspeaker').put(loudspeaker);
    goes(2 / 3);
  }}plays it, ${() => goes(1)}and the microphone hears that as well.`;
  say`So ${() => laps.flow(ROUNDS_A_SECOND)}it goes round again, and every round makes it twice as loud, until the loudspeaker can do no more. ${() => loudspeaker.set({ sub: 'howls', state: 'no' })}It howls.`;
  say`Turn the amplifier down, ${() => {
    amplifier.set({ sub: 'times ½' }).as('turned');
    loudspeaker.set({ sub: 'plays', state: null });
    since.flow(ROUNDS_A_SECOND);
  }}so that every round gives back only half. The same loop now makes the sound smaller, until nobody hears it any more.`;
});
