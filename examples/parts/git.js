import { all, film, graph, say, show, text } from 'onword';

export default film('What a rebase does', { colours: { main: 'blue', feature: 'yellow' } }, () => {
  const g = graph({ A: 'B' }, { align: 'start', as: 'main' });
  show(g);
  const main = text('main', { as: 'main' });
  const feature = text('feature', { as: 'feature' });
  g.at('B').hold(main);
  say`A history is a chain ${() => g.add('C', { from: 'B' })}of commits, and ${() => {
    g.at('B').drop(main);
    g.at('C').hold(main);
  }}main is only a name for the last one.`;
  say`You branch off ${() => {
    g.add('D', { from: 'B', as: 'feature' }).hold(feature);
  }}and commit your work, ${() => {
    g.at('D').drop(feature);
    g.add('E', { from: 'D', as: 'feature' }).hold(feature);
  }}twice.`;
  say`Meanwhile somebody else ${() => {
    g.at('C').drop(main);
    g.add('F', { from: 'C' }).hold(main);
  }}adds to main.`;
  say`A rebase takes your commits and ${() => g.move('D', { from: 'F' })}plays them again after the newest one.`;
  say`The history is one line now, so main ${() => {
    g.at('F').drop(main);
    g.at('E').hold(main);
    all(g.at('D'), g.at('E')).as('main');
  }}only has to move to its end.`;
  say`Read it from the start: ${() => g.walk(['A', 'B', 'C', 'F', 'D', 'E'])}six commits, one after the other, and nobody sees that there was a branch.`;
});
