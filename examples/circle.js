// A proof made of shapes: a circle is cut, opened and laid out as a rectangle, and the squares on its radius are counted on it.
import { add, all, ask, film, formula, remove, say, shapes, show } from 'onword';

export default film(
  'Why the area of a circle is pi r squared',
  { colours: { rim: 'blue', radius: 'red', area: 'yellow' } },
  () => {
    const g = shapes();
    const c = g.circle(1, { as: 'area' });
    const sq = g.square(1, { corner: [0, 0], as: 'radius' });
    const left = -Math.PI / 2;
    const area = formula(String.raw`\rim{pi r} * \radius{r}`, { size: 'xl' });
    const laid = [];
    let four;
    let corners;
    let frame;
    const lay = (n) =>
      laid.push(
        sq.copy({ corner: [left + n, -0.5], label: String(n + 1), fill: n % 2 ? 0.7 : 0.5 }),
      );
    show(g, c);
    say`Here is a circle ${() => c.label('radius', 'r', { as: 'radius' })}with radius r. ${() => add(sq)}A square on that radius has an area ${() => sq.label('r^2')}of r squared.`;
    ask`How many of those squares ${() => sq.mark()}does the circle hold?`;
    say`${() => c.label('radius', '')}Four of them ${() => {
      four = sq.copy(3, { turn: 90, round: c });
    }}cover it, but ${() => {
      corners = all(sq, four).minus(c);
      add(corners);
    }}the corners stick out, so it holds fewer than four.`;
    say`To know it exactly, ${() => {
      remove(four, corners);
      sq.moveTo(2.45, 0);
      c.label('radius', 'r');
    }}put the square aside, and ${() => c.cut(8)}cut the circle into slices.`;
    say`Its rim ${() => c.label('rim', '2 pi r', { as: 'rim' })}is two pi r long. ${() => {
      c.open('top');
      c.label('top', 'pi r', { as: 'rim' });
    }}Open the upper half, and half of that rim lies on top: pi r. ${() => {
      c.open('bottom');
      c.label('bottom', 'pi r', { as: 'rim' });
    }}Open the lower half, and the other half lies at the bottom.`;
    say`Now push them ${() => c.lay()}into each other. ${() => c.label('top left', () => `${c.slices} slices`)}The same eight pieces, so still ${() => c.mark()}the area of the circle.`;
    ask`But that is not ${() => {
      frame = g.rect(Math.PI, 1, { state: 'ghost', name: 'frame' });
      add(frame);
    }}a rectangle. The edges are all bumps.`;
    say`Then cut thinner: ${() => c.cut(16)}sixteen slices are flatter, ${() => c.cut(32)}thirty-two are flatter still. ${() => c.cut(128)}With more and more slices, it comes as close to the rectangle as you like.`;
    say`Its height ${() => c.label('left', 'r', { as: 'radius' })}is the length of a slice, the radius. ${() => c.at('top').mark()}Its width is half the rim. ${() => g.at(0, -1.25).put(area, { from: [c.at('top'), c.at('left')], copy: true })}Multiply them, ${() => area.to(String.raw`\rim{pi r} * \radius{r} = pi r^2`)}and you have pi r squared.`;
    ask`And how many ${() => area.mark()}squares is that?`;
    say`Lay them on it: ${() => lay(0)}one, ${() => lay(1)}two, ${() => lay(2)}three, and ${() => laid.push(sq.copy({ w: Math.PI - 3, corner: [left + 3, -0.5], label: '', fill: 1 }))}a thin strip. Three point one four, and so on: that is pi.`;
    say`${() => {
      c.take(...laid);
      c.fold();
      remove(area, frame, c.at('top left'));
    }}Fold it back, and the circle is full: ${() => add(g.write('= pi *', [1.5, 0]))}pi times the square on its radius.`;
  },
);
