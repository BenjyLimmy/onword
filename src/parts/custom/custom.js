// The part `custom`: a drawing of the film's own, for the one picture no part can show.
import { oneAfterTheOther, STAGE } from '../../draw/index.js';
import { FRAME as FITS } from '../../layout/index.js';
import {
  checkSeconds,
  clamp,
  heardAt,
  known,
  knownSound,
  LAST,
  linear,
  part,
  problem,
  rig,
  soundedAs,
} from '../../part/index.js';
import { lineOf, quote, site } from '../../problems.js';
import { NAME } from '../../project.js';
import { drawPicture, givesWidth, INNER, TOOLS } from './author-pen.js';
import {
  atHalf,
  bothSides,
  fadeWhatDiffers,
  firstOf,
  JUMP_S,
  jumpNow,
  knownStart,
  tellMovedParts,
} from './jump.js';
import { namedPlace, tellEmptyPlaces } from './named-places.js';

/** Names of `s` that get their values from here: a state with one of them would never be seen. The documents list them from here, and a test finds each that is missing. */
export const OWN_NAMES =
  't w h k px as hue tone ink out wentOut off quiet state label size called kids enter outline of'.split(
    ' ',
  );

const isFollowed = (v) => v?.isValue || typeof v === 'function';

/**
 * Whether a drawing shows nothing at this moment, so that it only
 * keeps a place free: its pen writes down whether it is used.
 */
function drawsNothing(pic, { draw, w, h }) {
  let isUsed = false;
  const drawer =
    (_, name) =>
    (...given) => {
      if (name === 'measure') return rig.film.pen().measure(...given);
      const isPale = given.some((x) => x?.alpha !== undefined && clamp(x.alpha) < 0.02);
      const inner = INNER[name];
      if (!isPale && inner) given[inner](pen);
      if (!isPale && !inner) isUsed = true;
      return givesWidth(name) ? 0 : pen;
    };
  const pen = new Proxy({}, { get: drawer });
  const of = (part) => rig.film.local(part, pic);
  try {
    draw.call(pic, pen, { ...pic.read(), w, h, of }, TOOLS);
  } catch {
    return false;
  }
  return !isUsed;
}

/** What is drawn instead when the size or the drawing is missing. */
function mended({ w, h, draw }) {
  const hasDraw = typeof draw === 'function';
  if (hasDraw && w > 0 && h > 0) return { w, h, draw };
  problem(
    `custom() needs ${hasDraw ? 'w and h, in px' : 'draw(pen, s)'}`,
    "write custom({ w: 300, h: 200, draw(pen, s) { pen.circle(150, 100, 80, { stroke: 'ink' }); } })",
  );
  return { w: w > 0 ? w : 300, h: h > 0 ? h : 200, draw() {} };
}

export const TO_TAKES = ['d', 'even', 'sound'];

/** Any number is taken: with less than 0 the state is there at once. */
const secondsOfAll = (d) =>
  Number.isFinite(d) || checkSeconds(d, '.to(state', 'state') ? d : undefined;

/** A list of seconds has a number for each step. */
function secondsOfEach(d, steps) {
  if (d.length === steps.length && d.every(Number.isFinite)) return d;
  problem(
    `.to() has ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}, and { d: [${d.join(', ')}] } is not a number of seconds for each`,
    `write { d: [${steps.map(() => 0.6).join(', ')}] }, or one number for all of them together`,
  );
  return undefined;
}

/** When each step begins and how long it takes: in the seconds of each, of all together, or those that the words leave. */
function timesOf(n, t, seconds, untilNext) {
  if (Array.isArray(seconds)) {
    return seconds.map((d, i) => ({ d, from: seconds.slice(0, i).reduce((sum, s) => sum + s, t) }));
  }
  const share = (seconds ?? untilNext()) / n;
  const d = seconds === undefined ? Math.max(LAST.shortest, share) : share;
  return Array.from({ length: n }, (_, i) => ({ d, from: t + i * d }));
}

/**
 * The states that .to() was given, and the options behind them. What is called like an option and is
 * a state is the state.
 */
function stepsAndOptions(pic, given) {
  const steps = given.filter(Boolean);
  const names = Object.keys(steps.at(-1) ?? {});
  const isOptions =
    steps.length > 1 &&
    names.some((name) => TO_TAKES.includes(name)) &&
    !names.some((name) => pic.tracks[name]);
  if (!isOptions) return { steps };
  const { d, even, sound } = known(steps.pop(), TO_TAKES, `${pic.title}.to()`);
  return {
    steps,
    seconds: Array.isArray(d) ? secondsOfEach(d, steps) : secondsOfAll(d),
    ease: even ? linear : undefined,
    sound: knownSound(sound),
  };
}

const isWholePicture = ({ w, h }) => w >= STAGE.w && h >= STAGE.h;

/** Its named places, without the parts that stand at them. */
const placesOf = (pic) => pic.kids.filter((kid) => kid.def === namedPlace.def);

/** The part for one drawing: `states` are its props, `places` its named places. */
const makePart = (picture, { name, states, places, ends }) =>
  part('custom', {
    ends,
    holds: true,
    sizes: false,
    sizesWhy: 'w and h say how large it is',
    states: Object.keys(states),
    scene: isWholePicture(picture) && { w: picture.w, h: picture.h },
    takes: ['w', 'h', 'name', 'state', 'places', 'ends', 'draw'],
    main: name ? 'called' : undefined,
    hidden: ['called'],
    ownGhost: true,
    props: { ...states, called: ['fixed', name] },
    size: () => ({ w: picture.w, h: picture.h }),
    arrange: () => [],
    empty() {
      return !this.kids.length && drawsNothing(this, picture);
    },
    settle(film, setClock) {
      for (const node of film.nodes) {
        if (node.def === this && node.homes.length) tellEmptyPlaces(film, setClock, node, picture);
      }
    },
    make() {
      // how many times closer the camera is, read when it is drawn; a state with that name goes first
      if (!states.zoom) {
        const get = () => rig.film?.nearness?.(this) ?? 1;
        Object.defineProperty(this.s, 'zoom', { get, enumerable: true });
      }
      const named = Object.entries(places).map(([label, at]) =>
        namedPlace(label, { where: { at } }),
      );
      this.setKids(named);
    },
    keys() {
      return placesOf(this).map((kid) => kid.now.label);
    },
    find(key) {
      const all = placesOf(this);
      return all.find((kid) => kid.now.label === key) ?? all[key - 1];
    },
    draw(pen, s) {
      const { list } = pen;
      const before = list.length;
      drawPicture(this, picture, pen, s);
      const jump = jumpNow(this);
      if (jump) {
        const { other, share } = bothSides(this, jump, s);
        const now = list.splice(before);
        drawPicture(this, picture, pen, other);
        list.push(...fadeWhatDiffers(now, list.splice(before), share));
      }
      oneAfterTheOther(list.slice(before));
    },
    objects: { to: Infinity, jump: 2 }, // states
    verbs: {
      /** Another state at once: what is different in it fades over, and nothing goes there. What the author writes next begins when that is over. */
      jump(patch, options) {
        const { film } = rig;
        const takes = ['d', 'from', 'sound'];
        const { d: given, from, sound } = known(options, takes, `${this.title}.jump()`);
        const next = knownStart(from, this) === 'start' ? { ...firstOf(this), ...patch } : patch;
        const d = checkSeconds(given, '.jump(state', 'state') ? (given ?? JUMP_S) : JUMP_S;
        if (!film?.onStage(this) || film.still) return this.set(next);
        tellMovedParts(this, next);
        const t = Math.max(film.t, this.readyAt);
        const names = Object.keys(next ?? {}).filter((name) => states[name]);
        soundedAs(knownSound(sound), () => {
          for (const [name, value] of Object.entries(next ?? {})) {
            if (states[name]) this.change(name, value, { t, d, ease: atHalf });
            else this.set({ [name]: value });
          }
        });
        this.jumps = [...(this.jumps ?? []), { t, d, names, from, line: lineOf(site()) }];
        this.ready = Math.max(this.ready, t + d);
        return this;
      },
      /** One state, or several one after the other, while the words about them are said or in `d` seconds, a list of them for each state; at an `even` pace, and heard with this `sound`. */
      to(...given) {
        const { film } = rig;
        const { steps, seconds, ease, sound } = stepsAndOptions(this, given);
        if (!film?.onStage(this) || film.still) {
          film?.noteIfUnseen(this, seconds);
          for (const next of steps) this.set(next);
          return this;
        }
        const t = Math.max(film.t, this.readyAt);
        const times = timesOf(steps.length, t, seconds, () => film.untilNext(t));
        steps.forEach((next, i) => {
          const { from, d } = times[i];
          for (const [key, value] of Object.entries(next)) {
            if (states[key]) {
              this.change(key, value, { t: from, d, ease });
              const last = this.tracks[key].keys.at(-1);
              if (last && seconds === undefined) last.isAsLongAsWords = true;
            } else {
              soundedAs(sound, () => this.set({ [key]: value }));
            }
          }
          for (const at of heardAt(sound, from, d)) film.namedSound(sound, at);
        });
        return this;
      },
    },
  });

/** The values with which a drawing is ended, of states that it has. */
function knownEnds(ends, states) {
  const wrong = Object.keys(ends).find((name) => !states[name]);
  if (wrong !== undefined) {
    const names = Object.keys(states);
    problem(
      `custom() has no state ${quote(wrong)} that could end it`,
      names.length
        ? `write in ends one of its states with the value at which it is over: ends: { ${names[0]}: 0 }`
        : 'give it a state first: state: { alive: 1 }, ends: { alive: 0 }',
    );
  }
  return ends;
}

const DOC = `custom({ w, h, name, state, places, ends, draw(pen, s, { ease, mix }) }): a drawing of the film's own. name: for messages.
w, h: up to ${FITS.w} x ${FITS.h} px at full size. ${STAGE.w} x ${STAGE.h} is the whole picture: show(road, web) puts web on the road. What is drawn may run off the screen, its words may not.
state: numbers, or lists of numbers. .to({ angle: 2, high: 1 }) moves them together, softly; .to({ apart: 1 }, { turn: 1 }) one after the other. They take the time there is; { d: 3 } behind them: the seconds of all together, { d: [0.4, 2] } of each. .to(a).to(b) begins both at once. A value() or a function is followed. Taken names: see below.
.jump({ sent: 0 }): the same case again: what differs fades over in 0.9 s, or in { d }; a .to() behind it waits. The rest stays; { from: 'start' }: as it was at first.
ends: { on: 0 }: there it is over, as with .out(): what was just sent strikes it, traffic to it stops.
s: the state now; s.t, the second of the film; s.of(web) gives { x, y, w, h } of a real part of the picture in px of the drawing, also while it moves. pen.part(web) draws that part in the drawing.
places: { radius: (s) => [x, y, w, h], tip: [x, y], wheel: { x, y, r } }: pic.at('radius') can be marked, braced, linked; the mark of a circle is a ring. pic.at('tip').put(web) stands a real part there; it goes where the place goes, in its usual size, or as small as [x, y, w, h].
ease(x, a, b): 0 before a, 1 after b, softly in between. mix(a, b, u): u = 0 is a, 1 is b. pen: see below.`;

export const custom = ({
  w,
  h,
  name,
  state = {},
  places = {},
  ends = {},
  draw,
  ...options
} = {}) => {
  const picture = mended({ w, h, draw });
  const taken = Object.keys(state).find((key) => OWN_NAMES.includes(key));
  if (taken) {
    problem(
      `the state "${taken}" of a custom() has a name that ${NAME} fills in itself`,
      `call it something else; ${NAME} itself uses ${OWN_NAMES.join(', ')}`,
    );
  }
  const entries = Object.entries(state);
  const states = Object.fromEntries(
    entries.map(([key, value]) => [
      key,
      [Array.isArray(value) ? 'numbers' : 'number', isFollowed(value) ? 0 : value],
    ]),
  );
  const followed = Object.fromEntries(entries.filter(([, value]) => isFollowed(value)));
  return makePart(picture, { name, states, places, ends: knownEnds(ends, states) })({
    ...followed,
    ...options,
  });
};
custom.def = {
  name: 'custom',
  doc: DOC,
  example: `const pic = custom({ w: 640, h: 420, name: 'the circle', state: { cut: 0, turn: 0 }, places: { radius: [300, 190, 200, 20] }, draw(pen, s, { ease }) {
  pen.circle(300, 200, 190, { fill: 'surface', stroke: 'ink' });
  pen.line(300, 200, 490, 200, { stroke: 'red', width: 'bold', upTo: s.cut });
  pen.write('r', 395, 240, { fill: 'red.ink', alpha: ease(s.cut, 0.5, 1) });
} });
show(pic);
say\`Out from the middle \${() => pic.to({ cut: 1 })}goes the radius. \${() => pic.mark('radius')}Remember this line.\`;`,
};
