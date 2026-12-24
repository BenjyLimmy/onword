// The part `custom`: a drawing of the film's own, for the one picture no part can show.
import { oneAfterTheOther, STAGE } from '../../draw/index.js';
import { FRAME as FITS } from '../../layout/index.js';
import { clamp, known, LAST, linear, part, problem, rig } from '../../part/index.js';
import { quote } from '../../problems.js';
import { NAME } from '../../project.js';
import { drawPicture, givesWidth, INNER, TOOLS } from './author-pen.js';
import { namedPlace, tellEmptyPlaces } from './named-places.js';
import { heardAt, knownSound, SOUNDS } from './sounds.js';

/** Names of `s` that get their values from here. */
const OWN_NAMES =
  't w h k px as hue tone ink out off ghost state label size called kids enter outline of'.split(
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

const TO_TAKES = ['d', 'even', 'sound'];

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
  return { steps, seconds: d, ease: even ? linear : undefined, sound: knownSound(sound) };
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
      oneAfterTheOther(list.slice(before));
    },
    objects: { to: Infinity }, // states
    verbs: {
      /** One state, or several one after the other, while the words about them are said or in `d` seconds; at an `even` pace, and heard with this `sound`. */
      to(...given) {
        const { film } = rig;
        const { steps, seconds, ease, sound } = stepsAndOptions(this, given);
        if (!film?.onStage(this) || film.still) {
          for (const next of steps) this.set(next);
          return this;
        }
        const t = Math.max(film.t, this.readyAt);
        const d = seconds ?? film.untilNext(t);
        const each =
          seconds === undefined ? Math.max(LAST.shortest, d / steps.length) : d / steps.length;
        steps.forEach((next, i) => {
          for (const [key, value] of Object.entries(next)) {
            if (states[key]) {
              this.change(key, value, { t: t + i * each, d: each, ease });
              const last = this.tracks[key].keys.at(-1);
              if (last && seconds === undefined) last.isAsLongAsWords = true;
            } else {
              this.set({ [key]: value });
            }
          }
          for (const at of heardAt(sound, t + i * each, each)) film.sound(sound, at);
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

const DOC = `custom({ w, h, name, state, places, ends, draw(pen, s, { ease, mix }) }): a drawing of the film's own. name: what messages and the storyboard call it.
w, h: up to ${FITS.w} x ${FITS.h} px at full size. ${STAGE.w} x ${STAGE.h} is the whole picture: show(road, web) puts web on the road. What is drawn may run off the screen, its words may not.
state: numbers, or lists of numbers; .to({ angle: 2 }) moves them, .to({ apart: 1 }, { turn: 1 }) one after the other in the time there is, .to({ angle: 2 }, { d: 3 }) in 3 s. It starts and ends softly, so put no ease() on it again; .to({ angle: 2 }, { d: 3, even: true }) goes at one pace all the way, for a fall, a clock, equal steps. A value() or a function is followed. Not t, w, h, k, label, state and other names that ${NAME} fills in itself.
A drawing is silent until you say so: .to({ fall: 1 }, { sound: 'arrive' }) is heard when the movement ends. The sounds: ${SOUNDS.join(', ')}; leave and send are heard when it begins, write as long as it goes on.
ends: { on: 0 }: there it is over, as with .out(): what was just sent strikes it, traffic to it stops.
s: the state now; s.t, the second of the film; s.of(web) gives { x, y, w, h } of a real part of the picture in px of the drawing, also while it moves. pen.part(web) draws that part in the drawing.
What draws nothing keeps a place free: lines go through it.
places: { radius: (s) => [x, y, w, h], tip: [x, y] }: pic.at('radius') can be marked, braced, linked. pic.at('tip').put(web) stands a real part there; it goes where the place goes, in its usual size, or as small as [x, y, w, h].
add(f, { from: [pic.at('r')], copy: true }) lets the term r of a formula set out from the place named r.
pen.write('pi r^2', x, y, { size, fill }) writes in the face of formula, its middle at x, y. Any style may have alpha: 0..1. ease(x, a, b): 0 before a, 1 after b, softly in between. mix(a, b, u).`;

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
