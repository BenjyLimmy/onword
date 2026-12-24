// When one of very many is looked at: a scene fills the screen, the camera goes into it and comes out again.
import { custom, film, say, show, zoom } from 'onword';

/** One house, in px round the middle of its window; `on`: how much its kettle is on. */
function house(pen, on, t) {
  pen.path('M-60 -25 L0 -70 L60 -25 Z', { fill: 'line' });
  pen.rect(-50, -25, 100, 65, { fill: 'surface' });
  pen.rect(-20, -11, 40, 22, { fill: ['sunk', 'yellow', on] });
  pen.path('M-10 -1 C-10 -10 2 -10 2 -1', { stroke: 'red.edge', width: 1.2 });
  pen.path(
    'M-9 8 C-16 2 -10 -3 -5 -3 V-5 H-3 V-3 C-1 -3 1 -2 2 0 L5 -2 L6 -1 L3 4 C3 6 2 7 1 8 Z',
    { fill: 'red' },
  );
  const steam = { stroke: 'yellow.on', width: 0.7, alpha: on * 0.6 };
  for (const x of [5, 8])
    pen.path(`M${x} ${Math.sin(t + x) / 3 - 4} q-1.2 -1.2 0 -2.4 q1.2 -1.2 0 -2.4`, steam);
  pen.text('3,000 watts', 0, 17, { size: 4, alpha: on });
}

/** Where the houses stand, twelve in a row. */
const at = (i) => ({ x: 20 + (i % 12) * 168 + (i % 24) * 4, y: 530 + Math.floor(i / 12) * 155 });

export default film('Why do power stations watch football?', { theme: 'night' }, () => {
  const draw = (pen, s, { ease }) => {
    pen.rect(0, 0, 1920, 1080, { fill: 'blue.soft' });
    pen.circle(960, 3300, 2900, { fill: 'green.soft' });
    for (let i = 0; i < 48; i++) {
      const on = i === 15 ? s.one : ease(s.all * 60 - ((i * 29) % 48), 0, 12);
      pen.group(at(i), () => house(pen, on, s.t * 2 + i));
    }
  };
  const places = { window: [560, 672, 48, 34] };
  const town = custom({ w: 1920, h: 1080, name: 'town', state: { one: 0, all: 0 }, places, draw });
  show(town);
  say`It is the evening of the final, and a whole country sits and watches.`;
  say`We go ${() => zoom(town.at('window'))}into one of the houses. At half-time somebody gets up and ${() => town.to({ one: 1 })}puts the kettle on. One kettle takes three thousand watts.`;
  say`That is nothing for a power station. But ${() => zoom()}look at the town again. In the same minute ${() => town.to({ all: 1 })}every house has the same idea.`;
  say`Then the whistle blows, ${() => town.to({ one: 0, all: 0 })}and it is over. So the people who run the power stations watch the match too.`;
});
