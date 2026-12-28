// Where everything stands: one scale for each picture, one size for each part, and room for all that
// comes, made at the start or in one move, so that nothing moves for each thing that comes or goes.
import { LAST } from '../time/index.js';
import { measurePhases } from './boxes.js';
import { chooseCaptionSides } from './captions.js';
import { current, paceAt, secondsShown, setCurrent } from './current.js';
import { noteHugs } from './hug.js';
import { keepPlaces } from './keep.js';
import { makeRoomLate } from './make-room.js';
import { FRAME, LARGER, LEAST, STAGE_HIGH, STEPS, WIDE_FRAME } from './measures.js';
import { glideToMiddle } from './middle.js';
import { natural, roomsOf } from './natural.js';
import { holdsWide, phasesOf } from './phases.js';
import { placeOwnKids, placePhase } from './place.js';
import { evenBoxes, fills, largest, largestScale, levelScales, NEARLY } from './scale.js';
import { setPlaces } from './set-places.js';
import { squeeze } from './squeeze.js';
import { explainScale, reportTooLarge, reportTooLow } from './too-large.js';

// one of these in the middle of the frame is meant so
const ALONE = new Set(['text', 'number', 'formula', 'ruler', 'table']);

/**
 * Three passes over the pictures. The first finds the scale of each, squeezes what is too large and
 * makes neighbours that share things equally large; the second finds where each stands; the third
 * puts them there, shifted so that what goes on keeps its place.
 */
export function solve(film) {
  chooseCaptionSides(film);
  const told = film.problems.length;
  const again = () => {
    film.problems.length = told;
    forget(film);
  };
  for (const picture of film.pictures) picture.close = false;
  let plans = layOutAll(film, new Map());
  // a thing that was made smaller for one picture is smaller in all of them
  for (let n = 0; film.wasSqueezed && n < 6; n++) {
    film.wasSqueezed = false;
    again();
    plans = layOutAll(film, new Map());
  }
  const { done, runs } = levelled(film, plans, again);
  again();
  const shifts = (plan) => runs.shifts?.get(plan.p) ?? plan.phases.map(() => null);
  layOutAll(film, new Map(done.map((o) => [o.p, { ...o, shifts: shifts(o) }])), true);
}

/** Takes back what a pass has written on the things. */
function forget(film) {
  for (const node of film.nodes) {
    node.rooms = null;
    node.shared = null;
    node.inside = null;
    node.hug = null;
    for (const home of node.homes) home.slot.keys.length = 0;
  }
}

/**
 * A picture is drawn smaller than it could be only where things keep their place and size for it.
 */
function levelled(film, plans, again) {
  const sizes = levelScales(plans);
  let done = plans;
  let runs = keepPlaces(plans);
  for (let n = 0, some = sizes; some && n < 4; n++) {
    again();
    done = layOutAll(film, new Map(plans.map((o) => [o.p, { ...o, k: sizes.get(o.p) }])));
    runs = keepPlaces(done);
    some = false;
    for (const [i, o] of done.entries()) {
      const keepsPlaces = runs.kept[i] >= 1 || runs.kept[i + 1] * 2 >= runs.stay[i + 1];
      if (sizes.get(o.p) < plans[i].k && !keepsPlaces) {
        sizes.set(o.p, plans[i].k);
        some = true;
      }
    }
  }
  return { done, runs };
}

/**
 * Gives a plan for each picture; `plans`: those of the pass before. `final`: puts everything in its
 * place.
 */
function layOutAll(film, plans, final = false) {
  const all = [];
  const before = { scales: new Map(), last: null };
  film.scales = [];
  film.pictures.forEach((picture, i) => {
    if (!picture.root) return;
    const plan = plans.get(picture);
    if (!final && plan && plan.laid === plan.k) {
      all.push(plan);
      return;
    }
    const t1 = film.pictures[i + 1]?.t ?? film.duration + 1;
    openPicture(film, picture, t1, plan);
    const isSeen = t1 > picture.t; // else the next one takes its place at once
    if (isSeen) all.push(layPicture(film, picture, plan, before, final));
  });
  setCurrent(null);
  return all;
}

let lastId = 0;

const newId = () => {
  lastId++;
  return lastId;
};

function openPicture(film, picture, t1, plan) {
  const t0 = picture.t;
  const seenHere = (node) =>
    node.seen.target(t0) || node.seen.keys.some((key) => key.to && key.t > t0 && key.t < t1);
  const links = film.overlays.filter((node) => node.homes.length && seenHere(node));
  setCurrent({
    film,
    pen: film.pen(),
    t0,
    t1,
    d: picture.d ?? LAST.move,
    id: newId(),
    fixed: null,
    close: picture.close,
    tight: plan?.tight,
    cuts: plan?.cuts,
    rooms: (plan?.shifts !== undefined && plan.rooms) || [],
    opening: plan?.shifts !== undefined ? plan.opening : null,
    even: null,
    links,
    /** What stands on a scene is as large as it is, and stays where it is. */
    scene: film.nodes.some((node) => node.def.scene && node.homes.length && seenHere(node)),
    // a line that ends at a layout has to go along with it
    pointed: new Set([
      ...links.flatMap((link) => link.ends ?? []),
      ...film.marks.map((mark) => mark.target),
    ]),
  });
}

function layPicture(film, picture, plan, before, final) {
  const again = () => {
    const list = phasesOf(film, picture);
    return { list, sizes: roomsOf(list) };
  };
  const told = film.problems.length;
  let { list, sizes } = again();
  current.frame = holdsWide(list) ? WIDE_FRAME : FRAME;
  let k = plan?.k;
  if (plan) {
    film.problems.push(...plan.told.filter((x) => !film.problems.some((y) => y.key === x.key)));
    if (plan.even) {
      current.even = evenBoxes(list);
      sizes = roomsOf(list);
    }
  } else ({ k, list, sizes } = chooseScale(film, picture, { list, sizes }, again, before));
  const refused = film.problems.slice(told);
  // what stays from the picture before does not grow only to become smaller again
  const most = picture.stay?.length ? Math.max(k, before.last ?? k) : Infinity;
  before.scales.set(picture.root, k);
  before.last = k;
  const fitted = plan?.fitted ?? current.cuts ?? [];
  fixSizes(list, k);
  sizes = roomsOf(list);
  if (plan?.shifts)
    list.forEach((phase, j) => {
      phase.shift = plan.shifts[j];
    });
  else {
    const roomy = makeRoomLate(film, { list, sizes }, { picture, k, most }, again);
    ({ list, sizes } = glideToMiddle(roomy, k, again));
  }
  noteScales(film, picture, k);
  const { frame } = current;
  const own = {
    p: picture,
    k,
    laid: k,
    fitted,
    told: refused,
    tight: current.tight,
    cuts: current.cuts,
    rooms: current.rooms,
    opening: current.opening,
    even: !!current.even,
    fills: (at) => fills(sizes, at, frame),
    high: (at) => largest(sizes, at),
    phases: plan?.shifts ? null : measurePhases(list, k),
  };
  if (final) finishPicture(film, own, list, sizes);
  return own;
}

/** Writes down how large everything is drawn from when on. */
function noteScales(film, { t, d = LAST.move }, k) {
  const { opening } = current;
  film.scales.push({ t, k: opening?.k ?? k, d });
  if (opening) film.scales.push({ t: opening.until, k, d: paceAt(opening.until) });
}

/** The scale of a picture that has no plan yet, drawn tighter where it is too large. */
function chooseScale(film, picture, { list, sizes }, again, before) {
  const measure = (cut) => {
    Object.assign(current, {
      id: newId(),
      tight: false,
      cuts: undefined,
      even: null,
      close: picture.close,
    });
    return largestScale(again(), again, cut);
  };
  let found = largestScale({ list, sizes }, again, false);
  if (!found.k) {
    found = squeeze(film, picture, measure);
    if (found.changed) film.wasSqueezed = true;
  }
  let { k } = found;
  if (!k) {
    k = STEPS.at(-1);
    const states = found.list.map((phase, j) => ({
      t: phase.times.at(-1),
      root: phase.root,
      size: found.sizes[j],
      phase,
    }));
    reportTooLarge(film, states, picture);
  }
  return { k: likeBefore(picture, k, found.sizes, before), list: found.list, sizes: found.sizes };
}

/**
 * A picture that comes back is as large as it was; a little more than the one before is not worth a
 * change of size.
 */
function likeBefore(picture, k, sizes, { scales, last }) {
  if (scales.has(picture.root) && scales.get(picture.root) <= k) return scales.get(picture.root);
  return last && k > last && k <= last * NEARLY && fills(sizes, last, current.frame) ? last : k;
}

/** Every part gets one size: what it can have in the fullest state of the picture. */
function fixSizes(list, k) {
  const given = new Map();
  current.given = given;
  for (const phase of list) {
    current.phase = phase;
    placePhase(phase, natural(phase.root, phase.t), k, () => {});
  }
  current.given = null;
  current.fixed = given;
  current.measured = new Map();
}

function finishPicture(film, { p: picture, k, fitted }, list, sizes) {
  for (const { t, d, key, want } of current.rooms) {
    film.setPace(t, d);
    if (key) film.apart.set(key, want);
  }
  if (k < 1 && !film.still) explainScale(list, sizes, k, picture);
  picture.glides = list.slice(1).map((phase) => ({ t: phase.t, why: reasonOf(phase.t, fitted) }));
  picture.k = k;
  picture.high = largest(sizes, k);
  picture.wide = Math.max(...sizes.map((s) => s.w * k));
  const asLargeAsMeant =
    film.still || current.scene || k === LARGER.at(-1) || ALONE.has(list.at(-1).root.def.name);
  picture.low =
    !asLargeAsMeant && picture.high < LEAST.empty * STAGE_HIGH && secondsShown() > LEAST.seconds;
  if (picture.low) reportTooLow(film, picture, list.at(-1).root);
  setPlaces(list, roomsOf(list), k);
  if (!film.still) noteHugs(list, k);
  for (const node of current.links)
    for (const kid of node.ever) if (kid.homes.length) placeOwnKids(kid, kid.homes[0].t);
}

/** Why the picture moves at t: for room, back to the middle, or as part of the story. */
function reasonOf(t, fitted) {
  if (fitted.includes(t)) return 'room';
  const isForRoom = current.rooms.some((room) => room.t === t);
  return isForRoom || current.cuts?.includes(t) ? 'middle' : 'story';
}
