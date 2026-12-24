// The part sequence: who says what to whom, in order.

import { clamp, Node, part, problem } from '../../part/index.js';
import { box } from '../basic/box.js';
import { isCall } from './call.js';
import { laneUnder } from './lane.js';
import { FOOT_PX, ROW_PX } from './measures.js';
import { isNote } from './note.js';
import { laneMiddles, measureRoom } from './room.js';
import { sequenceVerbs } from './sequence-verbs.js';

export const sequence = part('sequence', {
  doc:
    'sequence([a, b, c]): parts already in the picture become the heads of the lanes (a word makes a new box). show(it) and they rise; show the old picture again and they go back. ' +
    ".message(from, to, x, { as, locked, lost }): x is a word or a part; the arrow runs, and what is written after it waits until it has arrived. What ends its receiver in the same function strikes it. .reply(x) answers the newest message that has no answer yet (dashed). .note(a, 'remark') on a's lane. " +
    'Messages stay in their place; the newest is bright. All of them return the message, for focus, mark and { from: it }. Ten messages fit; a second sequence over the same parts keeps the lanes and starts with no messages',
  example: `const browser = box('browser', { icon: 'browser' }), proxy = box('proxy'), server = box('server', { icon: 'server' });
const map = row(browser), talk = sequence([browser, proxy, server]);
show(map);
say\`Your browser visits \${() => map.add(server)}a server. \${() => map.add(proxy, { before: server })}Between them stands a proxy.\`;
say\`Now watch \${() => show(talk)}what they say over time.\`;
say\`The browser asks \${() => talk.message(browser, server, 'GET /')}past the one in between. Then \${() => talk.reply('page')}it gets its answer.\`;
say\`A secret \${() => talk.message(browser, server, 'password', { locked: true })}goes locked. Nobody \${() => talk.note(proxy, 'cannot read it')}on the way can read it.\`;
say\`And one \${() => talk.message(server, browser, 'news', { lost: true })}never arrives.\`;
say\`That was \${() => show(map)}all of it.\`;`,
  sizes: false,
  sizesWhy: 'it takes the room there is; leave size out',
  options: {
    message: ['as', 'locked', 'lost', 'back'],
    reply: ['as', 'locked', 'lost'],
    note: ['as'],
  },
  inner: ['append'],
  args: ['actors'],
  layout: true,
  lanes: true,
  small: true,
  look: 'rimmed',
  hidden: ['rows'],
  props: { rows: ['fixed', 0] },
  make({ actors = [] }) {
    const smallBox = (name) => box(name, { size: 's' });
    this.actors = [actors]
      .flat()
      .map((actor) => (typeof actor === 'string' ? smallBox(actor) : actor))
      .filter((actor) => actor instanceof Node);
    if (this.actors.length < 2) {
      problem('a sequence needs two parts or more', 'write sequence([browser, server])');
      while (this.actors.length < 2) this.actors.push(smallBox('?'));
    }
    this.setKids([...this.actors.map(laneUnder), ...this.actors]);
  },
  size(pen, s) {
    const { size, least, most } = measureRoom(this, pen, s.kids);
    const [w, h] = size;
    return { w, h, min: least, max: most };
  },
  arrange(pen, s) {
    const room = measureRoom(this, pen, s.kids);
    const { heads, headsEnd, top, rows } = room;
    const xs = laneMiddles(room, s.w);
    // a short talk has more room in each row; the lanes end under the last one
    const step = clamp((s.h - top - FOOT_PX) / rows, ROW_PX.least, ROW_PX.most);
    this.plan = { top, step, end: top + rows * step + FOOT_PX };
    return s.kids.map((kid) => {
      const i = this.actors.indexOf(kid.node);
      const { w, h, k, pad } = heads[i];
      return {
        x: xs[i] - w / 2 - pad.left * k,
        y: headsEnd - h - pad.top * k,
        w: w + (pad.left + pad.right) * k,
        h: h + (pad.top + pad.bottom) * k,
        k,
      };
    });
  },
  live(_pen, s) {
    s.lanes = this.actors;
    s.heads = this.actors.map(s.outline);
    s.xs = this.actors.map(s.of).map(({ x, w }) => x + w / 2);
    s.top = this.plan.top;
    s.step = this.plan.step;
    s.end = this.plan.end;
  },
  get: {
    framed: () => false,
    title() {
      return `sequence of ${this.actors.map((a) => a.text).join(', ')}`;
    },
  },
  find(key, nth = 1) {
    const said = saidIn(this);
    if (typeof key === 'number') return said[key - 1];
    const isMeant = ({ text }) => text === String(key);
    return this.actors.find(isMeant) ?? said.filter(isMeant)[nth - 1];
  },
  keys() {
    return [...this.actors, ...saidIn(this)].map((x) => x.text).filter(Boolean);
  },
  verbs: sequenceVerbs,
});

const saidIn = (node) => node.kids.filter((kid) => isCall(kid) || isNote(kid));
