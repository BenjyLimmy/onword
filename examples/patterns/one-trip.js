// When one thing is followed through all stations, and each adds, takes or changes something.
import { box, custom, film, say, show, value } from 'onword';

const settings = {
  colours: { port: 'blue', address: 'green', stop: 'purple' },
  terms: { TCP: 'tee see pee', IP: 'eye pee' },
};
const STATIONS = ['browser', 'TCP', 'IP', 'card', 'card', 'IP', 'TCP', 'server'];
/** What the stations 1, 2 and 3 put round the word, and the others take off again. */
const COVERS = [
  ['port 443', 'blue'],
  ['10.0.0.7', 'green'],
  ['next stop', 'purple'],
];

/** Where the word is on its way: down on the left, across below, up on the right. */
function spot(way) {
  const across = Math.min(1, Math.max(0, way - 3));
  const row = way < 4 ? Math.min(way, 3) : 7 - way;
  return [620 + 680 * across, 150 + 250 * row];
}

function drawWord(pen, way, ease) {
  for (const k of [3, 2, 1]) {
    const [words, colour] = COVERS[k - 1];
    const alpha = Math.min(ease(way, k - 0.5, k), 1 - ease(way, 7 - k, 7.5 - k));
    const half = 100 + 40 * k;
    const top = -50 - 62 * k;
    pen.rect(-half, top, 2 * half, 100 + 74 * k, { fill: colour, radius: 'm', alpha });
    pen.text(words, 0, top + 32, { size: 's', fill: `${colour}.on`, alpha });
  }
  pen.rect(-100, -50, 200, 100, { fill: 'surface', stroke: 'ink', radius: 'm' });
  pen.text('hi', 0, 0);
}

export default film('How a word crosses the network', settings, () => {
  const way = value(0);
  const beside = (i) => [i < 4 ? 240 : 1680, spot(i)[1]];
  const wire = custom({
    w: 1920,
    h: 1080,
    name: 'the way',
    state: { way },
    places: Object.fromEntries(STATIONS.map((_, i) => [`${i}`, beside(i)])),
    draw(pen, s, { ease }) {
      const [x, y] = spot(s.way);
      pen.poly([0, 3, 4, 7].map(spot), { stroke: 'line', width: 'bold' });
      pen.group({ x, y }, () => drawWord(pen, s.way, ease));
    },
  });
  for (const [i, name] of STATIONS.entries()) wire.at(`${i}`).put(box(name));
  const to = (station) => () => way.to(station, { d: 1.4 });
  show(wire);
  say`Your browser says hi to a server.`;
  say`${to(1)}TCP puts a cover round it, with a port: for which program.`;
  say`${to(2)}IP puts the address on: for which machine.`;
  say`${to(3)}The network card adds the next stop.`;
  say`Then ${to(4)}the whole thing goes over the wire, to the other side.`;
  say`There the card ${to(5)}takes off what a card put on.`;
  say`IP ${to(6)}takes off the address, and TCP ${to(7)}takes off the port. The server reads hi.`;
});
