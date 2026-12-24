// The change of a property in words.
import { short } from '../problems.js';

const STATES = {
  ok: 'gets a tick',
  no: 'gets a cross',
  off: 'goes grey',
  ghost: 'is an outline',
  busy: 'is at work',
  plain: 'is plain again',
};
const SWITCHES = {
  broken: ['is cut', 'is mended'],
  out: ['is out', 'is back'],
  on: ['fills', 'empties'],
};
/** What a drawing of the film's own has beside its own properties. */
const COMMON = ['as', 'state', 'label', 'out'];

const isPlain = (value) => typeof value === 'string' || typeof value === 'number';
const rounded = (value) => String(Math.round(value * 100) / 100);

const valueText = (value) => {
  if (typeof value === 'number') return rounded(value);
  if (typeof value === 'string') return `"${short(value)}"`;
  if (!Array.isArray(value)) return 'followed';
  return `[${value.length > 4 ? `${value.length} numbers` : value.map(valueText).join(', ')}]`;
};

/** Where a property goes at t, and from where, or null. The colour of a blow is none that the film says. */
function moveAt({ keys: all, first }, t) {
  const keys = all.filter((key) => !key.isBlow);
  const i = keys.findIndex((key) => (key.blow ?? key.t) === t);
  return i < 0 ? null : { from: i ? keys[i - 1].to : first, to: keys[i].to };
}

/** What a drawing of the film's own does while a value runs: the names of its numbers and where they go. */
export function runText(film, node, { t, d }) {
  const textsAt = (time) => {
    const props = film.at(time, () => ({ ...node.read() }));
    return node.names.map((name) => valueText(props[name]));
  };
  const [before, after] = [textsAt(t), textsAt(t + d)];
  const moves = node.names.flatMap((name, i) =>
    node.tracks[name].live && before[i] !== after[i] ? [`${name} ${before[i]} → ${after[i]}`] : [],
  );
  return moves.join(', ') || 'runs';
}

/** What a drawing of the film's own is told at t, in the same way. */
function ownText({ names, tracks }, t) {
  return names
    .map((name) => [name, moveAt(tracks[name], t)])
    .filter(([, move]) => move)
    .map(([name, { from, to }]) => `${name} ${valueText(from)} → ${valueText(to)}`)
    .join(', ');
}

/** A number says where it goes, with its unit. */
function numberText({ tracks, def }, t) {
  const track = tracks.n ?? tracks[def.main];
  const move = track && moveAt(track, t);
  if (!move) return 'a number changes';
  const unit = String(tracks.unit?.target() ?? '')
    .split('|')
    .at(-1);
  const show = (value) => (typeof value === 'number' ? rounded(value) : 'a value');
  return `${show(move.from)} → ${show(move.to)}${unit ? ` ${unit}` : ''}`;
}

function colourText({ colours }, to) {
  if (to === null || to === undefined) return 'is neutral again';
  return `turns ${Object.keys(colours).find((name) => colours[name] === to) ?? to}`;
}

/** What a node does when one of its properties changes. */
export function propertyText(film, node, { t, d }) {
  const { names, tracks, def } = node;
  if (def.name === 'number') return numberText(node, t);
  if (def.name === 'custom' && !COMMON.some((name) => moveAt(tracks[name], t))) {
    return ownText(node, t);
  }
  const name = names.find((n) =>
    tracks[n].keys.some(({ blow, ...key }) =>
      blow === undefined ? key.t === t && Math.abs(key.d - d) < 1e-6 : blow === t,
    ),
  );
  if (!name) return 'changes';
  const { from, to } = moveAt(tracks[name], t);
  if (name === 'as') return colourText(film, to);
  if (name === 'state') return STATES[to ?? 'plain'] ?? 'changes';
  if (name === 'typed') return 'is typed';
  if (name === (def.main ?? 'label') && isPlain(to) && isPlain(from)) {
    return typeof to === 'number' ? `goes to ${rounded(to)}` : `becomes "${short(to)}"`;
  }
  if (SWITCHES[name]) return SWITCHES[name][to ? 0 : 1];
  return typeof to === 'string' ? `has ${name} "${short(to)}"` : 'changes';
}
