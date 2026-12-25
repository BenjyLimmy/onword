// Which state of a drawing, or which value, moves a piece of it: found by letting one alone go on for a moment.
import { lineOf } from '../problems.js';
import { piecesOf, placeOf, speedOf } from './pieces.js';

const LOOKS = 12; // at a way, from its beginning to its end
const MOMENT_S = 0.004;

/** What `fn` finds when this one track is a moment further and all else is where it is at t. */
function aheadAt(film, track, t, fn) {
  track.read = (blend) => track.at(t + MOMENT_S, blend);
  try {
    return film.at(t, fn);
  } finally {
    delete track.read;
  }
}

/** The boxes of what goes this way: key -> box. */
function boxesOf(film, drawing, { node, piece }) {
  const boxOf = ({ x, y, w, h, k }) => [x, y, x + w * k, y + h * k];
  if (!piece) return new Map([[node, boxOf(film.place(node))]]);
  const pieces = piecesOf(film, drawing, placeOf(film, drawing));
  return new Map(pieces.filter(({ look }) => look === piece).map(({ key, box }) => [key, box]));
}

/** px a second at which this track alone moves what goes this way, at its fastest. */
function speedBy(film, drawing, way, track) {
  let most = 0;
  for (let i = 0; i <= LOOKS; i++) {
    const t = way.t + (way.d * i) / LOOKS;
    if (track.at(t) === track.at(t + MOMENT_S)) continue;
    const look = () => boxesOf(film, drawing, way);
    const before = film.at(t, look);
    for (const [key, box] of aheadAt(film, track, t, look)) {
      if (!before.has(key)) continue;
      most = Math.max(most, Math.hypot(...speedOf(before.get(key), box, MOMENT_S)));
    }
  }
  return most;
}

/** The state that follows this value, by its name, or nothing where draw() reads the value itself. */
function followerOf(film, drawing, track, t) {
  const statesAt = () => ({ ...drawing.read() });
  const [now, then] = [film.at(t, statesAt), aheadAt(film, track, t, statesAt)];
  return drawing.def.states.find(
    (name) => drawing.tracks[name].live && JSON.stringify(now[name]) !== JSON.stringify(then[name]),
  );
}

/**
 * @param drawing  the drawing in which it goes: the node of the way, or where that has its place
 * @returns {{ name?, line?, value?, key } | null} value: the value() that moves it, or that its state follows; name: of the state; line: where the value() is made, when no state follows it; key: the change that moves it, with its t, d and to, or its rate
 */
export function moverOf(film, drawing, way) {
  const own = drawing.def.states.map((name) => ({ name, track: drawing.tracks[name] }));
  const values = [...drawing.follows].map((value) => ({ value, track: value.track }));
  const [first] = [...own.filter(({ track }) => !track.live), ...values]
    .map((one) => ({ ...one, speed: speedBy(film, drawing, way, one.track) }))
    .filter(({ speed }) => speed > 0)
    .sort((a, b) => b.speed - a.speed);
  if (!first) return null;
  const { value, track } = first;
  const middle = way.t + way.d / 2;
  const key = track.keys[Math.max(0, track.indexBegun(middle))];
  if (!value) return { name: first.name, key };
  const name = followerOf(film, drawing, track, middle);
  return { name, line: lineOf(value.site), value, key };
}
