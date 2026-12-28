// What is drawn, and at which second of its film. The seconds hold for estimated word times.

/**
 * Moving previews from second `from` to `to`; the frame at `still` is for readers who want no motion.
 * `theme`: a film that names its own theme looks the same on a light page and on a dark one.
 */
export const PREVIEWS = {
  scene: { file: 'examples/patterns/scene.js', theme: 'night', from: 13.85, to: 23.5, still: 23.4 },
  message: { file: 'examples/message.js', from: 5.45, to: 11.45, still: 6.75 },
  queue: { file: 'examples/patterns/queue.js', from: 7, to: 18.85, still: 18.5 },
  pythagoras: { file: 'examples/pythagoras.js', from: 23.05, to: 37, still: 36.5 },
};

/** Drawings that are a film of one frame. */
export const DRAWINGS = {
  'how-it-works': 'docs/how-it-works.js',
  'busy-and-simple': 'docs/busy-and-simple.js',
};

/** The parts in the order of docs/reference.md, each with the second of its example that is drawn. */
export const PARTS = {
  'Words and things': { box: 0, icon: 0, text: 2.7, number: 3.7, link: 7.8, brace: 5 },
  'Rows, columns, grids': { row: 0, col: 0, grid: 0, over: 0 },
  'Things that hold others': { cells: 5.2, list: 6.8, table: 16.3, code: 5.6, terminal: 5 },
  'How things hang together': { graph: 14.5, tree: 6.1, sequence: 18.75, system: 12, board: 8 },
  'Time and amounts': { value: 9, ruler: 10.5, lanes: 11, timeline: 16, bars: 6.5, histogram: 9 },
  Mathematics: { axes: 4.7, shapes: 10.4, plane: 6.8, formula: 5.5 },
  'A drawing of your own': { custom: 2.7, zoom: 5 },
};
