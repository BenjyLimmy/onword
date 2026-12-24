// The part link: a line between things on the stage, and what is sent along it.

import { clamp, isOptions, Node, part, problem, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { clock } from '../../time/index.js';
import { drawBreak, drawWay, drawWords } from '../shared/way-drawing.js';
import { largestLoad, neededRoom, travelSizes, wishedRoom } from './cargo.js';
import { SIDES } from './ends.js';
import { lostBy, servedBy, waitingAt } from './fates.js';
import { followPlan } from './follow-plan.js';
import { settleLinks } from './plan.js';
import { SEND_OPTIONS, sendVerbs } from './send-verbs.js';
import { sizeOfMarks } from './traffic.js';
import { drawRoad, drawTraffic, isRoad } from './traffic-drawing.js';
import { roadOf } from './traffic-road.js';

/** What is asked of a link after swap() goes to the new one. */
const PASSED_ON = ['send', 'reply', 'flow', 'cut', 'mend', 'swap', 'set', 'as', 'mark'];

/** The line over all legs, with its head. */
function drawLine(pen, s) {
  const n = s.ways.length;
  s.ways.forEach((way, i) => {
    const before = s.turn >= 0.5 ? n - 1 - i : i;
    drawWay(pen, s, way, {
      upTo: clamp(s.enter * n - before),
      broken: i === s.leg ? s.broken : 0,
      turn: s.turn,
    });
  });
}

/** Of the marks of its traffic, as they are at this frame or at this word. */
function countNow(link, count) {
  const { film } = rig;
  if (clock.t === Infinity) return count(link, film?.t ?? 0);
  if (!link.plan?.length || !film?.local) return count(link, clock.t);
  const s = Object.assign(link.read(), {
    of: (node) => film.local(node, link),
    outline: (node) => film.outline(node, link),
  });
  followPlan(link, s);
  return count(link, clock.t, roadOf(s, sizeOfMarks(link.traffic)));
}

const makeLink = part('link', {
  doc:
    "link(a, b, ...more, { label, dashed, as, from: 'top', to: 'left' }): a line from a to b, on to each of the others; an end may be a piece, `list.at(2)`. from, to: the sides at which it leaves and ends, where the rig chooses another. " +
    ".send(x, { as, locked, stay, refused, lost }) and .reply(x): a word or any part travels along it; for a reply the arrowhead is at the other end. What the same function then does to the receiver says how it arrives: what it writes or adds there comes out of the message; if the receiver goes out, fails or leaves, the message strikes it; else it goes in. .reply(link.send(x)) sends it back. A link that was not shown comes for it and goes when the line of the narration ends, unless stay: true. In one function they leave together over different links; over the same link, or on from where the last one arrived, one after the other. refused: true: the receiver says no; it hits a shut door and falls off. lost: true: it falls off half way, and nobody knows. What the function does next begins then, and the receiver does not take the words in. Nobody answers: the sender .set({ state: 'busy' }); the receiver is gone: .out(), then lost: true. .cut() breaks the line, what is sent then gets lost; .mend(). " +
    ".flow(2): small marks from now on, two a second; .flow(0) ends it. .flow(2, { as, served: 1 }): the receiver takes one a second, the others wait before it, in a line; link.waiting is how many. size: 's', 'm', 'l'. At a cut line or a part that is out they get lost",
  example: `const shop = box('shop'), bank = box('bank');
const asks = link(shop, bank, { label: 'asks', as: 'request' }), answers = link(bank, shop, { label: 'answers' });
const both = row(shop);
show(both);
say\`A customer pays in a shop. \${() => { both.add(bank); add(asks); }}The money is at the bank.\`;
say\`So the shop \${() => asks.send('19.90', { as: 'request' })}asks for the money.\`;
say\`The bank \${() => { add(answers); answers.send('paid'); }}says yes, and the shop hands over the goods.\`;
say\`Too much \${() => asks.send('1,990', { as: 'failed', refused: true })}is refused at the door of the bank.\`;
say\`And if the question \${() => { asks.send('19.90', { as: 'failed', lost: true }); shop.set({ state: 'busy' }); }}gets lost, the shop waits.\`;`,
  colours: { request: 'blue', failed: 'red' },
  args: ['...ends'],
  overlay: true,
  holds: 'send it along the line: link.send(part, { stay: true })',
  ownLabel: true,
  ownMark: true,
  enter: 'draw',
  hidden: ['broken'],
  atStart: ['from', 'to'],
  ownGhost: true,
  props: { dashed: ['fixed', false], broken: ['amount', 0], from: 'fixed', to: 'fixed' },
  make({ ends, from, to }) {
    this.ends = ends;
    checkSide('from', from);
    checkSide('to', to);
  },
  settle(film, setClock) {
    settleLinks(film, setClock, this);
  },
  room(pen, across, form) {
    return neededRoom(this, pen, across, form);
  },
  /** How wide (or high) what travels on it is. */
  tag(pen, across) {
    const { chip, high, load, deep } = travelSizes(this, pen);
    return across ? Math.max(chip, load) : Math.max(high, deep);
  },
  wish(pen, across) {
    return wishedRoom(this, pen, across);
  },
  live(_pen, s) {
    followPlan(this, s);
  },
  draw(pen, s) {
    if (isRoad(this)) {
      drawRoad(this, pen, s);
      drawBreak(pen, s, s.ways[s.leg]);
    } else {
      drawLine(pen, s);
    }
    drawTraffic(this, pen, s);
    if (s.label)
      pen.group({ alpha: clamp(s.enter * 2 - 1) * (s.clear ?? 1) }, () =>
        drawWords(pen, s, s.ways[s.leg], s.spot, largestLoad(this)),
      );
  },
  get: {
    /** How many wait at its end now. */
    waiting() {
      return countNow(this, waitingAt);
    },
    /** How many were taken in there up to now. */
    served() {
      return countNow(this, servedBy);
    },
    /** How many got lost on it or were refused up to now. */
    lost() {
      return countNow(this, lostBy);
    },
  },
  sizes: false,
  sizesWhy: 'its line and its words have one size; leave size out',
  options: SEND_OPTIONS,
  inner: ['carry'],
  verbs: {
    ...sendVerbs,
    cut() {
      this.passing = false;
      return this.setOwn({ broken: 1 });
    },
    mend() {
      return this.setOwn({ broken: 0 });
    },
    /** The same line to another part: from here on it goes to `fresh` in place of `old`. Returns the new line, and what is asked of the old one from now on is asked of that. */
    swap(old, fresh) {
      const { film } = rig;
      if (this.ends.includes(fresh) && !this.ends.includes(old)) return this; // it goes there already
      if (!this.ends.includes(old) || !(fresh instanceof Node)) {
        problem(
          `${this.title} cannot swap ${old?.title ?? quote(old)} for ${fresh?.title ?? quote(fresh)}`,
          `write link.swap(old, fresh) with one of its ends: ${this.ends.map((e) => e.title).join(', ')}`,
        );
        return nothing;
      }
      const { label, dashed, broken, from, to } = this.now;
      const i = this.ends.indexOf(old);
      const line = makeLink(...this.ends.with(i, fresh), { label, dashed, from, to });
      line.tracks.as.first = this.tracks.as.target();
      line.tracks.broken.first = broken;
      this.heir = line;
      for (const verb of PASSED_ON) this[verb] = (...given) => line[verb](...given);
      if (film.onStage(this)) film.leave(this);
      if (this.flowing) this.flowing.until = Math.min(this.flowing.until, film.t);
      if (!film.onStage(fresh)) return line; // shown with add() once its end is there
      line.passing = false;
      film.reveal(line);
      if (this.traffic?.rate) {
        const { rate, served, hues, size } = this.traffic;
        const goesOn = line.flow(rate, { served: served.at(-1)?.rate });
        goesOn.traffic.hues = [...hues];
        goesOn.traffic.size = size;
      }
      return line;
    },
  },
});

function checkSide(option, side) {
  if (side === undefined || side === null || SIDES[side]) return;
  const names = Object.keys(SIDES).map((name) => `'${name}'`);
  problem(`a link has no side ${quote(side)}`, `write ${option}: ${names.join(', ')}`);
}

export const link = Object.assign(
  (...ends) => {
    if (ends.some((end) => end?.isNothing)) return nothing;
    const parts = isOptions(ends.at(-1)) ? ends.slice(0, -1) : ends;
    const wrong = parts.find((x) => !(x instanceof Node));
    if (wrong !== undefined || parts.length < 2) {
      problem(
        `link() joins parts, and got ${wrong === undefined ? 'only one' : quote(wrong)}`,
        "give two parts: link(a, b, { label: 'asks' })",
      );
      return nothing;
    }
    return makeLink(...ends);
  },
  { def: makeLink.def },
);
