// How the lists of calls are written: how a part comes into the picture, and what an option needs.
import * as o from 'onword';

/** An option that is seen only together with others, `before`, or on another part, which `make` gives. */
export class When {
  constructor(before, extra, make) {
    Object.assign(this, { before, extra, make });
  }
}
export const when = (before, extra, make) => new When(before, extra, make);

/** Shows a part and gives it back. */
export function on(part) {
  o.show(part);
  return part;
}

/** A piece on axes. `before` puts there what it needs. */
export const onAxes = (make, before) => (options) => {
  const plot = o.axes({ x: [0, 5], y: [0, 5] });
  o.show(plot);
  before?.(plot);
  const piece = make(plot, options);
  o.add(piece);
  return piece;
};

/** A shape beside another one, so that its place can be seen. */
export const figure = (make) => (options) => {
  const board = o.shapes();
  const shape = make(board, options);
  o.show(board, shape, board.square(1));
  return shape;
};

/** An option without a sample, and why. */
export class Untried {
  constructor(why) {
    this.why = why;
  }
}
export const untried = (why) => new Untried(why);

/** A part with another one beside it, `z`, from which something can come. */
export const beside = (make) => () => {
  const z = o.box('z', { icon: 'house' });
  const x = make(z);
  o.show(o.row(x, z));
  return { x, z };
};

/** What most verbs take that bring something in. 'z' stands for the part beside it. */
export const GIVEN = { as: 'good', from: 'z', copy: when({ from: 'z' }, { copy: true }) };
export const LOOK = { as: 'good', state: 'ghost', label: 'a name' };
