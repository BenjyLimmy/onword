// What can be said in a sequence.

import { clamp, Node, problem, rig } from '../../part/index.js';
import { near, nothing, quote } from '../../problems.js';
import { TRAVEL } from '../../time/index.js';
import { watchContacts } from '../shared/contacts.js';
import { call, isCall } from './call.js';
import { isNote, note, noteSize } from './note.js';

export const sequenceVerbs = {
  message(a, b, what = '', options = {}) {
    const { film } = rig;
    const ends = [laneFor(this, a), laneFor(this, b)];
    if (ends.includes(null) || what?.isNothing) return nothing;
    const [from, to] = ends;
    if (from === to) {
      problem(
        `a message from ${from.title} to itself`,
        `write .note(${from.text || 'it'}, 'what it does')`,
      );
      return nothing;
    }
    const m = makeCall(ends, what.nodes ? what.text : what, options);
    if (film.onStage(this)) film.beat(0.4);
    appendMove(this, m);
    const said = m.load ? m.kids[0] : m;
    if (!film.onStage(this)) return said;
    const begin = Math.max(film.t, this.readyAt);
    const lanes = Math.abs(this.actors.indexOf(from) - this.actors.indexOf(to));
    m.ready = begin;
    m.change('go', 0, { t: begin, d: 0 });
    this.journey(
      clamp(0.55 + 0.4 * lanes, 0.6, 1.4),
      (t, d) => m.change('go', 1, { t, d }),
      undefined,
      (t, d) => film.at(t + d, () => fastestBetween(ends, d)),
    );
    m.ready = film.t; // what is done with it waits for it
    if (!m.now.lost) {
      m.met = { t: film.t, cue: film.cue, goal: to, inRow: true };
      watchContacts(film, m);
    }
    film.sound('send', film.t);
    return said;
  },
  /** The answer to the newest message that has none yet, from where that went; so answers find their way back through several machines. */
  reply(what, options) {
    const calls = this.kids.filter(isCall);
    const last = unanswered(calls).at(-1) ?? calls.at(-1);
    if (!last) {
      problem('reply() before any message', "send one first: .message(browser, server, 'hello')");
      return nothing;
    }
    const [from, to] = last.ends;
    return this.message(to, from, what, { ...options, back: true });
  },
  note(a, s, { as } = {}) {
    const actor = laneFor(this, a);
    if (!actor) return nothing;
    const n = note(String(s ?? ''), { as });
    n.of = actor;
    n.setOwn({ high: noteSize(rig.film.pen(), n.text).h > 104 ? 2 : 1 });
    appendMove(this, n, true);
    return n;
  },
};

function makeCall(ends, what, { as, locked = false, lost = false, back = false }) {
  const { film } = rig;
  const isPart = what instanceof Node;
  const m = call(isPart ? '' : String(what), { as, locked, lost, back });
  m.ends = ends;
  if (isPart) {
    m.load = what;
    m.setKids([film.onStage(what) ? film.copyOf(what) : what]);
    if (what.def.name !== 'text') m.setOwn({ high: 2 });
  }
  return m;
}

/** The messages that wait for an answer. An answer belongs to the newest one between the same two. */
function unanswered(calls) {
  const open = [];
  for (const m of calls) {
    const [from, to] = m.ends;
    const asked = m.now.back
      ? open.findLastIndex(({ ends }) => ends[0] === to && ends[1] === from)
      : -1;
    if (asked >= 0) open.splice(asked, 1);
    else if (!m.now.back && !m.now.lost) open.push(m);
  }
  return open;
}

/** How fast an arrow is at its fastest, when it takes d seconds, in the measure in which the eye follows a mark. */
function fastestBetween(ends, d) {
  const [p, q] = ends.map((end) => rig.film.place(end));
  const far = Math.abs(p.x + (p.w * p.k) / 2 - q.x - (q.w * q.k) / 2);
  return (((1.875 * TRAVEL.speed) / TRAVEL.mark) * far) / d;
}

/** The head that is meant by a part, a name or a number from 1. */
function laneFor(sequence, x) {
  const isName = typeof x === 'string';
  const found = sequence.actors.find((a, i) => a === x || (isName && a.text === x) || x === i + 1);
  if (found) return found;
  const names = sequence.actors.map((a) => a.text);
  problem(
    `${x instanceof Node ? x.title : quote(x)} has no lane here`,
    `the lanes are ${near(isName ? x : '', names)
      .map(quote)
      .join(', ')}`,
  );
  return null;
}

/** In the next free row; what was said before this cue grows quiet. */
function appendMove(sequence, x, isRemark) {
  const { film } = rig;
  const said = sequence.kids.filter((kid) => isCall(kid) || isNote(kid));
  const last = said.at(-1);
  const row = last ? last.now.row + last.now.high : 0;
  x.cue = film.cue;
  x.maker = sequence;
  x.tracks.row.first = row;
  sequence.setOwn({ rows: row + x.now.high });
  if (!isRemark && film.onStage(sequence) && !film.still)
    for (const kid of said) if (kid.cue !== x.cue || !x.cue) kid.setOwn({ old: 1 });
  sequence.setKids([...sequence.kids, x]);
}
