// When a thing that was only a box is opened, one goes through it, and closed again it means more.
import { box, col, film, link, list, row, say, show } from 'onword';

export default film(
  'Does a website know your password?',
  { colours: { password: 'yellow', scrambled: 'blue' } },
  () => {
    const you = box('you', { icon: 'person', size: 'l' });
    const mixer = box('mixer', { icon: 'gear', sub: 'empty', size: 'l' });
    const same = box('the same?', { sub: 'nothing yet', size: 'l' });
    const kept = list(['you: 9f3a', 'eve: 71c0'], { label: 'its list', size: 'l' });
    const site = row(mixer, { label: 'website' });
    const check = col(same);
    const way = link(you, mixer);
    const type = () => way.send('tiger', { as: 'password' });
    const mix = () => mixer.set({ sub: '9f3a' });
    const arrive = () => {
      site.add(check);
      link(mixer, same).send('9f3a', { as: 'scrambled' });
      same.set({ sub: '9f3a' });
    };
    const compare = () => {
      check.add(kept);
      link(kept, same).send('9f3a', { as: 'scrambled' });
      same.set({ state: 'ok' });
      kept.at(1).as('scrambled');
    };
    site.fold();
    show(row(you, site), way);
    say`You type your password, and ${type}the website lets you in. ${() => way.reply('welcome')}So it must know the password.`;
    say`${() => site.unfold()}Open it, and send the password ${() => {
      type();
      mixer.set({ sub: 'tiger' });
    }}in once more.`;
    say`It goes through a mixer, ${mix}and what comes out is no longer your password.`;
    say`The website ${arrive}looks whether it is the same as before.`;
    say`For that it ${compare}has a list, which keeps only such mixed-up words.`;
    say`${() => {
      site.fold();
      site.hold(box('9f3a', { as: 'scrambled' }));
    }}Close it again. It lets you in, ${type}and all it keeps is the mixed-up word.`;
  },
);
