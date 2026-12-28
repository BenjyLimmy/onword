// The part system: programs with the lines they run, stores with what they hold, and what goes between them.

import { amount, lastOptions, part, rig } from '../../part/index.js';
import { SIDE_PX } from '../shared/plate.js';
import { colourShare } from '../shared/tint.js';
import { heightsFor, measureColumns } from './columns.js';
import { FULL_PX, LOW_PX, TITLE_PX, TITLE_STYLE } from './measures.js';
import { canPointAt, endCalled, nameOf } from './names.js';
import { planSystem } from './plan.js';
import { refuseWhatIsWrong } from './refusals.js';
import { systemVerbs, wayBetween } from './system-verbs.js';
import { thingCalled } from './thing.js';

export const system = part('system', {
  doc:
    "system('title', { API: { icon, runs: ['a line', 'the next'] }, PostgreSQL: { icon, holds: { uploads: 'PENDING' } }, queue: { icon, holds: 2 }, relay: { icon } }, { ways: { 'a line': 'uploads', queue: 'relay' } }): programs with their lines, stores with what they hold (named places, or so many free ones) and what only passes it on, from left to right in the order in which something goes on. A line's way goes below a store in between. show(it) fills the width; show(col(a, b)) puts two under each other, with what has one name in both at one x. Another order of the lines is a second system: const all = col(a), then all.swap(a, b); the columns stay. " +
    ".run('a line', x, { as, state }): it and those before it have run, and x is written where its way leads. .send(x, ['queue', 'relay'], { as, state, copy }): x goes from the first to the last; with one name from outside; copy: true leaves it in the first too. " +
    ".at('API').set({ state: 'no' }): dead, with a red line below the last line that ran, and the ways after it dashed; .at('API').reset() starts a fresh one. .at('uploads').to(x), .set({ state: 'ghost' }): not sure yet, as before COMMIT. .at('queue').at(1) is its first free place. A name that occurs twice: 'PostgreSQL/uploads'. " +
    ".add('outbox', { in: 'PostgreSQL', from: 'a line' }), .add('relay', { icon, between: ['outbox', 'queue'] }): its room is there from the start. .set({ sub, as }): how it ends, right of the title. Five side by side fit; for names and lines alone take graph()",
  example: `const shop = system('the shop saves the order', {
  shop: { icon: 'server', runs: ['BEGIN', 'INSERT INTO orders…', 'COMMIT'] },
  database: { icon: 'database', holds: { orders: null } },
  mail: { icon: 'mail', holds: 1 },
}, { ways: { 'INSERT INTO orders…': 'orders', orders: 'mail' } });
show(shop);
say\`An order \${() => shop.send('order', ['shop'])}comes in.\`;
say\`The shop writes it \${() => shop.run('INSERT INTO orders…', 'order', { state: 'ghost' })}into the database.\`;
say\`With COMMIT \${() => { shop.run('COMMIT'); shop.at('orders').set({ state: null }); }}it is safe.\`;
say\`Now the shop may die, \${() => shop.at('shop').set({ state: 'no' })}and the order is still there.\`;
say\`So the mail \${() => shop.send('order', ['orders', 'mail'], { copy: true })}goes out all the same.\`;`,
  colours: { order: 'yellow' },
  args: (title, things, ...rest) => ({
    title,
    things,
    ...lastOptions({ name: 'system' }, ['title', '{ things }'], rest),
  }),
  takes: ['title', 'things', 'ways'],
  main: 'title',
  wide: true,
  sizes: false,
  sizesWhy: 'it takes the whole width; leave size out',
  options: {
    run: ['as', 'state'],
    send: ['as', 'state', 'copy'],
    add: ['in', 'from', 'between', 'holds', 'runs', 'icon', 'as'],
  },
  hidden: ['label', 'state'],
  props: { title: 'text', sub: 'text' },
  make({ things = {}, ways = {} }) {
    this.things = Object.entries(things).map(([name, given]) => thingCalled(name, given));
    this.ways = [];
    for (const one of this.things) one.system = this;
    for (const [from, to] of Object.entries(ways))
      for (const one of [to].flat()) {
        const ends = [endCalled(this, from), endCalled(this, one)];
        if (!ends.includes(null)) wayBetween(this, ...ends);
      }
    this.setKids([...this.ways, ...this.things]);
  },
  size(pen) {
    const { count, growth } = roomOf(this, pen);
    const [low, high] = heightsFor(count, growth);
    const { w } = FULL_PX;
    return { w, h: Math.min(high, LOW_PX), min: [w, low], max: [w, high] };
  },
  live(pen, s) {
    this.plan = planSystem(this, roomOf(this, pen), s);
  },
  draw(pen, s) {
    pen.rect(0, 0, s.w, s.h, {
      fill: 'sunk',
      stroke: s.hue ? s.tone.rim : 'line',
      width: 3 + 2 * colourShare(s.as),
      radius: 32,
    });
    const y = TITLE_PX / 2 + 2;
    pen.text(s.title, SIDE_PX + 6, y, { ...TITLE_STYLE, align: 'left' });
    if (amount(s.sub) > 0)
      pen.text(s.sub, s.w - SIDE_PX - 6, y, {
        ...TITLE_STYLE,
        align: 'right',
        fill: s.hue ? s.ink : 'ink',
      });
  },
  settle(film) {
    for (const node of film.nodes)
      if (node.def === system.def && node.homes.length) {
        node.room = { film, ...measureColumns(film.pen(), node) };
        refuseWhatIsWrong(node, node.room);
      }
  },
  find(key) {
    const ends = [key].flat().map((name) => endCalled(this, name, canPointAt));
    return ends.filter(Boolean).map(({ thing: one, place }) => place ?? one);
  },
  keys() {
    return this.things.flatMap((one) => [nameOf(one), ...one.def.keys.call(one)]);
  },
  verbs: systemVerbs,
});

/** The columns stay the same all through the film: they have room for all that ever comes. */
const roomOf = (node, pen) =>
  node.room?.film === rig.film ? node.room : measureColumns(pen, node);
