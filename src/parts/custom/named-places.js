// The named places of a drawing: marks, braces, links and terms find them.
import { inspect } from '../../draw/index.js';
import { holderAt, isOptions, Node, part, rig } from '../../part/index.js';
import { nothing, quote } from '../../problems.js';
import { text } from '../basic/text.js';
import { drawPicture } from './author-pen.js';
import { seat } from './seat.js';

const POINT_PX = 12;
const MARGIN_PX = 14;
/** A mark is looked at for so many seconds at most. */
const LONGEST_LOOK = 6;

/** The box [x, y, w, h] of a place, which may be given as a point [x, y] or as a circle; undefined when it is none of them. */
function boxOf(at) {
  if (isOptions(at)) {
    const { x, y, r } = at;
    return boxOf([x - r, y - r, 2 * r, 2 * r]);
  }
  const isBox = Array.isArray(at) && [2, 4].includes(at.length) && at.every(Number.isFinite);
  return isBox ? at : undefined;
}

/** Nothing is seen of it: it only has a box. */
export const namedPlace = part('place', {
  args: ['label'],
  ownLabel: true,
  enters: 0,
  leaves: 0,
  sizes: false,
  pointsOnly:
    'it is a place to point at: .mark(), focus(), a link, a brace, .put(part); what the drawing looks like there follows from its state: pic.to({ ... })',
  props: { where: 'fixed' },
  size: () => ({ w: 1, h: 1 }),
  rect(_pen, s, up) {
    const { at } = s.where;
    const given = typeof at === 'function' ? at(up) : at;
    const box = boxOf(given);
    if (!box) {
      throw new Error(
        `the place '${s.label}' is ${quote(given)}: write [x, y], [x, y, w, h] or a circle { x, y, r }, or a function of the state that gives it`,
      );
    }
    const [x, y, w = 0, h = 0] = box;
    this.isPoint = !w || !h;
    this.isRound = !this.isPoint && isOptions(given);
    return {
      x: w ? x : x - POINT_PX / 2,
      y: h ? y : y - POINT_PX / 2,
      w: w || POINT_PX,
      h: h || POINT_PX,
    };
  },
  draw() {},
  verbs: {
    /** Stands a part there; one that stood there before goes. */
    put(given) {
      if (given?.isNothing) return nothing;
      const node = given instanceof Node ? given : text(String(given));
      const { film } = rig;
      const pic = this.maker;
      if (!this.seat) {
        this.seat = seat();
        this.seat.place = this;
        pic.kid(this.seat);
        if (film?.onStage(pic)) this.seat.ready = Math.max(film.t, pic.readyAt);
      }
      this.seat.setKids([node]);
      return node;
    },
  },
});

const doOverlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Whether the drawing has something in a box now, other than its own ground. */
function isDrawnIn(box, pen, w, h) {
  const isGround = ({ kind, x0, y0, x1, y1 }) =>
    kind === 'rect' && x1 - x0 > 0.9 * w && y1 - y0 > 0.9 * h;
  return inspect(pen.list).some((item) => {
    const { x0, y0, x1, y1 } = item;
    const isThere = item.alpha > 0.1 && doOverlap({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, box);
    return isThere && !isGround(item);
  });
}

function holds(node, inner) {
  for (let up = inner; up; up = holderAt(up)) {
    if (up === node) return true;
  }
  return false;
}

/** Whether another part stands in a box of the picture. */
const isOtherPartIn = (box, film, pic) =>
  film.nodes.some((node) => {
    if (node === pic || node.maker === pic || node.def.layout || node.def.overlay) return false;
    if (!node.homes.length || film.presence(node) < 0.5 || holds(node, pic)) return false;
    const { x, y, w, h, k } = film.place(node);
    return doOverlap({ x, y, w: w * k, h: h * k }, box);
  });

/**
 * Says that a mark stands on a place of the drawing where nothing is drawn, as long as it is there.
 */
export function tellEmptyPlaces(film, setClock, pic, picture) {
  const { w, h } = picture;
  const isFilledAt = (place, t) => {
    setClock(t);
    const pen = film.pen();
    pen.start();
    const s = { ...pic.read(), w, h };
    const rect = place.def.rect.call(place, pen, place.read(), s);
    const { x, y, k } = film.place(pic);
    const box = {
      x: rect.x - MARGIN_PX,
      y: rect.y - MARGIN_PX,
      w: rect.w + 2 * MARGIN_PX,
      h: rect.h + 2 * MARGIN_PX,
    };
    drawPicture(pic, picture, pen, s);
    if (isDrawnIn(box, pen, w, h)) return true;
    const inPicture = { x: x + box.x * k, y: y + box.y * k, w: box.w * k, h: box.h * k };
    return isOtherPartIn(inPicture, film, pic);
  };
  const tellIfEmpty = (mark, place) => {
    const lasts = Math.min(mark.until, film.duration, mark.from + LONGEST_LOOK) - mark.from;
    const looks = [0.3, lasts / 2, lasts - 0.1].map((d) => mark.from + Math.max(0, d));
    if (looks.some((t) => isFilledAt(place, t))) return;
    film.problem(
      `${pic.title} has nothing drawn at its place "${place.now.label}" while that is marked at ${mark.from.toFixed(1)} s`,
      'mark it when it is drawn, or write the place where the thing stands',
      mark.site,
      `hollow ${place.id}`,
    );
  };
  for (const mark of film.marks) {
    for (const place of mark.target?.nodes ?? [mark.target]) {
      if (!pic.kids.includes(place)) continue;
      try {
        tellIfEmpty(mark, place);
      } catch {
        // a drawing that fails says so when it is drawn
      }
    }
  }
}
