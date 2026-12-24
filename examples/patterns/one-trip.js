// When one thing is followed through all stations, and each adds, takes or changes something.
import { box, film, grid, list, over, say, show } from 'onword';

export default film(
  'How a word crosses the network',
  {
    colours: { word: 'yellow', port: 'blue', address: 'green', stop: 'purple' },
    terms: { TCP: 'tee see pee', IP: 'eye pee' },
  },
  () => {
    const parts = [
      ['hi', 'word'],
      ['port 443', 'port'],
      ['10.0.0.7', 'address'],
      ['next stop', 'stop'],
    ]; // what each layer adds, and its colour
    const layers = [
      ['browser', 'server'],
      ['TCP', 'TCP'],
      ['IP', 'IP'],
      ['card', 'card'],
    ].map((two) => two.map((n) => box(n)));
    const places = layers.map(() => over());
    const packets = parts.map((_, k) => {
      const some = parts.slice(0, k + 1);
      const packet = list(some.map(([words]) => words).reverse(), { across: true, size: 'm' });
      for (const [words, as] of some) packet.at(words).as(as);
      return packet;
    });
    const lit = (k, side) => layers[k][side].as(parts[k][1]);
    const way = grid(3);
    const comes = (k) => {
      const [left, right] = layers[k];
      way.add(left, places[k], right);
      lit(k, 0);
    };
    const down = (k) => {
      comes(k);
      places[k].add(packets[k], { from: packets[k - 1], copy: true });
      packets[k - 1].out();
    };
    const up = (k) => {
      lit(k, 1);
      packets[k].out();
      packets[k - 1].back();
    };
    const [[browser, server]] = layers;
    way.add(browser, places[0]);
    lit(0, 0);
    places[0].add(packets[0]);
    show(way);
    say`Your browser says hi ${() => way.add(server)}to a server. ${() => down(1)}TCP puts a port in front: for which program. ${() => down(2)}IP puts the address in front: for which machine.`;
    say`The network card ${() => down(3)}adds the next stop, and out it goes.`;
    say`On the other side ${() => up(3)}the card takes off what a card put on. ${() => up(2)}IP takes the address, ${() => up(1)}TCP the port, ${() => lit(0, 1)}and the server reads hi.`;
    say`So TCP ${() => packets[1].back()}reads what TCP wrote, ${() => packets[2].back()}and IP reads what IP wrote.`;
  },
);
