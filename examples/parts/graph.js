// Every verb of a graph: a request on its way, a node that fails, a new one, and a look inside.
import { film, graph, say, show } from 'onword';

export default film(
  'One server dies',
  { colours: { request: 'blue', dead: 'red', fresh: 'green' } },
  () => {
    const g = graph(
      {
        browser: 'balancer',
        balancer: ['web 1', 'web 2', 'web 3'],
        'web 1': 'database',
        'web 2': 'database',
        'web 3': 'database',
      },
      { nodes: { browser: { icon: 'browser' }, database: { icon: 'database' } } },
    );
    show(g);
    const ways = [1, 2, 3].map((n) => ['browser', 'balancer', `web ${n}`, 'database']);
    say`Every page you open ${() => g.send('GET /', ways[1], { as: 'request' })}goes through a balancer to one of three servers, and from there to the database.`;
    say`Then ${() => {
      g.at('web 2').set({ state: 'no', as: 'dead' });
      g.at('balancer', 'web 2').cut();
      g.at('web 2', 'database').cut();
    }}the second server dies.`;
    say`A request ${() => g.send('GET /', ways[1], { as: 'dead' })}that is sent there now never arrives.`;
    say`So the balancer ${() => g.send('GET /', [ways[0], ways[2]], { as: 'request' })}sends every request to one of the other two, and each of them does a little more.`;
    say`Later ${() => g.add('web 4', { from: 'balancer', to: 'database', as: 'fresh' })}a new server takes the place. ${() => g.walk(['browser', 'balancer', 'web 4', 'database'])}Now follow one page all the way through it.`;
    say`And the balancer? ${() => g.open('balancer', graph({ listen: 'choose', choose: 'pass on' }))}Inside, it listens, chooses and passes on. ${() => g.close('balancer')}That is all it does.`;
  },
);
