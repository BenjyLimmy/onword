// What `parts <name>` says beyond the documents of the parts themselves.
import { SMALLEST_PX } from '../check/index.js';
import { alias, HUES, icons, RADIUS, STAGE, TEXT, themes, WIDTH } from '../draw/index.js';
import { HEARD_FIRST, SOUNDS } from '../part/index.js';
import { STYLES } from '../parts/custom/author-pen.js';
import { TAKEN_NAMES, TO_TAKES } from '../parts/custom/custom.js';
import { NAME } from '../project.js';
import { LAST } from '../time/index.js';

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

/** What each form of a colour is for; a test looks that none is missing. */
const FORMS = {
  on: 'words on it',
  edge: 'its darker edge',
  soft: 'a pale ground',
  line: 'curves and outlines',
  ink: 'words in that colour',
};

const colours = Object.keys(themes.paper.colours);
const greys = colours.filter((name) => !HUES.includes(name.split('.')[0]));
const forms = colours
  .filter((name) => name.startsWith(`${HUES[0]}.`))
  .map((name) => name.split('.')[1])
  .map((form) => `.${form} ${FORMS[form]}`);

/** The style that a function of the pen takes; `none` is what it takes and does not draw. */
const style = (name, none) => {
  const may = STYLES[name].may.filter((option) => option !== none);
  return `{ ${may.join(', ')} }`;
};

const CUSTOM = `pen, in px of the drawing; each takes the style that stands there, all of it may be left out:
  rect(x, y, w, h, ${style('rect')})
  circle(x, y, r, ${style('circle')})
  line(x1, y1, x2, y2, ${style('line', 'fill')})
  poly([[x, y], ...], ${style('poly')})
  path('M0 0 L9 9', ${style('path')})
  arrow([[x, y], ...], ${style('arrow', 'fill')})
  icon(name, x, y, size, ${style('icon')})  names: ${NAME} parts icon
  text('words', x, y, ${style('text')})
  write('pi r^2', x, y, ${style('write')})  in the face of formula
  part(web, x, y, ${style('part')})  a real part, or without x, y where it stands; it is not seen in its own place meanwhile, unless copy: true
  group(${style('group')}, fn)  moves, turns, sizes and fades what fn draws, about its 0, 0 or cx, cy
  clip(x, y, w, h, fn, ${style('clip')})  measure('words', { size, weight, font }): how wide they are
x, y is the middle of a circle, an icon, a part and words; align: 'left' begins words there, 'right' ends them there.
colours: ${greys.join(' ')}, and ${HUES.join(' ')}, each also as ${forms.join(', ')}.
  A mix of two is a colour too: ['red', 'yellow', 0.5] is orange. A name from the colours of the film is none: write the colour it has.
  Another ground: the first thing drawn is rect(0, 0, ${STAGE.w}, ${STAGE.h}, { fill: ['blue.soft', 'ground', 0.5] }).
width: ${inPx(WIDTH)} px, or a number, 0 for no line. Near the camera a width with a name stays as thin, a number grows with the drawing: 4 / s.zoom does not.
size: ${inPx(TEXT)} px, or a number; words that are read need ${SMALLEST_PX} at least. font: 'ui', 'mono', 'math'. weight: 400 to 800, of 'ui'
upTo: 0..1 draws the first part of a line or of words. cap: 'flat' ends a line where it ends, without a round end. dash: true, or [on, off] in widths of the line. radius: ${inPx(RADIUS)} px, or a number
fit: 300 shows words only where they have room in 300 px, and lets them come while the room grows: the words in a bar take its width
text(['there', 'left', s.gone], x, y): two texts in one place, the first gone at the half, then the second, never one on the other
halo: 'ground' keeps a line behind words off them. digits: 'even' gives all the same room. base: 'line' puts their foot at y. head: 'both', 'none'. smooth: a curve through all points
rotate: degrees, clockwise. alpha: 0..1. quiet: 0..1 lets a group sink into the ground, as focus() does. scope: 'terminal' gives it the colours of a terminal
light: circle(x, y, r, { fill: 'yellow', fade: true, alpha: 0.5 }), strongest in the middle, nothing at the rim
state: names that are taken: ${TAKEN_NAMES.join(' ')}
  check names a state that was given a value and that draw() never reads: an option that is gone, or another name
.to(state, { ${TO_TAKES.join(', ')} }): d is the time of all that stands in this call, so a word that only appears gets a call of its own.
  Put no ease() on a state again: it is soft already. even: true is for a fall, a clock, equal steps
  A state that is a word turns over at once, in ${LAST.turn} s; in one step with numbers that glide, at the half of their time. So does a number named in steps: ['tries'].
  Any other number passes all that lies between: from 0 to 5 a counter shows 1, 2, 3 and 4, and a list of words the words between
  A value() that a state follows goes over with .jump() too: name it, .jump({ now: 0 }), or .set() it in the same function. A .to() or .run() of it behind that begins when the jump is over
  sound: ${SOUNDS.join(' ')}; ${HEARD_FIRST.join(' and ')} are heard when the movement begins, write all along, the others when it ends. Without it a drawing is silent
  .to(a, b, { d: 4, sound: 'arrive' }) is heard at each step, a and b; { sound: [false, 'arrive'] } only at b. Once, when all is over: .to(a, b, { d: 4 }).to({}, { d: 4, sound: 'arrive' })
A drawing that draws nothing keeps a place free: lines go through it.
add(f, { from: [pic.at('r')], copy: true }) lets the term r of a formula set out from the place named r`;

const BOARD = `the ways of a card, in { move: { ... } } behind the patch:
  { job: 'queue' }: from there, for one that is new   { job: ['a', [900, 200]] }: past these to its new place   { 'GET /': ['a', 'b'] }: words that only pass
  onto: 'a card', in the patch: it takes the place of that card
  { sound: 'arrive' }, or false, is heard on arrival; { sound: [false, 'no'] }: of two steps the second
  a card arrives, then the row changes: .to({ job: { in: 'w2' } }, { row: { holds: ['taken'] } }, { d: [0.8, 0.4] })
a drawing on it: { draw(pen, v) { }, w, h, tries: 0, is: 'READY' }: numbers glide, words turn over, numbers named in steps: ['tries'] too; in a plate it has v.w by v.h
a plate with tray: true: its cards lie side by side as in a queue, the first at the right end ('left': at the left one); one that comes stands at the end, and when one leaves the others move up
a card: { card: '47', w: 190 }: so wide at the least; { card: '', w: 66 }: one of many, without words; crossed: true: a line across it
{ words, size: 'xl' }: s, m, l, xl or a number, size: 112, where m is 52; they grow with the other letters
'a -> b': { state: 'ghost', short: 60 }: an arrow that ends 60 px before b
.mark(['update', 2]), .at(['update', 'tries + 1']): a line or words of { code } called update; so for cells and the places of a drawing
{ empty: true, w, h }: a place that is kept free
.only([ ... ]) shows them as they are now; a change there is one of the whole board too
{ letters: 1.2 } behind the things of a board: larger letters`;

/** Told below the document of the part with this name. */
export const MORE = {
  board: () => BOARD,
  icon: () => `names, and in brackets other words that give the same one:\n${iconNames()}`,
  custom: () => CUSTOM,
};

/** What a film can use that is not a part: told by `parts <name>` too. */
export const HELP = [
  {
    name: 'value',
    doc: `value(first): one quantity that several things show, so that they are never out of step
Give it for any number, place or fill: number(k), cells(9).fill(k), ax.dot(k), ruler.put(car, k), custom state; or a function of it: number(() => 3 * k.now).
.to(v)   goes there softly, as long as the words up to the next change last, 0.6 to 2.4 s; .to(v, { d: 4 }) takes 4 s.
.run(v)  goes there at an even pace and is there when the sentence ends: for time that passes, a dot along a line; .run(v, { d: 6 }) takes 6 s.
.flow(rate)  goes on by itself, so much a second, through all rests: cars, a wave, a wheel. .flow(rate / 2) makes it slower from there on, in 0.8 s or { d: 2 }; .flow(0) holds it, .to() and .run() end it; .set(0) before it, in one function, begins at 0. No word waits for it.
.run(10, { lands: true })  what flows is at 10 at this word: it gets the rate that fits. There it ends; .flow(2) in the same function goes on.
.to(v, { sound: 'arrive' })  is heard; .run() too. The names: ${NAME} parts custom.
.run(60, { sound: { no: [10, 30], ok: 60 } })  is heard at 10, 30 and 60; .to() too.
.flow(5, { sound: { no: [10, 30] } })  is heard at 10 and 30, also at a new rate.
.now     what it is at this moment: inside a function that is given to a part; outside one the value that was written last.
Two changes in one function begin together, the second .to of one value needs its own word. Before the first line it is simply set, silently.
number(k, { digits: 0 }) rounds it for the viewer.`,
    colours: { load: 'blue' },
    example: `const k = value(2), n = number(() => 3 * k.now, { unit: 'request|requests', digits: 0 }), some = cells(30, { columns: 10, label: 'sent' });
show(row(some, n));
some.fill(() => 3 * k.now, { as: 'load' });
say\`Two phones send six requests. \${() => k.to(5)}Five phones send fifteen, \${() => k.run(10)}and with every new phone there are three more.\`;`,
  },
  {
    name: 'zoom',
    doc: `zoom(x): the camera goes straight to x and follows it when it moves; zoom() goes straight back
A new picture begins whole, or near with zoom(land.at('town')) right after show(land), in the same function or between the same two lines: the last one goes as it was seen, and no flight is seen, unless something of it stays or zoom has { d }.
x         a part, a piece of one, or a place that a drawing names: pic.at('town'). A part comes at most 2.2 times nearer. A place [x, y, w, h] is shown whole, with air round it, however small it is; one in the shape of the screen (16:9), in a drawing of the whole picture, is shown exactly, edge to edge. check notes what the edge of the screen cuts while the camera rests.
zoom([a, b])  so near that all of them are seen whole, with air round them.
zoom(x, 8)  so many times nearer.
{ d: 3 }  the seconds of the flight, zoom({ d: 3 }) those of the way back. Without it 1.2 s, and a hundredfold 2.4 s: everything grows by equal ratios in equal times.
{ keep: [map, title] }  on the way in: these stay where they are on the screen, as large as they are, until the camera is back.
In a drawing words and shapes grow, and lines whose width is a number; a line whose width has a name, or none, stays as thin. s.zoom is how many times nearer the camera is: { size: 40 / s.zoom } keeps a word as large as it was, { alpha: ease(s.zoom, 20, 60) } shows it only close by.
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
