// The decisive passage of "What a derivative is": one value, gap, moves the dot, the line, the step, the slope and the sum.
import {
  add,
  ask,
  axes,
  col,
  film,
  focus,
  formula,
  number,
  remove,
  row,
  say,
  show,
  value,
  zoom,
} from 'onword';

export default film(
  'The slope at one moment',
  { colours: { distance: 'blue', speed: 'green', gap: ['yellow'] } },
  () => {
    const ax = axes({
      x: [0, 6],
      y: [0, 36],
      xLabel: 'seconds',
      yLabel: 'metres',
      xUnit: 's',
      yUnit: 'm',
    });
    const now = value(0);
    const gap = value(2);
    const trip = ax.curve((t) => t * t, { upTo: now, as: 'distance' });
    const car = ax.dot(now);
    const a = ax.dot(3, { label: '3 s, 9 m' });
    const b = ax.dot(() => a.x + gap.now);
    const chord = ax.line(a, b, { as: 'speed' });
    const step = ax.step(a, b);
    show(col(ax)); // so the formula comes below, near the dots that its numbers fly from

    say`A car pulls away. ${() => {
      add(trip, car);
      now.run(6);
    }}This curve shows how far it has gone, second by second.`;
    say`${() => {
      remove(car);
      add(a);
    }}After three seconds it has gone nine metres. ${() => {
      add(b);
      b.set({ label: '5 s, 25 m' });
    }}After five seconds, twenty-five.`;

    const work = formula('(25 - 9) / (5 - 3)');
    say`${() => add(step)}That is sixteen metres in two seconds.`;
    say`${() => add(work, { from: [a, b], copy: true })}Divide the distance by the time, ${() => work.to('(25 - 9) / (5 - 3) = \\speed{8}')}and it is eight metres per second.`;
    say`${() => add(chord)}Draw a line through both dots. Its slope, ${() => {
      chord.mark();
      work.mark('8');
    }}the climb per second, is also eight.`;
    ask`But that is an average. ${() => focus(a)}What about one moment?`;

    const sum = { up: () => b.y, at: () => b.x, slope: () => chord.slope };
    say`${() => {
      b.set({ label: null });
      work.to('(up - 9) / (at - 3) = \\speed{slope}', sum);
    }}Bring the second dot closer. ${() => gap.to(1)}One second apart, the slope is seven.`;
    say`${() => gap.to(0.1)}A tenth of a second apart, it is six point one.`;
    say`${() => zoom(a, 24)}Zoom in, and between the two dots the curve looks almost straight.`;
    say`${() => {
      remove(step);
      work.to('((3 + \\gap{h})^2 - 3^2) / \\gap{h}');
    }}So keep a small gap and call it h.`;
    say`Multiply ${() => work.to('(9 + 6 \\gap{h} + \\gap{h}^2 - 9) / \\gap{h}')}out the square, and the nines ${() => work.cancel('9')}cancel.`;
    say`Divide by h, ${() => work.to('6 + \\gap{h}')}and six plus h is left.`;
    say`${() => work.to('6 + \\gap{h} = \\speed{slope}', { h: () => gap.now, slope: () => chord.slope })}With a tenth for h, that is the six point one from before.`;
    say`${() => gap.run(0)}Let h shrink towards zero, and the slope closes in on six.`;
    say`${() => {
      remove(b);
      zoom();
    }}Back out, the line just touches the curve at the dot. ${() => chord.set({ label: 'tangent' })}It is called the tangent.`;

    const speed = number(() => chord.slope, { unit: 'm/s', digits: 1, label: 'speed now' });
    say`${() => {
      chord.set({ label: null });
      show(row(ax, speed));
    }}Slide the dot, ${() => {
      a.set({ label: null });
      a.to(5);
    }}and the slope is always twice the time.`;
  },
);
