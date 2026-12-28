// What a system says when it cannot be drawn so that everything in it is read.

import { rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { heightsFor } from './columns.js';
import { FULL_PX } from './measures.js';
import { nameOf } from './names.js';
import { planSystem, wayPoints } from './plan.js';

/** So near to each other two lines are one. */
const NEAR_PX = 3;

export function refuseWhatIsWrong(system, room) {
  const say = (what, fix) => rig.film.problem(what, fix, system.site);
  const { things } = system;
  if (!things.some(({ lines, places, isStore }) => lines.length || places.length || isStore)) {
    say(
      `nothing in ${system.title} shows what it holds`,
      "give a program its lines, runs: ['BEGIN', 'COMMIT'], and a store what is in it, holds: { uploads: 'PENDING' }; for names and lines alone there is graph()",
    );
    return;
  }
  const ways = system.ways.filter(({ isReplaced }) => !isReplaced);
  for (const one of things) {
    const isIdle = !ways.some(({ from, to }) => from.thing === one || to.thing === one);
    if (isIdle && !one.lines.length && !one.places.length)
      say(
        `${one.title} holds nothing, runs nothing, and no way leads to it`,
        `give it holds or runs, or a way: { ways: { ${quote(nameOf(one))}: 'where it goes' } }`,
      );
  }
  if (room.least > FULL_PX.w) {
    say(
      `${system.title} needs ${room.least} px, and the picture is ${FULL_PX.w} px wide`,
      `the widest are ${widest(room)}: shorten their longest line or value, or show fewer things side by side`,
    );
    return;
  }
  const plan = planSystem(system, room, { w: FULL_PX.w, h: heightsFor(room.count, 1)[0] }, true);
  const lines = ways.map((way) => ({ way, points: wayPoints(way, plan) }));
  for (const line of lines) refuseThrough(line, system, plan, say);
  for (const [i, line] of lines.entries())
    for (const other of lines.slice(i + 1)) refuseMeeting(line, other, say);
}

function widest({ columns, widthsAt }) {
  return widthsAt(1)
    .map((w, i) => [w, nameOf(columns[i][0])])
    .sort(([a], [b]) => b - a)
    .slice(0, 2)
    .map(([w, name]) => `${quote(name)} (${Math.round(w)} px)`)
    .join(' and ');
}

const endName = ({ line, place, thing }) =>
  quote(line?.text ?? (place ? place.tracks.name.first : nameOf(thing)));
const fromTo = ({ from, to }) => `from ${endName(from)} to ${endName(to)}`;

const stretches = (points) =>
  points.slice(1).map(([x, y], i) => ({
    x0: Math.min(x, points[i][0]),
    x1: Math.max(x, points[i][0]),
    y0: Math.min(y, points[i][1]),
    y1: Math.max(y, points[i][1]),
  }));
const meet = (a, b, by) =>
  a.x0 < b.x1 + by && b.x0 < a.x1 + by && a.y0 < b.y1 + by && b.y0 < a.y1 + by;

function refuseThrough({ way, points }, { things }, { boxes }, say) {
  for (const one of things) {
    if (one === way.from.thing || one === way.to.thing) continue;
    const { x, y, w, h } = boxes.get(one);
    const box = { x0: x, y0: y, x1: x + w, y1: y + h };
    if (!stretches(points).some((stretch) => meet(stretch, box, 0))) continue;
    say(
      `the way ${fromTo(way)} runs through ${one.title}`,
      'write the things in the order in which something goes from one to the next, or leave this way out',
    );
  }
}

/** A line may part or come together, and one way may lead there and back. Otherwise nobody sees which is which. */
function refuseMeeting(a, b, say) {
  if (a.points[0].join() === b.points[0].join()) return;
  if (a.points.at(-1).join() === b.points.at(-1).join()) return;
  if (a.points.join() === b.points.toReversed().join()) return;
  // one that is led below a store may go square across the ways into that store
  const isLed = [a, b].some(({ way }) => way.lane !== undefined);
  const isFlat = ({ y0, y1 }) => y0 === y1;
  const run = (p, q) => meet(p, q, NEAR_PX) && !(isLed && isFlat(p) !== isFlat(q));
  if (!stretches(a.points).some((p) => stretches(b.points).some((q) => run(p, q)))) return;
  say(
    `the ways ${fromTo(a.way)} and ${fromTo(b.way)} run over each other`,
    'let one of them lead to the whole thing and not to a line in it, or put what they lead to in another order',
  );
}
