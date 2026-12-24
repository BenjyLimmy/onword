// The shortest film that uses everything `make` does: three lines, two speakers, sounds, a question.
import { ask, cells, film, say, show } from 'onword';

export default film('Three copies', { colours: { running: 'green' } }, () => {
  const pods = cells(3, { label: 'web', as: 'running' }).empty();
  show(pods);
  say`You run ${() => pods.fill()}three copies of a program. ${() => pods.at(2).empty()}One of them is deleted.`;
  say`Seconds later ${() => pods.at(2).fill()}a new one is there. Nobody typed anything.`;
  ask`So who put it back?`;
});
