// Parts that need not have been made: one that is never shown, and a second one where the first could have stayed.
import { called, lineOf, said } from '../problems.js';

/** Whether the author made this thing to be shown by itself: not a piece, a line of a link or a message. A piece like ax.dot(3) waits for its add. */
function wantsToBeShown(node) {
  if (node.stray || node.nodes || node.told || node.def.carrier || node.def.name === 'copy') {
    return false;
  }
  const isUnusedPiece = node.owner && node.seen.first === 0 && !node.used;
  return isUnusedPiece || (!node.maker && node.whole === node);
}

export function partsNeverShown(film) {
  for (const node of film.nodes) {
    if (!wantsToBeShown(node)) continue;
    const isHidden = node.seen.first === 0 && !node.seen.keys.some((key) => key.to === 1);
    if ((node.homes.length && !isHidden) || !lineOf(node.site)) continue;
    film.problem(
      `${called(node, film)} is made and never shown`,
      node.wantedBy
        ? `pen.part() draws what is in the picture: give ${called(node.wantedBy, film)} places: { here: [x, y] }, and stand it there with .at('here').put(part)`
        : 'show it, add it, or delete this line',
      node.site,
    );
  }
}

/** Kind and name of a part around t, where it has a name that is not only a number. */
function nameAround(node, t) {
  const text =
    node.def.name === 'text' ? said(node, t - 0.01) : node.tracks.label?.target(t) || said(node, t);
  const name = String(text).trim();
  return name && !/^[−\d.,\s%]*$/.test(name) ? `${node.def.name}|${name}` : '';
}

/** Whether a viewer sees it as a thing of its own that the author wrote. */
const isThing = ({ nodes, def, site, maker }) =>
  !nodes && !def.carrier && !def.overlay && def.name !== 'icon' && lineOf(site) && !maker;

/** Pairs of parts of one kind and name: the first leaves with the picture before, the second comes with this one. */
function namesakes(film, { t, left = [], stay = [] }) {
  const nameOf = (node) => nameAround(node, t);
  const gone = new Map();
  for (const node of left.filter(isThing)) if (nameOf(node)) gone.set(nameOf(node), node);
  const staying = new Set(stay.map(nameOf));
  return film.nodes
    .filter((node) => isThing(node) && node.shown >= t && node.shown < t + 0.02)
    .filter((node) => gone.has(nameOf(node)) && !staying.has(nameOf(node)))
    .map((node) => [gone.get(nameOf(node)), node])
    .filter(([before, node]) => before !== node);
}

/** Something leaves with a picture, and another one of the same kind and name comes with the next. */
export function partsMadeTwice(film) {
  for (const picture of film.pictures) {
    const { t } = picture;
    const pairs = namesakes(film, picture);
    if (!pairs.length) continue;
    const names = [...new Set(pairs.map(([before]) => called(before, film, t - 0.01)))];
    const more = names.length > 3 ? ` and ${names.length - 3} more` : '';
    film.problem(
      `${names.slice(0, 3).join(', ')}${more} ${names.length > 1 ? 'leave' : 'leaves'} at ${t.toFixed(1)} s and another of the same name comes: the viewer sees it vanish and come back`,
      `make it once and show the same one again: it stays or travels, and .set, .as and .to give it its new state (the second is made on line ${lineOf(pairs[0][1].site)})`,
      picture.site,
      'twins',
    );
  }
}
