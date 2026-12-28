// New things that come in cut off at the edge of the screen, for the camera is still near the last picture. That can only be where something of it stays: else the camera is back at once.
import { bare, lineOf } from '../problems.js';
import { hasLetters, itemsOf, shareIn } from './drawn-items.js';
import { standsIn } from './where.js';

const SCREEN = { x0: 0, y0: 0, x1: 1920, y1: 1080 };
const LOOK_S = 0.05;
const MOST_S = 0.2; // so short nobody sees it
const JUST_S = 0.05; // a flight that begins so close to the picture goes with it

/** Until when the camera is on its way with which this picture comes, or null. */
function flownUntil(film, { t }) {
  const ends = film.camera.keys
    .filter((key) => key.d && key.t < t + JUST_S && key.t + key.d > t)
    .map((key) => key.t + key.d);
  return ends.length ? Math.max(...ends) : null;
}

const isCutOff = (item) => {
  if (item.kind !== 'text' || item.alpha < 0.5 || !hasLetters(item.text)) return false;
  const share = shareIn(SCREEN, item);
  return share > 0.05 && share < 0.95;
};

/** Of what comes with a picture the things whose words are cut off at t. */
const cutAt = (film, things, t) => {
  // without its window: what the edge of the screen cuts away counts
  const isCut = (entry) => itemsOf({ ...entry, window: null }).some(isCutOff);
  const found = film.seen(t).filter(isCut);
  return things.filter((thing) => found.some(({ node }) => standsIn(node, thing, t)));
};

export function comeCutOff(film) {
  return film.pictures.flatMap((picture) => {
    const { t: from, isCut, stay, site, view } = picture;
    const until = from > 0 && !isCut && stay.length ? flownUntil(film, picture) : null;
    if (until === null) return [];
    const things = film.entrances.filter((e) => e.t === from).map(({ node }) => node);
    const looks = Array.from(
      { length: Math.ceil((until - from) / LOOK_S) },
      (_, i) => from + i * LOOK_S,
    ).map((t) => ({ t, cut: cutAt(film, things, t) }));
    const seen = looks.filter(({ cut }) => cut.length);
    const lasts = seen.length * LOOK_S;
    if (lasts <= MOST_S) return [];
    const [{ t, cut }] = seen;
    const mend = view
      ? 'write that zoom at a later word, then the new picture is seen whole first'
      : 'send it back at an earlier word, with zoom()';
    const text = `${bare(cut[0], film, until)} comes in cut off at the edge of the screen for ${lasts.toFixed(1)} s, for something of the last picture stays and the camera is still near it: ${mend}`;
    return [{ line: lineOf(site), t, text }];
  });
}
