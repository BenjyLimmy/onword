// When two things are nearly the same: lay one on the other, take out what differs, and keep one form and a list.
import { code, film, list, remove, row, say, show, text } from 'onword';

export default film('One letter for all', { colours: { guest: ['purple', 'Ana', 'Ben'] } }, () => {
  const letter = (name) =>
    code('text', `You are invited, ${name}\nSunday at three\nBring a cake`, { size: 'l' });
  const [first, second] = [letter('Ana'), letter('Ben')];
  const all = row(first, second);
  show(all);
  say`Here are two letters to two guests. Lay ${() => second.layOn(first)}one on the other, and only the name cannot be read.`;

  const names = [text('Ana', { size: 'l' }), text('Ben', { size: 'l' })];
  say`So take the names ${() => {
    all.add(names[0], { from: first.at('Ana') });
    all.add(names[1], { from: second.at('Ben') });
  }}out. What is left is one letter with a gap.`;

  const guests = list(['Ana', 'Ben', 'Cleo'], { label: 'guests', size: 'l' });
  say`The names ${() => {
    remove(second);
    all.add(guests, { from: names });
  }}become a list, and a third guest costs no new letter.`;
});
