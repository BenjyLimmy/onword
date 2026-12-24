// What `parts <name>` says beyond the documents of the parts themselves.
import { SMALLEST_PX } from '../check/index.js';
import { alias, HUES, icons, TEXT, WIDTH } from '../draw/index.js';
import { SOUNDS } from '../parts/custom/sounds.js';

const inPx = (sizes) =>
  Object.entries(sizes)
    .map(([name, px]) => `'${name}' ${px}`)
    .join(', ');

/** A line for every icon, with the other words that give the same one. */
function iconNames() {
  const others = (name) =>
    Object.keys(alias).filter((word) => alias[word] === name && !icons[word]);
  const rows = Object.keys(icons).map((name) => {
    const also = others(name);
    return `  ${name}${also.length ? ` (${also.join(' ')})` : ''}`;
  });
  return rows.join('\n');
}

const CUSTOM = `pen, in px of the part's own box, colours and widths as theme names:
  rect(x, y, w, h, style)  circle(cx, cy, r, style)  line(x1, y1, x2, y2, style)  poly([[x, y], ...], { closed, smooth, ...style })
  path('M0 0 L9 9', style)  arrow([[x, y], ...], style)  icon(name, x, y, size, style)
  text(s, x, y, { size, weight, font: 'ui'|'mono'|'math', fill, align })  its middle at x, y, as of circle and icon; align: 'left' begins at x, 'right' ends there
  group({ x, y, scale, rotate, alpha }, fn)  moves, sizes, turns and fades what fn draws; rotate in degrees, clockwise, about 0, 0 of the group or cx, cy
  clip(x, y, w, h, fn)  measure(s, { size, weight, font }): how wide a text is
  part(web, x, y, { scale, rotate, alpha, copy })  a real part, its middle at x, y, or without them where it stands; goes, turns and is cut with group and clip.
    Meanwhile web is not seen in its own place; copy: true leaves it there
size: ${inPx(TEXT)} px, or a number; words that are read need ${SMALLEST_PX} at least
style: fill, stroke, width: ${inPx(WIDTH)} px, or a number, 0 for no line, dash, radius, upTo: 0..1 draws the first part of a stroke
light: circle(cx, cy, r, { fill: 'yellow', fade: true, alpha: 0.5 }), strongest in the middle, nothing at the rim
colours: ink muted faint line surface sunk ground, and ${HUES.join(' ')}, each also as .soft .edge .ink
.to(state, { d, even, sound }): put no ease() on a state again, it is soft already; even: true for a fall, a clock, equal steps
  sound: ${SOUNDS.join(' ')}; leave and send are heard when the movement begins, write all along, the others when it ends
A drawing that draws nothing keeps a place free: lines go through it.
add(f, { from: [pic.at('r')], copy: true }) lets the term r of a formula set out from the place named r`;

/** Told below the document of the part with this name. */
export const MORE = {
  icon: () => `names, and in brackets other words that give the same one:\n${iconNames()}`,
  custom: () => CUSTOM,
};

/** What a film can use that is not a part: told by `parts <name>` too. */
export const HELP = [
  {
    name: 'value',
    doc: `value(first): one quantity that several things show, so that they can never be out of step
Give it for any number, place or fill: number(k), cells(9).fill(k), ax.dot(k), ruler.put(car, k), custom state; or a function of it: number(() => 3 * k.now).
.to(v)   goes there, starting and ending softly. It lasts as long as the words up to the next change, 0.6 to 2.4 s, and is over in time for that one; .to(v, { d: 4 }) takes 4 s.
.run(v)  goes there at an even pace and is there when the sentence ends: for time that passes, a dot along a line; .run(v, { d: 6 }) takes 6 s.
.flow(rate)  goes on by itself, so much a second, through all rests: cars on a road, a wave, a wheel. .flow(rate / 2) makes it slower from that word on, softly; .flow(0) holds it, and .to() or .run() ends it; .set(0) before it, in one function, lets it go on from 0. No word waits for it.
.run(10, { lands: true })  what goes on by itself is at 10 at this word: until there it goes at the one pace that fits, whatever rate it was given. There it ends; .flow(2) after it, in the same function, goes on.
.now     what it is at this moment: only inside a function that is given to a part. Outside one it is the value that was written last.
Nothing waits for it: two changes in one function begin together, the second .to of one value needs its own word. Before the first line it is simply set.
Rounded for the viewer by the part that shows it: number(k, { digits: 0 }).`,
    colours: { load: 'blue' },
    example: `const k = value(2), n = number(() => 3 * k.now, { unit: 'request|requests', digits: 0 }), some = cells(30, { columns: 10, label: 'sent' });
show(row(some, n));
some.fill(() => 3 * k.now, { as: 'load' });
say\`Two phones send six requests. \${() => k.to(5)}Five phones send fifteen, \${() => k.run(10)}and with every new phone there are three more.\`;`,
  },
  {
    name: 'zoom',
    doc: `zoom(x): the camera goes straight to x and follows it when it moves; zoom() goes straight back, and so does show() of a new picture
x         a part, a piece of one, or a place that a drawing names: pic.at('town'). A part comes at most 2.2 times nearer. A place [x, y, w, h] is shown whole, with air round it, however small it is; one in the shape of the screen (16:9), in a drawing of the whole picture, is shown exactly, edge to edge.
zoom(x, 8)  so many times nearer.
{ d: 3 }  the seconds of the flight. Without it 1.2 s, and a hundredfold 2.4 s: everything grows by equal ratios in equal times.
{ keep: [map, title] }  these stay where they are on the screen, as large as they are, until the camera is back.
In a drawing lines stay thin, words and shapes grow. s.zoom is how many times nearer the camera is: size: 40 / s.zoom keeps a word as large as it was, alpha: ease(s.zoom, 20, 60) shows it only close by.
Inside axes it narrows the window and moves no camera.`,
    colours: {},
    example: `const land = custom({ w: 1920, h: 1080, name: 'the island', places: { town: [1200, 600, 17, 9] }, draw(pen, s) {
  pen.circle(1100, 560, 400, { fill: 'green.soft', stroke: 'green' });
  for (let i = 0; i < 12; i++) pen.rect(1201 + (i % 6) * 2.6, 601.4 + (i > 5 ? 3.8 : 0), 2, 2.4, { fill: 'surface', stroke: 'ink' });
  pen.text('an island', 960, 400, { size: 52 / s.zoom });
} });
show(land);
say\`This is an island. We \${() => zoom(land.at('town'))}go down to its only town, and count twelve houses.\`;
say\`From there we \${() => zoom()}come back to where we were.\`;`,
  },
];
