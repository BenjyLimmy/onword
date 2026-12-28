// Names that people import and that onword does not have: what to write instead, and the part that tells more.

/** Each line: the names, what to write, and what `onword parts` tells more about, if it does. */
const INSTEAD = [
  [
    'area curve dot level step span',
    (name) => `ax.${name}(...), with const ax = axes({ x: [0, 10], y: [0, 5] })`,
    'axes',
  ],
  [
    'chart plot graphic coordinates xy',
    'axes({ x, y }) for curves, bars({ a: 3 }) for amounts',
    'axes',
  ],
  ['bar barchart columns', 'bars({ a: 3, b: 5 })', 'bars'],
  [
    'rect rectangle circle ellipse path polygon poly arc canvas draw drawing scene svg',
    "custom({ w: 600, h: 400, draw(pen) { pen.rect(0, 0, 80, 40, { fill: 'blue' }) } }); pen has circle, line, arrow, poly, path and text too",
    'custom',
  ],
  ['triangle square shape', 'shapes() for figures that move and are cut', 'shapes'],
  [
    'line arrow connect connection edge',
    'link(a, b) between two things; in a drawing pen.line and pen.arrow, on axes ax.curve(fn)',
    'link',
  ],
  ['message packet send request', 'link(a, b).send("words")', 'link'],
  [
    'image img picture photo video',
    "icon('house'), or a drawing of your own with custom(); a film takes no picture files",
    'icon',
  ],
  ['symbol emoji', "icon('house')", 'icon'],
  [
    'group stack container frame panel section',
    "row(a, b, { label: 'server' }) or col(...): with a label it has a frame",
    'row',
  ],
  ['flex hstack horizontal', 'row(a, b)', 'row'],
  ['column vstack vertical', 'col(a, b)', 'col'],
  ['layer overlay', 'over(a, b)', 'over'],
  [
    'title heading caption label paragraph words',
    "text('words', { size: 'xl' }); a name for a thing is its option label",
    'text',
  ],
  ['node card server database user', "box('web', { icon: 'server' })", 'box'],
  ['array queue items', "list(['a', 'b']), which has push and shift", 'list'],
  ['counter count digit', 'number(k), where const k = value(0) and k.to(5) counts', 'number'],
  ['variable signal state tracker', 'value(0), and other things follow it', 'value'],
  ['clock axis scale numberline', "ruler([0, 60], { unit: 's' })", 'ruler'],
  ['network diagram flowchart', "graph({ a: ['b', 'c'] })", 'graph'],
  ['equation math tex latex', "formula('a / b')", 'formula'],
  ['vector matrix', 'plane(4), with vectors on it', 'plane'],
  ['console shell command', "terminal('laptop')", 'terminal'],
  ['bracket annotation', "brace(x, 'words')", 'brace'],
  [
    'narrate speak voice narration',
    'say`the words`, a tagged text; a change stands in it at its word',
  ],
  [
    'wait sleep delay hold stand',
    'rest(3), so long the picture stands before the next one comes; pause(3), so long nobody speaks; or think(5) after a question',
  ],
  ['chapter scene', "part('What does it cost?'), between two sentences"],
  ['hide clear', 'remove(x), or show(...) with what stays'],
  ['highlight emphasize emphasise', 'focus(x), or x.mark()'],
  [
    'move animate transition fade tween',
    'x.to(new), which glides, x.as(colour) or x.out(); add(x) and remove(x) fade',
  ],
  ['camera', 'zoom(x), and zoom() goes back', 'zoom'],
];

const byName = new Map(
  INSTEAD.flatMap(([names, write, part]) =>
    names.split(' ').map((name) => [name, { write, part }]),
  ),
);

/** { write, part } for a name that is often guessed, or undefined. */
export function insteadOf(name) {
  const found = byName.get(name);
  if (!found) return undefined;
  return { ...found, write: typeof found.write === 'string' ? found.write : found.write(name) };
}

export const guessedNames = [...byName.keys()];
