import { custom, film, show } from 'onword';

const TILLS = [150, 435, 720];

function person(pen, x, y, colour) {
  pen.circle(x, y - 38, 24, { fill: colour });
  pen.rect(x - 38, y - 8, 76, 62, { fill: colour, radius: 26 });
}

function till(pen, x, y, name, colour = 'surface') {
  pen.rect(x - 110, y - 65, 220, 130, { fill: colour, stroke: 'rim', radius: 'm' });
  pen.text(name, x, y, { size: 'l' });
}

/** One thing moves, on a way that is seen. All else stands still, in even rows. */
function simple(pen) {
  for (const [i, x] of TILLS.entries()) till(pen, x, 140, `${i + 1}`);
  for (const x of TILLS.slice(0, 2)) person(pen, x, 290, 'muted');
  for (const x of [150, 292, 435]) person(pen, x, 700, 'muted');
  pen.line(577, 700, 720, 290, { stroke: 'blue', dash: true });
  person(pen, 648, 495, 'blue');
}

/** The same moment, with everything that comes to mind. */
function busy(pen) {
  const badges = [
    { hue: 'red', count: '3', rotate: -5 },
    { hue: 'yellow', count: '1', rotate: 4 },
    { hue: 'green', count: '0', rotate: -3 },
  ];
  for (const [i, { hue, count, rotate }] of badges.entries()) {
    const at = { x: TILLS[i], y: 130 + 26 * (i % 2), rotate, scale: 0.88 + 0.12 * i };
    pen.group(at, () => {
      till(pen, 0, 0, `till ${i + 1}`, `${hue}.soft`);
      pen.circle(104, -62, 34, { fill: hue });
      pen.text(count, 104, -62, { size: 42, fill: `${hue}.on` });
    });
  }
  const way = { smooth: true, width: 'normal' };
  pen.arrow(
    [
      [190, 640],
      [460, 460],
      [690, 240],
    ],
    { ...way, stroke: 'purple' },
  );
  pen.arrow(
    [
      [640, 700],
      [400, 500],
      [190, 250],
    ],
    { ...way, stroke: 'teal' },
  );
  pen.arrow(
    [
      [430, 660],
      [560, 460],
      [480, 260],
    ],
    { ...way, stroke: 'yellow.line', dash: true },
  );
  const walkers = { red: [160, 312], purple: [262, 380], yellow: [470, 320] };
  Object.assign(walkers, { teal: [420, 500], blue: [566, 426], green: [700, 580] });
  for (const [colour, [x, y]] of Object.entries(walkers)) person(pen, x, y, colour);
  for (const [i, x] of [120, 236, 330, 560].entries()) person(pen, x, 680 + 24 * (i % 2), 'purple');
  pen.text('waiting: 4', 235, 580, { size: 40 });
  pen.text('next!', 610, 500, { size: 'm', fill: 'blue.ink' });
  pen.rect(640, 725, 200, 70, { fill: 'surface', stroke: 'rim', radius: 's' });
  pen.text('00:41', 740, 760, { size: 40, font: 'mono' });
}

export default film('Busy and simple', () => {
  const draw = (pen) => {
    for (const [name, x, panel] of [
      ['busy', 60, busy],
      ['simple', 990, simple],
    ]) {
      pen.text(name, x + 435, 60, { size: 'm', fill: 'muted' });
      pen.group({ x, y: 115 }, () => {
        pen.rect(0, 0, 870, 820, { fill: 'sunk', radius: 'l' });
        panel(pen);
      });
    }
    pen.text('“Till three is free, so the next one goes there.”', 960, 1005, { size: 'm' });
  };
  show(custom({ w: 1920, h: 1080, name: 'the two pictures', draw }));
});
