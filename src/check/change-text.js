// One recorded change in words: what does what.
import { bare, short } from '../problems.js';
import { followersOf, isPassing } from './changes.js';
import { newPicture } from './picture-text.js';
import { propertyText, runText } from './property-text.js';
import { isCarried, nearest } from './where.js';

const isInSequence = (node) => node?.def.name === 'call' || node?.def.name === 'sequence';

/** What the other changes of a sentence say about one of them. */
function contextOf(events) {
  const changed = events.filter((e) => e.kind === 'change' && !isInSequence(e.node));
  return {
    events,
    show: events.find((e) => e.kind === 'show'),
    changed: new Set(changed.map((e) => e.node)),
  };
}

/** The rows of a sequence and the paling of what was said before are its own affair: only its messages are told. */
const isAffairOfSequence = ({ node, kind }) =>
  isInSequence(node) &&
  !['show', 'move', 'leave'].includes(kind) &&
  !(node.def.name === 'sequence' && kind === 'enter');

/** The piece of a thing that is told already. */
function isPieceOf(changed, e) {
  const { node } = e;
  if (!node || isPassing(e)) return false;
  const above = node.home?.parent ?? node.owner ?? node.maker;
  return nearest(above, (n) => !n.def.layout && changed.has(n)) !== null;
}

const comesWith = (show, { kind, t }) =>
  show &&
  t >= show.t - 0.01 &&
  t <= show.t + show.d + 0.01 &&
  ['enter', 'move', 'arrange', 'leave'].includes(kind);

/** A message of a sequence, told when it lands. */
function calledMessage(film, { node, t }) {
  const [from, to] = node.ends ?? [];
  const way = node.tracks.go?.keys.find((key) => key.d && key.t >= t - 0.01);
  const text = node.text ? `"${short(node.text, 40)}"` : 'something';
  return {
    verb: `goes from ${bare(from, film, t)} to ${bare(to, film, t)}`,
    rank: 0.5,
    name: node.load ? bare(node.load, film, t) : text,
    kind: 'message',
    t: way ? way.t + way.d : t,
  };
}

/** What is sent over a link, told when it lands. */
function sentMessage(film, { node: link, t, d }) {
  const lands = t + d;
  const isOnItsWay = (key) => key.d && key.t >= t - 0.01 && key.t < lands;
  const message = [...link.ever].find((x) => x.tracks.go?.keys.some(isOnItsWay));
  if (!message) {
    return { verb: 'is in use', rank: 3, name: bare(link, film, t), kind: 'link', t: lands };
  }
  const { keys, first } = message.tracks.go;
  const go = keys.findIndex((key) => key.d);
  const isBack = keys[go].to < (go ? keys[go - 1].to : first);
  const [near, far] = [link.ends[0], link.ends.at(-1)];
  const [from, to] = isBack ? [far, near] : [near, far];
  const name = film.at(t, () => {
    if (message.load) return bare(message.load, film, t);
    return message.text ? `"${message.text}"` : 'something';
  });
  const end = message.fails ? ` and is ${message.fails.how}` : '';
  const verb = `goes from ${bare(from, film, t)} to ${bare(to, film, t)}${end}`;
  return { verb, rank: 0.5, name, kind: 'message', t: lands };
}

/** What each part does that follows a value. */
const valueRuns = (film, e) =>
  followersOf(film, e).map((node) => {
    const { name: kind, main } = node.def;
    const counts = main === 'n' || kind === 'number' ? 'counts' : 'runs';
    const verb = kind === 'custom' ? runText(film, node, e) : counts;
    return { verb, rank: 3, name: film.at(e.t, () => bare(node, film)), kind, t: e.t };
  });

/** What goes on from now on, faster or slower than before, or no more. */
function flowText(film, { t, flow }) {
  const { node, value, rate, served } = flow;
  const isSame = (other) => other.node === node && other.value === value;
  const before = film.flows.slice(0, film.flows.indexOf(flow)).findLast(isSame);
  const told = (part, verb) => {
    return { verb, rank: 3, name: bare(part, film, t), kind: part.def.name, t };
  };
  if (value) {
    const how = Math.abs(rate) > Math.abs(before?.rate ?? 0) ? 'goes on faster' : 'goes on slower';
    const goes = before?.rate ? how : 'goes on by itself';
    return followersOf(film, { t, d: 0, value }).map((part) => told(part, rate ? goes : 'stops'));
  }
  const taken = served === undefined || served === null ? '' : `, ${served} are taken`;
  return [told(node, rate ? `has traffic, ${rate} a second${taken}` : 'gets no more traffic')];
}

const VERBS = { enter: ['appears', 1], leave: ['leaves', 1], move: ['moves', 4] };

const nameless = (verb, rank, t) => ({ verb, rank, name: '', kind: '', t });

/** What happens to one part, or null when another event of the sentence tells it. */
function partChange(film, e, events) {
  const { kind, node, t } = e;
  const before = kind === 'change' || kind === 'leave' ? t - 0.001 : t;
  const name = film.at(before, () => bare(node, film, before));
  const told = (verb, rank) => ({ verb, rank, name, kind: node.def.name, t, node });
  if (VERBS[kind]) return told(...VERBS[kind]);
  if (kind === 'journey') {
    const isKnown = events.some((x) => x !== e && x.node === node && x.t === t);
    return isKnown ? null : told('runs', 3);
  }
  if (kind === 'arrange') {
    if (events.some((x) => x.kind !== 'arrange')) return null;
    return node.def.layout ? nameless('the parts move', 5, t) : told('is rearranged', 5);
  }
  const verb = propertyText(film, node, e);
  return node.def.name === 'number' ? nameless(verb, 2, t) : told(verb, 2);
}

/** A flight; or where a new picture begins, and nobody sees the camera go there. */
function wayOfCamera(film, { goal, d }) {
  if (!goal) return 'goes back to the whole';
  return `${d ? 'goes to' : 'begins near'} ${bare(goal, film)}`;
}

/** One event in words. Mostly one change, sometimes none, and one for each part that follows a value. */
function changesIn(film, e, { events, show, changed }) {
  const { kind, node, t } = e;
  if (isAffairOfSequence(e)) return kind === 'enter' ? [calledMessage(film, e)] : [];
  if (isPieceOf(changed, e)) return [];
  if (kind === 'show') {
    return [{ verb: 'new picture', rank: 0, name: newPicture(film, t), kind: 'show', t }];
  }
  if (comesWith(show, e)) return [];

  const terminal = nearest(node, (n) => n.def.name === 'terminal');
  if (terminal && !node.def.layout) {
    const name = bare(terminal, film);
    return kind === 'arrange' ? [] : [{ verb: 'prints', rank: 3, name, kind: 'terminal', t }];
  }
  if (kind === 'value') return valueRuns(film, e);
  if (kind === 'flow') return flowText(film, e);
  if (kind === 'camera') return [nameless(`the camera ${wayOfCamera(film, e)}`, 5, t)];
  if (kind === 'journey' && node?.def.overlay) return [sentMessage(film, e)];
  if (isCarried(node)) return [];
  const change = partChange(film, e, events);
  return change ? [change] : [];
}

/** @returns {{ verb, rank, name, kind, t, node? }[]} rank: what is told first of what happens at the same time; node: the part that does it */
export function changesOf(film, events) {
  const context = contextOf(events);
  return events.flatMap((e) => changesIn(film, e, context));
}
