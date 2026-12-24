// Repairs for a drawing of the film's own: they name the piece, the limit and what moves it, and never what is written there already.
import { short } from '../problems.js';
import { parentAt } from './where.js';

const WORDS_PX = 36;
const SETTLED_S = 0.2; // the last of a way is too slow to count as one

export const isDrawing = (node) => node?.def.name === 'custom';

/** A piece of a drawing by what is seen of it: its words, or its colour and kind. `look`: as travels() keeps it. */
export function pieceCalled(look) {
  const [kind, ...more] = look.split(' ');
  if (kind === 'text') {
    const words = short(more.join(' '), 30);
    return /^".*"$/.test(words) ? words : `"${words}"`; // words of code may have their own quotes
  }
  const hue = /^[a-z]+/.exec(more.find(Boolean) ?? '')?.[0];
  return `the ${hue ? `${hue} ` : ''}${kind === 'path' ? 'line or shape' : kind}`;
}

const rounded = (v) => (Array.isArray(v) ? `[${v.map(rounded).join(', ')}]` : +v.toFixed(2));

/** The states that differ between two seconds, each with where it goes: { name, to, isFollowed }[]. */
function movers(film, node, t, d) {
  const statesAt = (when) =>
    film.at(when, () => {
      const s = node.read();
      return Object.fromEntries(node.def.states.map((name) => [name, structuredClone(s[name])]));
    });
  const [from, to] = [statesAt(t), statesAt(Math.min(t + d + SETTLED_S, film.duration))];
  return node.def.states
    .filter((name) => JSON.stringify(from[name]) !== JSON.stringify(to[name]))
    .map((name) => ({ name, to: to[name], isFollowed: node.tracks[name].live }));
}

/** How a piece that goes too fast is made slow enough: with the state or the value that moves it. */
export function slowerRepair(film, { node, piece, t, d, peak, words }, limits) {
  const most = words ? limits.words : limits.plain;
  const seconds = Math.ceil(((d * peak) / most) * 10) / 10;
  const [first, ...more] = movers(film, node, t, d);
  const say = (px) => px.toLocaleString('en-US');
  const limit = words
    ? `with words ${say(limits.words)} px a second is the most, without ${say(limits.plain)}`
    : `${say(limits.plain)} px a second is the most`;
  const leave = piece && words && peak <= limits.plain ? ', or let its words leave first' : '';
  if (!first) {
    return `${limit}: it goes by s.t or by a part that moves, so let it go slower or less far${leave}`;
  }
  if (first.isFollowed) {
    return `${limit}: the value() that "${first.name}" follows needs { d: ${seconds} } or more, .to(${rounded(first.to)}, { d: ${seconds} })${leave}`;
  }
  const states = [first, ...more.filter((x) => !x.isFollowed)]
    .slice(0, 3)
    .map(({ name, to }) => `${name}: ${rounded(to)}`);
  return `${limit}: give it ${seconds} s or more, .to({ ${states.join(', ')} }, { d: ${seconds} }), and put the next change at a later word${leave}`;
}

/** Words of a drawing that are drawn too small: the size that would do. `least`: the px that they have. */
export function largerRepair(film, node, t, least) {
  const k = film.at(t, () => film.place(node).k);
  const size = Math.ceil(WORDS_PX / Math.max(k, 0.01));
  const drawn = k < 0.99 ? `, as the drawing stands here at ${Math.round(k * 100)} %` : '';
  const isTexture = least < WORDS_PX / 2;
  return `write them with size: ${size} or more${drawn}${isTexture ? '; if nobody is to read them, draw a line for each, or go there with zoom()' : ''}`;
}

const partsOnStage = (film, t) =>
  film.at(t, () =>
    film.nodes.filter(
      (node) =>
        !node.nodes &&
        !node.def.layout &&
        !node.def.overlay &&
        node.homes.length &&
        node.homes[0].t <= t &&
        (parentAt(node, t)?.def.layout ?? true) &&
        film.presence(node) > 0.5,
    ),
  );

/** What a drawing of the film's own can do at a word, when it is all there is in the picture or what is spoken of; or null. */
export function drawingMove(film, spoken, t) {
  const parts = partsOnStage(film, t);
  const drawing = isDrawing(spoken) ? spoken : parts.length && parts.every(isDrawing) && parts[0];
  if (!drawing) return null;
  const { states } = drawing.def;
  if (!states.length) return 'give the drawing a state and move it: state: { u: 0 }, .to({ u: 1 })';
  return `.to({ ${states.slice(0, 3).join(', ')} }) moves the drawing`;
}

/** The verbs with which a picture that has nothing to send shows that something changes. */
export function otherMove(film, t) {
  const parts = partsOnStage(film, t);
  const isLinked = film.overlays.some((node) => node.def.name === 'link' && node.homes.length);
  if (isLinked || parts.filter((node) => node.def.card).length > 1) return null;
  if (parts.some((node) => node.def.name === 'axes')) {
    return 'a value() that the curve or a dot follows, .to(n)';
  }
  return '.to, .as, .out, .fill, add';
}
