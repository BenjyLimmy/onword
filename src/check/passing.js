// What goes over words on its way: messages on a link, what goes from one part into another, items that go from one list into another.
import { bare, called } from '../problems.js';
import { landingOf } from '../stage/index.js';
import { clamp, mix, travel } from '../time/index.js';
import { commonOf, hasLetters, itemsOf } from './drawn-items.js';
import { around } from './touch.js';
import { isLaid, parentAt, partOnStage, standsIn } from './where.js';
import { atTime } from './wording.js';

const LOOK_S = 0.08; // from one look to the next
const GLANCE_S = 0.15; // a word that is covered for longer is told of
const SHORT_S = 0.3; // a way that takes less is not looked at

/** Whether what travels, in this box, lies on a word. */
function coversWord(box, word) {
  const [w, h] = commonOf(box, word);
  return w > 8 && h > 0.3 * (word.y1 - word.y0);
}

/** The words of a node that this box covers. @param only the one text of it that counts, or false for all */
const coveredWords = (entry, box, only) =>
  itemsOf(entry).filter(
    ({ kind, alpha, text, ...word }) =>
      kind === 'text' &&
      alpha >= 0.5 &&
      hasLetters(text) &&
      (!only || text === only) &&
      coversWord(box, word),
  );

/**
 * Words that something on its way covers for longer than a glance.
 * @param drawnAt (t) => film.drawn(t)
 * @param way     { from, to } in seconds
 * @param boxAt   (drawn, t) => the box of what travels, or null
 * @param mayPass (node, t) => true for what may be passed: what travels, its sender, its receiver, what moves too; or the one text of it that may not
 * @returns {{ text, node }[]} each word once
 */
function passedWords(drawnAt, { from, to }, boxAt, mayPass) {
  const seen = new Map();
  for (let t = from + LOOK_S; t < to; t += LOOK_S) {
    const drawn = drawnAt(t);
    const box = boxAt(drawn, t);
    if (!box) continue;
    for (const entry of drawn) {
      const { node, op, alpha } = entry;
      if (!op || alpha < 0.4) continue;
      const free = mayPass(node, t);
      if (free === true) continue;
      for (const { text } of coveredWords(entry, box, free)) {
        const key = `${node.id}|${text}`;
        const word = seen.get(key) ?? { text, node, looks: 0 };
        word.looks += 1;
        seen.set(key, word);
      }
    }
  }
  return [...seen.values()].filter((word) => word.looks * LOOK_S > GLANCE_S);
}

/** film.drawn(t), kept: ways that overlap in time ask for the same moments. */
function drawnOnce(film) {
  const cache = new Map();
  return (t) => {
    const key = t.toFixed(3);
    if (!cache.has(key)) cache.set(key, film.drawn(t));
    return cache.get(key);
  };
}

function report(film, what, { text, node }, { t, line, isLabel = false }) {
  const whose = isLabel
    ? ', the label of its own link,'
    : ` of ${called(partOnStage(node, t), film, t)}`;
  film.problem(
    `${what} passes over "${text}"${whose} ${atTime(t)}`,
    isLabel
      ? 'send fewer words, or give the two ends more room between them'
      : 'put the two ends side by side, so that nothing stands between them',
    line,
    `passes ${node.id} ${text}`,
  );
}

/** The message in which a node stands at t, or null. */
function messageOf(node, t) {
  for (let n = node; n; n = parentAt(n, t)) if (n.def.carrier) return n;
  return null;
}

/** The caption over a list or a chart belongs to it, but what travels has to keep off it. */
function mayPassEnd(node, end, t) {
  if (node !== end || !end.def.arrange) return true;
  return end.tracks.label?.target(t) || true;
}

function reportMessage(film, drawnAt, e) {
  const { node: link, t: from, d } = e;
  const middle = from + d / 2;
  const isLoad = (node, t) => messageOf(node, t)?.home?.parent === link;
  const found = passedWords(
    drawnAt,
    { from, to: from + d },
    (drawn, t) => around(drawn.filter(({ node }) => isLoad(node, t))),
    (node, t) => {
      if (messageOf(node, t) || film.moving(node, t)) return true;
      const end = link.ends.find((x) => standsIn(node, x, t));
      return end ? mayPassEnd(node, end, t) : false;
    },
  );
  if (!found.length) return;
  const sent = drawnAt(middle).find(({ node }) => isLoad(node, middle));
  const message = sent && messageOf(sent.node, middle);
  const nameOf = ({ load, text }) => (load ? bare(load, film, middle) : text && `"${text}"`);
  const what = (message && film.at(middle, () => nameOf(message))) || 'what is sent';
  const line = e.cue?.source ?? link.site;
  for (const word of found) {
    report(film, what, word, { t: middle, line, isLabel: standsIn(word.node, link, from) });
  }
}

/** What a flight goes between: the two parts, and what each stands in. */
function endsOf({ from, to, seat, t, d }) {
  const near = (node) => [
    node,
    parentAt(node, t - 0.01) ?? node.owner ?? node,
    parentAt(node, t + d) ?? node.owner ?? node,
  ];
  const ends = [from, to, seat].filter(Boolean).flatMap(near);
  // what lies on something is one with it for the eye
  const below = ends.filter((n) => isLaid(n, t - 0.01)).map((n) => parentAt(n, t - 0.01));
  return [...ends, ...below].filter((n) => n && !n.def.layout);
}

/** The box of a flight on its way, as large as what set out. */
function flightBox(film, flight, t) {
  const { start, t: begins, d } = flight;
  return film.at(t, () => {
    const p = travel(clamp((t - begins) / d));
    const end = landingOf(flight, (n) => film.place(n));
    const x = mix(start.x + (start.w * start.k) / 2, end.x + (end.w * end.k) / 2, p);
    const y = mix(start.y + (start.h * start.k) / 2, end.y + (end.h * end.k) / 2, p);
    const w = (start.w * start.k) / 2;
    const h = (start.h * start.k) / 2;
    return { x0: x - w, x1: x + w, y0: y - h, y1: y + h };
  });
}

function reportFlight(film, drawnAt, flight) {
  const { from, to, t: begins, d } = flight;
  const ends = endsOf(flight);
  const frame = parentAt(to, begins + d); // what goes into a frame may pass its title
  const found = passedWords(
    drawnAt,
    { from: begins, to: begins + d },
    (_, t) => flightBox(film, flight, t),
    (node, t) =>
      film.moving(node, t) || node === frame || ends.some((end) => standsIn(node, end, t)),
  );
  const line = film.cues.findLast((cue) => cue.t <= begins + 0.01)?.source ?? to.site;
  for (const word of found) {
    report(film, bare(from, film, begins), word, { t: begins + d / 2, line });
  }
}

/** On its way itself: not the words that stand still in a list which is being rearranged. */
function isGliding(node, t) {
  const during = (move) => t > move.t && t < move.t + move.d;
  for (let n = node; n; n = parentAt(n, t)) {
    if (n.homes.some((home) => during(home) || home.slot?.keys.some(during))) return true;
  }
  return false;
}

/** An item that goes from one list into another. */
function reportItem(film, drawnAt, { node, t: begins, d, cue }) {
  const i = node.homes.findIndex((home) => Math.abs(home.t - begins) < 0.01 && home.d);
  if (i < 1) return;
  const [from, to] = [node.homes[i - 1].parent, node.homes[i].parent];
  if (!from || !to || from === to || from.def.layout || to.def.layout) return;
  const found = passedWords(
    drawnAt,
    { from: begins, to: begins + d },
    (_, t) => {
      const { x, y, w, h, k } = film.at(t, () => film.extent(node));
      return { x0: x, y0: y, x1: x + w * k, y1: y + h * k };
    },
    (n, t) => isGliding(n, t) || [node, from, to].some((x) => standsIn(n, x, t)),
  );
  for (const word of found) {
    report(film, bare(node, film, begins), word, {
      t: begins + d / 2,
      line: cue?.source ?? node.site,
    });
  }
}

/** What travels over words that it neither comes from nor goes to. */
export function reportPassedWords(film) {
  const drawnAt = drawnOnce(film);
  const eventsOf = (kind) => film.events.filter((e) => e.kind === kind && e.node && e.d >= SHORT_S);
  for (const e of eventsOf('journey')) if (e.node.def.overlay) reportMessage(film, drawnAt, e);
  for (const flight of film.flights) {
    if (flight.start && !flight.dir && flight.d > SHORT_S && flight.t > 0) {
      reportFlight(film, drawnAt, flight);
    }
  }
  for (const e of eventsOf('move')) if (!e.node.def.layout) reportItem(film, drawnAt, e);
}
