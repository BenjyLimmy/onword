// Repairs for a drawing of the film's own: they name the piece, the limit and what moves it, and never what is written there already.
import { lineText, short } from '../problems.js';
import { isLive } from '../time/index.js';
import { parentAt } from './where.js';
import { inSeconds } from './wording.js';

const WORDS_PX = 36;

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

const SLICE = 0.6; // of a change: what goes in less of it could take more of it

/** The change written with its seconds, for a way that is so many times too fast. */
function changeWith({ name, value, key }, times) {
  const seconds = Math.ceil(key.d * times * 10) / 10;
  const to = isLive(key.to) ? '...' : rounded(key.to);
  const call = value
    ? `.to(${to}, { d: ${seconds} })`
    : `.to({ ${name}: ${to} }, { d: ${seconds} })`;
  return { seconds, call };
}

/** What moves it, and how it is written slowly enough. `times`: so many times too fast it goes. */
function slowerChange({ name, line, value, key }, times, d) {
  const followed = name
    ? `the value() that "${name}" follows`
    : `the value() of line ${lineText(line)}`;
  const who = value ? followed : `"${name}"`;
  if (key.rate !== undefined) {
    return `${who} moves it: let it flow at a lower rate, .flow(${rounded(key.rate / times)}) or less`;
  }
  const { seconds, call } = changeWith({ name, value, key }, times);
  const longer = `give that ${seconds} s or more, ${call}`;
  if (d < SLICE * key.d) {
    return `${who} moves it, but only in ${inSeconds(d)} of its ${inSeconds(key.d)}: let it go for more of them, or ${longer}`;
  }
  return `${who} moves it: ${longer}, and put the next change at a later word`;
}

/** How a piece that goes too fast is made slow enough. `mover`: what moves it, see moverOf() */
export function slowerRepair({ piece, d, peak, words }, mover, limits) {
  const most = words ? limits.words : limits.plain;
  const say = (px) => px.toLocaleString('en-US');
  const limit = words
    ? `with words ${say(limits.words)} px a second is the most, without ${say(limits.plain)}`
    : `${say(limits.plain)} px a second is the most`;
  const leave = piece && words && peak <= limits.plain ? ', or let its words leave first' : '';
  if (!mover) {
    return `${limit}: it goes by s.t or by a part that moves, so let it go slower or less far${leave}`;
  }
  return `${limit}: ${slowerChange(mover, peak / most, d)}${leave}`;
}

/** How a piece that is nearly too fast keeps its speed when the voice takes less time for the words. */
export const steadyRepair = (mover) =>
  `write the seconds that it has now, so that it does not depend on the voice: ${changeWith(mover, 1).call}`;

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
