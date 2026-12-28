// The display list of a film at any second. Nothing here measures a layout or remembers another
// frame.

import { inGroup, STAGE } from '../draw/index.js';
import { rig } from '../part/index.js';
import { clock, setClock } from '../time/index.js';
import { arrivals } from './arrivals.js';
import { cameraNow } from './camera.js';
import { common, drawings } from './draw-node.js';
import { noteChanges } from './emphasis.js';
import { askAt, flights, startFlights } from './flights.js';
import { homeParent, inFlight } from './homes.js';
import { joinMarks, markDrawings } from './marks.js';
import { placement } from './placement.js';
import { findFerries, presences } from './presence.js';
import { shown } from './showing.js';
import { thinkSigns } from './think-sign.js';

export function createFrame(film) {
  // what the files of this folder share: the pen, what is drawn after all that rests, and each
  // other's functions
  const view = {
    film,
    pen: film.pen(),
    aloft: [],
    top: [],
    words: null,
    /** What a drawing of the film's own plays in this frame, and what each thing has drawn. */
    taken: new Set(),
    recorded: new Map(),
    isRecording: false,
  };
  const { pen } = view;
  Object.assign(
    view,
    cameraNow(view),
    placement(view),
    presences(view),
    markDrawings(view),
    drawings(view),
    flights(view),
  );

  function record(t, lines) {
    view.isRecording = true;
    try {
      recordAll(t, lines);
    } finally {
      view.isRecording = false;
      view.taken.clear();
      view.recorded.clear();
    }
  }

  function recordAll(t, lines = true) {
    rig.film = film;
    setClock(Math.max(t, 0));
    view.aloft.length = 0;
    view.top.length = 0;
    const [cx, cy, z] = view.cameraNow();
    pen.group({ x: 960 - cx * z, y: 540 - cy * z, scale: z }, () => {
      drawStanding();
      if (lines) {
        drawLines(true);
        drawLines(false);
      }
      // what moves passes over the lines and over all that rests
      for (const [node, alpha] of view.aloft) view.draw(node, alpha);
      for (const [node, alpha] of view.top) view.draw(node, alpha);
      for (const flight of film.flights) if (flight.start) view.drawFlight(flight);
      for (const m of film.marks) view.drawMark(m);
    });
  }

  function drawStanding() {
    // lanes stay beneath what stands on them
    for (const x of film.under) if (inFlight(x)) view.draw(x, view.presence(x));
    for (const root of film.roots)
      if (root.homes[0].t <= clock.t && homeParent(root) === null)
        view.draw(root, root.seen.at(clock.t));
  }

  function drawLines(leaving) {
    for (const node of film.overlays) {
      if (!node.homes.length || (node.seen.target(clock.t) === 0) !== leaving) continue;
      const a = view.presence(node);
      if (a > 0) view.draw(node, shown(node, a));
    }
  }

  /** The picture alone, without the sign for time to think. */
  function picture(t) {
    pen.start();
    record(t);
    return pen.finish();
  }

  const signs = thinkSigns(film, picture);

  function frame(t) {
    const rest = signs.prepare(t);
    pen.start();
    record(t);
    if (rest) signs.draw(pen, rest, t);
    return pen.finish();
  }

  /**
   * Every node drawn at t with what it drew, for the checks. Without its `lines` before these have
   * their ways.
   */
  function drawn(t, lines) {
    const all = [];
    const seen = new Set();
    view.watch = (node, op, alpha) => {
      if (op?.[0] === 'g' && !seen.has(op)) {
        seen.add(op);
        all.push({ node, op, alpha, window: view.window });
      }
    };
    pen.start();
    try {
      record(t, lines);
    } finally {
      view.watch = null;
    }
    return all;
  }

  /** The same as the camera shows it: only what is on the screen, and in px of the screen. */
  function seen(t) {
    const all = drawn(t);
    setClock(t);
    const [cx, cy, z] = view.cameraNow();
    const screen = [0, 0, STAGE.w, STAGE.h];
    if (z === 1) {
      const isCut = ({ node }) => film.docked.length && view.isLeftBehind(node);
      return all.map((one) => (isCut(one) ? { ...one, window: common(screen, one.window) } : one));
    }
    const at = { x: STAGE.w / 2 - cx * z, y: STAGE.h / 2 - cy * z, scale: z };
    return all.map(({ window, op, ...entry }) => ({
      ...entry,
      op: inGroup(op, at),
      window: common(screen, window && underCamera(window, at)),
    }));
  }

  for (const name of SHARED) film[name] = view[name];
  prepare(film, { ...view, drawn });
  return {
    frame,
    picture,
    drawn,
    seen,
    place: view.place,
    presence: view.presence,
    record,
    now: () => clock.t,
    at(t, fn) {
      rig.film = film;
      setClock(t);
      rig.isAsked = true;
      try {
        return fn();
      } finally {
        rig.isAsked = false;
      }
    },
  };
}

/** Whatever needs another moment than the frame's own is looked up once, before the first frame. */
function prepare(film, view) {
  film.roots = [...new Set(film.pictures.flatMap(rootsOf).filter(Boolean))];
  film.under = film.nodes.filter((node) => node.def.under && node.homes.length);
  view.settleViews();
  arrivals(film, view);
  findFerries(film);
  joinMarks(film, view);
  noteChanges(film);
  // ways that depend on where things come to rest
  for (const def of new Set(film.nodes.map((node) => node.def))) def.settle?.(film, setClock);
  startFlights(film, view);
  // what a part could not know before the layout: where a word stands
  const letters = (node, t) => askAt(view, node, 'letters', t);
  for (const settle of film.whenPlaced) settle({ place: view.place, drawn: view.drawn, letters });
}

const underCamera = ([x0, y0, x1, y1], { x, y, scale }) => [
  x + x0 * scale,
  y + y0 * scale,
  x + x1 * scale,
  y + y1 * scale,
];

const rootsOf = (picture) => [picture.root, ...(picture.roots ?? []).map((r) => r.root)];

/** What parts and the checks ask of a film. */
const SHARED = [
  'unrest',
  'behind',
  'outline',
  'local',
  'place',
  'extent',
  'ringed',
  'markedNow',
  'drawAs',
  'takeOver',
  'viewOn',
  'nearness',
  'ownPlace',
  'isDocked',
  'isLeftBehind',
  'presence',
];
