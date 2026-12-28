// What a board says when something on it cannot be read, or cannot be true.

import { quote } from '../../problems.js';
import { belowMiddle, pxAt } from './room.js';
import { isInner, isWay, kindOf, mean, waysIn } from './scenes.js';

const SOLID = ['plate', 'bar', 'cells', 'code', 'draw'];
/** Not what stands in a plate: it is meant to lie on that. */
const isSolid = (scene, key) =>
  SOLID.includes(kindOf(key, scene[key])) && scene[key].in === undefined;
/** Two things that only touch do not hide each other. */
const TOUCH_PX = 6;

export function refuseWhatIsWrong(board, film) {
  const told = new Set();
  const say = (what, fix, site = board.site) => {
    if (told.has(what)) return;
    told.add(what);
    film.problem(what, fix, site);
  };
  tooMuch(board, say);
  tooLarge(board, say);
  neverThere(board, say);
  for (const [i, record] of board.scenes.entries()) {
    const now = board.plan.scenes[i];
    hidden(board, now, (what, fix) => say(what, fix, record.site));
    acrossAnEdge(board, now, (what, fix) => say(what, fix, record.site));
    noWay(now, (what, fix) => say(what, fix, record.site));
    twoInOne(now, (what, fix) => say(what, fix, record.site));
    tooLow(board, now, (what, fix) => say(what, fix, record.site));
    twice(record, board.scenes[i - 1], (what, fix) => say(what, fix, record.site));
  }
}

/** What is wrong with all boards that are like each other is said of the first. */
const shownOf = ({ boards }) => boards.filter(({ homes }) => homes.length);

function tooMuch(board, say) {
  const { title, plan, family } = board;
  if (board !== shownOf(family)[0]) return;
  for (const { axis, needs, has, longs } of plan.tooMuch) {
    const [name, side] = axis === 'w' ? ['column', 'wide'] : ['row', 'high'];
    const list = longs.map((v, i) => [Math.round(v), i + 1]).sort(([a], [b]) => b - a);
    const worst = list.slice(0, 2).map(([v, i]) => `${name} ${i} (${v} px ${side})`);
    const less = axis === 'w' ? 'shorten the longest line or name in them' : 'put less into them';
    say(
      `${title} needs ${needs} px, and the picture has ${has} px for its ${name}s`,
      `the most take ${worst.join(' and ')}: ${less}, or make a second board for the rest`,
    );
  }
}

/** The letters that the author asks for have no room. */
function tooLarge(board, say) {
  const { plan, family } = board;
  if (!(family.letters > plan.most + 0.005) || board !== shownOf(family)[0]) return;
  const most = Math.floor(plan.most * 100) / 100;
  say(
    `${board.title} has letters: ${family.letters}, and there is room for ${most}`,
    `write letters: ${most}, or put less on it`,
  );
}

/** A way comes when both of its ends are there. This one never does. */
function neverThere({ scenes, title }, say) {
  const all = scenes.map(({ values }) => values);
  const come = new Set(all.flatMap((values) => waysIn(values).map(({ key }) => key)));
  for (const { values, site } of scenes)
    for (const key of Object.keys(values).filter(isWay)) {
      if (come.has(key)) continue;
      const end = key.split(' -> ').find((name) => !all.some((one) => mean(one, name)));
      say(
        `the way ${quote(key)} never comes on ${title}: ${end === undefined ? 'its two ends are never there together' : `there is no ${quote(end)}`}`,
        'write the names of two things, rows or lines that are there: "from -> to"',
        site,
      );
    }
}

/** Two things in one place. */
function hidden({ title }, { scene, boxes }, say) {
  const list = [...boxes].filter(([key]) => isSolid(scene, key));
  for (const [i, [name, a]] of list.entries())
    for (const [other, b] of list.slice(i + 1)) {
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (w < TOUCH_PX || h < TOUCH_PX) continue;
      say(
        `${quote(other)} hides ${quote(name)} on ${title}: they share ${Math.round(w)} × ${Math.round(h)} px`,
        `give one of them another place, at: [column, row], or let the first go when the second comes: { ${quote(name)}: null }`,
      );
    }
}

/** A plate has one room for what is no card. */
function twoInOne({ scene }, say) {
  const inner = Object.entries(scene).filter(([key, value]) => isInner(key, value));
  const byHome = Map.groupBy(inner, ([, value]) => mean(scene, value.in).key);
  for (const [home, [one, other]] of byHome)
    if (other)
      say(
        `${quote(one[0])} and ${quote(other[0])} stand in ${quote(home)} at once, and it has room for one of them`,
        `draw both in one { draw, in: ${quote(home)} }, or let the first go when the second comes: { ${quote(one[0])}: null }`,
      );
}

/** Cards that hang out of a plate for which the author has said how high it is. It does not grow by itself: he has said where its edges are. */
function tooLow({ title, plan }, { scene, boxes, cards, g }, say) {
  for (const [key, { y, isBeside }] of cards) {
    const { key: name } = mean(scene, scene[key].in);
    const [plate, box] = [scene[name], boxes.get(name)];
    if (plate.at || !plate.h || y + belowMiddle(scene[key], isBeside, g) <= box.y + box.h) continue;
    const needs = Math.ceil(pxAt(plan.needs.get(`${name} `).needs.h, g));
    say(
      `${quote(name)} on ${title} has h: ${plate.h}, and its cards hang out of it`,
      `leave h out, then it is as high as its cards need; or write h: ${needs}`,
    );
  }
}

/** Words over the edge of a thing belong to nothing. */
function acrossAnEdge({ title }, { scene, boxes }, say) {
  const list = [...boxes];
  const areWords = ([key]) => kindOf(key, scene[key]) === 'words' && scene[key].in === undefined;
  for (const [name, a] of list.filter(areWords))
    for (const [other, b] of list.filter(([key]) => isSolid(scene, key))) {
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (w < TOUCH_PX || h < TOUCH_PX || (w > a.w - TOUCH_PX && h > a.h - TOUCH_PX)) continue;
      say(
        `the words ${quote(name)} lie across the edge of ${quote(other)} on ${title}`,
        'leave their place out: they then stand at the foot of the picture; or give them a cell of their own, at: [column, row]',
      );
    }
}

function noWay({ ways }, say) {
  for (const [key, { isBlocked }] of ways)
    if (isBlocked)
      say(
        `there is no room for the way ${quote(key)}: something stands in front of it on every side`,
        'leave a column or a row free beside one of its ends, or show fewer things at once',
      );
}

/** What was sent and also stands where it was, with the same words: a viewer sees two of them. */
function twice({ values, trips }, before, say) {
  for (const { key, start, isMessage } of trips) {
    const [one, other] = [values[key], values[start]];
    if (isMessage || !before || !other || start === key || one.card !== other.card) continue;
    if (other.state || one.state || (one.sub ?? '') !== (other.sub ?? '')) continue;
    say(
      `${quote(one.card)} stands in two places, in ${quote(other.in)} and in ${quote(one.in)}`,
      `if it has gone from the first, write { ${start}: null } or { ${start}: { state: 'ghost' } } beside it; if there are two now, tell them apart: { sub: 'sent' }`,
    );
  }
}
