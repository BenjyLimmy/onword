// Every verb of a ruler: a morning with its events, and a car that rides along a road.
import { col, film, icon, number, remove, ruler, say, show } from 'onword';

export default film(
  'What happened that morning',
  { colours: { bad: 'red', good: 'green', car: 'blue' } },
  () => {
    const day = ruler({ from: '09:00', to: '12:00', now: '09:00' });
    show(day);
    say`At ten ${() => {
      day.to('10:00');
      day.event('10:00', 'new version');
    }}a new version goes out, and it looks fine.`;
    say`Soon after, ${() => {
      day.to('10:10');
      day.event('10:10', 'first alarm', { as: 'bad' });
    }}the first alarm rings. ${() => {
      day.to('10:20');
      day.event('10:20', 'second alarm', { as: 'bad' });
    }}Then comes the second one.`;
    let between;
    say`Look closer: ${() => day.set({ from: '09:50', to: '10:50' })}between the version and the first alarm there are only ${() => {
      between = day.span('10:00', '10:10', 'ten minutes');
    }}ten minutes.`;
    say`Back ${() => {
      remove(between);
      day.set({ from: '09:00', to: '12:00' });
    }}to the whole morning. For more than an hour ${() => {
      day.to('11:20');
      day.span('10:10', '11:20', 'one page in ten fails', { as: 'bad' });
    }}one page in ten fails.`;
    say`Then somebody ${() => day.event('11:20', 'old version back', { as: 'good' })}puts the old version back.`;
    const t = number(0, { unit: 's' });
    const road = ruler({ from: 0, to: 36, unit: 'm' });
    const car = icon('car', { as: 'car' });
    road.put(car, () => t.now.value ** 2);
    const drive = col(road);
    say`Now ${() => show(drive)}a car on its road. It starts from rest, ${() => {
      drive.add(t, { before: road });
      t.to(6, { d: 3 });
    }}and in every second it covers more road than in the one before.`;
    const metres = (n) => `${n} m`;
    say`In the first second it went ${() => road.span(0, 1, metres)}one metre. In the sixth second ${() => road.span(25, 36, metres, { as: 'car' })}it went eleven.`;
  },
);
