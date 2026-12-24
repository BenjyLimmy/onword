import { film, list, say, show } from 'onword';

export default film('A sorted list', { colours: { found: 'yellow' } }, () => {
  const names = list(['mia', 'cho', 'gus', 'ivy', 'ada'], { label: 'names' });
  show(names);

  say`Five names, in the order in which they came.`;
  say`${() => names.sort()}Sorted, ${() => names.at('ivy').as('found')}Ivy is easy to find.`;
});
