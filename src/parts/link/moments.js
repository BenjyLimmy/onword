// The moments of the film for which the lines are planned: one for each stretch in which nothing moves.

import { clock } from '../../time/index.js';

/** Events in which nothing changes its place. */
const STILL = new Set(['journey', 'mark', 'focus', 'camera', 'value']);

/** { from, to, on, picture }: `on` are the links that are there, `picture` holds all links of the picture; `only`: it is made for this link alone. */
export function momentsOf(film, setClock, links) {
  const linksNow = () =>
    links.filter((link) => film.presence(link) > 0.5 && link.seen.target(clock.t));
  const moments = stillStretches(film).map((stretch) => {
    setClock(stretch.from + 0.001);
    return { ...stretch, on: linksNow() };
  });
  const pictures = film.pictures.map(({ t }, i) => ({
    from: t,
    to: film.pictures[i + 1]?.t ?? Infinity,
    links: new Set(),
  }));
  const pictureAt = (t) => pictures.findLast((picture) => picture.from <= t + 0.001);
  for (const moment of moments) {
    moment.picture = pictureAt(moment.from);
    for (const link of moment.on) moment.picture?.links.add(link);
  }
  // one that comes only for a message, while other things change, gets its way too
  for (const link of links)
    for (const { begins, from, until } of comingsOf(link)) {
      const isPlanned = moments.some(
        (moment) => moment.on.includes(link) && moment.from < until && moment.to > begins,
      );
      if (isPlanned) continue;
      setClock(from + 0.001);
      if (film.presence(link) > 0.5)
        moments.push({ from, to: from, only: link, on: linksNow(), picture: pictureAt(from) });
    }
  return moments.sort((a, b) => a.from - b.from);
}

/** Every time this link comes: it begins to, is there `from` a moment on, and `until` it leaves. */
function comingsOf({ seen: { keys } }) {
  const comings = [];
  keys.forEach(({ t, d, to }, i) => {
    const from = t + d;
    const later = keys.slice(i + 1);
    if (!to || later[0]?.t <= from) return;
    comings.push({ begins: t, from, until: later.find((key) => !key.to)?.t ?? Infinity });
  });
  return comings;
}

/** The stretches of the film in which nothing moves: { from, to }. */
function stillStretches(film) {
  const moves = film.events
    .filter((event) => event.d > 0 && !STILL.has(event.kind))
    .map((event) => [event.t, event.t + event.d])
    .sort((a, b) => a[0] - b[0]);
  const stretches = [];
  let at = 0;
  for (const [from, to] of moves) {
    if (from > at + 0.05) stretches.push({ from: at, to: from });
    at = Math.max(at, to);
  }
  return [...stretches, { from: at, to: Math.max(film.duration, at) + 1 }];
}
