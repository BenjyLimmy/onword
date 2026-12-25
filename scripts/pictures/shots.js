// What is drawn, and at which second of its film. The seconds hold for estimated word times.

/** Stills of the snippets, by their name in examples/snippets/. */
export const SNIPPETS = {
  terminal: 5,
  code: 1.6,
  list: 5.5,
  sequence: 10.4,
  curve: 4.6,
  formula: 3,
  tree: 2.6,
};

/** Moving previews from second `from` to `to`; the frame at `still` is for readers who want no motion. */
export const PREVIEWS = {
  pod: { file: 'examples/pod.js', from: 22.45, to: 34.75, still: 29.25 },
  message: { file: 'examples/snippets/message.js', from: 0.35, to: 11.45, still: 6.75 },
  pythagoras: { file: 'examples/pythagoras.js', from: 23.05, to: 37, still: 36.5 },
  https: { file: 'examples/https.js', from: 24.6, to: 36.6, still: 31.7 },
  'binary-search': { file: 'examples/binary-search.js', from: 67.02, to: 72.6, still: 72.17 },
};

/** Drawings that are a film of one frame. */
export const DRAWINGS = {
  'how-it-works': 'docs/how-it-works.js',
  'busy-and-simple': 'docs/busy-and-simple.js',
};

/** The parts in the order of docs/reference.md, each with the second of its example that is drawn. */
export const PARTS = {
  'Words and things': { box: 0, icon: 0, text: 2.7, number: 3.7, link: 7.55, brace: 5 },
  'Rows, columns, grids': { row: 0, col: 0, grid: 0, over: 0 },
  'Things that hold others': { cells: 5.2, list: 6.8, table: 16.3, code: 5.6, terminal: 5 },
  'How things hang together': { graph: 14.5, tree: 6.1, sequence: 18.75 },
  'Time and amounts': { value: 9, ruler: 10.5, lanes: 11, bars: 6.5, histogram: 9 },
  Mathematics: { axes: 4.7, shapes: 10.4, plane: 6.8, formula: 5.5 },
  'A drawing of your own': { custom: 2.5, zoom: 5 },
};
