// When it matters what happens at the same time, what waits, and which one decides the end.
import { box, film, grid, number, remove, ruler, say, show, value } from 'onword';

export default film(
  'Breakfast in eight minutes',
  { colours: { cooking: 'blue', cold: 'red' } },
  () => {
    const clock = value(0);
    const together = value(0);
    const late = value(0);
    const day = { from: 0, to: 14, now: clock, unit: 'minutes' };
    const lanes = [
      ['eggs', 8, 0],
      ['coffee', 4, 8],
      ['toast', 2, 12],
    ].map(([name, long, after]) => {
      const line = ruler({ ...day, ticks: false });
      const start = () => (1 - together.now) * after + late.now * (8 - long);
      const end = () => start() + long;
      return {
        name,
        line,
        cook: () => line.span(start, end, `${long} min`, { as: 'cooking' }),
        wait: () => line.span(end, 8, 'cold', { as: 'cold' }),
      };
    });
    const [eggs, coffee, toast] = lanes;
    const minutes = number(clock, { unit: 'min', digits: 0, size: 'l' });
    let cold;
    const atOnce = () => {
      clock.to(0);
      together.to(1);
    };
    const waits = () => {
      cold = [coffee.wait(), toast.wait()];
    };
    const later = () => {
      remove(...cold);
      late.to(1);
    };
    show(
      grid(
        2,
        ...lanes.flatMap(({ name, line }) => [box(name), line]),
        minutes,
        ruler({ ...day, ticks: [0, 2, 4, 8, 14] }),
      ),
    );
    say`Eggs ${eggs.cook}take eight minutes, ${coffee.cook}coffee four, ${toast.cook}toast two. ${() => clock.run(14)}One after the other, you eat after fourteen.`;
    say`But eggs cook without you. ${atOnce}Start all three at once, ${() => clock.run(8)}and you eat after eight, because the longest one decides.`;
    say`Only the toast ${waits}was ready long before, and so was the coffee. ${later}So start them later, and everything is hot at the same moment.`;
  },
);
