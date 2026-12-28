// A thing in a system: a program with the lines that it runs, a store with what it holds, or what only passes something on.

import { clamp, known, Node, part, problem, share } from '../../part/index.js';
import { quote } from '../../problems.js';
import { tint } from '../shared/tint.js';
import { drawCross } from './content.js';
import {
  BESIDE_PX,
  CODE_STYLE,
  EDGE_PX,
  ICON_PX,
  INSET_PX,
  LEVEL_PX,
  NAME_STYLE,
  SIDE_PX,
  UNDER_PX,
} from './measures.js';
import { fill, place } from './place.js';

const MOST_FREE_PLACES = 6;
const RUN_BACK_S = 0.4;
/** Half way from dead to alive nothing of its lines is seen. */
const middleOf = ({ t, d }) => ({ t: t + d / 2, d: 0 });
/** How strong a line is that has not run yet, and one that never will. */
const TO_COME = 0.6;
const NEVER = 0.35;
/** How much a dark face loses when it is quiet. */
const FADED = 0.7;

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
    const edge = s.as ? tint(s.as, (hue) => (hue ? `${hue}.edge` : 'edge')) : ['edge', 'red', dead];
    const face = s.h - EDGE_PX;
    pen.rect(0, EDGE_PX, s.w, face, { fill: edge, radius: 24 });
    const fill = ['surface', 'red.soft', dead];
    pen.rect(0, 0, s.w, face, { fill, stroke: edge, width: 4, radius: 24 });
    const { growth, step, head } = this.system.plan;
    drawName(this, pen, s, { growth, head, dead });
    if (this.lines.length) drawLines(this, pen, s, { growth, step, dead, from: head });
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

/** The signs of all things stand on one line, with the name beside or under them. Over a name the cross takes the place of the sign. */
function drawName({ isOver }, pen, s, { growth: g, head, dead }) {
  const icon = ICON_PX * g;
  const y = head / 2;
  const style = { ...NAME_STYLE, size: NAME_STYLE.size * g };
  if (isOver) {
    const alpha = clamp(1 - 2 * dead);
    if (s.icon) pen.group({ alpha }, () => pen.icon(s.icon, s.w / 2, y, icon));
    drawCross(pen, s.w / 2, y, icon, dead);
    pen.text(s.name, s.w / 2, UNDER_PX * g, { ...style, align: 'center' });
    return;
  }
  const x = SIDE_PX * g;
  if (s.icon) pen.icon(s.icon, x + icon / 2, y, icon);
  pen.text(s.name, s.icon ? x + icon + BESIDE_PX * g : x, y, { ...style, align: 'left' });
  drawCross(pen, s.w - 48 * g, y, 58 * g, dead);
}

/** The dark face of a terminal runs, a pale one does not; the line that runs now is lit, and a red line stands where it stopped. */
function drawLines({ lines }, pen, s, { growth, step, dead, from }) {
  const [x, w] = [INSET_PX, s.w - 2 * INSET_PX];
  const h = s.h - EDGE_PX - from - INSET_PX + 4;
  const { ran } = s;
  const middle = (level) => from + (level + 0.5) * step;
  const style = { ...CODE_STYLE, size: CODE_STYLE.size * growth, align: 'left', fill: 'ink' };
  const write = (still) => {
    for (const [i, { text }] of lines.entries())
      pen.group({ alpha: still + (1 - still) * clamp(ran - i) }, () =>
        pen.text(text, x + SIDE_PX * growth, middle(i), style),
      );
  };
  // half way neither its light words nor its dark ones can be read
  const alpha = Math.abs(1 - 2 * dead);
  if (dead > 0) pen.rect(x, from, w, h, { fill: 'surface', radius: 14 });
  // its own ground would stay as dark as it is while all round it grows quiet
  pen.group({ alpha: 1 - FADED * s.quiet, quiet: 0, scope: 'terminal' }, () => {
    pen.group({ alpha: 1 - dead }, () => {
      pen.rect(x, from, w, h, { fill: 'ground', radius: 14 });
      const high = Math.min(step - 10, LEVEL_PX.usual * growth);
      const y = middle(Math.max(ran, 1) - 1) - high / 2;
      const lit = { fill: ['ground', 'ink', 0.27], radius: 10 };
      pen.group({ alpha: clamp(ran) }, () => pen.rect(x + 6, y, w - 12, high, lit));
    });
    if (dead < 0.5) pen.group({ alpha }, () => write(TO_COME));
  });
  if (dead >= 0.5) pen.group({ alpha }, () => write(NEVER));
  const cut = clamp(2 * dead - 1);
  if (!(cut > 0)) return;
  const y = from + Math.round(ran) * step;
  pen.line(2, y, 2 + (s.w - 4) * cut, y, { stroke: 'red', width: 9, cap: 'flat' });
}
