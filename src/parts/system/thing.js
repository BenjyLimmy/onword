// A thing in a system: a program with the lines that it runs, a store with what it holds, or what only passes something on.

import { clamp, known, Node, part, problem, share } from '../../part/index.js';
import { quote } from '../../problems.js';
import { drawFace, drawLines, drawName, EDGE_PX, INSET_PX } from '../shared/plate.js';
import { fill, place } from './place.js';

const MOST_FREE_PLACES = 6;
const RUN_BACK_S = 0.4;
/** Half way from dead to alive nothing of its lines is seen. */
const middleOf = ({ t, d }) => ({ t: t + d / 2, d: 0 });

export const thing = part('thing', {
  args: (name, options) => ({ name, ...options }),
  takes: ['name', 'runs', 'holds'],
  main: 'name',
  framed: true,
  ownSign: 'no',
  ownLabel: true,
  look: 'rimmed',
  hidden: ['label', 'ran'],
  props: { name: 'text', icon: 'icon', ran: ['number', 0] },
  make({ runs = [], holds }) {
    this.lines = [runs].flat().map((text, i) => ({ thing: this, text: String(text), level: i }));
    this.places = placesFrom(holds, this);
    this.isStore = holds !== undefined;
    this.head = this.lines.length ? place('', { atHead: true }) : null;
    const all = [...this.places, this.head].filter(Boolean);
    for (const one of all) one.thing = this;
    this.setKids(all);
  },
  rect() {
    const { x, y, w, h } = this.system.plan.boxes.get(this);
    return { x, y, w, h };
  },
  draw(pen, s) {
    const dead = share(s.state, 'no');
    drawFace(pen, s, { as: s.as, dead });
    const { growth, step, head } = this.system.plan;
    const { name, icon, w, ran, quiet } = s;
    drawName(pen, { w, name, icon, isOver: this.isOver, growth, head, dead });
    if (!this.lines.length) return;
    const lines = this.lines.map(({ text }) => text);
    const h = s.h - EDGE_PX - head - INSET_PX + 4;
    drawLines(pen, { w, from: head, h, step, growth, lines, ran, lit: clamp(ran), dead, quiet });
  },
  get: {
    title() {
      return `"${this.tracks.name.first}"`;
    },
  },
  find(key) {
    return this.places[key - 1] ?? this.places.find(({ tracks }) => tracks.name.first === key);
  },
  keys() {
    return this.places.map(({ tracks }, i) => tracks.name.first || i + 1);
  },
  verbs: {
    /** What it worked on is gone when it dies. */
    set(props) {
      Node.prototype.set.call(this, props);
      if (props.state === 'no' && this.head) fill(this.head, null);
      return this;
    },
    /** A fresh one, which has run nothing and holds what it held first. */
    reset() {
      this.beginAnew();
      const wasDead = this.now.state === 'no';
      for (const name of ['state', 'name', 'as'])
        this.change(name, this.tracks[name].first, { known: true });
      this.change('ran', 0, wasDead ? middleOf(this.tracks.state.keys.at(-1)) : { d: RUN_BACK_S });
      for (const one of this.kids) one.reset();
      return this;
    },
  },
});

/** As an author writes it: what else stands there is told. */
export const thingCalled = (name, given) =>
  thing(name, known(given ?? {}, ['icon', 'runs', 'holds', 'as'], `${quote(name)} in system()`));

/** The places that `holds` names: { uploads: 'PENDING' }, or so many free ones. */
export function placesFrom(holds, owner) {
  if (holds === undefined || holds === null) return [];
  if (Number.isInteger(holds) && holds > 0 && holds <= MOST_FREE_PLACES)
    return Array.from({ length: holds }, () => place(''));
  if (typeof holds === 'object' && !Array.isArray(holds))
    return Object.entries(holds).map(([name, content]) => placeCalled(name, content));
  problem(
    `${owner.title} holds ${quote(holds)}`,
    `write holds: { uploads: 'PENDING' }, or the number of its free places, 1 to ${MOST_FREE_PLACES}`,
  );
  return [];
}

export const placeCalled = (name, content) =>
  place(name, { content: content == null ? null : String(content) });
