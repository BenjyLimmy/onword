import { col, film, graph, say, show, terminal } from 'onword';
export default film(
  'What a rebase leaves behind',
  {
    colours: { fresh: 'green', mine: 'yellow' },
    terms: { c09: 'see zero nine', '4e2': 'four ee two' },
  },
  () => {
    const g = graph(
      { a3f: 'b71', b71: ['c09', '4e2'], '4e2': '8d1' },
      {
        align: 'start',
        arrows: 'back',
        rows: { main: 'c09', 'your branch': '4e2' },
        nodes: { '4e2': { as: 'mine' }, '8d1': { as: 'mine' } },
      },
    );
    const t = terminal();
    const all = col(g);
    show(all);
    say`Every commit points to the one before it, ${() => {
      all.add(t);
      t.run('git log --oneline', '8d1 add a test\n4e2 add retry\nb71 read the config');
    }}so git finds your two by going back from the newest.`;
    say`A rebase ${() => g.move('4e2', { from: 'c09', leave: true, names: ['7c5', '2fa'], as: 'fresh' })}makes two new commits at the end of main, ${() => g.row('left behind', '4e2')}and the old ones are left behind.`;
    say`But the name of your branch ${() => {
      g.row('your branch', '2fa');
      t.run('git log --oneline', '2fa add a test\n7c5 add retry\nc09 limit the memory');
    }}now stands at the new ones, and nobody finds the old ones by its name.`;
  },
);
