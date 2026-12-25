// When one of very many is looked at: a scene fills the screen, the camera goes into it and comes out again.
import { custom, film, pause, say, show, zoom } from 'onword';

/** One house, in px round the middle of its window. `on`: how much its kettle is on. `near`: 1 close by, where steam and words are seen. */
function house(pen, on, near) {
  pen.path('M-72 -30 L0 -84 L72 -30 Z', { fill: 'rim' });
  pen.rect(-58, -30, 116, 76, { fill: ['line', 'yellow', 0.35 * on] });
  pen.rect(-32, -18, 64, 36, { fill: ['sunk', 'yellow', on] });
  pen.path('M-9 -3 C-9 -17 9 -17 9 -3', { stroke: ['line', 'red.edge', on], width: 2 });
  pen.path(
    'M-10 14 C-18 5 -9 -5 -3 -5 V-8 H3 V-5 C6 -5 8 -4 10 -1 L15 -5 L17 -3 L12 5 C12 9 11 12 9 14 Z',
    { fill: ['rim', 'red', on] },
  );
  for (const x of [17, 21]) {
    const steam = { stroke: 'yellow.on', width: 0.9, alpha: on * near * 0.6 };
    pen.path(`M${x} -7 q-1.6 -1.6 0 -3.2 q1.6 -1.6 0 -3.2`, steam);
  }
  pen.text('3,000 watts', 0, 25.5, { size: 6.5, alpha: on * near });
}

/** Where the houses stand: ten in a row. */
const at = (i) => ({ x: 96 + (i % 10) * 192, y: 470 + Math.floor(i / 10) * 180 });
const ONE = 14;

export default film('Why do power stations watch football?', { theme: 'night' }, () => {
  const draw = (pen, s, { ease }) => {
    pen.rect(0, 0, 1920, 1080, { fill: 'blue.soft' });
    pen.circle(960, 3220, 2900, { fill: 'green.soft' });
    const near = ease(s.zoom, 2, 10);
    for (let i = 0; i < 40; i++) {
      const on = i === ONE ? s.one : ease(s.all * 52 - ((i * 27) % 40), 0, 12);
      pen.group(at(i), () => house(pen, on, near));
    }
  };
  const { x, y } = at(ONE);
  const places = { window: [x - 48, y - 22, 96, 54] };
  const town = custom({ w: 1920, h: 1080, name: 'town', state: { one: 0, all: 0 }, places, draw });
  show(town);
  say`It is the evening of the final, and a whole country sits and watches.`;
  say`We go ${() => zoom(town.at('window'))}into one of the houses. At half-time somebody gets up and ${() => town.to({ one: 1 }, { sound: 'tick' })}puts the kettle on. One kettle takes three thousand watts.`;
  say`That is nothing for a power station. But ${() => zoom()}look at the town again. In the same minute ${() => town.to({ all: 1 }, { d: 3, sound: 'count' })}every house has the same idea.`;
  pause();
  say`Then the whistle blows, ${() => town.to({ one: 0, all: 0 }, { sound: 'leave' })}and it is over. So the people who run the power stations watch the match too.`;
});
